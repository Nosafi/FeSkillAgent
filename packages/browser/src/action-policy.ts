import type { Scenario, ScenarioStep } from "@feqa/contracts";

export interface AllowedTarget {
  id: string;
  baseUrl: string;
  allowedNavigations?: string[];
  allowPrivateNetwork?: boolean;
  timeoutMs?: number;
}

export class PolicyViolationError extends Error {
  constructor(
    message: string,
    readonly ruleId: string,
  ) {
    super(message);
    this.name = "PolicyViolationError";
  }
}

export class ActionPolicy {
  private readonly origin: string;

  constructor(
    readonly target: AllowedTarget,
    private readonly scenario: Scenario,
  ) {
    this.origin = new URL(target.baseUrl).origin;
  }

  assertStepAllowed(step: ScenarioStep): void {
    if (!this.scenario.allowedActions.includes(step.action)) {
      throw new PolicyViolationError(
        `Action ${step.action} is not allowed by the scenario`,
        "action.not_allowlisted",
      );
    }

    const stepTarget = "target" in step ? step.target : "";
    if (
      this.scenario.forbiddenActions.includes(step.action) ||
      this.scenario.forbiddenActions.includes(`${step.action}:${stepTarget}`)
    ) {
      throw new PolicyViolationError(
        `Action ${step.action} is explicitly forbidden`,
        "action.forbidden",
      );
    }

    if (step.action === "navigate") {
      this.resolveNavigation(step.target);
    }
  }

  resolveNavigation(rawTarget: string): string {
    let url: URL;
    try {
      url = new URL(rawTarget, this.target.baseUrl);
    } catch {
      throw new PolicyViolationError(
        "Navigation URL is invalid",
        "navigation.invalid_url",
      );
    }

    if (
      (url.protocol !== "http:" && url.protocol !== "https:") ||
      url.username ||
      url.password
    ) {
      throw new PolicyViolationError(
        "Navigation protocol or credentials are not allowed",
        "navigation.protocol",
      );
    }

    if (url.origin !== this.origin) {
      throw new PolicyViolationError(
        `Navigation to ${url.origin} is outside the target allowlist`,
        "navigation.external_origin",
      );
    }

    const pathAllowed = this.scenario.allowedNavigations.some(
      (allowed) => allowed === "*" || url.pathname.startsWith(allowed),
    );
    const targetPathAllowed =
      !this.target.allowedNavigations ||
      this.target.allowedNavigations.some(
        (allowed) => allowed === "*" || url.pathname.startsWith(allowed),
      );
    if (!pathAllowed || !targetPathAllowed) {
      throw new PolicyViolationError(
        `Navigation path ${url.pathname} is not allowlisted`,
        "navigation.path",
      );
    }

    return url.toString();
  }

  assertFinalUrl(rawUrl: string): void {
    const finalUrl = new URL(rawUrl);
    if (finalUrl.origin !== this.origin) {
      throw new PolicyViolationError(
        `Redirect to ${finalUrl.origin} is outside the target allowlist`,
        "navigation.redirect",
      );
    }
  }

  isRequestAllowed(rawUrl: string): boolean {
    if (rawUrl.startsWith("data:") || rawUrl.startsWith("blob:")) return true;
    try {
      const url = new URL(rawUrl);
      return (
        (url.protocol === "http:" || url.protocol === "https:") &&
        url.origin === this.origin
      );
    } catch {
      return false;
    }
  }
}
