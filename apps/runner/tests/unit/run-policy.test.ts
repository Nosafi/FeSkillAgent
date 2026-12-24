import { describe, expect, it } from "vitest";
import { RateLimiter } from "../../src/run-policy.js";

describe("RateLimiter", () => {
  it("limits runs per client within the configured window", () => {
    const limiter = new RateLimiter(2, 1000);
    expect(limiter.consume("client", 0).allowed).toBe(true);
    expect(limiter.consume("client", 100).allowed).toBe(true);
    const rejected = limiter.consume("client", 200);
    expect(rejected.allowed).toBe(false);
    expect(rejected.retryAfterSeconds).toBe(1);
    expect(limiter.consume("other", 200).allowed).toBe(true);
    expect(limiter.consume("client", 1100).allowed).toBe(true);
  });
});
