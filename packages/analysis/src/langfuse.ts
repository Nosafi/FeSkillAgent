import { randomUUID } from "node:crypto";
import { LangfuseSpanProcessor } from "@langfuse/otel";
import {
  getActiveTraceId,
  startActiveObservation,
  startObservation,
} from "@langfuse/tracing";
import { NodeTracerProvider } from "@opentelemetry/sdk-trace-node";
import { redactString, redactValue } from "@feqa/browser";
import type { AnalysisTraceContext, AnalysisTracer } from "./tracing.js";

export interface LangfuseTracerConfig {
  publicKey: string;
  secretKey: string;
  baseUrl: string;
  projectId?: string;
}

export class LangfuseAnalysisTracer implements AnalysisTracer {
  private readonly processor: LangfuseSpanProcessor;
  private readonly provider: NodeTracerProvider;

  constructor(private readonly config: LangfuseTracerConfig) {
    this.processor = new LangfuseSpanProcessor({
      publicKey: config.publicKey,
      secretKey: config.secretKey,
      baseUrl: config.baseUrl,
      exportMode: "immediate",
      mediaUploadEnabled: false,
      mask: ({ data }) => redactValue(data),
    });
    this.provider = new NodeTracerProvider({
      spanProcessors: [this.processor],
    });
    this.provider.register();
  }

  async run<T>(
    options: {
      runId: string;
      model: string;
      promptVersion: string;
      input: unknown;
    },
    callback: (trace: AnalysisTraceContext) => Promise<T>,
  ): Promise<T> {
    return startActiveObservation("frontend-quality-analysis", async (span) => {
      const traceId = getActiveTraceId() ?? randomUUID();
      span.update({
        input: redactValue(options.input),
        metadata: {
          runId: options.runId,
          model: options.model,
          promptVersion: options.promptVersion,
        },
      });
      const trace: AnalysisTraceContext = {
        traceId,
        ...(this.config.projectId
          ? {
              traceUrl: `${this.config.baseUrl}/project/${this.config.projectId}/traces/${traceId}`,
            }
          : {}),
        startGeneration: ({ name, model, input }) => {
          const generation = startObservation(
            name,
            { model, input: redactValue(input) },
            { asType: "generation" },
          );
          return {
            end: (details) => {
              generation.update({
                output: redactValue(
                  details.error
                    ? { error: redactString(details.error) }
                    : details.output,
                ),
                ...(details.inputTokens !== undefined ||
                details.outputTokens !== undefined
                  ? {
                      usageDetails: {
                        ...(details.inputTokens !== undefined
                          ? { input: details.inputTokens }
                          : {}),
                        ...(details.outputTokens !== undefined
                          ? { output: details.outputTokens }
                          : {}),
                      },
                    }
                  : {}),
                ...(details.estimatedCostUsd !== undefined
                  ? { costDetails: { total: details.estimatedCostUsd } }
                  : {}),
                metadata: {
                  latencyMs: details.latencyMs,
                  ...(details.estimatedCostUsd !== undefined
                    ? { estimatedCostUsd: details.estimatedCostUsd }
                    : {}),
                  ...(details.error
                    ? { error: redactString(details.error) }
                    : {}),
                },
              });
              generation.end();
            },
          };
        },
      };
      try {
        const result = await callback(trace);
        span.update({ output: redactValue(result) });
        return result;
      } catch (error) {
        span.update({
          output: {
            error: redactString(
              error instanceof Error ? error.message : String(error),
            ),
          },
        });
        throw error;
      }
    });
  }

  async flush(): Promise<void> {
    await this.processor.forceFlush();
  }

  async close(): Promise<void> {
    await this.provider.shutdown();
  }
}
