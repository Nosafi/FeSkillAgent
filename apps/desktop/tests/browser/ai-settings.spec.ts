import { test, expect } from "@playwright/test";
import { _electron as electron } from "playwright";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { readFile } from "node:fs/promises";
import type { DesktopBridge } from "../../src/contracts.js";

test("desktop applies OpenAI-compatible settings and records usage and cost", async () => {
  const provider = createServer((request, response) => {
    void (async () => {
      const chunks: Buffer[] = [];
      for await (const chunk of request) chunks.push(Buffer.from(chunk));
      const body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
        messages?: Array<{ content?: string }>;
        model?: string;
      };
      const connectionTest =
        body.messages?.[0]?.content?.includes("Return only");
      const output = connectionTest
        ? { ok: true }
        : {
            summary: "Local OpenAI-compatible provider summary",
            confirmedFindings: [],
            unverifiedHypotheses: [],
            recommendedNextChecks: ["Repeat the deterministic scenario"],
            confidence: 0.9,
            limitations: ["Local protocol test provider"],
          };
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(
        JSON.stringify({
          id: "chatcmpl-desktop-test",
          object: "chat.completion",
          created: 1,
          model: body.model,
          choices: [
            {
              index: 0,
              message: { role: "assistant", content: JSON.stringify(output) },
              finish_reason: "stop",
            },
          ],
          usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 },
        }),
      );
    })().catch(() => {
      response.writeHead(500);
      response.end();
    });
  });
  await new Promise<void>((resolve) =>
    provider.listen(0, "127.0.0.1", resolve),
  );
  const providerPort = (provider.address() as AddressInfo).port;
  const application = await electron.launch({
    args: ["."],
    cwd: path.resolve(import.meta.dirname, "../.."),
    env: {
      ...process.env,
      FEQA_DESKTOP_USER_DATA: test.info().outputPath("user-data"),
    },
  });
  try {
    const page = await application.firstWindow();
    await page.waitForURL(/^http:\/\/127\.0\.0.1:\d+\/?$/, {
      timeout: 90_000,
    });
    await page.goto(`${new URL(page.url()).origin}/settings`);
    await page
      .getByTestId("settings-provider")
      .selectOption("openai-compatible");
    await page.getByLabel("Provider name").fill("local-test-provider");
    await page
      .getByTestId("settings-base-url")
      .fill(`http://127.0.0.1:${providerPort}/v1`);
    await page.getByTestId("settings-model").fill("provider-test-model");
    await page.getByLabel(/API key/).fill("protocol-test-secret");
    await page.getByLabel("Input price / 1M USD").fill("1");
    await page.getByLabel("Output price / 1M USD").fill("2");
    await page.getByLabel("Per-run cap USD").fill("1");
    await page.getByLabel("Global budget USD").fill("2");
    await page.getByTestId("save-settings").click();
    await expect(page.getByRole("status")).toContainText("Scenario saved");
    await page.getByRole("button", { name: "Test connection" }).click();
    await expect(page.getByRole("status")).toContainText(
      "OpenAI-compatible provider connection succeeded",
    );

    await page.getByRole("link", { name: "Runs", exact: true }).click();
    await page.getByTestId("scenario-select").selectOption("week2-api-error");
    await page.getByLabel("AI summary").check();
    await expect(page.getByLabel("Model", { exact: true })).toHaveValue(
      "provider-test-model",
    );
    await page.getByTestId("run-check").click();
    await expect(
      page.getByText("Local OpenAI-compatible provider summary"),
    ).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.locator(".metric-grid")).toContainText("$0.00005");
    const runId = page.url().split("/").pop()!;
    const run = (await (
      await page.request.get(
        `${new URL(page.url()).origin}/api/runner/runs/${runId}`,
      )
    ).json()) as {
      report: { metrics: { inputTokens: number; outputTokens: number } };
    };
    expect(run.report.metrics.inputTokens).toBe(10);
    expect(run.report.metrics.outputTokens).toBe(20);

    const exportPath = await page.evaluate(async () => {
      const bridge = (window as unknown as { feqaDesktop: DesktopBridge })
        .feqaDesktop;
      return bridge.exportConfig();
    });
    expect(await readFile(exportPath, "utf8")).not.toContain(
      "protocol-test-secret",
    );
  } finally {
    await application.close();
    await new Promise<void>((resolve, reject) =>
      provider.close((error) => (error ? reject(error) : resolve())),
    );
  }
});
