import { describe, expect, it } from "vitest";
import { allocatePort } from "../../src/ports.js";

describe("allocatePort", () => {
  it("allocates an available loopback port", async () => {
    const port = await allocatePort();
    expect(port).toBeGreaterThan(0);
    expect(port).toBeLessThanOrEqual(65_535);
  });
});
