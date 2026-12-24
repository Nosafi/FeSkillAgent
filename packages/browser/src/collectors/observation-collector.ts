import { mkdir } from "node:fs/promises";
import path from "node:path";
import type { Evidence } from "@feqa/contracts";
import type { Page, Response } from "playwright";
import { redactString, redactUrl, redactValue } from "../redaction.js";

export class ObservationCollector {
  private readonly entries: Evidence[] = [];
  private currentStepId: string | undefined;
  private sequence = 0;

  constructor(
    private readonly runId: string,
    private readonly runDirectory: string,
  ) {}

  setStep(stepId: string | undefined): void {
    this.currentStepId = stepId;
  }

  attach(page: Page): void {
    page.on("console", (message) => {
      this.record(
        "console",
        `Console ${message.type()}: ${redactString(message.text())}`,
        {
          level: message.type(),
          text: message.text(),
          location: message.location(),
        },
      );
    });

    page.on("pageerror", (error) => {
      this.record("page_error", `Page error: ${redactString(error.message)}`, {
        name: error.name,
        message: error.message,
        stack: error.stack,
      });
    });

    page.on("requestfailed", (request) => {
      this.record(
        "network",
        `Request failed: ${request.method()} ${redactUrl(request.url())}`,
        {
          method: request.method(),
          url: redactUrl(request.url()),
          resourceType: request.resourceType(),
          error: request.failure()?.errorText ?? "Unknown network failure",
        },
      );
    });

    page.on("response", (response) => {
      if (response.status() >= 400) this.recordFailedResponse(response);
    });
  }

  recordAssertion(
    summary: string,
    data: Record<string, unknown> = {},
  ): Evidence {
    return this.record("assertion", summary, data);
  }

  recordPolicyViolation(
    summary: string,
    data: Record<string, unknown>,
  ): Evidence {
    return this.record("assertion", summary, {
      ...data,
      policyViolation: true,
    });
  }

  recordCheck(
    type: Evidence["type"],
    summary: string,
    data: Record<string, unknown>,
    artifactPath?: string,
  ): Evidence {
    return this.record(type, summary, data, artifactPath);
  }

  async captureScreenshot(page: Page, stepId: string): Promise<Evidence> {
    const directory = path.join(this.runDirectory, "screenshots");
    await mkdir(directory, { recursive: true });
    const artifactPath = `screenshots/${this.runId}-${stepId}-${this.sequence + 1}.png`;
    await page.screenshot({
      path: path.join(this.runDirectory, artifactPath),
      fullPage: true,
      animations: "disabled",
    });
    return this.record(
      "screenshot",
      `Screenshot after step ${stepId}`,
      {
        stepId,
      },
      artifactPath,
    );
  }

  getEvidence(): Evidence[] {
    return [...this.entries];
  }

  getStepEvidence(stepId: string): Evidence[] {
    return this.entries.filter((entry) => entry.stepId === stepId);
  }

  flush(): Promise<void> {
    return Promise.resolve();
  }

  private record(
    type: Evidence["type"],
    summary: string,
    data: Record<string, unknown>,
    artifactPath?: string,
  ): Evidence {
    this.sequence += 1;
    const evidence: Evidence = {
      id: `ev-${this.runId}-${String(this.sequence).padStart(4, "0")}`,
      runId: this.runId,
      ...(this.currentStepId ? { stepId: this.currentStepId } : {}),
      type,
      observedAt: new Date().toISOString(),
      summary,
      ...(artifactPath ? { artifactPath } : {}),
      sanitizedData: redactValue(data),
    };
    this.entries.push(evidence);
    return evidence;
  }

  private recordFailedResponse(response: Response): void {
    this.record(
      "network",
      `HTTP ${response.status()}: ${response.request().method()} ${redactUrl(response.url())}`,
      {
        method: response.request().method(),
        url: redactUrl(response.url()),
        status: response.status(),
        resourceType: response.request().resourceType(),
      },
    );
  }
}
