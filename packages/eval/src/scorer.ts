import type { Report } from "@feqa/contracts";

export interface ScenarioExpectation {
  scenarioId: string;
  category: string;
  expectedDefectIds: string[];
}

export interface EvalCaseResult extends ScenarioExpectation {
  runId: string;
  actualDefectIds: string[];
  outcome: Report["outcome"];
  truePositives: number;
  falsePositives: number;
  falseNegatives: number;
  evidenceCoverage: number | null;
  durationMs: number;
}

export function evidenceCoverage(report: Report): number | null {
  const findings = [
    ...report.findings,
    ...(report.analysis?.confirmedFindings ?? []),
  ].filter((finding) => finding.status === "confirmed");
  if (findings.length === 0) return null;
  const evidence = new Map(
    report.evidence
      .filter((entry) => entry.runId === report.runId)
      .map((entry) => [entry.id, entry]),
  );
  const valid = findings.filter(
    (finding) =>
      finding.evidenceIds.length > 0 &&
      finding.evidenceIds.every((id) => evidence.has(id)),
  ).length;
  return valid / findings.length;
}

export function scoreScenario(
  expectation: ScenarioExpectation,
  report: Report,
): EvalCaseResult {
  const expected = new Set(expectation.expectedDefectIds);
  const actual = new Set(
    report.findings
      .map((finding) => finding.defectId)
      .filter((id): id is string => typeof id === "string"),
  );
  const truePositives = [...expected].filter((id) => actual.has(id)).length;
  const falseNegatives = [...expected].filter((id) => !actual.has(id)).length;
  const unlabelledFindings = report.findings.filter(
    (finding) => !finding.defectId,
  ).length;
  const falsePositives =
    [...actual].filter((id) => !expected.has(id)).length + unlabelledFindings;
  return {
    ...expectation,
    runId: report.runId,
    actualDefectIds: [...actual].sort(),
    outcome: report.outcome,
    truePositives,
    falsePositives,
    falseNegatives,
    evidenceCoverage: evidenceCoverage(report),
    durationMs: report.metrics.durationMs,
  };
}
