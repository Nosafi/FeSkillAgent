import { describe, expect, it } from "vitest";
import type { Report } from "@feqa/contracts";
import { aggregateMetrics, resultFingerprint } from "../src/metrics.js";
import { scoreScenario, type EvalCaseResult } from "../src/scorer.js";

function report(findings: Report["findings"]): Report {
  return {
    schemaVersion: "1.0",
    runId: "run-eval",
    status: "completed",
    outcome: findings.length ? "failed" : "passed",
    spec: {
      schemaVersion: "1.0",
      targetId: "demo",
      scenarioId: "case",
      scenarioVersion: "1",
      browser: "chromium",
      viewport: { width: 1280, height: 900 },
      checks: ["functional"],
      aiAnalysisEnabled: false,
      model: "mock",
      maxSteps: 5,
      timeoutMs: 1000,
      seed: 1,
    },
    scenario: { id: "case", version: "1" },
    startedAt: "2026-12-24T00:00:00.000Z",
    finishedAt: "2026-12-24T00:00:01.000Z",
    steps: [],
    evidence: [
      {
        id: "ev-1",
        runId: "run-eval",
        type: "assertion",
        observedAt: "2026-12-24T00:00:00.500Z",
        summary: "Fact",
        sanitizedData: {},
      },
    ],
    findings,
    metrics: { durationMs: 1000, modelCalls: 0, invalidActionCount: 0 },
    environment: {},
    limitations: [],
  };
}

const finding: Report["findings"][number] = {
  id: "finding-1",
  title: "Defect",
  severity: "medium",
  status: "confirmed",
  evidenceIds: ["ev-1"],
  observation: "Observed",
  recommendedNextChecks: [],
  defectId: "known-defect",
};

describe("eval scorer", () => {
  it("scores matching seeded defects and evidence coverage", () => {
    const result = scoreScenario(
      {
        scenarioId: "case",
        category: "test",
        expectedDefectIds: ["known-defect"],
      },
      report([finding]),
    );
    expect(result.truePositives).toBe(1);
    expect(result.falsePositives).toBe(0);
    expect(result.evidenceCoverage).toBe(1);
    expect(aggregateMetrics([result], []).precision).toBe(1);
    expect(aggregateMetrics([result], []).recall).toBe(1);
  });

  it("uses N/A for zero denominators", () => {
    const result = scoreScenario(
      { scenarioId: "happy", category: "test", expectedDefectIds: [] },
      report([]),
    );
    const metrics = aggregateMetrics([result], []);
    expect(metrics.precision).toBeNull();
    expect(metrics.recall).toBeNull();
    expect(metrics.evidenceCoverage).toBeNull();
    expect(metrics.flakyRate).toBeNull();
  });

  it("calculates flaky rate from repeated result fingerprints", () => {
    const result: EvalCaseResult = {
      scenarioId: "case",
      category: "test",
      expectedDefectIds: [],
      runId: "run-1",
      actualDefectIds: [],
      outcome: "passed",
      truePositives: 0,
      falsePositives: 0,
      falseNegatives: 0,
      evidenceCoverage: null,
      durationMs: 100,
    };
    const fingerprint = resultFingerprint(result);
    const metrics = aggregateMetrics(
      [result],
      [
        { scenarioId: "case", runId: "run-1", fingerprint },
        { scenarioId: "case", runId: "run-2", fingerprint },
        { scenarioId: "case", runId: "run-3", fingerprint: "different" },
      ],
    );
    expect(metrics.flakyRate).toBe(0.5);
  });
});
