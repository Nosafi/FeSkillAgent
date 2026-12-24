import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createDefaultDesktopConfig } from "@feqa/contracts";
import { DesktopConfigStore } from "../../src/config.js";

describe("DesktopConfigStore", () => {
  it("creates, saves, and reloads validated config", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "feqa-config-"));
    const store = new DesktopConfigStore(path.join(directory, "config.json"));
    const defaults = await store.load();
    expect(defaults.schemaVersion).toBe("1.0");
    const updated = {
      ...defaults,
      ui: { locale: "ru" as const },
    };
    await store.save(updated);
    expect((await store.load()).ui.locale).toBe("ru");
    const raw = await readFile(path.join(directory, "config.json"), "utf8");
    expect(raw).not.toContain("apiKey");
  });

  it("migrates a supported older config", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "feqa-config-"));
    const filePath = path.join(directory, "config.json");
    await writeFile(
      filePath,
      JSON.stringify({
        ...createDefaultDesktopConfig(),
        schemaVersion: "0.9",
        ui: { locale: "ru" },
      }),
      "utf8",
    );
    const store = new DesktopConfigStore(filePath);
    const migrated = await store.load();
    expect(migrated.schemaVersion).toBe("1.0");
    expect(migrated.ui.locale).toBe("ru");
  });

  it("preserves corrupted config and restores defaults", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "feqa-config-"));
    const filePath = path.join(directory, "config.json");
    await writeFile(filePath, "{broken", "utf8");
    const store = new DesktopConfigStore(filePath);
    expect(await store.load()).toEqual(createDefaultDesktopConfig());
    const files = await import("node:fs/promises").then((fs) =>
      fs.readdir(directory),
    );
    expect(
      files.some((file) => file.startsWith("config.json.corrupted-")),
    ).toBe(true);
  });
});
