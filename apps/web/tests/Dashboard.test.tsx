import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RunSpec } from "@feqa/contracts";
import { Dashboard } from "../components/Dashboard";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const spec: RunSpec = {
  schemaVersion: "1.0",
  targetId: "demo-inventory",
  scenarioId: "week2-api-error",
  scenarioVersion: "1.0.0",
  browser: "chromium",
  viewport: { width: 1280, height: 900 },
  checks: ["functional"],
  aiAnalysisEnabled: false,
  model: "mock",
  maxSteps: 5,
  timeoutMs: 10000,
  seed: 42,
};

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>().mockImplementation(async (input, init) => {
      const url = String(input);
      if (url === "/api/runner/scenarios") {
        return Response.json({
          scenarios: [
            {
              id: "week2-api-error",
              targetId: "demo-inventory",
              source: "golden",
              version: "1",
              description: "API",
              category: "api-errors",
              spec,
            },
          ],
        });
      }
      if (url === "/api/runner/targets") {
        return Response.json({
          targets: [
            {
              id: "demo-inventory",
              baseUrl: "http://127.0.0.1:5173",
              allowPrivateNetwork: true,
            },
          ],
        });
      }
      if (url === "/api/runner/runs" && init?.method === "POST") {
        return Response.json({ runId: "run-web-1" }, { status: 202 });
      }
      if (url === "/api/runner/runs") return Response.json({ runs: [] });
      return new Response(null, { status: 404 });
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  push.mockReset();
});

describe("Dashboard", () => {
  it("starts the selected deterministic scenario", async () => {
    const user = userEvent.setup();
    render(<Dashboard />);
    await screen.findByRole("option", { name: /api-error/ });
    expect(screen.getByTestId("target-select")).toHaveValue("demo-inventory");
    await user.click(screen.getByTestId("run-check"));

    expect(push).toHaveBeenCalledWith("/runs/run-web-1");
    expect(fetch).toHaveBeenCalledWith(
      "/api/runner/runs",
      expect.objectContaining({ method: "POST" }),
    );
  });
});
