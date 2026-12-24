import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadConfig } from "../../src/config.js";
import { ScenarioCatalog } from "../../src/scenario-catalog.js";

const config = loadConfig();
const paths = [config.goldenPath, ...config.additionalGoldenPaths];

describe("custom scenario library", () => {
  it("persists custom scenarios without changing the golden dataset", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "feqa-scenarios-"));
    const catalog = new ScenarioCatalog(paths, directory);
    const source = catalog.get("week2-load-inventory-en")!;
    const scenario = {
      ...structuredClone(source.request.scenario),
      id: "custom-library-check",
      version: "1.0.0",
    };
    await catalog.saveCustom({
      schemaVersion: "1.0",
      description: "Custom library check",
      category: "custom",
      spec: {
        ...source.request.spec,
        scenarioId: scenario.id,
        scenarioVersion: scenario.version,
      },
      scenario,
    });
    expect(catalog.all()).toHaveLength(40);
    expect(catalog.list()).toHaveLength(41);
    expect(catalog.get(scenario.id)?.source).toBe("custom");
    const reloaded = new ScenarioCatalog(paths, directory);
    expect(reloaded.get(scenario.id)?.description).toBe("Custom library check");
    await reloaded.deleteCustom(scenario.id);
    expect(reloaded.list()).toHaveLength(40);
  });
});
