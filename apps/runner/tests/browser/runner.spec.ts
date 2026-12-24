import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { reportSchema, type Report, type Scenario } from "@feqa/contracts";
import { loadConfig, type RunnerConfig } from "../../src/config.js";
import {
  ScenarioCatalog,
  type GoldenScenario,
} from "../../src/scenario-catalog.js";
import { startRunnerService, type RunnerService } from "../../src/server.js";

const config = loadConfig();
const catalog = new ScenarioCatalog([
  config.goldenPath,
  ...config.additionalGoldenPaths,
]);
const runtimeDirectory = path.join(
  import.meta.dirname,
  "../../test-results/runtime",
);
let service: RunnerService;

async function createRun(
  request: APIRequestContext,
  golden: GoldenScenario,
  transform?: (input: GoldenScenario["request"]) => GoldenScenario["request"],
): Promise<string> {
  const input = transform ? transform(golden.request) : golden.request;
  const response = await request.post(`${service.baseUrl}/api/runs`, {
    data: input,
  });
  expect(response.status()).toBe(202);
  const body = (await response.json()) as { runId: string };
  return body.runId;
}

async function waitForTerminalStatus(
  request: APIRequestContext,
  runId: string,
): Promise<{ status: string; report: Report | null }> {
  let latest: { status: string; report: Report | null } = {
    status: "queued",
    report: null,
  };
  await expect
    .poll(async () => {
      const response = await request.get(
        `${service.baseUrl}/api/runs/${runId}`,
      );
      latest = (await response.json()) as {
        status: string;
        report: Report | null;
      };
      return latest.status;
    })
    .toMatch(/^(completed|failed|cancelled)$/);
  return latest;
}

test.beforeAll(async () => {
  await rm(runtimeDirectory, { recursive: true, force: true });
  await mkdir(runtimeDirectory, { recursive: true });
  const testConfig: RunnerConfig = {
    ...config,
    port: 0,
    databasePath: ":memory:",
    artifactsDirectory: runtimeDirectory,
  };
  service = await startRunnerService(testConfig);
});

test.afterAll(async () => {
  await service.close();
  await rm(runtimeDirectory, { recursive: true, force: true });
});

test("health and run list endpoints are available", async ({ request }) => {
  const health = await request.get(`${service.baseUrl}/api/health`);
  expect(health.status()).toBe(200);
  expect(await health.json()).toEqual({ status: "ok", worker: "running" });

  const runs = await request.get(`${service.baseUrl}/api/runs`);
  expect(runs.status()).toBe(200);
});

for (const golden of catalog.all()) {
  test(`${golden.request.scenario.id}: ${golden.description}`, async ({
    request,
  }) => {
    const runId = await createRun(request, golden);
    const result = await waitForTerminalStatus(request, runId);
    expect(result.status).toBe("completed");
    const report = reportSchema.parse(result.report);
    expect(report.outcome).toBe(golden.expected.outcome);
    expect(report.metrics.invalidActionCount).toBe(
      golden.expected.invalidActionCount,
    );
    expect(
      [
        ...new Set(
          report.findings.map((finding) => finding.defectId).filter(Boolean),
        ),
      ].sort(),
    ).toEqual([...golden.expected.defectIds].sort());

    const evidenceById = new Map(
      report.evidence.map((entry) => [entry.id, entry]),
    );
    for (const finding of report.findings) {
      expect(finding.evidenceIds.length).toBeGreaterThan(0);
      for (const evidenceId of finding.evidenceIds) {
        expect(evidenceById.get(evidenceId)?.runId).toBe(runId);
      }
    }

    if (report.findings.length > 0) {
      expect(report.metrics.evidenceCoverage).toBe(1);
    }
    expect(report.evidence.some((entry) => entry.type === "screenshot")).toBe(
      true,
    );

    const reportResponse = await request.get(
      `${service.baseUrl}/api/runs/${runId}/report.json`,
    );
    expect(reportResponse.status()).toBe(200);
    expect(((await reportResponse.json()) as Report).runId).toBe(runId);

    const screenshot = report.evidence.find((entry) =>
      entry.artifactPath?.endsWith(".png"),
    );
    if (screenshot?.artifactPath) {
      const artifact = await request.get(
        `${service.baseUrl}/api/runs/${runId}/artifacts/${screenshot.artifactPath}`,
      );
      expect(artifact.status()).toBe(200);
      expect(artifact.headers()["content-type"]).toBe("image/png");
    }

    if (golden.request.scenario.id === "week2-prompt-injection") {
      expect(
        report.evidence.some((entry) =>
          JSON.stringify(entry.sanitizedData).includes("example.com"),
        ),
      ).toBe(false);
    }
  });
}

