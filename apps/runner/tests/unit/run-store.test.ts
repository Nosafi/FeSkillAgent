import { describe, expect, it } from "vitest";
import { loadConfig } from "../../src/config.js";
import { RunStore } from "../../src/run-store.js";
import { ScenarioCatalog } from "../../src/scenario-catalog.js";

const config = loadConfig();
const catalog = new ScenarioCatalog(config.goldenPath);
const golden = catalog.get("week2-load-inventory-en")!;

describe("ScenarioCatalog", () => {
  it("loads exactly 12 versioned golden scenarios", () => {
    expect(catalog.all()).toHaveLength(12);
    expect(
      new Set(catalog.all().map((entry) => entry.request.scenario.id)).size,
    ).toBe(12);
  });
});

describe("RunStore", () => {
  it("persists queued and running lifecycle transitions", () => {
    const store = new RunStore(":memory:");
    const created = store.create(golden.request);
    expect(created.status).toBe("queued");

    const claimed = store.claimNextQueued();
    expect(claimed?.id).toBe(created.id);
    expect(claimed?.status).toBe("running");

    expect(store.requestCancellation(created.id)?.cancelRequested).toBe(true);
    store.resetInterrupted();
    expect(store.get(created.id)?.status).toBe("queued");
    store.close();
  });

  it("cancels a queued run without starting it", () => {
    const store = new RunStore(":memory:");
    const created = store.create(golden.request);
    const cancelled = store.requestCancellation(created.id);

    expect(cancelled?.status).toBe("cancelled");
    expect(store.claimNextQueued()).toBeUndefined();
    store.close();
  });
});
