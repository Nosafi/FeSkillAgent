import { expect, test } from "@playwright/test";

test("reviewer starts a scenario from Web UI and sees evidence-backed findings", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByTestId("scenario-select")).toBeVisible();
  await page.getByTestId("scenario-select").selectOption("week2-api-error");
  await page.getByTestId("run-check").click();

  await expect(page).toHaveURL(/\/runs\/[a-f0-9-]+/);
  await expect(
    page.getByRole("heading", { name: "Deterministic findings" }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(
    page.getByText("Request failed with HTTP 503").first(),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Evidence", exact: true }),
  ).toBeVisible();
});

test("Web UI switches to Russian", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("web-language").click();
  await expect(
    page.getByRole("heading", { name: "Новая проверка качества" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Новая проверка качества" }),
  ).toBeVisible();
});

test("visual evidence viewer shows baseline, current, and diff and rerun creates a new run", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("scenario-select").selectOption("week4-visual-layout");
  await page.getByTestId("run-check").click();

  await expect(page.getByTestId("artifact-stage")).toBeVisible({
    timeout: 45_000,
  });
  await expect(page.getByRole("figure")).toHaveCount(3);
  await expect(page.getByText("Baseline", { exact: true })).toBeVisible();
  await expect(page.getByText("Current", { exact: true })).toBeVisible();
  await expect(page.getByText("Diff", { exact: true })).toBeVisible();
  const originalUrl = page.url();

  await page.getByTestId("rerun-run").click();
  await expect(page).not.toHaveURL(originalUrl);
  await expect(page).toHaveURL(/\/runs\/[a-f0-9-]+/);
});

test("custom scenario can be created, exported, run, and deleted", async ({
  page,
}) => {
  await page.goto("/scenarios");
  await page.getByRole("button", { name: "New scenario" }).click();
  await page.getByLabel("ID", { exact: true }).fill("custom-web-e2e");
  await page.getByRole("button", { name: "Save and run" }).click();
  await expect(page.locator(".metric-grid")).toContainText("passed", {
    timeout: 30_000,
  });
  await page.goto("/scenarios");
  await expect(
    page.getByRole("button", { name: /custom-web-e2e/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: /custom-web-e2e/ }).click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export JSON" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("custom-web-e2e.json");
  page.on("dialog", (dialog) => void dialog.accept());
  await page
    .getByRole("button", { name: "Delete", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("button", { name: /custom-web-e2e/ }),
  ).toHaveCount(0);
  const exportedPath = await download.path();
  expect(exportedPath).not.toBeNull();
  await page.locator('input[type="file"]').setInputFiles(exportedPath!);
  await expect(page.getByLabel("ID", { exact: true })).toHaveValue(
    "custom-web-e2e",
  );
  await page
    .getByRole("button", { name: "Save scenario", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Delete", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("button", { name: /custom-web-e2e/ }),
  ).toHaveCount(0);
});
