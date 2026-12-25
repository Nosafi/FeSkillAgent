import { describe, expect, it } from "vitest";
import { scenarioDisplayName } from "../lib/scenario-name";

describe("scenarioDisplayName", () => {
  it("hides internal milestone prefixes and preserves custom names", () => {
    expect(scenarioDisplayName("week2-api-error")).toBe("api-error");
    expect(scenarioDisplayName("week4-visual-layout")).toBe("visual-layout");
    expect(scenarioDisplayName("custom-checkout")).toBe("custom-checkout");
  });
});
