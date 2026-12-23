import { LangfuseAnalysisTracer } from "./langfuse.js";
import {
  MockAnalysisModel,
  OpenAICompatibleAnalysisModel,
  type AnalysisModel,
  type ModelGeneration,
} from "./model.js";
import type { AnalysisPricing } from "./pricing.js";
import { LocalAnalysisTracer, type AnalysisTracer } from "./tracing.js";
import { AnalysisService } from "./workflow.js";

class UnconfiguredAnalysisModel implements AnalysisModel {
  constructor(private readonly message: string) {}

  generate(): Promise<ModelGeneration> {
    return Promise.reject(new Error(this.message));
  }
}

function optionalNumber(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

export function createAnalysisServiceFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): AnalysisService {
  const provider =
    env.AI_PROVIDER === "openai-compatible" ? "openai-compatible" : "mock";
  let model: AnalysisModel;
  if (provider === "openai-compatible") {
    model =
      env.AI_BASE_URL && env.AI_API_KEY
        ? new OpenAICompatibleAnalysisModel({
            providerName: env.AI_PROVIDER_NAME ?? "custom",
            baseUrl: env.AI_BASE_URL,
            apiKey: env.AI_API_KEY,
          })
        : new UnconfiguredAnalysisModel(
            "AI_PROVIDER=openai-compatible requires AI_BASE_URL and AI_API_KEY",
          );
  } else {
    model = new MockAnalysisModel();
  }

  let tracer: AnalysisTracer;
  if (env.LANGFUSE_PUBLIC_KEY && env.LANGFUSE_SECRET_KEY) {
    tracer = new LangfuseAnalysisTracer({
      publicKey: env.LANGFUSE_PUBLIC_KEY,
      secretKey: env.LANGFUSE_SECRET_KEY,
      baseUrl: env.LANGFUSE_BASE_URL ?? "https://cloud.langfuse.com",
      ...(env.LANGFUSE_PROJECT_ID
        ? { projectId: env.LANGFUSE_PROJECT_ID }
        : {}),
    });
  } else {
    tracer = new LocalAnalysisTracer();
  }

  const inputCost = optionalNumber(env.AI_INPUT_COST_PER_MILLION_USD);
  const outputCost = optionalNumber(env.AI_OUTPUT_COST_PER_MILLION_USD);
  const pricing: AnalysisPricing = {
    ...(inputCost !== undefined ? { inputPerMillionUsd: inputCost } : {}),
    ...(outputCost !== undefined ? { outputPerMillionUsd: outputCost } : {}),
  };
  return new AnalysisService({ model, tracer, provider, pricing });
}
