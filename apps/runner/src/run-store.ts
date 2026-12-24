import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type {
  Report,
  RunProgress,
  RunRequest,
  RunStatus,
} from "@feqa/contracts";

interface RunRow {
  id: string;
  request_json: string;
  status: RunStatus;
  cancel_requested: number;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  report_path: string | null;
  error_json: string | null;
  progress_json: string | null;
  cost_usd: number;
  reserved_cost_usd: number;
}

export interface RunRecord {
  id: string;
  request: RunRequest;
  status: RunStatus;
  cancelRequested: boolean;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  reportPath: string | null;
  error: { code: string; message: string } | null;
  progress: RunProgress | null;
  estimatedCostUsd: number;
  reservedCostUsd: number;
}

function toRecord(row: RunRow): RunRecord {
  return {
    id: row.id,
    request: JSON.parse(row.request_json) as RunRequest,
    status: row.status,
    cancelRequested: row.cancel_requested === 1,
    createdAt: row.created_at,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    reportPath: row.report_path,
    error: row.error_json
      ? (JSON.parse(row.error_json) as { code: string; message: string })
      : null,
    progress: row.progress_json
      ? (JSON.parse(row.progress_json) as RunProgress)
      : null,
    estimatedCostUsd: row.cost_usd,
    reservedCostUsd: row.reserved_cost_usd,
  };
}

export class RunStore {
  private readonly database: DatabaseSync;

  constructor(databasePath: string) {
    if (databasePath !== ":memory:") {
      mkdirSync(path.dirname(databasePath), { recursive: true });
    }
    this.database = new DatabaseSync(databasePath);
    this.database.exec("PRAGMA journal_mode = WAL");
    this.database.exec(`
      CREATE TABLE IF NOT EXISTS runs (
        id TEXT PRIMARY KEY,
        request_json TEXT NOT NULL,
        status TEXT NOT NULL,
        cancel_requested INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        started_at TEXT,
        finished_at TEXT,
        report_path TEXT,
        error_json TEXT,
        progress_json TEXT,
        cost_usd REAL NOT NULL DEFAULT 0,
        reserved_cost_usd REAL NOT NULL DEFAULT 0
      )
    `);
    this.ensureColumn("progress_json", "TEXT");
    this.ensureColumn("cost_usd", "REAL NOT NULL DEFAULT 0");
    this.ensureColumn("reserved_cost_usd", "REAL NOT NULL DEFAULT 0");
  }

  private ensureColumn(name: string, definition: string): void {
    const columns = this.database
      .prepare("PRAGMA table_info(runs)")
      .all() as unknown as Array<{ name: string }>;
    if (!columns.some((column) => column.name === name)) {
      this.database.exec(`ALTER TABLE runs ADD COLUMN ${name} ${definition}`);
    }
  }

  create(request: RunRequest, reservedCostUsd = 0): RunRecord {
    const id = randomUUID();
    const createdAt = new Date().toISOString();
    const progress: RunProgress | null = request.scenario
      ? {
          runId: id,
          status: "queued",
          totalSteps: request.scenario.steps.length,
          completedSteps: 0,
          updatedAt: createdAt,
          steps: request.scenario.steps.map((step) => ({
            stepId: step.id,
            action: step.action,
            result: "pending",
          })),
        }
      : null;
    this.database
      .prepare(
        "INSERT INTO runs (id, request_json, status, created_at, progress_json, reserved_cost_usd) VALUES (?, ?, 'queued', ?, ?, ?)",
      )
      .run(
        id,
        JSON.stringify(request),
        createdAt,
        progress ? JSON.stringify(progress) : null,
        reservedCostUsd,
      );
    return this.get(id)!;
  }

  updateProgress(id: string, progress: RunProgress): void {
    this.database
      .prepare("UPDATE runs SET progress_json = ? WHERE id = ?")
      .run(JSON.stringify(progress), id);
  }

  get(id: string): RunRecord | undefined {
    const row = this.database
      .prepare("SELECT * FROM runs WHERE id = ?")
      .get(id) as RunRow | undefined;
    return row ? toRecord(row) : undefined;
  }

  list(limit = 100): RunRecord[] {
    const rows = this.database
      .prepare("SELECT * FROM runs ORDER BY created_at DESC LIMIT ?")
      .all(limit) as unknown as RunRow[];
    return rows.map(toRecord);
  }

  resetInterrupted(): void {
    this.database
      .prepare(
        "UPDATE runs SET status = 'queued', cancel_requested = 0, started_at = NULL WHERE status = 'running'",
      )
      .run();
  }

  claimNextQueued(): RunRecord | undefined {
    this.database.exec("BEGIN IMMEDIATE");
    try {
      const row = this.database
        .prepare(
          "SELECT * FROM runs WHERE status = 'queued' ORDER BY created_at ASC LIMIT 1",
        )
        .get() as RunRow | undefined;
      if (!row) {
        this.database.exec("COMMIT");
        return undefined;
      }
      this.database
        .prepare(
          "UPDATE runs SET status = 'running', started_at = ? WHERE id = ?",
        )
        .run(new Date().toISOString(), row.id);
      this.database.exec("COMMIT");
      return this.get(row.id);
    } catch (error) {
      this.database.exec("ROLLBACK");
      throw error;
    }
  }

  requestCancellation(id: string): RunRecord | undefined {
    const record = this.get(id);
    if (!record) return undefined;
    if (record.status === "queued") {
      this.database
        .prepare(
          "UPDATE runs SET status = 'cancelled', cancel_requested = 1, finished_at = ?, reserved_cost_usd = 0 WHERE id = ?",
        )
        .run(new Date().toISOString(), id);
    } else if (record.status === "running") {
      this.database
        .prepare("UPDATE runs SET cancel_requested = 1 WHERE id = ?")
        .run(id);
    }
    return this.get(id);
  }

  complete(id: string, reportPath: string, report: Report): void {
    this.database
      .prepare(
        "UPDATE runs SET status = ?, finished_at = ?, report_path = ?, error_json = NULL, cost_usd = ?, reserved_cost_usd = 0 WHERE id = ?",
      )
      .run(
        report.status,
        report.finishedAt,
        reportPath,
        report.metrics.estimatedCostUsd ?? 0,
        id,
      );
  }

  fail(id: string, code: string, message: string): void {
    this.database
      .prepare(
        "UPDATE runs SET status = 'failed', finished_at = ?, error_json = ?, reserved_cost_usd = 0 WHERE id = ?",
      )
      .run(new Date().toISOString(), JSON.stringify({ code, message }), id);
  }

  clear(): void {
    this.database.prepare("DELETE FROM runs").run();
  }

  getBudgetUsage(): number {
    const row = this.database
      .prepare(
        "SELECT COALESCE(SUM(cost_usd + reserved_cost_usd), 0) AS usage FROM runs",
      )
      .get() as { usage: number };
    return row.usage;
  }

  close(): void {
    this.database.close();
  }
}
