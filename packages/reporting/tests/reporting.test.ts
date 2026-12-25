import { describe, expect, it } from "vitest";
import type { Report } from "@feqa/contracts";
import { renderHtmlReport } from "../src/html-reporter.js";
import { serializeJsonReport } from "../src/json-reporter.js";

const report: Report = {
  schemaVersion: "1.0",
  runId: "run-report-1",
  status: "completed",
  outcome: "failed",
  spec: {
    schemaVersion: "1.0",
    targetId: "demo-inventory",
    scenarioId: "api-error",
    scenarioVersion: "1.0.0",
    browser: "chromium",
    viewport: { width: 1280, height: 900 },
    checks: ["functional"],
    aiAnalysisEnabled: true,
    model: "mock",
    maxSteps: 5,
    timeoutMs: 10_000,
    seed: 42,
  },
  scenario: { id: "api-error", version: "1.0.0" },
  startedAt: "2026-12-23T12:00:00.000Z",
  finishedAt: "2026-12-23T12:00:01.000Z",
  steps: [],
  evidence: [
    {
      id: "ev-1",
      runId: "run-report-1",
      type: "network",
      observedAt: "2026-12-23T12:00:00.500Z",
      summary: "<script>alert(1)</script>",
      artifactPath: "screenshots/evidence.png",
      sanitizedData: { status: 503 },
    },
  ],
  findings: [
    {
      id: "finding-det-1",
      title: "Request failed",
      severity: "high",
      status: "confirmed",
      evidenceIds: ["ev-1"],
      observation: "Inventory returned HTTP 503",
      recommendedNextChecks: [],
    },
  ],
  analysis: {
    summary: "AI summary",
    confirmedFindings: [],
    unverifiedHypotheses: [
      {
        statement: "Possible service outage",
        evidenceIds: [],
        confidence: 0.4,
      },
    ],
    recommendedNextChecks: [],
    confidence: 0.4,
    limitations: ["Mock only"],
    provider: "mock",
    model: "mock",
    promptVersion: "analysis-v1.0.0",
    traceId: "local-trace",
    latencyMs: 2,
    inputTokens: 0,
    outputTokens: 0,
    estimatedCostUsd: 0,
  },
  metrics: {
    durationMs: 1000,
    modelCalls: 1,
    inputTokens: 0,
    outputTokens: 0,
    estimatedCostUsd: 0,
    invalidActionCount: 0,
  },
  environment: {},
  limitations: ["Deterministic limitations"],
};

describe("reporting", () => {
  it("renders evidence-linked AI analysis separately from hypotheses", () => {
    const html = renderHtmlReport(report);
    expect(html).toContain("Unverified hypothesis");
    expect(html).toContain("Trace ID: local-trace");
    expect(html).toContain(
      "/api/runs/run-report-1/artifacts/screenshots/evidence.png",
    );
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");

    const prefixedHtml = renderHtmlReport({
      ...report,
      scenario: { ...report.scenario, id: "week2-api-error" },
    });
    expect(prefixedHtml).toContain("api-error@1.0.0");
    expect(prefixedHtml).not.toContain("week2-api-error");
  });

  it("serializes a schema-validated JSON report", () => {
    const serialized = serializeJsonReport(report);
    expect((JSON.parse(serialized) as Report).analysis?.traceId).toBe(
      "local-trace",
    );
  });
});
