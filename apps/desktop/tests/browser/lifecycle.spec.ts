import { test, expect } from "@playwright/test";
import { _electron as electron } from "playwright";
import path from "node:path";

test("desktop cancellation and rerun preserve run history", async () => {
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
    console.log("lifecycle: launched");
    await page.waitForURL(/^http:\/\/127\.0\.0.1:\d+\/?$/, {
      timeout: 90_000,
    });
    await page
      .getByTestId("scenario-select")
      .selectOption("week2-equip-reconnect");
    await page.getByTestId("run-check").click();
    await page.waitForURL(/\/runs\/[a-f0-9-]+/);
    const originalUrl = page.url();
    await page.getByRole("button", { name: "Cancel run" }).click();
    console.log("lifecycle: cancel clicked");
    await expect(page.locator(".status-cancelled")).toBeVisible({
      timeout: 30_000,
    });
    await page.getByTestId("rerun-run").click();
    console.log("lifecycle: rerun clicked");
    await expect(page).not.toHaveURL(originalUrl);
    await expect(page.locator(".metric-grid")).toContainText("passed", {
      timeout: 60_000,
    });
    const original = await page.request.get(
      `${new URL(originalUrl).origin}/api/runner/runs/${originalUrl.split("/").pop()}`,
    );
    expect(original.ok()).toBe(true);
    expect((await original.json()).status).toBe("cancelled");
    console.log("lifecycle: assertions complete");
  } finally {
    console.log("lifecycle: closing app");
    await application.close();
  }
});
