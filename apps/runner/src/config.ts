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
  targets: AllowedTarget[];
}

export function loadConfig(): RunnerConfig {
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
    targets: [
      {
        id: "demo-inventory",
        baseUrl: process.env.DEMO_TARGET_URL ?? "http://127.0.0.1:5173",
      },
    ],
  };
}