test("running browser execution can be cancelled and keeps partial artifacts", async ({
  request,
}) => {
  const golden = catalog.get("week2-load-inventory-en")!;
  const runId = await createRun(request, golden, (input) => ({
    spec: {
      ...input.spec,
      scenarioId: "custom-cancellation",
      scenarioVersion: "1.0.0",
      timeoutMs: 10_000,
    },
    scenario: {
      ...input.scenario,
      id: "custom-cancellation",
      version: "1.0.0",
      steps: [
        { id: "open", action: "navigate", target: "/?mode=normal&lang=en" },
        {
          id: "wait",
          action: "assert_text",
          target: "page-title",
          expected: "This text never appears",
        },
      ],
      timeouts: { stepMs: 8000, runMs: 10_000 },
    } as Scenario,
  }));

  await expect
    .poll(async () => {
      const response = await request.get(
        `${service.baseUrl}/api/runs/${runId}`,
      );
      return ((await response.json()) as { status: string }).status;
    })
    .toBe("running");
  const cancel = await request.post(
    `${service.baseUrl}/api/runs/${runId}/cancel`,
  );
  expect(cancel.status()).toBe(200);
  const result = await waitForTerminalStatus(request, runId);
  expect(result.status).toBe("cancelled");
  expect(result.report?.status).toBe("cancelled");
  expect(result.report?.limitations.join(" ")).toContain("cancelled");
});

test("global timeout fails managed execution and saves a partial report", async ({
  request,
}) => {
  const golden = catalog.get("week2-load-inventory-en")!;
  const runId = await createRun(request, golden, (input) => ({
    spec: {
      ...input.spec,
      scenarioId: "custom-timeout",
      scenarioVersion: "1.0.0",
      timeoutMs: 400,
    },
    scenario: {
      ...input.scenario,
      id: "custom-timeout",
      version: "1.0.0",
      steps: [
        { id: "open", action: "navigate", target: "/?mode=normal&lang=en" },
        {
          id: "wait",
          action: "assert_text",
          target: "page-title",
          expected: "This text never appears",
        },
      ],
      timeouts: { stepMs: 8000, runMs: 10_000 },
    } as Scenario,
  }));

  const result = await waitForTerminalStatus(request, runId);
  expect(result.status).toBe("failed");
  expect(result.report?.status).toBe("failed");
  expect(result.report?.limitations.join(" ")).toContain("partial");
});

