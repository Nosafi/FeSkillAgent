import { createStep, createWorkflow } from "@mastra/core/workflows";
import { z } from "zod";
import {
  aiAnalysisResultSchema,
  evidenceSchema,
  findingSchema,
  verifiedAnalysisSchema,
  type Report,
  type VerifiedAnalysis,
} from "@feqa/contracts";
import { redactString } from "@feqa/browser";
import {
  verifyAiAnalysis,
  type VerifiedAnalysisBody,
} from "./evidence-verifier.js";
import { buildAnalysisModelInput, type AnalysisModel } from "./model.js";
import { estimateModelCost, type AnalysisPricing } from "./pricing.js";
import {
  ANALYSIS_PROMPT_VERSION,
  analysisModelInputSchema,
} from "./prompts.js";
import type { AnalysisTraceContext, AnalysisTracer } from "./tracing.js";

const workflowInputSchema = z
  .object({
    modelInput: analysisModelInputSchema,
    evidence: z.array(evidenceSchema),
    deterministicFindings: z.array(findingSchema),
    maxCostUsd: z.number().nonnegative().optional(),
  })
  .strict();

type WorkflowInput = z.infer<typeof workflowInputSchema>;

const modelStepOutputSchema = workflowInputSchema.extend({
  draft: aiAnalysisResultSchema,
  latencyMs: z.number().nonnegative(),
  inputTokens: z.number().int().nonnegative().optional(),
  outputTokens: z.number().int().nonnegative().optional(),
  estimatedCostUsd: z.number().nonnegative().optional(),
});

type ModelStepOutput = z.infer<typeof modelStepOutputSchema>;

type AnalysisWorkflowOutput = ModelStepOutput & {
  verified: VerifiedAnalysisBody & { rejectedFindingCount: number };
};

export interface AnalysisServiceOptions {
  model: AnalysisModel;
  tracer: AnalysisTracer;
  provider: string;
  pricing?: AnalysisPricing;
}

function workflowErrorMessage(value: unknown, depth = 0): string | undefined {
  if (depth > 6 || value === null || value === undefined) return undefined;
  if (value instanceof Error) return value.message;
  if (typeof value === "string") return value;
  if (typeof value === "object") {
    if ("message" in value && typeof value.message === "string") {
      return value.message;
    }
    for (const entry of Object.values(value)) {
      const message = workflowErrorMessage(entry, depth + 1);
      if (message) return message;
    }
  }
  return undefined;
}

export class AnalysisService {
  private readonly model: AnalysisModel;
  private readonly tracer: AnalysisTracer;
  private readonly provider: string;
  private readonly pricing: AnalysisPricing;

  constructor(options: AnalysisServiceOptions) {
    this.model = options.model;
    this.tracer = options.tracer;
    this.provider = options.provider;
    this.pricing = options.pricing ?? {};
  }

  async analyze(report: Report): Promise<VerifiedAnalysis> {
    const modelInput = buildAnalysisModelInput(report);
    const startedAt = Date.now();
    let traceId: string | undefined;
    let traceUrl: string | undefined;
    try {
      const analysis = await this.tracer.run(
        {
          runId: report.runId,
          model: report.spec.model,
          promptVersion: ANALYSIS_PROMPT_VERSION,
          input: modelInput,
        },
        async (trace) => {
          traceId = trace.traceId;
          traceUrl = trace.traceUrl;
          const workflow = this.createWorkflow(trace);
          const run = await workflow.createRun();
          const result = await run.start({
            inputData: {
              modelInput,
              evidence: report.evidence,
              deterministicFindings: report.findings,
              ...(report.spec.maxCostUsd !== undefined
                ? { maxCostUsd: report.spec.maxCostUsd }
                : {}),
            },
          });
          if (result.status === "failed") {
            throw new Error(
              workflowErrorMessage(result.error) ??
                "Mastra analysis workflow failed",
            );
          }
          if (result.status !== "success") {
            throw new Error(
              `Mastra analysis workflow ended with status ${result.status}`,
            );
          }
          const output = result.result as AnalysisWorkflowOutput;
          return verifiedAnalysisSchema.parse({
            summary: output.verified.summary,
            confirmedFindings: output.verified.confirmedFindings,
            unverifiedHypotheses: output.verified.unverifiedHypotheses,
            recommendedNextChecks: output.verified.recommendedNextChecks,
            confidence: output.verified.confidence,
            limitations: output.verified.limitations,
            provider: this.provider,
            model: report.spec.model,
            promptVersion: ANALYSIS_PROMPT_VERSION,
            ...(trace.traceId ? { traceId: trace.traceId } : {}),
            ...(trace.traceUrl ? { traceUrl: trace.traceUrl } : {}),
            latencyMs: output.latencyMs,
            ...(output.inputTokens !== undefined
              ? { inputTokens: output.inputTokens }
              : {}),
            ...(output.outputTokens !== undefined
              ? { outputTokens: output.outputTokens }
              : {}),
            ...(output.estimatedCostUsd !== undefined
              ? { estimatedCostUsd: output.estimatedCostUsd }
              : {}),
          });
        },
      );
      await this.tracer.flush();
      return analysis;
    } catch (error) {
      await this.tracer.flush().catch(() => undefined);
      return verifiedAnalysisSchema.parse({
        summary: "AI analysis failed; deterministic findings remain available",
        confirmedFindings: [],
        unverifiedHypotheses: [],
        recommendedNextChecks: [
          "Review the deterministic report and model configuration",
        ],
        confidence: 0,
        limitations: [
          `AI analysis failed: ${redactString(error instanceof Error ? error.message : String(error))}`,
        ],
        provider: this.provider,
        model: report.spec.model,
        promptVersion: ANALYSIS_PROMPT_VERSION,
        ...(traceId ? { traceId } : {}),
        ...(traceUrl ? { traceUrl } : {}),
        latencyMs: Date.now() - startedAt,
        ...(this.provider === "mock"
          ? { inputTokens: 0, outputTokens: 0, estimatedCostUsd: 0 }
          : {}),
      });
    }
  }

