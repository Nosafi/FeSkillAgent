import { generateObject } from "ai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import {
  aiAnalysisResultSchema,
  type AiAnalysisResult,
  type Report,
} from "@feqa/contracts";
import { redactValue } from "@feqa/browser";
import {
  ANALYSIS_SYSTEM_PROMPT,
  analysisModelInputSchema,
  type AnalysisModelInput,
} from "./prompts.js";

export interface ModelGeneration {
  draft: AiAnalysisResult;
  inputTokens?: number;
  outputTokens?: number;
}

export interface AnalysisModel {
  generate: (input: AnalysisModelInput) => Promise<ModelGeneration>;
}

export function buildAnalysisModelInput(report: Report): AnalysisModelInput {
  return analysisModelInputSchema.parse(
    redactValue({
      runId: report.runId,
      model: report.spec.model,
      observations: report.evidence.map((entry) => ({
        id: entry.id,
        ...(entry.stepId ? { stepId: entry.stepId } : {}),
        type: entry.type,
        summary: entry.summary,
        sanitizedData: entry.sanitizedData,
      })),
      deterministicFindings: report.findings.map((finding) => ({
        id: finding.id,
        evidenceIds: finding.evidenceIds,
        observation: finding.observation,
        ...(finding.ruleId ? { ruleId: finding.ruleId } : {}),
        ...(finding.defectId ? { defectId: finding.defectId } : {}),
      })),
    }),
  );
}

export class MockAnalysisModel implements AnalysisModel {
  constructor(
    private readonly behavior:
      "valid" | "invalid-evidence" | "failure" = "valid",
  ) {}

  async generate(input: AnalysisModelInput): Promise<ModelGeneration> {
    if (this.behavior === "failure")
      throw new Error("Seeded mock model failure");
    const source = input.deterministicFindings[0];
    const invalid = this.behavior === "invalid-evidence";
    const draft = aiAnalysisResultSchema.parse({
      summary: source
        ? `Deterministic checks found: ${source.observation}`
        : "Deterministic checks completed without confirmed defects",
      confirmedFindings: source
        ? [
            {
              sourceFindingId: source.id,
              title: "AI summary of a deterministic finding",
              severity: "medium",
              evidenceIds: invalid
                ? ["ev-invented-by-model"]
                : source.evidenceIds,
              observation: source.observation,
              hypothesis:
                "Review the linked deterministic evidence for the underlying cause",
              recommendedNextChecks: ["Repeat the deterministic scenario"],
              confidence: 0.75,
            },
          ]
        : [],
      unverifiedHypotheses: [],
      recommendedNextChecks: source
        ? ["Repeat the deterministic scenario"]
        : ["No additional mock checks are required"],
      confidence: 0.75,
      limitations: ["Mock model output; no real LLM was called"],
    });
    return { draft, inputTokens: 0, outputTokens: 0 };
  }
}

export interface OpenAICompatibleModelConfig {
  providerName: string;
  baseUrl: string;
  apiKey: string;
}

export class OpenAICompatibleAnalysisModel implements AnalysisModel {
  private readonly provider: ReturnType<typeof createOpenAICompatible>;

  constructor(config: OpenAICompatibleModelConfig) {
    this.provider = createOpenAICompatible({
      name: config.providerName,
      baseURL: config.baseUrl,
      apiKey: config.apiKey,
      includeUsage: true,
      supportsStructuredOutputs: true,
    });
  }

  async generate(input: AnalysisModelInput): Promise<ModelGeneration> {
    const result = await generateObject({
      model: this.provider(input.model),
      schema: aiAnalysisResultSchema,
      schemaName: "frontend_quality_analysis",
      schemaDescription:
        "Evidence-linked frontend analysis with hypotheses separated from facts",
      system: ANALYSIS_SYSTEM_PROMPT,
      prompt: JSON.stringify({
        observations: input.observations,
        deterministicFindings: input.deterministicFindings,
      }),
      temperature: 0,
    });
    return {
      draft: result.object,
      ...(result.usage.inputTokens !== undefined
        ? { inputTokens: result.usage.inputTokens }
        : {}),
      ...(result.usage.outputTokens !== undefined
        ? { outputTokens: result.usage.outputTokens }
        : {}),
    };
  }
}
