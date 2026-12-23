import type { RunSpec } from "@feqa/contracts";

export const inventoryReconnectScenario = {
  id: "inventory-reconnect",
  version: "1.0.0",
  runSpec: {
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
  } satisfies RunSpec,
  steps: [
    "open-inventory",
    "select-ember-blade",
    "equip-item",
    "simulate-reconnect",
    "verify-equipped-state",
  ],
} as const;
