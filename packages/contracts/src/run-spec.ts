import { z } from "zod";

export const runCheckSchema = z.enum([
  "functional",
  "console",
  "network",
  "a11y",
  "visual",
  "vitals",
]);

export const runSpecSchema = z
  .object({
    schemaVersion: z.literal("1.0"),
    targetId: z.string().min(1),
    scenarioId: z.string().min(1),
    scenarioVersion: z.string().min(1),
    browser: z.literal("chromium"),
    viewport: z
      .object({
        width: z.number().int().positive(),
        height: z.number().int().positive(),
      })
      .strict(),
    checks: z
      .array(runCheckSchema)
      .min(1)
      .refine((checks) => new Set(checks).size === checks.length, {
        message: "checks must not contain duplicates",
      }),
    aiAnalysisEnabled: z.boolean(),
    model: z.string().min(1),
    maxSteps: z.number().int().positive(),
    timeoutMs: z.number().int().positive(),
    maxCostUsd: z.number().nonnegative().optional(),
    seed: z.number().int(),
  })
  .strict();

export type RunCheck = z.infer<typeof runCheckSchema>;
export type RunSpec = z.infer<typeof runSpecSchema>;
