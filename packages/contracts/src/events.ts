import { z } from "zod";
import { runStatusSchema } from "./report.js";

export const progressStepSchema = z
  .object({
    stepId: z.string().min(1),
    action: z.string().min(1),
    result: z.enum([
      "pending",
      "running",
      "passed",
      "failed",
      "skipped",
      "cancelled",
    ]),
    summary: z.string().optional(),
  })
  .strict();

export const runProgressSchema = z
  .object({
    runId: z.string().min(1),
    status: runStatusSchema,
    totalSteps: z.number().int().nonnegative(),
    completedSteps: z.number().int().nonnegative(),
    currentStepId: z.string().min(1).optional(),
    updatedAt: z.string().datetime({ offset: true }),
    steps: z.array(progressStepSchema),
  })
  .strict();

export type ProgressStep = z.infer<typeof progressStepSchema>;
export type RunProgress = z.infer<typeof runProgressSchema>;
