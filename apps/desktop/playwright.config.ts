import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/browser",
  workers: 1,
  timeout: 120_000,
  globalTimeout: 600_000,
  retries: 0,
  reporter: "line",
});
