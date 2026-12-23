import { z } from "zod";
import { runSpecSchema } from "./run-spec.js";
import { scenarioSchema } from "./scenario.js";

export const runRequestSchema = z
  .object({
    spec: runSpecSchema,
    scenario: scenarioSchema.optional(),
  })
  .strict();

export type RunRequest = z.infer<typeof runRequestSchema>;
