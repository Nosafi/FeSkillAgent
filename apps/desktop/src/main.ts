import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  safeStorage,
  session,
  shell,
} from "electron";
import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import {
  desktopConfigSchema,
  type DesktopConfig,
  type TargetConfig,
} from "@feqa/contracts";
import { allocatePort } from "./ports.js";
import {
  ProcessManager,
  type DesktopServiceDefinition,
} from "./process-manager.js";
import type { DesktopConfigView, DesktopDiagnostics } from "./contracts.js";
import { DesktopConfigStore } from "./config.js";
import { SecretStore } from "./secret-store.js";
import { DesktopDiagnostics as DiagnosticsWriter } from "./diagnostics.js";
import { writeJsonAtomic } from "./json-file.js";

if (process.env.FEQA_DESKTOP_USER_DATA) {
  app.setPath("userData", path.resolve(process.env.FEQA_DESKTOP_USER_DATA));
}
const dataRoot = app.getPath("userData");
const configStore = new DesktopConfigStore(path.join(dataRoot, "config.json"));
const secretStore = new SecretStore(
  path.join(dataRoot, "secrets.json"),
  safeStorage,
);
const diagnosticsWriter = new DiagnosticsWriter(path.join(dataRoot, "logs"));
const manager = new ProcessManager((service, line) =>
  diagnosticsWriter.record(service, line),
);
let mainWindow: BrowserWindow | undefined;
let quitting = false;
let preparingQuit = false;
let runnerConnection: { url: string; token: string } | undefined;
let runnerSecretsDirty = false;
let allowedOrigin: string | undefined;

