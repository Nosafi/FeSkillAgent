import { describe, expect, it } from "vitest";
import type { AiAnalysisResult, Evidence, Finding } from "@feqa/contracts";
import { verifyAiAnalysis } from "../src/evidence-verifier.js";

const evidence: Evidence[] = [
  {
    id: "ev-1",
    runId: "run-1",
    type: "network",
    observedAt: "2026-12-23T12:00:00.000Z",
    summary: "HTTP 503",
    sanitizedData: { status: 503 },
  },
  {
    id: "ev-cross-run",
    runId: "run-2",
    type: "console",
    observedAt: "2026-12-23T12:00:00.000Z",
    summary: "Other run",
    sanitizedData: {},
  },
];

const deterministic: Finding[] = [
  {
    id: "finding-det-1",
    title: "Inventory request failed",
    severity: "high",
    status: "confirmed",
    evidenceIds: ["ev-1"],
    observation: "Inventory returned 503",
    recommendedNextChecks: [],
    defectId: "api.inventory.unavailable",
  },
];

function draft(
  evidenceIds: string[],
  sourceFindingId = "finding-det-1",
): AiAnalysisResult {
  return {
    summary: "Inventory is unavailable",
    confirmedFindings: [
      {
        sourceFindingId,
        title: "Inventory API failure",
        severity: "critical",
        evidenceIds,
        observation: "The inventory request returned HTTP 503",
        hypothesis: "The inventory service may be unavailable",
        recommendedNextChecks: ["Inspect service health"],
        confidence: 0.8,
      },
    ],
    unverifiedHypotheses: [],
    recommendedNextChecks: ["Inspect service health"],
    confidence: 0.8,
    limitations: [],
  };
}

describe("verifyAiAnalysis", () => {
  it("confirms only findings anchored to deterministic evidence", () => {
    const result = verifyAiAnalysis(
      "run-1",
      draft(["ev-1"]),
      evidence,
      deterministic,
    );
    expect(result.confirmedFindings).toHaveLength(1);
    expect(result.confirmedFindings[0]?.severity).toBe("high");
    expect(result.confirmedFindings[0]?.defectId).toBe(
      "api.inventory.unavailable",
    );
    expect(result.rejectedFindingCount).toBe(0);
  });

  for (const evidenceIds of [
    ["missing-evidence"],
    ["ev-cross-run"],
    [],
  ] as string[][]) {
    it(`demotes findings with invalid evidence ${JSON.stringify(evidenceIds)}`, () => {
      const result = verifyAiAnalysis(
        "run-1",
        draft(evidenceIds),
        evidence,
        deterministic,
      );
      expect(result.confirmedFindings).toHaveLength(0);
      expect(result.unverifiedHypotheses).toHaveLength(1);
      expect(result.rejectedFindingCount).toBe(1);
    });
  }

  it("demotes findings without a valid deterministic source", () => {
    const result = verifyAiAnalysis(
      "run-1",
      draft(["ev-1"], "invented-source"),
      evidence,
      deterministic,
    );
    expect(result.confirmedFindings).toHaveLength(0);
    expect(result.unverifiedHypotheses[0]?.reason).toContain("sourceFindingId");
  });
});
