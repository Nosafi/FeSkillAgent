import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import {
  runRequestSchema,
  targetConfigSchema,
  type Report,
} from "@feqa/contracts";
import { probeAllowedTarget } from "@feqa/browser";
import type { RunnerConfig } from "./config.js";
import { RunStore, type RunRecord } from "./run-store.js";
import { RunWorker, type ResolvedRunRequest } from "./run-worker.js";
import { ScenarioCatalog } from "./scenario-catalog.js";
import { RateLimiter } from "./run-policy.js";

class HttpError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

function sendJson(
  response: ServerResponse,
  statusCode: number,
  value: unknown,
): void {
  const body = JSON.stringify(value);
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
  });
  response.end(body);
}

async function readJson(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > 65_536)
      throw new HttpError(413, "BODY_TOO_LARGE", "Request body is too large");
    chunks.push(buffer);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } catch {
    throw new HttpError(400, "INVALID_JSON", "Request body must be valid JSON");
  }
}

function requireRecord(store: RunStore, id: string): RunRecord {
  const record = store.get(id);
  if (!record)
    throw new HttpError(404, "RUN_NOT_FOUND", `Run ${id} was not found`);
  return record;
}

async function readReport(record: RunRecord): Promise<Report | null> {
  if (!record.reportPath) return null;
  return JSON.parse(await readFile(record.reportPath, "utf8")) as Report;
}

function publicRecord(record: RunRecord): Record<string, unknown> {
  return {
    id: record.id,
    status: record.status,
    createdAt: record.createdAt,
    startedAt: record.startedAt,
    finishedAt: record.finishedAt,
    scenarioId: record.request.spec.scenarioId,
    targetId: record.request.spec.targetId,
    progress: record.progress,
    error: record.error,
  };
}

export interface RunnerService {
  baseUrl: string;
  store: RunStore;
  close: () => Promise<void>;
}