function showMessage(title: string, detail = ""): void {
  const escape = (value: string) =>
    value.replace(
      /[&<>"']/g,
      (character) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[character]!,
    );
  const html = `<!doctype html><html><meta charset="utf-8"><body style="font-family:system-ui;background:#171a16;color:#eef1e9;display:grid;place-items:center;height:100vh;margin:0"><main style="max-width:640px;padding:40px"><h1>${escape(title)}</h1><p style="line-height:1.6;white-space:pre-wrap">${escape(detail)}</p></main></body></html>`;
  void mainWindow?.loadURL(
    `data:text/html;charset=utf-8,${encodeURIComponent(html)}`,
  );
}

async function runnerEnvironment(
  config: DesktopConfig,
): Promise<NodeJS.ProcessEnv> {
  return {
    AI_PROVIDER: config.ai.provider,
    AI_PROVIDER_NAME: config.ai.providerName,
    AI_BASE_URL: config.ai.baseUrl ?? "",
    AI_API_KEY: (await secretStore.get("ai-api-key")) ?? "",
    AI_INPUT_COST_PER_MILLION_USD:
      config.ai.inputCostPerMillionUsd?.toString() ?? "",
    AI_OUTPUT_COST_PER_MILLION_USD:
      config.ai.outputCostPerMillionUsd?.toString() ?? "",
    AI_MAX_COST_USD: config.ai.maxCostUsd?.toString() ?? "",
    AI_GLOBAL_BUDGET_USD: config.ai.globalBudgetUsd?.toString() ?? "",
    LANGFUSE_PUBLIC_KEY: (await secretStore.get("langfuse-public-key")) ?? "",
    LANGFUSE_SECRET_KEY: (await secretStore.get("langfuse-secret-key")) ?? "",
    LANGFUSE_BASE_URL: config.langfuse.baseUrl,
    LANGFUSE_PROJECT_ID: config.langfuse.projectId ?? "",
    RUNNER_TARGETS_JSON: JSON.stringify(config.targets),
  };
}

async function serviceDefinitions(): Promise<{
  definitions: DesktopServiceDefinition[];
  webUrl: string;
  runnerUrl: string;
  token: string;
}> {
  const [demoPort, runnerPort, webPort] = await Promise.all([
    allocatePort(),
    allocatePort(),
    allocatePort(),
  ]);
  const token = randomUUID();
  const config = await configStore.load();
  await mkdir(path.join(dataRoot, "runs"), { recursive: true });
  await mkdir(path.join(dataRoot, "evals"), { recursive: true });
  await mkdir(path.join(dataRoot, "scenarios"), { recursive: true });
  const workspace = app.isPackaged
    ? path.join(process.resourcesPath, "services")
    : path.resolve(import.meta.dirname, "../../..");
  const demoUrl = `http://127.0.0.1:${demoPort}`;
  const runnerUrl = `http://127.0.0.1:${runnerPort}`;
  const webUrl = `http://127.0.0.1:${webPort}`;
  const runnerEntry = app.isPackaged
    ? path.join(workspace, "runner", "dist", "index.js")
    : path.join(workspace, "apps", "runner", "dist", "index.js");
  const demoEntry = app.isPackaged
    ? path.join(workspace, "demo", "server.js")
    : path.join(
        workspace,
        "fixtures",
        "demo-app",
        "node_modules",
        "vite",
        "bin",
        "vite.js",
      );
  const webEntry = app.isPackaged
    ? path.join(workspace, "web", "apps", "web", "server.js")
    : path.join(
        workspace,
        "apps",
        "web",
        "node_modules",
        "next",
        "dist",
        "bin",
        "next",
      );
  return {
    webUrl,
    runnerUrl,
    token,
    definitions: [
      {
        name: "demo",
        entry: demoEntry,
        cwd: app.isPackaged
          ? path.join(workspace, "demo")
          : path.join(workspace, "fixtures", "demo-app"),
        args: app.isPackaged
          ? []
          : [
              "preview",
              "--host",
              "127.0.0.1",
              "--port",
              String(demoPort),
              "--strictPort",
            ],
        env: {
          DEMO_HOST: "127.0.0.1",
          DEMO_PORT: String(demoPort),
          DEMO_ROOT: app.isPackaged
            ? path.join(workspace, "demo", "dist")
            : path.join(workspace, "fixtures", "demo-app"),
        },
        healthUrl: demoUrl,
      },
      {
        name: "runner",
        entry: runnerEntry,
        env: {
          RUNNER_HOST: "127.0.0.1",
          RUNNER_PORT: String(runnerPort),
          RUNNER_API_TOKEN: token,
          RUNNER_DATABASE_PATH: path.join(dataRoot, "runner.sqlite"),
          RUNNER_ARTIFACTS_DIRECTORY: path.join(dataRoot, "runs"),
          EVAL_REPORT_PATH: path.join(dataRoot, "evals", "latest.json"),
          DEMO_TARGET_URL: demoUrl,
          RUNNER_USER_SCENARIOS_DIRECTORY: path.join(dataRoot, "scenarios"),
          PUBLIC_DEMO: "false",
          ALLOW_CUSTOM_SCENARIOS: "true",
          PLAYWRIGHT_BROWSERS_PATH: app.isPackaged
            ? path.join(process.resourcesPath, "chromium")
            : (process.env.PLAYWRIGHT_BROWSERS_PATH ?? ""),
          ...(await runnerEnvironment(config)),
        },
        healthUrl: `${runnerUrl}/api/health`,
      },
      {
        name: "web",
        entry: webEntry,
        cwd: app.isPackaged
          ? path.join(workspace, "web", "apps", "web")
          : path.join(workspace, "apps", "web"),
        args: app.isPackaged
          ? []
          : ["start", "--hostname", "127.0.0.1", "--port", String(webPort)],
        env: {
          HOSTNAME: "127.0.0.1",
          PORT: String(webPort),
          RUNNER_INTERNAL_URL: runnerUrl,
          RUNNER_API_TOKEN: token,
          NEXT_TELEMETRY_DISABLED: "1",
        },
        healthUrl: webUrl,
      },
    ],
  };
}

async function createWindow(): Promise<void> {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 960,
    minHeight: 700,
    show: false,
    backgroundColor: "#171a16",
    webPreferences: {
      preload: path.join(import.meta.dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  mainWindow.once("ready-to-show", () => mainWindow?.show());
  mainWindow.on("closed", () => {
    mainWindow = undefined;
  });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) void shell.openExternal(url);
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (url.startsWith("data:")) return;
    if (!allowedOrigin || new URL(url).origin !== allowedOrigin) {
      event.preventDefault();
    }
  });
  session.defaultSession.setPermissionRequestHandler(
    (_webContents, _permission, callback) => callback(false),
  );
  showMessage("Frontend Quality Agent", "Запускаем локальные сервисы…");
  try {
    const { definitions, webUrl, runnerUrl, token } =
      await serviceDefinitions();
    runnerConnection = { url: runnerUrl, token };
    allowedOrigin = new URL(webUrl).origin;
    await manager.start(definitions);
    await mainWindow.loadURL(webUrl);
  } catch (error) {
    showMessage(
      "Не удалось запустить Frontend Quality Agent",
      error instanceof Error ? error.message : String(error),
    );
  }
}

