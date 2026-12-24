import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createServer } from "vite";
import type { Report } from "@feqa/contracts";
import {
  aggregateMetrics,
  scoreScenario,
  type EvalCaseResult,
} from "@feqa/eval";
import { loadConfig } from "./config.js";
import { ScenarioCatalog, type GoldenScenario } from "./scenario-catalog.js";
import { startRunnerService } from "./server.js";

const root = path.resolve(import.meta.dirname, "../../..");
const demoRoot = path.join(root, "fixtures", "demo-app");
const outputDirectory = path.join(root, "artifacts", "evals");
const config = loadConfig();
const catalog = new ScenarioCatalog([
  config.goldenPath,
  ...config.additionalGoldenPaths,
]);
const control = catalog.all().slice(0, 10);

async function runScenario(
  baseUrl: string,
  golden: GoldenScenario,
  aiAnalysisEnabled: boolean,
): Promise<Report> {
  const response = await fetch(`${baseUrl}/api/runs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      spec: { ...golden.request.spec, aiAnalysisEnabled, model: "mock" },
    }),
  });
  if (!response.ok) throw new Error(await response.text());
  const { runId } = (await response.json()) as { runId: string };
  for (let attempt = 0; attempt < 600; attempt += 1) {
    const run = (await (
      await fetch(`${baseUrl}/api/runs/${runId}`)
    ).json()) as {
      status: string;
      report: Report | null;
    };
    if (run.status === "completed" && run.report) return run.report;
    if (run.status === "failed" || run.status === "cancelled") {
      throw new Error(`${golden.request.scenario.id}: ${run.status}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`${golden.request.scenario.id}: comparison polling timeout`);
}

function findingIdentity(report: Report) {
  return report.findings.map((finding) => ({
    title: finding.title,
    observation: finding.observation,
    defectId: finding.defectId,
    ruleId: finding.ruleId,
  }));
}

await mkdir(outputDirectory, { recursive: true });
const demo = await createServer({
  root: demoRoot,
  configFile: path.join(demoRoot, "vite.config.ts"),
  server: { host: "127.0.0.1", port: 5181, strictPort: false },
});
await demo.listen();
const address = demo.httpServer?.address();
if (!address || typeof address === "string")
  throw new Error("No comparison demo port");
const runner = await startRunnerService({
  ...config,
  port: 0,
  databasePath: ":memory:",
  artifactsDirectory: path.join(outputDirectory, "comparison-runs"),
  targets: [
    { id: "demo-inventory", baseUrl: `http://127.0.0.1:${address.port}` },
  ],
});

try {
  const variants = [];
  for (const variant of [
    { id: "deterministic_only", aiAnalysisEnabled: false },
    { id: "full_implemented_workflow", aiAnalysisEnabled: true },
  ]) {
    const reports: Report[] = [];
    const cases: EvalCaseResult[] = [];
    for (const golden of control) {
      const report = await runScenario(
        runner.baseUrl,
        golden,
        variant.aiAnalysisEnabled,
      );
      reports.push(report);
      cases.push(
        scoreScenario(
          {
            scenarioId: golden.request.scenario.id,
            category: golden.category,
            expectedDefectIds: golden.expected.defectIds,
          },
          report,
        ),
      );
      console.log(
        `comparison ${variant.id} ${cases.length}/10 ${golden.request.scenario.id}`,
      );
    }
    const analysisLatencies = reports
      .map((report) => report.analysis?.latencyMs)
      .filter((value): value is number => value !== undefined);
    variants.push({
      id: variant.id,
      aiAnalysisEnabled: variant.aiAnalysisEnabled,
      provider: "mock",
      metrics: aggregateMetrics(cases, []),
      modelCalls: reports.reduce(
        (sum, report) => sum + report.metrics.modelCalls,
        0,
      ),
      meanAnalysisLatencyMs: analysisLatencies.length
        ? analysisLatencies.reduce((sum, value) => sum + value, 0) /
          analysisLatencies.length
        : null,
      cases,
      reports,
    });
  }
  const baseline = variants[0]!;
  const full = variants[1]!;
  const identityMismatches = baseline.reports
    .filter(
      (report, index) =>
        JSON.stringify(findingIdentity(report)) !==
        JSON.stringify(findingIdentity(full.reports[index]!)),
    )
    .map((report) => report.scenario.id);
  const output = {
    schemaVersion: "1.0",
    createdAt: new Date().toISOString(),
    controlScenarios: control.length,
    variants: variants.map((variant) => ({
      id: variant.id,
      aiAnalysisEnabled: variant.aiAnalysisEnabled,
      provider: variant.provider,
      metrics: variant.metrics,
      modelCalls: variant.modelCalls,
      meanAnalysisLatencyMs: variant.meanAnalysisLatencyMs,
      cases: variant.cases,
    })),
    deterministicFindingIdentityMismatches: identityMismatches,
    limitations: [
      "Full workflow means deterministic checks plus mock AI summary and evidence verification",
      "No real LLM or agent exploration was used in this comparison",
      "Results apply only to seeded fixtures",
      "Mock AI cost is zero and does not estimate real provider cost",
    ],
    environment: {
      node: process.version,
      platform: process.platform,
      browser: "chromium",
    },
  };
  await writeFile(
    path.join(outputDirectory, "workflow-comparison.json"),
    JSON.stringify(output, null, 2),
    "utf8",
  );
  console.log(JSON.stringify(output, null, 2));
  if (identityMismatches.length > 0)
    throw new Error("AI changed deterministic finding identity");
} finally {
  await runner.close();
  await demo.close();
}
