import { _electron as electron } from "../apps/desktop/node_modules/playwright/index.mjs";
import { rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const executablePath =
  process.env.FEQA_DESKTOP_PACKAGED_EXE ??
  path.join(root, "release", "win-unpacked", "Frontend Quality Agent.exe");
const userData = path.join(
  root,
  "artifacts",
  "desktop-smoke-данные с пробелами",
);
await rm(userData, { recursive: true, force: true });
const application = await electron.launch({
  executablePath,
  args: [],
  env: {
    ...process.env,
    FEQA_DESKTOP_USER_DATA: userData,
    ...(process.env.FEQA_DESKTOP_CLEAN_PATH === "1"
      ? {
          PATH: "C:\\Windows\\System32;C:\\Windows",
          NPM_CONFIG_PREFIX: "",
          PLAYWRIGHT_BROWSERS_PATH: "",
        }
      : {}),
  },
});
try {
  const page = await application.firstWindow();
  await page.waitForURL(/^http:\/\/127\.0\.0\.1:\d+\/?$/, { timeout: 90_000 });
  await page
    .getByTestId("scenario-select")
    .selectOption("week2-load-inventory-en");
  await page.getByTestId("run-check").click();
  await page.getByText("No confirmed defects").waitFor({ timeout: 60_000 });
  const screenshots = await page.locator(".artifact-strip img").count();
  if (screenshots === 0) throw new Error("Packaged app saved no screenshots");
  const runId = page.url().split("/").pop();
  const report = await page.request.get(
    `${new URL(page.url()).origin}/api/runner/runs/${runId}/report.html`,
  );
  if (!report.ok()) throw new Error(`HTML report returned ${report.status()}`);
  console.log(
    JSON.stringify({
      executablePath,
      outcome: "passed",
      screenshots,
      htmlReport: report.status(),
    }),
  );
} catch (error) {
  const page = (await application.windows())[0];
  if (page) console.error(await page.locator("body").innerText());
  throw error;
} finally {
  await application.close();
}
