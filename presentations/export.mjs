import { fileURLToPath } from "node:url";
import { chromium } from "../packages/browser/node_modules/playwright/index.mjs";

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
for (const name of ["it-audience", "general-audience"]) {
  const html = fileURLToPath(new URL(`./${name}.html`, import.meta.url));
  const pdf = fileURLToPath(new URL(`./${name}.pdf`, import.meta.url));
  await page.goto(`file://${html}`);
  await page.locator("img").evaluateAll(async (images) => {
    await Promise.all(images.map((image) => image.decode()));
  });
  await page.emulateMedia({ media: "print" });
  await page.pdf({
    path: pdf,
    printBackground: true,
    width: "1280px",
    height: "720px",
    margin: { top: 0, right: 0, bottom: 0, left: 0 },
    preferCSSPageSize: true,
  });
  console.log(`Exported ${name}.pdf`);
}
await browser.close();
