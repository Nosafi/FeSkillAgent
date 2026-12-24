import { writeFile } from "node:fs/promises";
import path from "node:path";
import {
  RunCancelledError,
  runBrowserScenario,
  type AllowedTarget,
} from "@feqa/browser";
import {
  reportSchema,
  type Evidence,
  type RunMetrics,
  type RunRequest,
  type Scenario,
} from "@feqa/contracts";
import {
  createAnalysisServiceFromEnv,
  type AnalysisService,
} from "@feqa/analysis";
import { renderHtmlReport, serializeJsonReport } from "@feqa/reporting";
import type { RunRecord, RunStore } from "./run-store.js";
import { logRunnerEvent } from "./logger.js";

export interface ResolvedRunRequest extends RunRequest {
  scenario: Scenario;
}

export class RunWorker {
  private current: { id: string; controller: AbortController } | undefined;
  private stopped = false;
  private loopPromise: Promise<void> | undefined;

  constructor(
    private readonly store: RunStore,
    private readonly targets: AllowedTarget[],
    private readonly artifactsDirectory: string,
    private readonly analysisService: AnalysisService = createAnalysisServiceFromEnv(),
  ) {}

  start(): void {
    if (this.loopPromise) return;
    this.store.resetInterrupted();
    this.stopped = false;
    this.loopPromise = this.loop();
  }

  async stop(): Promise<void> {
    this.stopped = true;
    this.current?.controller.abort(new RunCancelledError());
    await this.loopPromise;
    await this.analysisService.close();
  }

  cancel(id: string): RunRecord | undefined {
    const record = this.store.requestCancellation(id);
    logRunnerEvent("run.cancel_requested", {
      run_id: id,
      active: this.current?.id === id ? "true" : "false",
    });
    if (this.current?.id === id) {
      this.current.controller.abort(new RunCancelledError());
    }
    return record;
  }

  private async loop(): Promise<void> {
    while (!this.stopped) {
      const record = this.store.claimNextQueued();
      if (!record) {
        await new Promise((resolve) => setTimeout(resolve, 25));
        continue;
      }
      await this.execute(record as RunRecord & { request: ResolvedRunRequest });
    }
  }

  private async execute(
    record: RunRecord & { request: ResolvedRunRequest },
  ): Promise<void> {
    const controller = new AbortController();
    this.current = { id: record.id, controller };
    logRunnerEvent("run.started", { run_id: record.id });
    const runDirectory = path.join(this.artifactsDirectory, record.id);
    const reportPath = path.join(runDirectory, "report.json");
    try {
      const target = this.targets.find(
        (candidate) => candidate.id === record.request.spec.targetId,
      );
      if (!target) throw new Error("Target is not allowlisted");
      let report = await runBrowserScenario({
        runId: record.id,
        spec: record.request.spec,
        scenario: record.request.scenario,
        target,
        runDirectory,
        signal: controller.signal,
        onProgress: (progress) =>
          this.store.updateProgress(record.id, progress),
      });
      if (report.spec.aiAnalysisEnabled) {
        const analysis = await this.analysisService.analyze(report);
        const finishedAt = new Date();
        const metrics: RunMetrics = {
          ...report.metrics,
          durationMs: finishedAt.getTime() - Date.parse(report.startedAt),
          modelCalls: 1,
          ...(analysis.inputTokens !== undefined
            ? { inputTokens: analysis.inputTokens }
            : {}),
          ...(analysis.outputTokens !== undefined
            ? { outputTokens: analysis.outputTokens }
            : {}),
          ...(analysis.estimatedCostUsd !== undefined
            ? { estimatedCostUsd: analysis.estimatedCostUsd }
            : {}),
        };
        const traceEvidence: Evidence = {
          id: `ev-${record.id}-ai-trace`,
          runId: record.id,
          type: "trace",
          observedAt: finishedAt.toISOString(),
          summary: `AI analysis trace for ${analysis.provider}:${analysis.model}`,
          sanitizedData: {
            ...(analysis.traceId ? { traceId: analysis.traceId } : {}),
            ...(analysis.traceUrl ? { traceUrl: analysis.traceUrl } : {}),
            promptVersion: analysis.promptVersion,
            latencyMs: analysis.latencyMs,
            ...(analysis.estimatedCostUsd !== undefined
              ? { estimatedCostUsd: analysis.estimatedCostUsd }
              : {}),
          },
        };
        report = {
          ...report,
          finishedAt: finishedAt.toISOString(),
          evidence: [...report.evidence, traceEvidence],
          analysis,
          metrics,
          limitations: report.limitations.filter(
            (item) => !item.startsWith("AI analysis was not run"),
          ),
        };
      } else {
        report = {
          ...report,
          metrics: {
            ...report.metrics,
            inputTokens: 0,
            outputTokens: 0,
            estimatedCostUsd: 0,
          },
        };
      }
      const validatedReport = reportSchema.parse(report);
      await Promise.all([
        writeFile(reportPath, serializeJsonReport(validatedReport), "utf8"),
        writeFile(
          path.join(runDirectory, "report.html"),
          renderHtmlReport(validatedReport),
          "utf8",
        ),
      ]);
      this.store.complete(record.id, reportPath, validatedReport);
      logRunnerEvent("run.finished", {
        run_id: record.id,
        status: validatedReport.status,
      });
    } catch (error) {
      logRunnerEvent("run.failed", {
        run_id: record.id,
        message: error instanceof Error ? error.message : String(error),
      });
      this.store.fail(
        record.id,
        "RUNNER_EXECUTION_ERROR",
        error instanceof Error ? error.message : String(error),
      );
    } finally {
      this.current = undefined;
    }
  }
}
