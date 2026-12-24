import path from "node:path";
import type { AllowedTarget } from "@feqa/browser";

const workspaceRoot = path.resolve(import.meta.dirname, "../../..");

export interface RunnerConfig {
  host: string;
  port: number;
  databasePath: string;
  artifactsDirectory: string;
  evalReportPath: string;
  goldenPath: string;
  additionalGoldenPaths: string[];
  publicDemo: boolean;
  allowCustomScenarios: boolean;
  allowPaidAi: boolean;
  rateLimitMaxRuns: number;
  rateLimitWindowMs: number;
  maxPendingRuns: number;
  aiMaxCostUsd?: number;
  aiGlobalBudgetUsd?: number;
  trustProxy: boolean;
  targets: AllowedTarget[];
}

export function loadConfig(): RunnerConfig {
  const publicDemo = process.env.PUBLIC_DEMO === "true";
  const optionalNumber = (value: string | undefined): number | undefined => {
    if (!value) return undefined;
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
  };
  const aiMaxCostUsd = optionalNumber(process.env.AI_MAX_COST_USD);
  const aiGlobalBudgetUsd = optionalNumber(process.env.AI_GLOBAL_BUDGET_USD);
  return {
    host: process.env.RUNNER_HOST ?? "127.0.0.1",
    port: Number(process.env.RUNNER_PORT ?? 8787),
    databasePath:
      process.env.RUNNER_DATABASE_PATH ??
      path.join(workspaceRoot, "artifacts", "runner.sqlite"),
    artifactsDirectory:
      process.env.RUNNER_ARTIFACTS_DIRECTORY ??
      path.join(workspaceRoot, "artifacts", "runs"),
    evalReportPath:
      process.env.EVAL_REPORT_PATH ??
      path.join(workspaceRoot, "artifacts", "evals", "latest.json"),
    goldenPath:
      process.env.RUNNER_GOLDEN_PATH ??
      path.join(workspaceRoot, "evals", "golden", "week-2", "scenarios.json"),
    additionalGoldenPaths: [
      path.join(workspaceRoot, "evals", "golden", "week-4", "scenarios.json"),
    ],
    publicDemo,
    allowCustomScenarios:
      !publicDemo && process.env.ALLOW_CUSTOM_SCENARIOS !== "false",
    allowPaidAi: process.env.PUBLIC_DEMO_ALLOW_PAID_AI === "true",
    rateLimitMaxRuns: Number(
      process.env.RATE_LIMIT_MAX_RUNS ?? (publicDemo ? 5 : 100),
    ),
    rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS ?? 3_600_000),
    maxPendingRuns: Number(process.env.MAX_PENDING_RUNS ?? 20),
    ...(aiMaxCostUsd !== undefined ? { aiMaxCostUsd } : {}),
    ...(aiGlobalBudgetUsd !== undefined ? { aiGlobalBudgetUsd } : {}),
    trustProxy: process.env.TRUST_PROXY === "true",
    targets: [
      {
        id: "demo-inventory",
        baseUrl: process.env.DEMO_TARGET_URL ?? "http://127.0.0.1:5173",
      },
    ],
  };
}
