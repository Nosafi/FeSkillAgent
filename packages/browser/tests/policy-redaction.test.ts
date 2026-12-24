import { describe, expect, it } from "vitest";
import { scenarioSchema } from "@feqa/contracts";
import { ActionPolicy, PolicyViolationError } from "../src/action-policy.js";
import { redactUrl, redactValue } from "../src/redaction.js";
import {
  assertTargetUrlAllowed,
  isPrivateAddress,
  NetworkPolicyError,
} from "../src/network-policy.js";

const scenario = scenarioSchema.parse({
  schemaVersion: "1.0",
  id: "policy-test",
  version: "1.0.0",
  targetId: "demo-inventory",
  preconditions: [],
  allowedNavigations: ["/"],
  allowedActions: ["navigate", "click"],
  forbiddenActions: ["external-navigation"],
  steps: [{ id: "open", action: "navigate", target: "/" }],
  fixtures: {},
  timeouts: { stepMs: 1000, runMs: 5000 },
  tags: ["security"],
});

const policy = new ActionPolicy(
  { id: "demo-inventory", baseUrl: "http://127.0.0.1:5173" },
  scenario,
);

describe("ActionPolicy", () => {
  it("allows same-origin demo navigation", () => {
    expect(policy.resolveNavigation("/?mode=normal")).toContain(
      "http://127.0.0.1:5173/",
    );
  });

  it.each(["https://example.com", "file:///etc/passwd", "//example.com"])(
    "blocks forbidden navigation %s",
    (target) => {
      expect(() => policy.resolveNavigation(target)).toThrow(
        PolicyViolationError,
      );
    },
  );

  it("blocks actions missing from the scenario allowlist", () => {
    expect(() =>
      policy.assertStepAllowed({
        id: "fill",
        action: "fill",
        target: "amount",
        value: "1",
      }),
    ).toThrow(PolicyViolationError);
  });

  it("allows only same-origin network requests", () => {
    expect(policy.isRequestAllowed("http://127.0.0.1:5173/api/inventory")).toBe(
      true,
    );
    expect(policy.isRequestAllowed("https://example.com/collect")).toBe(false);
  });
});

describe("target network policy", () => {
  it("recognizes private and reserved addresses", () => {
    expect(isPrivateAddress("127.0.0.1")).toBe(true);
    expect(isPrivateAddress("192.168.1.10")).toBe(true);
    expect(isPrivateAddress("::1")).toBe(true);
    expect(isPrivateAddress("8.8.8.8")).toBe(false);
  });

  it("blocks localhost unless explicitly allowed", async () => {
    const target = { id: "external", baseUrl: "http://127.0.0.1:9000" };
    await expect(
      assertTargetUrlAllowed(target, target.baseUrl),
    ).rejects.toThrow(NetworkPolicyError);
    await expect(
      assertTargetUrlAllowed(
        { ...target, allowPrivateNetwork: true },
        target.baseUrl,
      ),
    ).resolves.toBeUndefined();
  });
});

describe("redaction", () => {
  it("redacts secrets recursively before persistence", () => {
    const input = {
      authorization: "Bearer top-secret",
      nested: { apiKey: "key", safe: "value" },
      message: "Basic credentials",
    };
    const output = redactValue(input);

    expect(output.authorization).toBe("[redacted]");
    expect(output.nested.apiKey).toBe("[redacted]");
    expect(output.nested.safe).toBe("value");
    expect(output.message).toBe("Basic [redacted]");
    expect(input.authorization).toBe("Bearer top-secret");
  });

  it("redacts sensitive query parameters", () => {
    expect(redactUrl("https://example.com/path?token=secret&safe=value")).toBe(
      "https://example.com/path?token=%5Bredacted%5D&safe=value",
    );
  });
});