  close(): Promise<void> {
    return this.tracer.close();
  }

  private createWorkflow(trace: AnalysisTraceContext) {
    const modelStep = createStep({
      id: "model-summary",
      inputSchema: workflowInputSchema,
      outputSchema: modelStepOutputSchema,
      execute: async ({ inputData }: { inputData: WorkflowInput }) => {
        const startedAt = Date.now();
        const generation = trace.startGeneration({
          name: "frontend-quality-analysis",
          model: inputData.modelInput.model,
          input: inputData.modelInput,
        });
        try {
          const generated = await this.model.generate(inputData.modelInput);
          const latencyMs = Date.now() - startedAt;
          const estimatedCostUsd =
            this.provider === "mock"
              ? 0
              : estimateModelCost(
                  generated.inputTokens,
                  generated.outputTokens,
                  this.pricing,
                );
          if (
            inputData.maxCostUsd !== undefined &&
            estimatedCostUsd !== undefined &&
            estimatedCostUsd > inputData.maxCostUsd
          ) {
            throw new Error(
              `Estimated model cost ${estimatedCostUsd} exceeds budget ${inputData.maxCostUsd}`,
            );
          }
          generation.end({
            output: generated.draft,
            ...(generated.inputTokens !== undefined
              ? { inputTokens: generated.inputTokens }
              : {}),
            ...(generated.outputTokens !== undefined
              ? { outputTokens: generated.outputTokens }
              : {}),
            latencyMs,
            ...(estimatedCostUsd !== undefined ? { estimatedCostUsd } : {}),
          });
          return modelStepOutputSchema.parse({
            ...inputData,
            draft: generated.draft,
            latencyMs,
            ...(generated.inputTokens !== undefined
              ? { inputTokens: generated.inputTokens }
              : {}),
            ...(generated.outputTokens !== undefined
              ? { outputTokens: generated.outputTokens }
              : {}),
            ...(estimatedCostUsd !== undefined ? { estimatedCostUsd } : {}),
          });
        } catch (error) {
          generation.end({
            latencyMs: Date.now() - startedAt,
            error: redactString(
              error instanceof Error ? error.message : String(error),
            ),
          });
          throw error;
        }
      },
    });

    const verificationStep = createStep({
      id: "evidence-verification",
      inputSchema: modelStepOutputSchema,
      outputSchema: z.custom<AnalysisWorkflowOutput>(),
      execute: async ({ inputData }: { inputData: ModelStepOutput }) => ({
        ...inputData,
        verified: verifyAiAnalysis(
          inputData.modelInput.runId,
          inputData.draft,
          inputData.evidence,
          inputData.deterministicFindings,
        ),
      }),
    });

    return createWorkflow({
      id: "frontend-quality-analysis",
      inputSchema: workflowInputSchema,
      outputSchema: z.custom<AnalysisWorkflowOutput>(),
    })
      .then(modelStep)
      .then(verificationStep)
      .commit();
  }
}
