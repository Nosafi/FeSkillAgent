import { test, expect } from "@playwright/test";
import { _electron as electron } from "playwright";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";

async function listen(server: Server): Promise<number> {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return (server.address() as AddressInfo).port;
}

async function close(server: Server): Promise<void> {
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
}

test("desktop runs external targets with typed selectors and blocks forbidden destinations", async () => {
  let destinationHits = 0;
  const destination = createServer((request, response) => {
    destinationHits += 1;
    response.end(`secret ${request.url}`);
  });
  const destinationPort = await listen(destination);
  const target = createServer((request, response) => {
    if (request.url === "/redirect") {
      response.writeHead(302, {
        Location: `http://127.0.0.1:${destinationPort}/secret`,
      });
      response.end();
      return;
    }
    response.writeHead(200, { "Content-Type": "text/html" });
    response.end(`<!doctype html><html><body>
      <h1 data-testid="page-title">External target</h1>
      <button id="submit">Submit external</button>
      <p id="submit-status" data-testid="submit-status">Waiting</p>
      <script>document.querySelector('#submit').addEventListener('click',()=>{document.querySelector('#submit-status').textContent='Submitted'})</script>
    </body></html>`);
  });
  const targetPort = await listen(target);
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
    await page.getByTestId("add-target").click();
    await page.getByLabel("Target ID").fill("external-test");
    await page.getByLabel("Name", { exact: true }).fill("External test");
    await page
      .getByTestId("target-base-url-0")
      .fill(`http://127.0.0.1:${targetPort}`);
    await page.getByTestId("target-private-0").check();
    await page.getByTestId("test-target-0").click();
    await expect(page.getByRole("status")).toContainText(
      "Target responded with HTTP 200",
    );
    await page.getByTestId("save-settings").click();
    await expect(page.getByRole("status")).toContainText("Scenario saved");

    await page.getByRole("link", { name: "Runs", exact: true }).click();
    await page.getByTestId("target-select").selectOption("external-test");
    await expect(
      page.getByText("No scenarios for this target yet."),
    ).toBeVisible();
    await expect(page.getByTestId("scenario-select")).toBeDisabled();
    await page
      .getByRole("link", { name: "Create a scenario for this target" })
      .click();
    await page.getByRole("button", { name: "New scenario" }).click();
    await page.getByLabel("ID", { exact: true }).fill("custom-external-e2e");
    await page.getByLabel("Target", { exact: true }).fill("external-test");
    await page.getByLabel("assert_text", { exact: true }).check();
    await page.getByLabel("click", { exact: true }).check();
    const cards = page.locator(".step-card");
    await cards.nth(1).getByLabel("Action").selectOption("assert_text");
    await cards
      .nth(1)
      .getByLabel("Target / data-testid / URL")
      .fill("page-title");
    await cards
      .nth(1)
      .getByLabel("Expected exact text")
      .fill("External target");
    await page.getByRole("button", { name: "Add step" }).click();
    await cards.nth(2).getByLabel("Action").selectOption("click");
    await cards.nth(2).getByLabel("Selector").selectOption("role");
    await cards.nth(2).getByLabel("ARIA role").fill("button");
    await cards
      .nth(2)
      .getByLabel("Target / data-testid / URL")
      .fill("Submit external");
    await page.getByRole("button", { name: "Add step" }).click();
    await cards.nth(3).getByLabel("Action").selectOption("assert_text");
    await cards
      .nth(3)
      .getByLabel("Target / data-testid / URL")
      .fill("submit-status");
    await cards.nth(3).getByLabel("Expected exact text").fill("Submitted");
    await page.getByRole("button", { name: "Save and run" }).click();
    await expect(page.locator(".metric-grid")).toContainText("passed", {
      timeout: 60_000,
    });

    await page.goto(`${new URL(page.url()).origin}/settings`);
    await page.getByTestId("target-private-0").uncheck();
    await page.getByTestId("save-settings").click();
    await expect(page.getByRole("status")).toContainText("Scenario saved");
    await page.getByRole("link", { name: "Runs", exact: true }).click();
    await page.getByTestId("target-select").selectOption("external-test");
    await page
      .getByTestId("scenario-select")
      .selectOption("custom-external-e2e");
    await page.getByTestId("run-check").click();
    await expect(page.locator(".metric-grid")).toContainText("failed", {
      timeout: 60_000,
    });
    await expect(page.locator(".evidence-list")).toContainText(
      "network.private_address",
    );

    await page.goto(`${new URL(page.url()).origin}/settings`);
    await page.getByTestId("target-private-0").check();
    await page.getByTestId("save-settings").click();
    await expect(page.getByRole("status")).toContainText("Scenario saved");
    await page.getByRole("link", { name: "Scenarios", exact: true }).click();
    await page.getByRole("button", { name: "New scenario" }).click();
    await page.getByLabel("ID", { exact: true }).fill("custom-redirect-e2e");
    await page.getByLabel("Target", { exact: true }).fill("external-test");
    await page
      .locator(".step-card")
      .nth(0)
      .getByLabel("Target / data-testid / URL")
      .fill("/redirect");
    await page.getByRole("button", { name: "Save and run" }).click();
    await expect(page.locator(".metric-grid")).toContainText("failed", {
      timeout: 60_000,
    });
    expect(destinationHits).toBe(0);
  } finally {
    await application.close();
    await Promise.all([close(target), close(destination)]);
  }
});
