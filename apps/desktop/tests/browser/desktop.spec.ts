import { test, expect } from "@playwright/test";
import { _electron as electron } from "playwright";
import path from "node:path";
import { readFile } from "node:fs/promises";
import type { DesktopBridge } from "../../src/contracts.js";

test("desktop starts embedded services and executes real browser checks", async () => {
  const userData = test.info().outputPath("user-data-данные с пробелами");
  const application = await electron.launch({
    args: ["."],
    cwd: path.resolve(import.meta.dirname, "../.."),
    env: {
      ...process.env,
      FEQA_DESKTOP_USER_DATA: userData,
    },
  });
  try {
    const page = await application.firstWindow();
    await page.waitForURL(/^http:\/\/127\.0\.0.1:\d+\/?$/, {
      timeout: 90_000,
    });
    await expect(
      page.getByRole("heading", { name: "Frontend Quality Agent" }),
    ).toBeVisible();
    const rendererSecurity = await page.evaluate(() => ({
      nodeIntegration: typeof (
        window as Window & { require?: unknown; process?: unknown }
      ).require,
      desktopBridge:
        "feqaDesktop" in (window as Window & { feqaDesktop?: unknown }),
    }));
    expect(rendererSecurity).toEqual({
      nodeIntegration: "undefined",
      desktopBridge: true,
    });

    await page
      .getByTestId("scenario-select")
      .selectOption("week2-load-inventory-en");
    await page.getByTestId("run-check").click();
    await expect(page.locator(".metric-grid")).toContainText("passed", {
      timeout: 60_000,
    });
    await expect(page.getByText("No confirmed defects")).toBeVisible();

    await page.getByRole("link", { name: /Back to runs|Назад/ }).click();
    await page.getByTestId("scenario-select").selectOption("week2-api-error");
    await page.getByTestId("run-check").click();
    await expect(page.locator(".finding-card").first()).toContainText(
      "Request failed with HTTP 503",
      { timeout: 60_000 },
    );
    await expect(page.locator(".evidence-list")).toContainText("network");

    await page.getByRole("link", { name: "Settings", exact: true }).click();
    await page.getByLabel("Provider name").fill("desktop-test");
    await page.getByTestId("save-settings").click();
    await expect(page.getByRole("status")).toContainText("Scenario saved");
    await page.getByRole("button", { name: "Test connection" }).click();
    await expect(page.getByRole("status")).toContainText(
      "Mock provider is ready offline",
    );
    await page.getByRole("link", { name: "Runs", exact: true }).click();
    await page.getByTestId("scenario-select").selectOption("week2-api-error");
    await page.getByLabel("AI summary").check();
    await page.getByTestId("run-check").click();
    await expect(
      page.getByRole("heading", { name: "AI analysis" }),
    ).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.locator(".metric-grid")).toContainText("$0");

    await page.getByRole("link", { name: "Scenarios", exact: true }).click();
    await page.getByRole("button", { name: "New scenario" }).click();
    await page.getByLabel("ID", { exact: true }).fill("custom-desktop-e2e");
    await page.getByRole("button", { name: "Save and run" }).click();
    await expect(page.locator(".metric-grid")).toContainText("passed", {
      timeout: 60_000,
    });

    const configuration = await page.evaluate(async () => {
      const bridge = (window as unknown as { feqaDesktop: DesktopBridge })
        .feqaDesktop;
      const current = await bridge.getConfig();
      await bridge.saveConfig({
        ...current.config,
        ui: { locale: "ru" },
      });
      await bridge.setApiKey("desktop-test-secret");
      const configured = await bridge.getConfig();
      const configPath = await bridge.exportConfig();
      const diagnosticsPath = await bridge.exportDiagnostics();
      await bridge.clearApiKey();
      return {
        locale: configured.config.ui.locale,
        apiKeyConfigured: configured.apiKeyConfigured,
        configPath,
        diagnosticsPath,
      };
    });
    expect(configuration.locale).toBe("ru");
    expect(configuration.apiKeyConfigured).toBe(true);
    expect(await readFile(configuration.configPath, "utf8")).not.toContain(
      "desktop-test-secret",
    );
    expect(await readFile(configuration.diagnosticsPath, "utf8")).not.toContain(
      "desktop-test-secret",
    );
  } finally {
    await application.close();
  }
  const restarted = await electron.launch({
    args: ["."],
    cwd: path.resolve(import.meta.dirname, "../.."),
    env: { ...process.env, FEQA_DESKTOP_USER_DATA: userData },
  });
  try {
    const page = await restarted.firstWindow();
    await page.waitForURL(/^http:\/\/127\.0\.0.1:\d+\/?$/, {
      timeout: 90_000,
    });
    const persisted = await page.evaluate(async () => {
      const bridge = (window as unknown as { feqaDesktop: DesktopBridge })
        .feqaDesktop;
      return bridge.getConfig();
    });
    expect(persisted.config.ui.locale).toBe("ru");
    expect(persisted.apiKeyConfigured).toBe(false);
    await page.goto(`${new URL(page.url()).origin}/scenarios`);
    await expect(
      page.getByRole("button", { name: /custom-desktop-e2e/ }),
    ).toBeVisible();
  } finally {
    await restarted.close();
  }
});
