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
});
