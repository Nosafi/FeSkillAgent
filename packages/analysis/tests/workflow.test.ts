import { describe, expect, it } from "vitest";
import type { Report } from "@feqa/contracts";
import { MockAnalysisModel } from "../src/model.js";
import { LocalAnalysisTracer } from "../src/tracing.js";
import { AnalysisService } from "../src/workflow.js";

const report: Report = {
  schemaVersion: "1.0",
  runId: "run-analysis-1",
  status: "completed",
  outcome: "failed",
  spec: {
    schemaVersion: "1.0",
    targetId: "demo-inventory",
    scenarioId: "api-error",
    scenarioVersion: "1.0.0",
    browser: "chromium",
    viewport: { width: 1280, height: 900 },
    checks: ["functional", "network"],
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
      runId: "run-analysis-1",
      type: "network",
      observedAt: "2026-12-23T12:00:00.500Z",
      summary: "HTTP 503",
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
  metrics: { durationMs: 1000, modelCalls: 0, invalidActionCount: 0 },
  environment: { browser: "chromium" },
  limitations: [],
};

describe("AnalysisService", () => {
  it("runs Mastra analysis and records cost, tokens, and latency in a trace", async () => {
    const tracer = new LocalAnalysisTracer();
    const service = new AnalysisService({
      model: new MockAnalysisModel(),
      tracer,
      provider: "mock",
    });
    const analysis = await service.analyze(report);

    expect(analysis.confirmedFindings).toHaveLength(1);
    expect(analysis.estimatedCostUsd).toBe(0);
    expect(analysis.inputTokens).toBe(0);
    expect(analysis.outputTokens).toBe(0);
    expect(analysis.latencyMs).toBeGreaterThanOrEqual(0);
    const traces = tracer.getRecords();
    expect(traces).toHaveLength(1);
    expect(traces[0]?.generations[0]?.estimatedCostUsd).toBe(0);
    expect(traces[0]?.generations[0]?.latencyMs).toBeGreaterThanOrEqual(0);
    expect(traces[0]?.generations[0]?.inputTokens).toBe(0);
  });

  it("does not confirm a mock finding with invented evidence", async () => {
    const service = new AnalysisService({
      model: new MockAnalysisModel("invalid-evidence"),
      tracer: new LocalAnalysisTracer(),
      provider: "mock",
    });
    const analysis = await service.analyze(report);

    expect(analysis.confirmedFindings).toHaveLength(0);
    expect(analysis.unverifiedHypotheses).toHaveLength(1);
    expect(analysis.limitations.join(" ")).toContain(
      "evidence verification failed",
    );
  });

  it("keeps deterministic results available when the model fails", async () => {
    const service = new AnalysisService({
      model: new MockAnalysisModel("failure"),
      tracer: new LocalAnalysisTracer(),
      provider: "mock",
    });
    const analysis = await service.analyze(report);

    expect(analysis.summary).toContain("AI analysis failed");
    expect(analysis.confirmedFindings).toHaveLength(0);
    expect(analysis.limitations.join(" ")).toContain(
      "Seeded mock model failure",
    );
  });
});
