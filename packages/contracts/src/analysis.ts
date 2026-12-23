import { z } from "zod";
import { findingSchema } from "./finding.js";

export const aiFindingDraftSchema = z
  .object({
    sourceFindingId: z.string().min(1).optional(),
    title: z.string().min(1),
    severity: z.enum(["critical", "high", "medium", "low"]),
    evidenceIds: z.array(z.string().min(1)),
    observation: z.string().min(1),
    hypothesis: z.string().optional(),
    recommendedNextChecks: z.array(z.string()),
    confidence: z.number().min(0).max(1).optional(),
  })
  .strict();

export const unverifiedHypothesisSchema = z
  .object({
    statement: z.string().min(1),
    reason: z.string().optional(),
    evidenceIds: z.array(z.string().min(1)),
    confidence: z.number().min(0).max(1).optional(),
  })
  .strict();

export const aiAnalysisResultSchema = z
  .object({
    summary: z.string().min(1),
    confirmedFindings: z.array(aiFindingDraftSchema),
    unverifiedHypotheses: z.array(unverifiedHypothesisSchema),
    recommendedNextChecks: z.array(z.string()),
    confidence: z.number().min(0).max(1),
    limitations: z.array(z.string()),
  })
  .strict();

export const verifiedAnalysisSchema = z
  .object({
    summary: z.string().min(1),
    confirmedFindings: z.array(findingSchema),
    unverifiedHypotheses: z.array(unverifiedHypothesisSchema),
    recommendedNextChecks: z.array(z.string()),
    confidence: z.number().min(0).max(1),
    limitations: z.array(z.string()),
    provider: z.string().min(1),
    model: z.string().min(1),
    promptVersion: z.string().min(1),
    traceId: z.string().min(1).optional(),
    traceUrl: z.string().url().optional(),
    latencyMs: z.number().nonnegative(),
    inputTokens: z.number().int().nonnegative().optional(),
    outputTokens: z.number().int().nonnegative().optional(),
    estimatedCostUsd: z.number().nonnegative().optional(),
  })
  .strict();

export type AiFindingDraft = z.infer<typeof aiFindingDraftSchema>;
export type UnverifiedHypothesis = z.infer<typeof unverifiedHypothesisSchema>;
export type AiAnalysisResult = z.infer<typeof aiAnalysisResultSchema>;
export type VerifiedAnalysis = z.infer<typeof verifiedAnalysisSchema>;
