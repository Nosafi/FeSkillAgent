import type {
  AiAnalysisResult,
  Evidence,
  Finding,
  UnverifiedHypothesis,
  VerifiedAnalysis,
} from "@feqa/contracts";

export type VerifiedAnalysisBody = Omit<
  VerifiedAnalysis,
  | "provider"
  | "model"
  | "promptVersion"
  | "traceId"
  | "traceUrl"
  | "latencyMs"
  | "inputTokens"
  | "outputTokens"
  | "estimatedCostUsd"
>;

export function verifyAiAnalysis(
  runId: string,
  draft: AiAnalysisResult,
  evidence: Evidence[],
  deterministicFindings: Finding[],
): VerifiedAnalysisBody & { rejectedFindingCount: number } {
  const evidenceById = new Map(
    evidence
      .filter((entry) => entry.runId === runId)
      .map((entry) => [entry.id, entry]),
  );
  const sourceById = new Map(
    deterministicFindings.map((finding) => [finding.id, finding]),
  );
  const confirmedFindings: Finding[] = [];
  const rejected: UnverifiedHypothesis[] = [];

  for (const candidate of draft.confirmedFindings) {
    const reasons: string[] = [];
    const source = candidate.sourceFindingId
      ? sourceById.get(candidate.sourceFindingId)
      : undefined;
    if (!source)
      reasons.push("A valid deterministic sourceFindingId is required");

    const uniqueEvidenceIds = [...new Set(candidate.evidenceIds)];
    if (uniqueEvidenceIds.length === 0)
      reasons.push("At least one evidence ID is required");
    const invalidIds = uniqueEvidenceIds.filter((id) => !evidenceById.has(id));
    if (invalidIds.length > 0)
      reasons.push(
        `Unknown or cross-run evidence IDs: ${invalidIds.join(", ")}`,
      );
    if (source) {
      const allowedIds = new Set(source.evidenceIds);
      const unrelatedIds = uniqueEvidenceIds.filter(
        (id) => !allowedIds.has(id),
      );
      if (unrelatedIds.length > 0) {
        reasons.push(
          `Evidence is not linked to the deterministic source: ${unrelatedIds.join(", ")}`,
        );
      }
    }

    if (reasons.length > 0) {
      rejected.push({
        statement: candidate.hypothesis ?? candidate.observation,
        reason: reasons.join("; "),
        evidenceIds: uniqueEvidenceIds.filter((id) => evidenceById.has(id)),
        ...(candidate.confidence !== undefined
          ? { confidence: candidate.confidence }
          : {}),
      });
      continue;
    }

    confirmedFindings.push({
      id: `finding-ai-${runId}-${String(confirmedFindings.length + 1).padStart(3, "0")}`,
      title: candidate.title,
      severity: source!.severity,
      status: "confirmed",
      evidenceIds: uniqueEvidenceIds,
      observation: candidate.observation,
      ...(candidate.hypothesis ? { hypothesis: candidate.hypothesis } : {}),
      recommendedNextChecks: candidate.recommendedNextChecks,
      ...(candidate.confidence !== undefined
        ? { confidence: candidate.confidence }
        : {}),
      ...(source!.ruleId ? { ruleId: source!.ruleId } : {}),
      ...(source!.defectId ? { defectId: source!.defectId } : {}),
    });
  }

  const rejectedFindingCount = rejected.length;
  const limitations = [...draft.limitations];
  if (rejectedFindingCount > 0) {
    limitations.push(
      `${rejectedFindingCount} AI finding(s) were not confirmed because evidence verification failed`,
    );
  }

  return {
    summary: draft.summary,
    confirmedFindings,
    unverifiedHypotheses: [...draft.unverifiedHypotheses, ...rejected],
    recommendedNextChecks: draft.recommendedNextChecks,
    confidence: draft.confidence,
    limitations,
    rejectedFindingCount,
  };
}
