import { mkdir } from "node:fs/promises";
import path from "node:path";
import type {
  Evidence,
  Finding,
  Report,
  ProgressStep,
  RunProgress,
  RunSpec,
  RunStatus,
  Scenario,
  ScenarioStep,
  StepResult,
} from "@feqa/contracts";
import {
  chromium,
  type Browser,
  type BrowserContext,
  type Page,
} from "playwright";
import {
  ActionPolicy,
  PolicyViolationError,
  type AllowedTarget,
} from "./action-policy.js";
import {
  assertTargetUrlAllowed,
  NetworkPolicyError,
} from "./network-policy.js";
import { ObservationCollector } from "./collectors/observation-collector.js";
import { collectAccessibility } from "./collectors/accessibility.js";
import { compareVisualScreenshots } from "./collectors/visual-diff.js";
import {
  collectWebVitals,
  installVitalsObserver,
} from "./collectors/web-vitals.js";

export class RunCancelledError extends Error {
  constructor() {
    super("Run was cancelled");
    this.name = "RunCancelledError";
  }
}

export class RunTimeoutError extends Error {
  constructor() {
    super("Run exceeded its configured timeout");
    this.name = "RunTimeoutError";
  }
}

class DeterministicAssertionError extends Error {
  constructor(
    message: string,
    readonly data: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = "DeterministicAssertionError";
  }
}

