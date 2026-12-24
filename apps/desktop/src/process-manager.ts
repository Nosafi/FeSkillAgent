import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";

export interface DesktopServiceDefinition {
  name: string;
  entry: string;
  cwd?: string;
  args?: string[];
  env?: NodeJS.ProcessEnv;
  healthUrl?: string;
  healthTimeoutMs?: number;
  healthHeaders?: Record<string, string>;
}

interface ManagedService {
  definition: DesktopServiceDefinition;
  child: ChildProcess | undefined;
  recentLog: string[];
  restartsRemaining: number;
  restartScheduled: boolean;
}

export class ProcessManager {
  private readonly services: ManagedService[] = [];
  private stopping = false;

  constructor(
    private readonly onLog?: (service: string, line: string) => void,
  ) {}

  async start(definitions: DesktopServiceDefinition[]): Promise<void> {
    this.stopping = false;
    for (const definition of definitions) {
      if (this.stopping) break;
      const service: ManagedService = {
        definition,
        child: undefined,
        recentLog: [],
        restartsRemaining: 1,
        restartScheduled: false,
      };
      this.services.push(service);
      this.launch(service);
      if (definition.healthUrl) {
        try {
          await this.waitForHealth(service);
        } catch (error) {
          await this.stop();
          throw error;
        }
      }
    }
  }

  private launch(service: ManagedService): void {
    const { definition } = service;
    const child = spawn(
      process.execPath,
      [definition.entry, ...(definition.args ?? [])],
      {
        env: {
          ...process.env,
          ELECTRON_RUN_AS_NODE: "1",
          ...definition.env,
        },
        cwd: definition.cwd,
        stdio: ["ignore", "pipe", "pipe"],
        windowsHide: true,
      },
    );
    service.child = child;
    service.restartScheduled = false;
    const capture = (chunk: Buffer) => {
      const lines = chunk.toString("utf8").split(/\r?\n/).filter(Boolean);
      service.recentLog.push(...lines);
      for (const line of lines) this.onLog?.(definition.name, line);
      if (service.recentLog.length > 100) {
        service.recentLog.splice(0, service.recentLog.length - 100);
      }
    };
    child.stdout?.on("data", capture);
    child.stderr?.on("data", capture);
    child.once("exit", () => {
      if (
        this.stopping ||
        service.child !== child ||
        service.restartsRemaining === 0
      ) {
        return;
      }
      service.restartsRemaining -= 1;
      service.restartScheduled = true;
      service.recentLog.push("Service exited; attempting one restart");
      setTimeout(() => {
        if (!this.stopping && service.child === child) this.launch(service);
      }, 250);
    });
  }

  private async waitForHealth(service: ManagedService): Promise<void> {
    const deadline =
      Date.now() + (service.definition.healthTimeoutMs ?? 60_000);
    let lastError = "No response";
    while (Date.now() < deadline && !this.stopping) {
      const child = service.child;
      if (child && (child.exitCode !== null || child.signalCode)) {
        if (service.restartsRemaining === 0 && !service.restartScheduled) {
          throw new Error(
            `${service.definition.name} exited before becoming healthy: ${service.recentLog.join("\n")}`,
          );
        }
      } else {
        try {
          const response = await fetch(service.definition.healthUrl!, {
            ...(service.definition.healthHeaders
              ? { headers: service.definition.healthHeaders }
              : {}),
            signal: AbortSignal.timeout(1_000),
          });
          if (response.ok) return;
          lastError = `HTTP ${response.status}: ${(await response.text()).slice(0, 500)}`;
        } catch (error) {
          lastError = error instanceof Error ? error.message : String(error);
        }
      }
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    throw new Error(
      `${service.definition.name} did not become healthy (${lastError}): ${service.recentLog.join("\n")}`,
    );
  }

  async restart(name: string, env?: NodeJS.ProcessEnv): Promise<void> {
    const service = this.services.find(
      (candidate) => candidate.definition.name === name,
    );
    if (!service) throw new Error(`Unknown desktop service: ${name}`);
    if (env) {
      service.definition = {
        ...service.definition,
        env: { ...service.definition.env, ...env },
      };
    }
    const child = service.child;
    service.child = undefined;
    service.restartsRemaining = 0;
    if (child && child.exitCode === null && !child.signalCode) {
      const exited = once(child, "exit");
      child.kill("SIGTERM");
      await exited;
    }
    service.restartsRemaining = 1;
    this.launch(service);
    if (service.definition.healthUrl) await this.waitForHealth(service);
  }

  getDiagnostics(): Array<{
    name: string;
    running: boolean;
    recentLog: string[];
  }> {
    return this.services.map((service) => ({
      name: service.definition.name,
      running:
        service.child !== undefined &&
        service.child.exitCode === null &&
        service.child.signalCode === null,
      recentLog: [...service.recentLog],
    }));
  }

  async stop(): Promise<void> {
    this.stopping = true;
    const running = [...this.services].reverse();
    await Promise.all(
      running.map(async (service) => {
        const child = service.child;
        if (!child || child.exitCode !== null || child.signalCode) return;
        const exited = once(child, "exit");
        child.kill("SIGTERM");
        const timeout = setTimeout(() => {
          if (child.exitCode === null) child.kill("SIGKILL");
        }, 3_000);
        await exited;
        clearTimeout(timeout);
      }),
    );
    this.services.length = 0;
  }
}