export async function startRunnerService(
  config: RunnerConfig,
): Promise<RunnerService> {
  const catalog = new ScenarioCatalog(
    [config.goldenPath, ...config.additionalGoldenPaths],
    config.userScenariosDirectory,
  );
  const store = new RunStore(config.databasePath);
  const worker = new RunWorker(
    store,
    config.targets,
    config.artifactsDirectory,
  );
  worker.start();
  const rateLimiter = new RateLimiter(
    config.rateLimitMaxRuns,
    config.rateLimitWindowMs,
  );

  const createRun = (
    request: IncomingMessage,
    value: ResolvedRunRequest,
    suppliedScenario?: ResolvedRunRequest["scenario"],
  ): RunRecord => {
    if (suppliedScenario && !config.allowCustomScenarios) {
      throw new HttpError(
        403,
        "CUSTOM_SCENARIOS_DISABLED",
        "Public demo accepts preset scenarios only",
      );
    }
    if (
      value.spec.aiAnalysisEnabled &&
      config.publicDemo &&
      !config.allowPaidAi
    ) {
      throw new HttpError(
        403,
        "PAID_AI_DISABLED",
        "Public demo allows AI only with the offline mock provider",
      );
    }
    const pendingCount = store
      .list()
      .filter(
        (record) => record.status === "queued" || record.status === "running",
      ).length;
    if (pendingCount >= config.maxPendingRuns) {
      throw new HttpError(
        429,
        "PENDING_RUN_LIMIT",
        "Too many queued or running checks",
      );
    }
    const forwarded = request.headers["x-forwarded-for"];
    const clientKey =
      config.trustProxy && typeof forwarded === "string"
        ? forwarded.split(",")[0]!.trim()
        : (request.socket.remoteAddress ?? "unknown");
    const decision = rateLimiter.consume(clientKey);
    if (!decision.allowed) {
      throw new HttpError(
        429,
        "RATE_LIMIT_EXCEEDED",
        `Run creation rate limit exceeded; retry in ${decision.retryAfterSeconds}s`,
      );
    }
    let spec = value.spec;
    let reservedCost = 0;
    if (spec.aiAnalysisEnabled) {
      const configuredCap = config.aiMaxCostUsd;
      const requestedCap = spec.maxCostUsd;
      const cap =
        configuredCap !== undefined
          ? Math.min(configuredCap, requestedCap ?? configuredCap)
          : requestedCap;
      if (config.publicDemo && cap === undefined) {
        throw new HttpError(
          400,
          "BUDGET_CAP_REQUIRED",
          "AI runs require a cost cap",
        );
      }
      if (config.aiGlobalBudgetUsd !== undefined && cap === undefined) {
        throw new HttpError(
          400,
          "BUDGET_CAP_REQUIRED",
          "Global budget requires a per-run cost cap",
        );
      }
      reservedCost = cap ?? 0;
      if (
        config.aiGlobalBudgetUsd !== undefined &&
        store.getBudgetUsage() + reservedCost > config.aiGlobalBudgetUsd
      ) {
        throw new HttpError(
          429,
          "AI_BUDGET_EXCEEDED",
          "Configured AI budget is exhausted",
        );
      }
      spec = { ...spec, ...(cap !== undefined ? { maxCostUsd: cap } : {}) };
    }
    return store.create({ ...value, spec }, reservedCost);
  };

  const server = createServer((request, response) => {
    void (async () => {
      const url = new URL(request.url ?? "/", "http://localhost");
      const method = request.method ?? "GET";

      if (method === "GET" && url.pathname === "/api/health") {
        sendJson(response, 200, { status: "ok", worker: "running" });
        return;
      }

      if (
        config.apiToken &&
        request.headers.authorization !== `Bearer ${config.apiToken}`
      ) {
        throw new HttpError(401, "UNAUTHORIZED", "Valid runner token required");
      }

      if (method === "GET" && url.pathname === "/api/targets") {
        sendJson(response, 200, {
          targets: config.targets.map((target) => ({
            id: target.id,
            baseUrl: target.baseUrl,
            allowedNavigations: target.allowedNavigations,
            allowPrivateNetwork: target.allowPrivateNetwork === true,
            timeoutMs: target.timeoutMs,
          })),
        });
        return;
      }

      if (method === "GET" && url.pathname === "/api/scenarios") {
        sendJson(response, 200, {
          scenarios: catalog.list().map((entry) => ({
            id: entry.request.scenario.id,
            version: entry.request.scenario.version,
            description: entry.description,
            category: entry.category,
            source: entry.source,
            spec: entry.request.spec,
            scenario: entry.request.scenario,
          })),
        });
        return;
      }

      if (method === "POST" && url.pathname === "/api/targets/test") {
        if (!config.apiToken || config.publicDemo) {
          throw new HttpError(
            403,
            "TARGET_TEST_DISABLED",
            "Target testing requires the protected desktop configuration",
          );
        }
        try {
          const target = targetConfigSchema.parse(await readJson(request));
          const result = await probeAllowedTarget(target);
          sendJson(response, 200, result);
        } catch (error) {
          throw new HttpError(
            400,
            "TARGET_TEST_FAILED",
            error instanceof Error ? error.message : String(error),
          );
        }
        return;
      }

      if (method === "POST" && url.pathname === "/api/scenarios/custom") {
        if (!config.allowCustomScenarios) {
          throw new HttpError(
            403,
            "CUSTOM_SCENARIOS_DISABLED",
            "Custom scenario library is disabled",
          );
        }
        try {
          const entry = await catalog.saveCustom(await readJson(request));
          sendJson(response, 200, {
            id: entry.request.scenario.id,
            source: entry.source,
          });
        } catch (error) {
          throw new HttpError(
            400,
            "INVALID_CUSTOM_SCENARIO",
            error instanceof Error ? error.message : String(error),
          );
        }
        return;
      }

      const customScenarioMatch = url.pathname.match(
        /^\/api\/scenarios\/custom\/([^/]+)$/,
      );
      if (method === "DELETE" && customScenarioMatch) {
        if (!config.allowCustomScenarios) {
          throw new HttpError(
            403,
            "CUSTOM_SCENARIOS_DISABLED",
            "Custom scenario library is disabled",
          );
        }
        try {
          await catalog.deleteCustom(
            decodeURIComponent(customScenarioMatch[1]!),
          );
          sendJson(response, 200, { status: "deleted" });
        } catch (error) {
          throw new HttpError(
            404,
            "SCENARIO_NOT_FOUND",
            error instanceof Error ? error.message : String(error),
          );
        }
        return;
      }

      if (method === "GET" && url.pathname === "/api/evals/latest") {
        try {
          const body = await readFile(config.evalReportPath);
          response.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
          });
          response.end(body);
        } catch {
          throw new HttpError(
            404,
            "EVAL_REPORT_NOT_FOUND",
            "Run pnpm eval:deterministic first",
          );
        }
        return;
      }

      if (method === "GET" && url.pathname === "/api/runs") {
        sendJson(response, 200, { runs: store.list().map(publicRecord) });
        return;
      }

      if (method === "POST" && url.pathname === "/api/runs") {
        const parsed = runRequestSchema.safeParse(await readJson(request));
        if (!parsed.success) {
          throw new HttpError(400, "INVALID_RUN_REQUEST", parsed.error.message);
        }
        const { spec, scenario: suppliedScenario } = parsed.data;
        const golden = catalog.get(spec.scenarioId);
        const scenario = suppliedScenario ?? golden?.request.scenario;
        if (!scenario) {
          throw new HttpError(
            404,
            "SCENARIO_NOT_FOUND",
            `Scenario ${spec.scenarioId} was not found`,
          );
        }
        if (
          scenario.id !== spec.scenarioId ||
          scenario.version !== spec.scenarioVersion ||
          scenario.targetId !== spec.targetId
        ) {
          throw new HttpError(
            400,
            "SCENARIO_MISMATCH",
            "RunSpec and scenario identity do not match",
          );
        }
        if (!config.targets.some((target) => target.id === spec.targetId)) {
          throw new HttpError(
            403,
            "TARGET_NOT_ALLOWLISTED",
            "Target is not allowlisted",
          );
        }
        if (scenario.steps.length > spec.maxSteps) {
          throw new HttpError(
            400,
            "MAX_STEPS_EXCEEDED",
            "Scenario exceeds maxSteps",
          );
        }
        const requestValue: ResolvedRunRequest = { spec, scenario };
        const record = createRun(request, requestValue, suppliedScenario);
        sendJson(response, 202, { runId: record.id, status: record.status });
        return;
      }

      if (
        method === "POST" &&
        url.pathname === "/api/maintenance/clear-history"
      ) {
        if (!config.apiToken || config.publicDemo) {
          throw new HttpError(
            403,
            "MAINTENANCE_DISABLED",
            "History clearing requires the protected desktop configuration",
          );
        }
        const active = store
          .list()
          .some((record) => ["queued", "running"].includes(record.status));
        if (active) {
          throw new HttpError(
            409,
            "ACTIVE_RUNS_PRESENT",
            "Finish or cancel active runs before clearing history",
          );
        }
        store.clear();
        await rm(config.artifactsDirectory, { recursive: true, force: true });
        await mkdir(config.artifactsDirectory, { recursive: true });
        await rm(config.evalReportPath, { force: true });
        sendJson(response, 200, { status: "cleared" });
        return;
      }

      const rerunMatch = url.pathname.match(/^\/api\/runs\/([^/]+)\/rerun$/);
      if (method === "POST" && rerunMatch) {
        const source = requireRecord(store, decodeURIComponent(rerunMatch[1]!));
        const requestCopy = JSON.parse(
          JSON.stringify(source.request),
        ) as ResolvedRunRequest;
        const record = createRun(request, requestCopy);
        sendJson(response, 202, {
          runId: record.id,
          status: record.status,
          rerunOf: source.id,
        });
        return;
      }

      const cancelMatch = url.pathname.match(/^\/api\/runs\/([^/]+)\/cancel$/);
      if (method === "POST" && cancelMatch) {
        const id = decodeURIComponent(cancelMatch[1]!);
        requireRecord(store, id);
        const record = worker.cancel(id)!;
        sendJson(response, 200, publicRecord(record));
        return;
      }

      const reportMatch = url.pathname.match(
        /^\/api\/runs\/([^/]+)\/report\.json$/,
      );
      if (method === "GET" && reportMatch) {
        const record = requireRecord(
          store,
          decodeURIComponent(reportMatch[1]!),
        );
        const report = await readReport(record);
        if (!report)
          throw new HttpError(
            409,
            "REPORT_NOT_READY",
            "Report is not available yet",
          );
        sendJson(response, 200, report);
        return;
      }

      const htmlReportMatch = url.pathname.match(
        /^\/api\/runs\/([^/]+)\/report\.html$/,
      );
      if (method === "GET" && htmlReportMatch) {
        const record = requireRecord(
          store,
          decodeURIComponent(htmlReportMatch[1]!),
        );
        if (!record.reportPath) {
          throw new HttpError(
            409,
            "REPORT_NOT_READY",
            "Report is not available yet",
          );
        }
        const body = await readFile(
          path.join(path.dirname(record.reportPath), "report.html"),
        );
        response.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "Content-Security-Policy":
            "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'none'",
          "Cache-Control": "no-store",
        });
        response.end(body);
        return;
      }

      const artifactMatch = url.pathname.match(
        /^\/api\/runs\/([^/]+)\/artifacts\/(.+)$/,
      );
      if (method === "GET" && artifactMatch) {
        const id = decodeURIComponent(artifactMatch[1]!);
        requireRecord(store, id);
        const root = path.resolve(config.artifactsDirectory, id);
        const filePath = path.resolve(
          root,
          decodeURIComponent(artifactMatch[2]!),
        );
        if (!filePath.startsWith(`${root}${path.sep}`)) {
          throw new HttpError(
            403,
            "ARTIFACT_PATH_FORBIDDEN",
            "Artifact path is outside the run directory",
          );
        }
        const body = await readFile(filePath);
        response.writeHead(200, {
          "Content-Type": filePath.endsWith(".png")
            ? "image/png"
            : "application/octet-stream",
          "Cache-Control": "private, max-age=3600",
        });
        response.end(body);
        return;
      }

      const runMatch = url.pathname.match(/^\/api\/runs\/([^/]+)$/);
      if (method === "GET" && runMatch) {
        const record = requireRecord(store, decodeURIComponent(runMatch[1]!));
        sendJson(response, 200, {
          ...publicRecord(record),
          spec: record.request.spec,
          report: await readReport(record),
        });
        return;
      }

      throw new HttpError(404, "ENDPOINT_NOT_FOUND", "Endpoint was not found");
    })().catch((error: unknown) => {
      if (response.headersSent) {
        response.end();
        return;
      }
      const statusCode = error instanceof HttpError ? error.statusCode : 500;
      const code = error instanceof HttpError ? error.code : "INTERNAL_ERROR";
      const message = error instanceof Error ? error.message : String(error);
      sendJson(response, statusCode, { error: { code, message } });
    });
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(config.port, config.host, () => resolve());
  });
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Runner server did not expose a TCP port");
  }

  return {
    baseUrl: `http://${config.host}:${address.port}`,
    store,
    close: async () => {
      await worker.stop();
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
      store.close();
    },
  };
}