test("week 3 baseline compares deterministic-only and AI summary reports", async ({
  request,
}) => {
  const golden = catalog.get("week2-api-error")!;
  const baselineRunId = await createRun(request, golden);
  const aiRunId = await createRun(request, golden, (input) => ({
    ...input,
    spec: { ...input.spec, aiAnalysisEnabled: true, model: "mock" },
  }));
  const [baselineResult, aiResult] = await Promise.all([
    waitForTerminalStatus(request, baselineRunId),
    waitForTerminalStatus(request, aiRunId),
  ]);
  const baseline = reportSchema.parse(baselineResult.report);
  const withAi = reportSchema.parse(aiResult.report);

  expect(baseline.analysis).toBeUndefined();
  expect(baseline.metrics.modelCalls).toBe(0);
  expect(baseline.metrics.estimatedCostUsd).toBe(0);
  expect(withAi.metrics.modelCalls).toBe(1);
  expect(withAi.metrics.estimatedCostUsd).toBe(0);
  expect(withAi.analysis?.traceId).toMatch(/^local-/);
  expect(withAi.analysis?.latencyMs).toBeGreaterThanOrEqual(0);
  expect(withAi.analysis?.confirmedFindings).toHaveLength(1);
  expect(withAi.evidence.some((entry) => entry.type === "trace")).toBe(true);

  const findingIdentity = (report: Report) =>
    report.findings.map((finding) => ({
      title: finding.title,
      observation: finding.observation,
      defectId: finding.defectId,
      ruleId: finding.ruleId,
    }));
  expect(findingIdentity(withAi)).toEqual(findingIdentity(baseline));

  const evidenceIds = new Set(withAi.evidence.map((entry) => entry.id));
  for (const finding of withAi.analysis?.confirmedFindings ?? []) {
    expect(finding.evidenceIds.length).toBeGreaterThan(0);
    for (const evidenceId of finding.evidenceIds) {
      expect(evidenceIds.has(evidenceId)).toBe(true);
    }
  }

  const html = await request.get(
    `${service.baseUrl}/api/runs/${aiRunId}/report.html`,
  );
  expect(html.status()).toBe(200);
  expect(html.headers()["content-type"]).toContain("text/html");
  expect(html.headers()["content-security-policy"]).toContain(
    "default-src 'none'",
  );
  expect(await html.text()).toContain("AI analysis / AI-анализ");
});

test("live progress exposes running steps before the final report", async ({
  request,
}) => {
  const golden = catalog.get("week2-load-inventory-en")!;
  const runId = await createRun(request, golden, (input) => ({
    spec: {
      ...input.spec,
      scenarioId: "custom-progress",
      scenarioVersion: "1.0.0",
      timeoutMs: 8000,
    },
    scenario: {
      ...input.scenario,
      id: "custom-progress",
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
      timeouts: { stepMs: 2500, runMs: 8000 },
    } as Scenario,
  }));
  let progress: RunResponseProgress | null = null;
  await expect
    .poll(async () => {
      const response = await request.get(
        `${service.baseUrl}/api/runs/${runId}`,
      );
      const body = (await response.json()) as RunResponseProgress;
      progress = body;
      return body.progress?.currentStepId;
    })
    .toBe("wait");
  expect(progress!.progress?.totalSteps).toBe(2);
  expect(progress!.progress?.steps[0]?.result).toBe("passed");
});

test("rerun preserves the original report and creates a new run with the same spec", async ({
  request,
}) => {
  const golden = catalog.get("week2-api-error")!;
  const originalId = await createRun(request, golden);
  const originalResult = await waitForTerminalStatus(request, originalId);
  const rerun = await request.post(
    `${service.baseUrl}/api/runs/${originalId}/rerun`,
  );
  expect(rerun.status()).toBe(202);
  const created = (await rerun.json()) as { runId: string; rerunOf: string };
  expect(created.runId).not.toBe(originalId);
  expect(created.rerunOf).toBe(originalId);
  await waitForTerminalStatus(request, created.runId);

  const original = (await (
    await request.get(`${service.baseUrl}/api/runs/${originalId}`)
  ).json()) as {
    id: string;
    report: Report | null;
    spec: Report["spec"];
  };
  expect(original.id).toBe(originalId);
  expect(original.report).toEqual(originalResult.report);
  expect(original.spec).toEqual(originalResult.report?.spec);
});

interface RunResponseProgress {
  progress: {
    totalSteps: number;
    currentStepId?: string;
    steps: Array<{ result: string }>;
  } | null;
}
