import { describe, expect, it } from "vitest";
import { evidenceSchema } from "../src/evidence.js";
import { runSpecSchema, type RunSpec } from "../src/run-spec.js";
import { scenarioSchema } from "../src/scenario.js";

const validRunSpec: RunSpec = {
  schemaVersion: "1.0",
  targetId: "demo-inventory",
  scenarioId: "inventory-reconnect",
  scenarioVersion: "1.0.0",
  browser: "chromium",
  viewport: { width: 1440, height: 900 },
  checks: ["functional", "console", "network"],
  aiAnalysisEnabled: false,
  model: "mock",
  maxSteps: 12,
  timeoutMs: 30_000,
  seed: 42,
};

describe("runSpecSchema", () => {
  it("accepts a valid offline run", () => {
    expect(runSpecSchema.parse(validRunSpec)).toEqual(validRunSpec);
  });

  it("rejects duplicate checks and invalid limits", () => {
    const result = runSpecSchema.safeParse({
      ...validRunSpec,
      checks: ["network", "network"],
      maxSteps: 0,
    });

    expect(result.success).toBe(false);
  });

  it("rejects unknown configuration fields", () => {
    const result = runSpecSchema.safeParse({
      ...validRunSpec,
      arbitraryScript: "process.exit(0)",
    });

    expect(result.success).toBe(false);
  });
});

describe("scenario schema compatibility", () => {
  it("accepts typed selectors in schema 1.1", () => {
    const scenario = scenarioSchema.parse({
      schemaVersion: "1.1",
      id: "external-role-check",
      version: "1.0.0",
      targetId: "external-test",
      preconditions: [],
      allowedNavigations: ["/"],
      allowedActions: ["click", "assert_visible"],
      forbiddenActions: [],
      steps: [
        {
          id: "submit",
          action: "click",
          target: "Submit order",
          selector: { kind: "role", role: "button", name: "Submit order" },
        },
      ],
      fixtures: {},
      timeouts: { stepMs: 4000, runMs: 15000 },
      tags: ["external"],
    });
    expect(scenario.schemaVersion).toBe("1.1");
  });
});

describe("evidenceSchema", () => {
  it("accepts sanitized evidence linked to a run and step", () => {
    const evidence = evidenceSchema.parse({
      id: "ev-network-001",
      runId: "run-001",
      stepId: "load-inventory",
      type: "network",
      observedAt: "2026-12-23T12:00:00.000Z",
      summary: "Inventory sync returned 503",
      sanitizedData: { status: 503, authorization: "[redacted]" },
    });

    expect(evidence.runId).toBe("run-001");
  });

  it("rejects evidence without a valid timestamp", () => {
    const result = evidenceSchema.safeParse({
      id: "ev-console-001",
      runId: "run-001",
      type: "console",
      observedAt: "yesterday",
      summary: "Console error",
      sanitizedData: {},
    });

    expect(result.success).toBe(false);
  });
});
