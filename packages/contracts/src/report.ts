import { z } from "zod";
import { evidenceSchema } from "./evidence.js";
import { verifiedAnalysisSchema } from "./analysis.js";
import { findingSchema } from "./finding.js";
import { runSpecSchema } from "./run-spec.js";

export const runStatusSchema = z.enum([
  "queued",
  "running",
  "completed",
  "failed",
  "cancelled",
]);

export const runOutcomeSchema = z.enum(["passed", "failed"]);

export const stepResultSchema = z
  .object({
    stepId: z.string().min(1),
    action: z.string().min(1),
    target: z.string().optional(),
    startedAt: z.string().datetime({ offset: true }),
    finishedAt: z.string().datetime({ offset: true }),
    result: z.enum(["passed", "failed", "skipped", "cancelled"]),
    summary: z.string(),
    evidenceIds: z.array(z.string()),
  })
  .strict();

export const runMetricsSchema = z
  .object({
    durationMs: z.number().nonnegative(),
    modelCalls: z.number().int().nonnegative(),
    inputTokens: z.number().int().nonnegative().optional(),
    outputTokens: z.number().int().nonnegative().optional(),
    estimatedCostUsd: z.number().nonnegative().optional(),
    precision: z.number().min(0).max(1).optional(),
    recall: z.number().min(0).max(1).optional(),
    evidenceCoverage: z.number().min(0).max(1).optional(),
    falsePositiveCount: z.number().int().nonnegative().optional(),
    falseNegativeCount: z.number().int().nonnegative().optional(),
    invalidActionCount: z.number().int().nonnegative(),
  })
  .strict();

export const reportSchema = z
  .object({
    schemaVersion: z.literal("1.0"),
    runId: z.string().min(1),
    status: runStatusSchema,
    outcome: runOutcomeSchema.nullable(),
    spec: runSpecSchema,
    scenario: z
      .object({
        id: z.string(),
        version: z.string(),
      })
      .strict(),
    startedAt: z.string().datetime({ offset: true }),
    finishedAt: z.string().datetime({ offset: true }),
    steps: z.array(stepResultSchema),
    evidence: z.array(evidenceSchema),
    findings: z.array(findingSchema),
    analysis: verifiedAnalysisSchema.optional(),
    metrics: runMetricsSchema,
    environment: z.record(z.string(), z.unknown()),
    limitations: z.array(z.string()),
  })
  .strict();

export type RunStatus = z.infer<typeof runStatusSchema>;
export type RunOutcome = z.infer<typeof runOutcomeSchema>;
export type StepResult = z.infer<typeof stepResultSchema>;
export type RunMetrics = z.infer<typeof runMetricsSchema>;
export type Report = z.infer<typeof reportSchema>;
