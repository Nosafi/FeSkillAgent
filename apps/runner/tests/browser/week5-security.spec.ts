import { rm } from "node:fs/promises";
import path from "node:path";
import { expect, test } from "@playwright/test";
import type { Scenario } from "@feqa/contracts";
import { loadConfig } from "../../src/config.js";
import { ScenarioCatalog } from "../../src/scenario-catalog.js";
import { startRunnerService } from "../../src/server.js";

const config = loadConfig();
const catalog = new ScenarioCatalog([
  config.goldenPath,
  ...config.additionalGoldenPaths,
]);
const runtimeDirectory = path.join(
  import.meta.dirname,
  "../../test-results/week5-security",
);

test("public demo rejects custom scenarios and paid AI and enforces rate limits", async ({
  request,
}) => {
  await rm(runtimeDirectory, { recursive: true, force: true });
  const service = await startRunnerService({
    ...config,
    port: 0,
    databasePath: ":memory:",
    artifactsDirectory: runtimeDirectory,
    publicDemo: true,
    allowCustomScenarios: false,
    allowPaidAi: false,
    rateLimitMaxRuns: 1,
  });
  try {
    const golden = catalog.get("week2-load-inventory-en")!;
    const custom = await request.post(`${service.baseUrl}/api/runs`, {
      data: golden.request,
    });
    expect(custom.status()).toBe(403);
    expect((await custom.json()).error.code).toBe("CUSTOM_SCENARIOS_DISABLED");

    const paidAi = await request.post(`${service.baseUrl}/api/runs`, {
      data: { spec: { ...golden.request.spec, aiAnalysisEnabled: true } },
    });
    expect(paidAi.status()).toBe(403);
    expect((await paidAi.json()).error.code).toBe("PAID_AI_DISABLED");

    const accepted = await request.post(`${service.baseUrl}/api/runs`, {
      data: { spec: golden.request.spec },
    });
    expect(accepted.status()).toBe(202);
    const limited = await request.post(`${service.baseUrl}/api/runs`, {
      data: { spec: golden.request.spec },
    });
    expect(limited.status()).toBe(429);
    expect((await limited.json()).error.code).toBe("RATE_LIMIT_EXCEEDED");
  } finally {
    await service.close();
    await rm(runtimeDirectory, { recursive: true, force: true });
  }
});

test("global AI budget includes reserved cost of a running custom scenario", async ({
  request,
}) => {
  await rm(runtimeDirectory, { recursive: true, force: true });
  const service = await startRunnerService({
    ...config,
    port: 0,
    databasePath: ":memory:",
    artifactsDirectory: runtimeDirectory,
    publicDemo: false,
    allowCustomScenarios: true,
    rateLimitMaxRuns: 100,
    aiMaxCostUsd: 0.05,
    aiGlobalBudgetUsd: 0.05,
  });
  try {
    const golden = catalog.get("week2-load-inventory-en")!;
    const scenario = {
      ...golden.request.scenario,
      id: "custom-budget",
      version: "1.0.0",
      steps: [
        { id: "open", action: "navigate", target: "/?mode=normal&lang=en" },
        {
          id: "wait",
          action: "assert_text",
          target: "page-title",
          expected: "Never visible",
        },
      ],
      timeouts: { stepMs: 8000, runMs: 10000 },
    } as Scenario;
    const input = {
      spec: {
        ...golden.request.spec,
        scenarioId: scenario.id,
        scenarioVersion: scenario.version,
        aiAnalysisEnabled: true,
        timeoutMs: 10000,
      },
      scenario,
    };
    const first = await request.post(`${service.baseUrl}/api/runs`, {
      data: input,
    });
    expect(first.status()).toBe(202);
    const second = await request.post(`${service.baseUrl}/api/runs`, {
      data: input,
    });
    expect(second.status()).toBe(429);
    expect((await second.json()).error.code).toBe("AI_BUDGET_EXCEEDED");
  } finally {
    await service.close();
    await rm(runtimeDirectory, { recursive: true, force: true });
  }
});
