import { z } from "zod";

const httpUrlSchema = z
  .string()
  .url()
  .refine((value) => {
    const url = new URL(value);
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      !url.username &&
      !url.password
    );
  }, "Only HTTP(S) URLs without credentials are allowed");

export const targetConfigSchema = z
  .object({
    id: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/),
    name: z.string().min(1).max(200),
    baseUrl: httpUrlSchema,
    allowedNavigations: z.array(z.string().min(1)).min(1),
    allowPrivateNetwork: z.boolean().default(false),
    timeoutMs: z.number().int().positive().max(60_000).default(10_000),
  })
  .strict();

export const desktopConfigSchema = z
  .object({
    schemaVersion: z.literal("1.0"),
    ui: z.object({ locale: z.enum(["en", "ru"]) }).strict(),
    storage: z.object({ retainReports: z.boolean() }).strict(),
    ai: z
      .object({
        provider: z.enum(["mock", "openai-compatible"]),
        providerName: z.string().min(1).max(200),
        baseUrl: httpUrlSchema.optional(),
        model: z.string().min(1).max(300),
        inputCostPerMillionUsd: z.number().nonnegative().optional(),
        outputCostPerMillionUsd: z.number().nonnegative().optional(),
        maxCostUsd: z.number().nonnegative().optional(),
        globalBudgetUsd: z.number().nonnegative().optional(),
      })
      .strict(),
    langfuse: z
      .object({
        baseUrl: z.string().url(),
        projectId: z.string().min(1).optional(),
      })
      .strict(),
    targets: z.array(targetConfigSchema),
  })
  .strict();

export type TargetConfig = z.infer<typeof targetConfigSchema>;
export type DesktopConfig = z.infer<typeof desktopConfigSchema>;

export function createDefaultDesktopConfig(): DesktopConfig {
  return {
    schemaVersion: "1.0",
    ui: { locale: "en" },
    storage: { retainReports: true },
    ai: {
      provider: "mock",
      providerName: "custom",
      model: "mock",
    },
    langfuse: { baseUrl: "https://cloud.langfuse.com" },
    targets: [],
  };
}
