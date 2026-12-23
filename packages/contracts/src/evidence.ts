import { z } from "zod";

export const evidenceTypeSchema = z.enum([
  "assertion",
  "console",
  "page_error",
  "network",
  "screenshot",
  "visual_diff",
  "a11y",
  "web_vital",
  "trace",
]);

export const evidenceSchema = z
  .object({
    id: z.string().min(1),
    runId: z.string().min(1),
    stepId: z.string().min(1).optional(),
    type: evidenceTypeSchema,
    observedAt: z.string().datetime({ offset: true }),
    summary: z.string().min(1),
    artifactPath: z.string().min(1).optional(),
    sanitizedData: z.record(z.string(), z.unknown()),
  })
  .strict();

export type EvidenceType = z.infer<typeof evidenceTypeSchema>;
export type Evidence = z.infer<typeof evidenceSchema>;
