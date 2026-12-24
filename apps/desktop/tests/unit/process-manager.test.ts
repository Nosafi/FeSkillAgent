import path from "node:path";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { afterEach, describe, expect, it } from "vitest";
import { allocatePort } from "../../src/ports.js";
import { ProcessManager } from "../../src/process-manager.js";

const managers: ProcessManager[] = [];
afterEach(async () => {
  await Promise.all(managers.splice(0).map((manager) => manager.stop()));
});

describe("ProcessManager", () => {
  it("starts, reports, and stops a managed service", async () => {
    const manager = new ProcessManager();
    managers.push(manager);
    const port = await allocatePort();
    const healthUrl = `http://127.0.0.1:${port}/health`;
    await manager.start([
      {
        name: "fixture",
        entry: path.resolve("tests/fixtures/http-server.mjs"),
        env: { PORT: String(port) },
        healthUrl,
      },
    ]);
    expect((await fetch(healthUrl)).status).toBe(200);
    expect(manager.getDiagnostics()).toMatchObject([
      { name: "fixture", running: true },
    ]);
    await manager.restart("fixture", { RESTARTED: "true" });
    expect((await fetch(healthUrl)).status).toBe(200);
    expect(manager.getDiagnostics()).toMatchObject([
      { name: "fixture", running: true },
    ]);
    await manager.stop();
    expect(manager.getDiagnostics()).toEqual([]);
    await expect(fetch(healthUrl)).rejects.toThrow();
  });

  it("restarts a crashed service once", async () => {
    const manager = new ProcessManager();
    managers.push(manager);
    const directory = await mkdtemp(path.join(tmpdir(), "feqa-process-"));
    const port = await allocatePort();
    const healthUrl = `http://127.0.0.1:${port}/health`;
    await manager.start([
      {
        name: "fixture",
        entry: path.resolve("tests/fixtures/http-server.mjs"),
        env: {
          PORT: String(port),
          CRASH_MARKER: path.join(directory, "crash.marker"),
        },
        healthUrl,
      },
    ]);
    await new Promise((resolve) => setTimeout(resolve, 700));
    expect((await fetch(healthUrl)).status).toBe(200);
    expect(manager.getDiagnostics()[0]?.recentLog.join("\n")).toContain(
      "attempting one restart",
    );
  });

  it("stops services when health checks time out", async () => {
    const manager = new ProcessManager();
    managers.push(manager);
    const port = await allocatePort();
    await expect(
      manager.start([
        {
          name: "fixture",
          entry: path.resolve("tests/fixtures/http-server.mjs"),
          env: { PORT: String(port) },
          healthUrl: `http://127.0.0.1:${port}/wrong-path`,
          healthTimeoutMs: 150,
        },
      ]),
    ).rejects.toThrow("did not become healthy");
    expect(manager.getDiagnostics()).toEqual([]);
  });
});