async function hasActiveRuns(): Promise<boolean> {
  if (!runnerConnection) return false;
  const response = await fetch(`${runnerConnection.url}/api/runs`, {
    headers: { Authorization: `Bearer ${runnerConnection.token}` },
  });
  if (!response.ok) return false;
  const data = (await response.json()) as {
    runs: Array<{ status: string }>;
  };
  return data.runs.some((run) => ["queued", "running"].includes(run.status));
}

async function confirmRunnerRestart(): Promise<void> {
  if (!(await hasActiveRuns())) return;
  if (!mainWindow)
    throw new Error("Cannot restart runner during an active run");
  const choice = await dialog.showMessageBox(mainWindow, {
    type: "warning",
    title: "Перезапуск runner",
    message:
      "Активная проверка будет остановлена и возвращена в очередь. Продолжить?",
    buttons: ["Отмена", "Перезапустить"],
    defaultId: 0,
    cancelId: 0,
  });
  if (choice.response === 0) throw new Error("Configuration was not saved");
}

async function configView(): Promise<DesktopConfigView> {
  return {
    config: await configStore.load(),
    apiKeyConfigured: await secretStore.has("ai-api-key"),
    langfuseConfigured:
      (await secretStore.has("langfuse-public-key")) &&
      (await secretStore.has("langfuse-secret-key")),
  };
}