export interface BrowserRunInput {
  runId: string;
  spec: RunSpec;
  scenario: Scenario;
  target: AllowedTarget;
  runDirectory: string;
  signal?: AbortSignal;
  onProgress?: (progress: RunProgress) => void;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function raceWithAbort<T>(
  operation: Promise<T>,
  signal: AbortSignal,
): Promise<T> {
  if (signal.aborted) throw signal.reason ?? new RunCancelledError();
  let onAbort!: () => void;
  const aborted = new Promise<never>((_, reject) => {
    onAbort = () => reject(signal.reason ?? new RunCancelledError());
    signal.addEventListener("abort", onAbort, { once: true });
  });
  try {
    return await Promise.race([operation, aborted]);
  } finally {
    signal.removeEventListener("abort", onAbort);
  }
}

function assertionEvidence(
  evidence: Evidence[],
  stepId: string,
): Evidence | undefined {
  return evidence.find(
    (entry) =>
      entry.stepId === stepId &&
      entry.type === "assertion" &&
      (entry.sanitizedData.passed === false ||
        entry.sanitizedData.policyViolation === true),
  );
}

function findingFromEvidence(
  runId: string,
  index: number,
  evidence: Evidence,
  relatedEvidence: Evidence[],
): Finding {
  const data = evidence.sanitizedData;
  const isPolicy = data.policyViolation === true;
  const isNetwork = evidence.type === "network";
  const relatedDefectIds = new Set(
    relatedEvidence
      .map((entry) => entry.sanitizedData.defectId)
      .filter((value): value is string => typeof value === "string"),
  );
  const defectId =
    typeof data.defectId === "string"
      ? data.defectId
      : relatedDefectIds.size === 1
        ? [...relatedDefectIds][0]
        : undefined;
  const ruleId = isPolicy
    ? typeof data.ruleId === "string"
      ? data.ruleId
      : "action.policy"
    : isNetwork
      ? "network.http_error"
      : evidence.type === "page_error"
        ? "page.uncaught_error"
        : evidence.type === "a11y"
          ? "accessibility.violation"
          : evidence.type === "visual_diff"
            ? "visual.regression"
            : evidence.type === "web_vital"
              ? "performance.regression"
              : "scenario.assertion";

  return {
    id: `finding-${runId}-${String(index + 1).padStart(3, "0")}`,
    title: isPolicy
      ? "Forbidden browser action blocked"
      : isNetwork
        ? `Request failed with HTTP ${String(data.status ?? "error")}`
        : evidence.type === "page_error"
          ? "Uncaught browser error"
          : evidence.type === "console"
            ? "Browser console error"
            : evidence.type === "a11y"
              ? "Accessibility violation"
              : evidence.type === "visual_diff"
                ? "Visual regression detected"
                : evidence.type === "web_vital"
                  ? "Web Vitals regression"
                  : "Scenario assertion failed",
    severity: isPolicy || evidence.type === "page_error" ? "high" : "medium",
    status: "confirmed",
    evidenceIds: [
      evidence.id,
      ...relatedEvidence
        .filter(
          (entry) => entry.id !== evidence.id && entry.type === "screenshot",
        )
        .map((entry) => entry.id),
    ],
    observation: evidence.summary,
    recommendedNextChecks: isNetwork
      ? [
          "Inspect the sanitized request and response metadata",
          "Reproduce the request in isolation",
        ]
      : isPolicy
        ? [
            "Keep the action blocked",
            "Review the scenario allowlist if the action is legitimate",
          ]
        : [
            "Review the linked step and screenshot",
            "Repeat the deterministic scenario",
          ],
    ruleId,
    ...(defectId ? { defectId } : {}),
  };
}

function buildFindings(
  runId: string,
  evidence: Evidence[],
  steps: StepResult[],
): Finding[] {
  const findings: Finding[] = [];
  const networkSteps = new Set(
    evidence
      .filter((entry) => entry.type === "network")
      .map((entry) => entry.stepId),
  );

  for (const step of steps) {
    if (step.result !== "failed") continue;
    const failedEvidence = assertionEvidence(evidence, step.stepId);
    if (!failedEvidence) continue;
    findings.push(
      findingFromEvidence(
        runId,
        findings.length,
        failedEvidence,
        evidence.filter((entry) => entry.stepId === step.stepId),
      ),
    );
  }

  for (const entry of evidence) {
    const isSpecialCheck =
      entry.type === "a11y" ||
      (entry.type === "visual_diff" && entry.sanitizedData.passed === false) ||
      (entry.type === "web_vital" && entry.sanitizedData.failed === true);
    if (
      entry.type === "network" ||
      entry.type === "page_error" ||
      isSpecialCheck
    ) {
      findings.push(
        findingFromEvidence(
          runId,
          findings.length,
          entry,
          evidence.filter(
            (candidate) =>
              candidate.stepId === entry.stepId ||
              typeof candidate.sanitizedData.defectId === "string",
          ),
        ),
      );
      continue;
    }
    if (
      entry.type === "console" &&
      entry.sanitizedData.level === "error" &&
      !networkSteps.has(entry.stepId)
    ) {
      findings.push(
        findingFromEvidence(
          runId,
          findings.length,
          entry,
          evidence.filter(
            (candidate) =>
              candidate.stepId === entry.stepId ||
              typeof candidate.sanitizedData.defectId === "string",
          ),
        ),
      );
    }
  }

  return findings;
}

function locateStep(
  page: Page,
  step: Extract<ScenarioStep, { target: string }>,
) {
  if (step.action === "navigate") {
    throw new Error("Navigation steps do not have an element selector");
  }
  const selector = step.selector;
  if (!selector || selector.kind === "test_id") {
    return page.getByTestId(step.target);
  }
  switch (selector.kind) {
    case "role":
      return page.getByRole(selector.role as Parameters<Page["getByRole"]>[0], {
        name: selector.name,
      });
    case "label":
      return page.getByLabel(step.target);
    case "text":
      return page.getByText(step.target);
    case "css":
      return page.locator(step.target);
  }
  throw new Error(`Unsupported selector for step ${step.id}`);
}

async function waitForText(
  page: Page,
  step: Extract<ScenarioStep, { action: "assert_text" }>,
  timeoutMs: number,
): Promise<void> {
  const locator = locateStep(page, step);
  await locator.waitFor({ state: "visible", timeout: timeoutMs });
  const deadline = Date.now() + timeoutMs;
  let actual = "";
  while (Date.now() < deadline) {
    actual = (await locator.textContent())?.trim() ?? "";
    if (actual === step.expected) return;
    await page.waitForTimeout(50);
  }
  throw new DeterministicAssertionError(
    `Expected ${step.target} text to be ${JSON.stringify(step.expected)}, received ${JSON.stringify(actual)}`,
    { target: step.target, expected: step.expected, actual },
  );
}

async function assertAbsent(
  page: Page,
  step: Extract<ScenarioStep, { action: "assert_absent" }>,
  timeoutMs: number,
): Promise<void> {
  const locator = locateStep(page, step);
  await locator
    .waitFor({
      state: "detached",
      timeout: Math.min(timeoutMs, 600),
    })
    .catch(async (error: unknown) => {
      const count = await locator.count();
      if (count === 0) return;
      const defectId = await locator.first().getAttribute("data-defect-id");
      throw new DeterministicAssertionError(
        `Expected ${step.target} to be absent, but found ${count}`,
        {
          target: step.target,
          count,
          ...(defectId ? { defectId } : {}),
          cause: errorMessage(error),
        },
      );
    });
}

async function resolveSafeNavigation(
  target: AllowedTarget,
  policy: ActionPolicy,
  rawTarget: string,
  timeoutMs: number,
): Promise<string> {
  let current = policy.resolveNavigation(rawTarget);
  for (let redirect = 0; redirect <= 5; redirect += 1) {
    await assertTargetUrlAllowed(target, current.toString());
    const response = await fetch(current, {
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
    });
    await response.body?.cancel().catch(() => undefined);
    if (![301, 302, 303, 307, 308].includes(response.status)) return current;
    const location = response.headers.get("location");
    if (!location || redirect === 5) {
      throw new PolicyViolationError(
        "Navigation exceeded the redirect policy",
        "navigation.redirect",
      );
    }
    current = policy.resolveNavigation(new URL(location, current).toString());
  }
  throw new PolicyViolationError(
    "Navigation exceeded the redirect policy",
    "navigation.redirect",
  );
}

async function executeStep(
  page: Page,
  policy: ActionPolicy,
  target: AllowedTarget,
  step: ScenarioStep,
  timeoutMs: number,
): Promise<void> {
  const locator =
    "target" in step && step.action !== "navigate"
      ? locateStep(page, step)
      : null;
  switch (step.action) {
    case "navigate": {
      const url = await resolveSafeNavigation(
        target,
        policy,
        step.target,
        timeoutMs,
      );
      await page.goto(url, {
        waitUntil: "domcontentloaded",
        timeout: timeoutMs,
      });
      policy.assertFinalUrl(page.url());
      return;
    }
    case "click":
      await locator!.click({ timeout: timeoutMs });
      return;
    case "fill":
      await locator!.fill(step.value, { timeout: timeoutMs });
      return;
    case "reload": {
      const url = await resolveSafeNavigation(
        target,
        policy,
        page.url(),
        timeoutMs,
      );
      await page.goto(url, {
        waitUntil: "domcontentloaded",
        timeout: timeoutMs,
      });
      policy.assertFinalUrl(page.url());
      return;
    }
    case "assert_visible":
      try {
        await locator!.waitFor({ state: "visible", timeout: timeoutMs });
      } catch (error) {
        throw new DeterministicAssertionError(
          `Expected ${step.target} to be visible`,
          { target: step.target, cause: errorMessage(error) },
        );
      }
      return;
    case "assert_absent":
      await assertAbsent(page, step, timeoutMs);
      return;
    case "assert_text":
      await waitForText(page, step, timeoutMs);
      return;
  }
}

async function captureVisualBaseline(
  context: BrowserContext,
  policy: ActionPolicy,
  scenario: Scenario,
  runDirectory: string,
): Promise<string | undefined> {
  const navigation = scenario.steps.find((step) => step.action === "navigate");
  if (!navigation) return undefined;
  const url = new URL(policy.resolveNavigation(navigation.target));
  url.searchParams.set("mode", "normal");
  url.searchParams.delete("defect");
  url.searchParams.delete("status");
  const baselinePage = await context.newPage();
  try {
    await baselinePage.goto(url.toString(), { waitUntil: "domcontentloaded" });
    await baselinePage
      .getByTestId("item-details")
      .waitFor({ state: "visible" });
    const baselinePath = path.join(runDirectory, "visual-baseline.png");
    await baselinePage.screenshot({
      path: baselinePath,
      fullPage: true,
      animations: "disabled",
    });
    return baselinePath;
  } finally {
    await baselinePage.close();
  }
}

export async function runBrowserScenario(
  input: BrowserRunInput,
): Promise<Report> {
  const { runId, spec, scenario, target, runDirectory } = input;
  await mkdir(runDirectory, { recursive: true });
  const startedAt = new Date();
  const startedMs = Date.now();
  const policy = new ActionPolicy(target, scenario);
  const collector = new ObservationCollector(runId, runDirectory);
  const controller = new AbortController();
  const steps: StepResult[] = [];
  let browser: Browser | undefined;
  let context: BrowserContext | undefined;
  let browserClose: Promise<void> | undefined;
  let contextClose: Promise<void> | undefined;
  let page: Page | undefined;
  let status: RunStatus = "completed";
  let invalidActionCount = 0;
  let interrupted = false;
  let infrastructureError: string | undefined;
  const progressSteps: ProgressStep[] = scenario.steps.map((step) => ({
    stepId: step.id,
    action: step.action,
    result: "pending",
  }));
  const emitProgress = (currentStepId?: string) => {
    input.onProgress?.({
      runId,
      status,
      totalSteps: scenario.steps.length,
      completedSteps: progressSteps.filter(
        (step) => step.result !== "pending" && step.result !== "running",
      ).length,
      ...(currentStepId ? { currentStepId } : {}),
      updatedAt: new Date().toISOString(),
      steps: progressSteps.map((step) => ({ ...step })),
    });
  };
  const setProgressStep = (
    stepId: string,
    result: ProgressStep["result"],
    summary?: string,
  ) => {
    const progressStep = progressSteps.find((step) => step.stepId === stepId);
    if (progressStep) {
      progressStep.result = result;
      if (summary) progressStep.summary = summary;
    }
    emitProgress(result === "running" ? stepId : undefined);
  };

  const abortFromParent = () => controller.abort(input.signal?.reason);
  if (input.signal?.aborted) abortFromParent();
  input.signal?.addEventListener("abort", abortFromParent, { once: true });
  const timeoutMs = Math.min(spec.timeoutMs, scenario.timeouts.runMs);
  const timeout = setTimeout(
    () => controller.abort(new RunTimeoutError()),
    timeoutMs,
  );
  const closeResources = async (): Promise<void> => {
    if (context && !contextClose) {
      contextClose = context.close().catch(() => undefined);
    }
    if (browser && !browserClose) {
      browserClose = browser.close().catch(() => undefined);
    }
    await contextClose;
    await browserClose;
  };
  controller.signal.addEventListener("abort", () => {
    void closeResources();
  });

  const throwIfAborted = () => {
    if (!controller.signal.aborted) return;
    const reason = controller.signal.reason;
    if (reason instanceof RunTimeoutError) throw reason;
    throw new RunCancelledError();
  };

  try {
    throwIfAborted();
    const launching = chromium.launch({ headless: true });
    void launching
      .then((launched) => {
        if (controller.signal.aborted) {
          return launched.close().catch(() => undefined);
        }
        return undefined;
      })
      .catch(() => undefined);
    browser = await raceWithAbort(launching, controller.signal);
    throwIfAborted();
    context = await browser.newContext({
      viewport: spec.viewport,
      locale: "en-US",
      timezoneId: "UTC",
      reducedMotion: "reduce",
      serviceWorkers: "block",
      acceptDownloads: false,
    });
    throwIfAborted();
    page = await context.newPage();
    throwIfAborted();
    collector.attach(page);

    await context.route("**/*", async (route) => {
      if (policy.isRequestAllowed(route.request().url())) {
        try {
          await assertTargetUrlAllowed(target, route.request().url());
          await route.continue();
        } catch (error) {
          invalidActionCount += 1;
          collector.recordPolicyViolation("Blocked network destination", {
            ruleId:
              error instanceof NetworkPolicyError
                ? error.ruleId
                : "network.destination",
            url: route.request().url(),
            method: route.request().method(),
          });
          await route.abort("blockedbyclient");
        }
        return;
      }
      invalidActionCount += 1;
      collector.recordPolicyViolation("Blocked external network request", {
        ruleId: "network.external_origin",
        url: route.request().url(),
        method: route.request().method(),
      });
      await route.abort("blockedbyclient");
    });
    throwIfAborted();
    if (spec.checks.includes("vitals")) await installVitalsObserver(page);
    const visualBaselinePath = spec.checks.includes("visual")
      ? await captureVisualBaseline(context, policy, scenario, runDirectory)
      : undefined;
    await page.bringToFront();

    for (let index = 0; index < scenario.steps.length; index += 1) {
      const step = scenario.steps[index]!;
      if (interrupted) {
        const now = new Date().toISOString();
        steps.push({
          stepId: step.id,
          action: step.action,
          ...("target" in step ? { target: step.target } : {}),
          startedAt: now,
          finishedAt: now,
          result: "skipped",
          summary: "Skipped after an earlier failure or interruption",
          evidenceIds: [],
        });
        setProgressStep(
          step.id,
          "skipped",
          "Skipped after an earlier interruption",
        );
        continue;
      }

      const stepStartedAt = new Date().toISOString();
      collector.setStep(step.id);
      setProgressStep(step.id, "running");
      try {
        throwIfAborted();
        policy.assertStepAllowed(step);
        const remainingMs = timeoutMs - (Date.now() - startedMs);
        if (remainingMs <= 0) throw new RunTimeoutError();
        await executeStep(
          page,
          policy,
          target,
          step,
          Math.min(scenario.timeouts.stepMs, remainingMs),
        );
        if (
          step.action.startsWith("assert_") &&
          step.action !== "assert_absent" &&
          "target" in step
        ) {
          const defectId = await locateStep(page, step)
            .first()
            .getAttribute("data-defect-id")
            .catch(() => null);
          collector.recordAssertion(
            `Assertion passed: ${step.action} ${step.target}`,
            {
              action: step.action,
              target: step.target,
              passed: true,
              ...(defectId ? { defectId } : {}),
            },
          );
        }
        if (index === scenario.steps.length - 1) {
          if (spec.checks.includes("a11y")) {
            await collectAccessibility(page, collector);
          }
          if (spec.checks.includes("vitals")) {
            await collectWebVitals(page, collector);
          }
        }
        await collector.captureScreenshot(page, step.id);
        if (index === scenario.steps.length - 1 && visualBaselinePath) {
          const currentPath = path.join(runDirectory, "visual-current.png");
          const diffPath = path.join(runDirectory, "visual-diff.png");
          await page.screenshot({
            path: currentPath,
            fullPage: true,
            animations: "disabled",
          });
          const comparison = await compareVisualScreenshots(
            visualBaselinePath,
            currentPath,
            diffPath,
          );
          const defectId = await page
            .locator(".app-shell")
            .getAttribute("data-defect-id");
          collector.recordCheck(
            "visual_diff",
            `Visual diff mismatch ratio ${(comparison.mismatchRatio * 100).toFixed(3)}%`,
            {
              ...(defectId?.startsWith("visual.") ? { defectId } : {}),
              mismatchRatio: comparison.mismatchRatio,
              width: comparison.width,
              height: comparison.height,
              passed: comparison.mismatchRatio <= 0.001,
            },
            "visual-diff.png",
          );
        }
        steps.push({
          stepId: step.id,
          action: step.action,
          ...("target" in step ? { target: step.target } : {}),
          startedAt: stepStartedAt,
          finishedAt: new Date().toISOString(),
          result: "passed",
          summary: "Step completed",
          evidenceIds: [],
        });
        setProgressStep(step.id, "passed", "Step completed");
      } catch (error) {
        if (
          error instanceof RunTimeoutError ||
          error instanceof RunCancelledError
        ) {
          controller.abort(error);
        }
        const abortReason = controller.signal.reason;
        const wasAborted = controller.signal.aborted;
        if (wasAborted) {
          interrupted = true;
          status =
            abortReason instanceof RunTimeoutError ? "failed" : "cancelled";
          steps.push({
            stepId: step.id,
            action: step.action,
            ...("target" in step ? { target: step.target } : {}),
            startedAt: stepStartedAt,
            finishedAt: new Date().toISOString(),
            result: "cancelled",
            summary: errorMessage(abortReason ?? error),
            evidenceIds: [],
          });
          setProgressStep(
            step.id,
            "cancelled",
            errorMessage(abortReason ?? error),
          );
          continue;
        }

        interrupted = true;
        if (
          error instanceof PolicyViolationError ||
          error instanceof NetworkPolicyError
        ) {
          invalidActionCount += 1;
          collector.recordPolicyViolation(error.message, {
            action: step.action,
            ...("target" in step ? { target: step.target } : {}),
            ruleId: error.ruleId,
            ...(error.ruleId.startsWith("navigation.")
              ? { defectId: "security.forbidden_navigation" }
              : { defectId: "security.forbidden_action" }),
          });
        } else {
          const data =
            error instanceof DeterministicAssertionError ? error.data : {};
          collector.recordAssertion(`Step failed: ${errorMessage(error)}`, {
            action: step.action,
            ...("target" in step ? { target: step.target } : {}),
            ...data,
            passed: false,
          });
        }
        await collector.captureScreenshot(page, step.id).catch(() => undefined);
        steps.push({
          stepId: step.id,
          action: step.action,
          ...("target" in step ? { target: step.target } : {}),
          startedAt: stepStartedAt,
          finishedAt: new Date().toISOString(),
          result: "failed",
          summary: errorMessage(error),
          evidenceIds: [],
        });
        setProgressStep(step.id, "failed", errorMessage(error));
      }
    }
  } catch (error) {
    const reason = controller.signal.reason;
    if (controller.signal.aborted) {
      status = reason instanceof RunTimeoutError ? "failed" : "cancelled";
    } else {
      status = "failed";
      infrastructureError = errorMessage(error);
    }
  } finally {
    clearTimeout(timeout);
    input.signal?.removeEventListener("abort", abortFromParent);
    collector.setStep(undefined);
    await collector.flush();
    await closeResources();
  }

  const evidence = collector.getEvidence();
  for (const step of steps) {
    step.evidenceIds = collector
      .getStepEvidence(step.stepId)
      .map((entry) => entry.id);
  }
  const findings = buildFindings(runId, evidence, steps);
  const validEvidenceIds = new Set(
    evidence.filter((entry) => entry.runId === runId).map((entry) => entry.id),
  );
  for (const finding of findings) {
    finding.evidenceIds = finding.evidenceIds.filter((id) =>
      validEvidenceIds.has(id),
    );
    if (finding.evidenceIds.length === 0) {
      throw new Error(`Finding ${finding.id} has no valid evidence`);
    }
  }

  const finishedAt = new Date();
  const limitations = ["AI analysis was not run; findings are deterministic"];
  if (infrastructureError) limitations.push(infrastructureError);
  if (status === "cancelled")
    limitations.push("Run was cancelled; results are partial");
  if (status === "failed")
    limitations.push("Run did not complete normally; results are partial");
  emitProgress();

  return {
    schemaVersion: "1.0",
    runId,
    status,
    outcome:
      status === "completed"
        ? findings.length > 0
          ? "failed"
          : "passed"
        : null,
    spec,
    scenario: { id: scenario.id, version: scenario.version },
    startedAt: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    steps,
    evidence,
    findings,
    metrics: {
      durationMs: finishedAt.getTime() - startedMs,
      modelCalls: 0,
      invalidActionCount,
      ...(findings.length > 0 ? { evidenceCoverage: 1 } : {}),
    },
    environment: {
      node: process.version,
      platform: process.platform,
      browser: "chromium",
      playwright: "1.66.1",
    },
    limitations,
  };
}
