import { z } from "zod";

export const findingSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    severity: z.enum(["critical", "high", "medium", "low"]),
    status: z.enum(["confirmed", "unverified_hypothesis"]),
    evidenceIds: z.array(z.string().min(1)).min(1),
    observation: z.string().min(1),
    hypothesis: z.string().optional(),
    recommendedNextChecks: z.array(z.string()),
    confidence: z.number().min(0).max(1).optional(),
    ruleId: z.string().min(1).optional(),
    defectId: z.string().min(1).optional(),
  })
  .strict();

export type Finding = z.infer<typeof findingSchema>;
