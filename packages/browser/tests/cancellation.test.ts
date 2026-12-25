import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { runSpecSchema, scenarioSchema } from "@feqa/contracts";
import { describe, expect, it, vi } from "vitest";

const { launch } = vi.hoisted(() => ({ launch: vi.fn() }));
vi.mock("playwright", async (importOriginal) => {
  const actual = await importOriginal<typeof import("playwright")>();
  return {
    ...actual,
    chromium: { ...actual.chromium, launch },
  };
});

import {
  RunCancelledError,
  runBrowserScenario,
} from "../src/playwright-runner.js";

describe("browser startup cancellation", () => {
  it("finishes a cancelled run when Chromium launch does not resolve", async () => {
    launch.mockReturnValue(new Promise(() => undefined));
    const runDirectory = await mkdtemp(path.join(tmpdir(), "feqa-cancel-"));
    const controller = new AbortController();
    const scenario = scenarioSchema.parse({
      schemaVersion: "1.0",
      id: "startup-cancellation",
      version: "1.0.0",
      targetId: "demo-inventory",
      preconditions: [],
      allowedNavigations: ["/"],
      allowedActions: ["navigate"],
      forbiddenActions: [],
      steps: [{ id: "open", action: "navigate", target: "/" }],
      fixtures: {},
      timeouts: { stepMs: 1000, runMs: 30_000 },
      tags: ["test"],
    });
    try {
      const running = runBrowserScenario({
        runId: "startup-cancellation-run",
        spec: runSpecSchema.parse({
          schemaVersion: "1.0",
          targetId: "demo-inventory",
          scenarioId: scenario.id,
          scenarioVersion: scenario.version,
          browser: "chromium",
          viewport: { width: 1280, height: 900 },
          checks: ["functional"],
          aiAnalysisEnabled: false,
          model: "mock",
          maxSteps: 1,
          timeoutMs: 30_000,
          seed: 42,
        }),
        scenario,
        target: {
          id: "demo-inventory",
          baseUrl: "http://127.0.0.1:5173",
          allowPrivateNetwork: true,
        },
        runDirectory,
        signal: controller.signal,
      });
      await vi.waitFor(() => expect(launch).toHaveBeenCalledOnce());
      controller.abort(new RunCancelledError());
      const report = await running;
      expect(report.status).toBe("cancelled");
      expect(report.limitations).toContain(
        "Run was cancelled; results are partial",
      );
    } finally {
      await rm(runDirectory, { recursive: true, force: true });
    }
  });
});
