import type { EvalCaseResult } from "./scorer.js";

export interface RepeatResult {
  scenarioId: string;
  runId: string;
  fingerprint: string;
}

export interface AggregateMetrics {
  truePositives: number;
  falsePositives: number;
  falseNegatives: number;
  precision: number | null;
  recall: number | null;
  evidenceCoverage: number | null;
  flakyRate: number | null;
  p50DurationMs: number | null;
  p95DurationMs: number | null;
  estimatedCostUsd: number;
}

function ratio(numerator: number, denominator: number): number | null {
  return denominator === 0 ? null : numerator / denominator;
}

function percentile(values: number[], percentileValue: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(
    sorted.length - 1,
    Math.ceil(percentileValue * sorted.length) - 1,
  );
  return sorted[index]!;
}

export function resultFingerprint(result: EvalCaseResult): string {
  return JSON.stringify({
    outcome: result.outcome,
    defectIds: [...result.actualDefectIds].sort(),
  });
}

export function aggregateMetrics(
  cases: EvalCaseResult[],
  repeats: RepeatResult[],
): AggregateMetrics {
  const truePositives = cases.reduce(
    (sum, item) => sum + item.truePositives,
    0,
  );
  const falsePositives = cases.reduce(
    (sum, item) => sum + item.falsePositives,
    0,
  );
  const falseNegatives = cases.reduce(
    (sum, item) => sum + item.falseNegatives,
    0,
  );
  const coverageValues = cases
    .map((item) => item.evidenceCoverage)
    .filter((value): value is number => value !== null);
  const groups = new Map<string, RepeatResult[]>();
  for (const result of repeats) {
    const group = groups.get(result.scenarioId) ?? [];
    group.push(result);
    groups.set(result.scenarioId, group);
  }
  let comparisons = 0;
  let mismatches = 0;
  for (const group of groups.values()) {
    const baseline = group[0];
    if (!baseline) continue;
    for (const result of group.slice(1)) {
      comparisons += 1;
      if (result.fingerprint !== baseline.fingerprint) mismatches += 1;
    }
  }
  return {
    truePositives,
    falsePositives,
    falseNegatives,
    precision: ratio(truePositives, truePositives + falsePositives),
    recall: ratio(truePositives, truePositives + falseNegatives),
    evidenceCoverage:
      coverageValues.length === 0
        ? null
        : coverageValues.reduce((sum, value) => sum + value, 0) /
          coverageValues.length,
    flakyRate: ratio(mismatches, comparisons),
    p50DurationMs: percentile(
      cases.map((item) => item.durationMs),
      0.5,
    ),
    p95DurationMs: percentile(
      cases.map((item) => item.durationMs),
      0.95,
    ),
    estimatedCostUsd: 0,
  };
}
