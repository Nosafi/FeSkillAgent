import { z } from "zod";

const testIdSchema = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/);

const stepIdSchema = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/);

export const scenarioActionNameSchema = z.enum([
  "navigate",
  "click",
  "fill",
  "assert_visible",
  "assert_absent",
  "assert_text",
  "reload",
]);

const targetedStep = <Action extends string, Shape extends z.ZodRawShape>(
  action: Action,
  shape: Shape,
) =>
  z
    .object({
      id: stepIdSchema,
      action: z.literal(action),
      target: testIdSchema,
      ...shape,
    })
    .strict();

export const scenarioStepSchema = z.discriminatedUnion("action", [
  z
    .object({
      id: stepIdSchema,
      action: z.literal("navigate"),
      target: z.string().min(1).max(2048),
    })
    .strict(),
  targetedStep("click", {}),
  targetedStep("fill", { value: z.string().max(1024) }),
  targetedStep("assert_visible", {}),
  targetedStep("assert_absent", {}),
  targetedStep("assert_text", { expected: z.string().max(4096) }),
  z
    .object({
      id: stepIdSchema,
      action: z.literal("reload"),
    })
    .strict(),
]);

export const scenarioSchema = z
  .object({
    schemaVersion: z.literal("1.0"),
    id: z.string().min(1),
    version: z.string().min(1),
    targetId: z.string().min(1),
    preconditions: z.array(z.string()),
    allowedNavigations: z.array(z.string().min(1)).min(1),
    allowedActions: z.array(scenarioActionNameSchema).min(1),
    forbiddenActions: z.array(z.string().min(1)),
    steps: z.array(scenarioStepSchema).min(1),
    fixtures: z.record(z.string(), z.unknown()),
    timeouts: z
      .object({
        stepMs: z.number().int().positive(),
        runMs: z.number().int().positive(),
      })
      .strict(),
    tags: z.array(z.string().min(1)),
  })
  .strict();

export type ScenarioActionName = z.infer<typeof scenarioActionNameSchema>;
export type ScenarioStep = z.infer<typeof scenarioStepSchema>;
export type Scenario = z.infer<typeof scenarioSchema>;
