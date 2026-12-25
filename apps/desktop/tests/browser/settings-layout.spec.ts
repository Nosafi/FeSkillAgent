import { test, expect } from "@playwright/test";
import { _electron as electron } from "playwright";
import path from "node:path";

function bottom(box: { y: number; height: number }): number {
  return box.y + box.height;
}

test("settings sections and actions have consistent spacing at desktop and narrow widths", async () => {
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
    await page.setViewportSize({ width: 1100, height: 850 });
    await page.goto(`${new URL(page.url()).origin}/settings`);
    await page.getByTestId("add-target").click();

    const secret = (await page
      .getByLabel("Langfuse secret key")
      .boundingBox())!;
    const targets = (await page
      .getByRole("heading", { name: "Targets" })
      .boundingBox())!;
    expect(targets.y - bottom(secret)).toBeGreaterThanOrEqual(24);

    const addTarget = (await page.getByTestId("add-target").boundingBox())!;
    const hint = (await page
      .locator(".settings-form > .field-hint")
      .first()
      .boundingBox())!;
    expect(hint.y - bottom(addTarget)).toBeGreaterThanOrEqual(20);

    const save = (await page.getByTestId("save-settings").boundingBox())!;
    expect(save.y - bottom(hint)).toBeGreaterThanOrEqual(20);
    await page.screenshot({
      path: test.info().outputPath("settings-desktop.png"),
      fullPage: true,
    });

    await page.setViewportSize({ width: 560, height: 800 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);
    const saveBox = (await page.getByTestId("save-settings").boundingBox())!;
    const testBox = (await page
      .getByRole("button", { name: "Test connection", exact: true })
      .last()
      .boundingBox())!;
    expect(testBox.y).toBeGreaterThan(bottom(saveBox));
    await page.screenshot({
      path: test.info().outputPath("settings-narrow.png"),
      fullPage: true,
    });
  } finally {
    await application.close();
  }
});
