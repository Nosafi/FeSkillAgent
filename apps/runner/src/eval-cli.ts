import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { createServer } from "vite";
import type { Report } from "@feqa/contracts";
import {
  aggregateMetrics,
  resultFingerprint,
  scoreScenario,
  type RepeatResult,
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

async function runScenario(
  baseUrl: string,
  golden: GoldenScenario,
): Promise<Report> {
  const response = await fetch(`${baseUrl}/api/runs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(golden.request),
  });
  if (!response.ok) throw new Error(await response.text());
  const { runId } = (await response.json()) as { runId: string };
  for (let attempt = 0; attempt < 600; attempt += 1) {
    const run = (await (
      await fetch(`${baseUrl}/api/runs/${runId}`)
    ).json()) as {
      status: string;
      report: Report | null;
      error?: { message: string };
    };
    if (run.status === "completed" && run.report) return run.report;
    if (run.status === "failed" || run.status === "cancelled") {
      throw new Error(
        `${golden.request.scenario.id}: ${run.error?.message ?? run.status}`,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`${golden.request.scenario.id}: eval polling timeout`);
}

await rm(path.join(outputDirectory, "runs"), { recursive: true, force: true });
await mkdir(outputDirectory, { recursive: true });
const demo = await createServer({
  root: demoRoot,
  configFile: path.join(demoRoot, "vite.config.ts"),
  server: { host: "127.0.0.1", port: 5180, strictPort: false },
});
await demo.listen();
const address = demo.httpServer?.address();
if (!address || typeof address === "string")
  throw new Error("No demo eval port");
const runner = await startRunnerService({
  ...config,
  port: 0,
  databasePath: ":memory:",
  artifactsDirectory: path.join(outputDirectory, "runs"),
  targets: [
    { id: "demo-inventory", baseUrl: `http://127.0.0.1:${address.port}` },
  ],
});

try {
  const startedAt = Date.now();
  const cases = [];
  const repeats: RepeatResult[] = [];
  const control = new Set(
    catalog
      .all()
      .slice(0, 10)
      .map((entry) => entry.request.scenario.id),
  );
  for (const golden of catalog.all()) {
    const scenarioId = golden.request.scenario.id;
    const firstReport = await runScenario(runner.baseUrl, golden);
    const result = scoreScenario(
      {
        scenarioId,
        category: golden.category,
        expectedDefectIds: golden.expected.defectIds,
      },
      firstReport,
    );
    cases.push(result);
    if (control.has(scenarioId)) {
      repeats.push({
        scenarioId,
        runId: firstReport.runId,
        fingerprint: resultFingerprint(result),
      });
      for (let repeat = 2; repeat <= 3; repeat += 1) {
        const repeatedReport = await runScenario(runner.baseUrl, golden);
        const repeatedResult = scoreScenario(
          {
            scenarioId,
            category: golden.category,
            expectedDefectIds: golden.expected.defectIds,
          },
          repeatedReport,
        );
        repeats.push({
          scenarioId,
          runId: repeatedReport.runId,
          fingerprint: resultFingerprint(repeatedResult),
        });
      }
    }
    console.log(`eval ${cases.length}/40 ${scenarioId}`);
  }
  const metrics = aggregateMetrics(cases, repeats);
  const output = {
    schemaVersion: "1.0",
    createdAt: new Date().toISOString(),
    totalScenarios: cases.length,
    totalRuns: cases.length + repeats.length - control.size,
    controlScenarios: control.size,
    controlRunsPerScenario: 3,
    wallDurationMs: Date.now() - startedAt,
    metrics,
    cases,
    repeats,
    environment: {
      node: process.version,
      platform: process.platform,
      browser: "chromium",
      ai: "disabled",
    },
  };
  await writeFile(
    path.join(outputDirectory, "latest.json"),
    JSON.stringify(output, null, 2),
    "utf8",
  );
  console.log(
    JSON.stringify(
      { output: path.join(outputDirectory, "latest.json"), metrics },
      null,
      2,
    ),
  );
  if (cases.length !== 40) throw new Error("Expected 40 golden scenarios");
  if (metrics.precision !== null && metrics.precision < 0.85) {
    throw new Error("Precision target missed");
  }
  if (metrics.recall !== null && metrics.recall < 0.75) {
    throw new Error("Recall target missed");
  }
  if (metrics.evidenceCoverage !== 1)
    throw new Error("Evidence coverage target missed");
  if (metrics.flakyRate !== 0) throw new Error("Flaky rate target missed");
} finally {
  await runner.close();
  await demo.close();
}