const singleInstance = app.requestSingleInstanceLock();
if (!singleInstance) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });
  app.whenReady().then(() => {
    ipcMain.handle("desktop:diagnostics", (): DesktopDiagnostics => {
      const diagnostics = manager.getDiagnostics();
      return {
        version: app.getVersion(),
        services: diagnostics.map((service) => ({
          ...service,
          recentLog: service.recentLog.map((line) =>
            line.replace(/Bearer\s+\S+/gi, "Bearer [redacted]"),
          ),
        })),
      };
    });
    ipcMain.handle("desktop:config:get", configView);
    ipcMain.handle(
      "desktop:config:save",
      async (_event, value: DesktopConfig): Promise<DesktopConfigView> => {
        const previous = await configStore.load();
        const next = desktopConfigSchema.parse(value);
        const restartRequired =
          runnerSecretsDirty ||
          ["ai", "langfuse", "targets"].some(
            (key) =>
              JSON.stringify(previous[key as keyof DesktopConfig]) !==
              JSON.stringify(next[key as keyof DesktopConfig]),
          );
        if (restartRequired) await confirmRunnerRestart();
        await configStore.save(next);
        if (restartRequired && runnerConnection) {
          await manager.restart("runner", await runnerEnvironment(next));
          runnerSecretsDirty = false;
        }
        return configView();
      },
    );
    ipcMain.handle(
      "desktop:secret:set",
      async (_event, value: unknown): Promise<void> => {
        if (typeof value !== "string" || !value.trim() || value.length > 4096) {
          throw new Error(
            "API key must be a non-empty string up to 4096 chars",
          );
        }
        await secretStore.set("ai-api-key", value.trim());
        runnerSecretsDirty = true;
      },
    );
    ipcMain.handle("desktop:secret:clear", async (): Promise<void> => {
      await secretStore.delete("ai-api-key");
      runnerSecretsDirty = true;
    });
    ipcMain.handle(
      "desktop:langfuse:set",
      async (_event, publicKey: unknown, secretKey: unknown): Promise<void> => {
        if (
          typeof publicKey !== "string" ||
          !publicKey.trim() ||
          typeof secretKey !== "string" ||
          !secretKey.trim()
        ) {
          throw new Error("Both Langfuse keys are required");
        }
        await secretStore.set("langfuse-public-key", publicKey.trim());
        await secretStore.set("langfuse-secret-key", secretKey.trim());
        runnerSecretsDirty = true;
      },
    );
    ipcMain.handle("desktop:langfuse:clear", async (): Promise<void> => {
      await secretStore.delete("langfuse-public-key");
      await secretStore.delete("langfuse-secret-key");
      runnerSecretsDirty = true;
    });
    ipcMain.handle("desktop:ai:test", async (): Promise<string> => {
      const { config } = await configView();
      if (config.ai.provider === "mock")
        return "Mock provider is ready offline";
      const apiKey = await secretStore.get("ai-api-key");
      if (!config.ai.baseUrl || !apiKey) {
        throw new Error("Save base URL and API key before testing");
      }
      const response = await fetch(
        `${config.ai.baseUrl.replace(/\/$/, "")}/chat/completions`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: config.ai.model,
            messages: [
              {
                role: "user",
                content: 'Return only this JSON object: {"ok":true}',
              },
            ],
            response_format: { type: "json_object" },
            temperature: 0,
          }),
          signal: AbortSignal.timeout(20_000),
        },
      );
      if (!response.ok) {
        const detail = (await response.text()).replaceAll(apiKey, "[redacted]");
        throw new Error(
          `Provider returned ${response.status}: ${detail.slice(0, 500)}`,
        );
      }
      return "OpenAI-compatible provider connection succeeded";
    });
    ipcMain.handle(
      "desktop:target:test",
      async (_event, target: TargetConfig): Promise<string> => {
        if (!runnerConnection) throw new Error("Runner is not ready");
        const response = await fetch(
          `${runnerConnection.url}/api/targets/test`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${runnerConnection.token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(target),
          },
        );
        const body = (await response.json()) as {
          status?: number;
          error?: { message?: string };
        };
        if (!response.ok) {
          throw new Error(body.error?.message ?? "Target test failed");
        }
        return `Target responded with HTTP ${body.status}`;
      },
    );
    ipcMain.handle("desktop:config:export", async (): Promise<string> => {
      const filePath = path.join(dataRoot, "config-export.json");
      await writeJsonAtomic(filePath, (await configView()).config);
      return filePath;
    });
    ipcMain.handle("desktop:diagnostics:export", async (): Promise<string> => {
      return diagnosticsWriter.export({
        createdAt: new Date().toISOString(),
        version: app.getVersion(),
        services: manager.getDiagnostics(),
        config: (await configView()).config,
      });
    });
    ipcMain.handle("desktop:history:clear", async (): Promise<boolean> => {
      if (!mainWindow || !runnerConnection) return false;
      const choice = await dialog.showMessageBox(mainWindow, {
        type: "warning",
        title: "Очистить историю?",
        message:
          "Все запуски, отчёты и eval-результаты будут удалены без возможности восстановления.",
        buttons: ["Отмена", "Удалить историю"],
        defaultId: 0,
        cancelId: 0,
      });
      if (choice.response === 0) return false;
      const response = await fetch(
        `${runnerConnection.url}/api/maintenance/clear-history`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${runnerConnection.token}` },
        },
      );
      if (!response.ok) {
        const body = (await response.json()) as {
          error?: { message?: string };
        };
        throw new Error(body.error?.message ?? "Could not clear history");
      }
      return true;
    });
    return createWindow();
  });
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) void createWindow();
  });
  app.on("window-all-closed", () => app.quit());
  app.on("before-quit", (event) => {
    if (quitting) return;
    event.preventDefault();
    if (preparingQuit) return;
    preparingQuit = true;
    void (async () => {
      try {
        if (runnerConnection) {
          const response = await fetch(`${runnerConnection.url}/api/runs`, {
            headers: { Authorization: `Bearer ${runnerConnection.token}` },
          });
          if (response.ok) {
            const data = (await response.json()) as {
              runs: Array<{ status: string }>;
            };
            const active = data.runs.some((run) =>
              ["queued", "running"].includes(run.status),
            );
            if (active && mainWindow) {
              const choice = await dialog.showMessageBox(mainWindow, {
                type: "warning",
                title: "Активная проверка",
                message: "Проверка ещё выполняется. Завершить её и выйти?",
                buttons: ["Остаться", "Завершить и выйти"],
                defaultId: 0,
                cancelId: 0,
              });
              if (choice.response === 0) {
                preparingQuit = false;
                return;
              }
            }
          }
        }
        quitting = true;
        await manager.stop();
        app.quit();
      } catch {
        preparingQuit = false;
        quitting = true;
        await manager.stop();
        app.quit();
      }
    })();
  });
}
