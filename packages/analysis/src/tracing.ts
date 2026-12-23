import { randomUUID } from "node:crypto";

export interface GenerationTraceDetails {
  output?: unknown;
  inputTokens?: number;
  outputTokens?: number;
  latencyMs: number;
  estimatedCostUsd?: number;
  error?: string;
}

export interface GenerationTrace {
  end: (details: GenerationTraceDetails) => void;
}

export interface AnalysisTraceContext {
  traceId: string;
  traceUrl?: string;
  startGeneration: (input: {
    name: string;
    model: string;
    input: unknown;
  }) => GenerationTrace;
}

export interface AnalysisTracer {
  run: <T>(
    options: {
      runId: string;
      model: string;
      promptVersion: string;
      input: unknown;
    },
    callback: (trace: AnalysisTraceContext) => Promise<T>,
  ) => Promise<T>;
  flush: () => Promise<void>;
  close: () => Promise<void>;
}

export interface LocalGenerationRecord extends GenerationTraceDetails {
  name: string;
  model: string;
  input: unknown;
}

export interface LocalTraceRecord {
  traceId: string;
  runId: string;
  model: string;
  promptVersion: string;
  input: unknown;
  generations: LocalGenerationRecord[];
}

export class LocalAnalysisTracer implements AnalysisTracer {
  private readonly records: LocalTraceRecord[] = [];

  async run<T>(
    options: {
      runId: string;
      model: string;
      promptVersion: string;
      input: unknown;
    },
    callback: (trace: AnalysisTraceContext) => Promise<T>,
  ): Promise<T> {
    const record: LocalTraceRecord = {
      traceId: `local-${randomUUID()}`,
      runId: options.runId,
      model: options.model,
      promptVersion: options.promptVersion,
      input: options.input,
      generations: [],
    };
    this.records.push(record);
    return callback({
      traceId: record.traceId,
      startGeneration: ({ name, model, input }) => ({
        end: (details) => {
          record.generations.push({ name, model, input, ...details });
        },
      }),
    });
  }

  getRecords(): LocalTraceRecord[] {
    return this.records.map((record) => ({
      ...record,
      generations: [...record.generations],
    }));
  }

  flush(): Promise<void> {
    return Promise.resolve();
  }

  close(): Promise<void> {
    return Promise.resolve();
  }
}
