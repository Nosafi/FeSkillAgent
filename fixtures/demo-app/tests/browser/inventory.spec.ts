import { expect, test } from "@playwright/test";

test("inventory state survives reconnect and reload in both locales", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto("/?mode=normal&lang=en");
  await expect(
    page.getByRole("heading", { name: "Field inventory", exact: true }),
  ).toBeVisible();

  await page.getByTestId("item-ember-blade").click();
  await page.getByTestId("equip-toggle").click();
  await expect(page.getByTestId("equipped-state")).toHaveText("Equipped");

  await page.getByRole("button", { name: "Simulate reconnect" }).click();
  await expect(page.getByTestId("connection-status")).toHaveText(
    "Reconnecting",
  );
  await expect(page.getByTestId("connection-status")).toHaveText("Online");
  await expect(page.getByTestId("equipped-state")).toBeVisible();

  await page.reload();
  await expect(page.getByTestId("equipped-state")).toBeVisible();
  await expect(page.getByTestId("equip-toggle")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.getByRole("button", { name: "Switch language" }).click();
  await expect(
    page.getByRole("heading", { name: "Полевой инвентарь", exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId("equipped-state")).toHaveText("Экипирован");
  expect(pageErrors).toEqual([]);
});

test("api_error fixture produces a real 503 and a labelled error state", async ({
  page,
}) => {
  const responsePromise = page.waitForResponse(
    (response) =>
      response.url().includes("/api/inventory") && response.status() === 503,
  );

  await page.goto("/?mode=api_error&lang=en");
  const response = await responsePromise;

  expect(response.status()).toBe(503);
  await expect(page.getByTestId("inventory-error")).toBeVisible();
  await expect(page.getByTestId("inventory-error")).toHaveAttribute(
    "data-defect-id",
    "api.inventory.unavailable",
  );
});

test("normal fixture rejects a transfer above the available quantity", async ({
  page,
}) => {
  await page.goto("/?mode=normal&lang=en");
  await page.getByTestId("item-starlight-vial").click();
  await page.getByTestId("transfer-amount").fill("99");
  await page.getByRole("button", { name: "Transfer", exact: true }).click();

  await expect(page.getByTestId("transfer-error")).toContainText("from 1 to 6");
  await expect(page.getByTestId("transfer-defect")).toHaveCount(0);
});

test("validation_bug fixture exposes its stable defect label", async ({
  page,
}) => {
  await page.goto("/?mode=validation_bug&lang=en");
  await page.getByTestId("item-starlight-vial").click();
  await page.getByTestId("transfer-amount").fill("99");
  await page.getByRole("button", { name: "Transfer", exact: true }).click();

  await expect(page.getByTestId("transfer-defect")).toHaveAttribute(
    "data-defect-id",
    "validation.transfer.bounds",
  );
  await expect(page.getByTestId("transfer-defect")).toContainText("99");
});
