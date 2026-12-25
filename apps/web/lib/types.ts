import type { Report, RunProgress, RunSpec, Scenario } from "@feqa/contracts";

export interface TargetSummary {
  id: string;
  baseUrl: string;
  allowedNavigations?: string[];
  allowPrivateNetwork: boolean;
  timeoutMs?: number;
}

export interface ScenarioSummary {
  id: string;
  version: string;
  description: string;
  category: string;
  source: "golden" | "custom";
  spec: RunSpec;
  scenario: Scenario;
}

export interface RunSummary {
  id: string;
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
  scenarioId: string;
  targetId: string;
  createdAt: string;
  finishedAt: string | null;
}

export interface RunResponse {
  id: string;
  status: RunSummary["status"];
  spec: RunSpec;
  report: Report | null;
  progress: RunProgress | null;
  error: { code: string; message: string } | null;
}

export interface EvalReport {
  createdAt: string;
  totalScenarios: number;
  totalRuns: number;
  controlScenarios: number;
  controlRunsPerScenario: number;
  metrics: {
    truePositives: number;
    falsePositives: number;
    falseNegatives: number;
    precision: number | null;
    recall: number | null;
    evidenceCoverage: number | null;
    flakyRate: number | null;
    p50DurationMs: number | null;
    p95DurationMs: number | null;
    estimatedCostUsd: number;
  };
  cases: Array<{
    scenarioId: string;
    category: string;
    truePositives: number;
    falsePositives: number;
    falseNegatives: number;
  }>;
}
