import { test, expect } from "@playwright/test";
import { _electron as electron } from "playwright";
import { readFile } from "node:fs/promises";
import path from "node:path";

test("desktop embedded runner passes all 40 golden scenarios", async () => {
  test.setTimeout(240_000);
  const application = await electron.launch({
    args: ["."],
    cwd: path.resolve(import.meta.dirname, "../.."),
    env: {
      ...process.env,
      FEQA_DESKTOP_USER_DATA: test.info().outputPath("user-data"),
    },
  });
  try {
    const page = await application.firstWindow();
    await page.waitForURL(/^http:\/\/127\.0\.0.1:\d+\/?$/, {
      timeout: 90_000,
    });
    const origin = new URL(page.url()).origin;
    const root = path.resolve(import.meta.dirname, "../../../..");
    const expected = new Map<string, { outcome: string }>();
    for (const week of ["week-2", "week-4"]) {
      const file = JSON.parse(
        await readFile(
          path.join(root, "evals", "golden", week, "scenarios.json"),
          "utf8",
        ),
      ) as {
        scenarios: Array<{
          scenario: { id: string };
          expected: { outcome: string };
        }>;
      };
      for (const entry of file.scenarios) {
        expected.set(entry.scenario.id, entry.expected);
      }
    }
    const catalog = (await (
      await page.request.get(`${origin}/api/runner/scenarios`)
    ).json()) as {
      scenarios: Array<{ id: string; source: string; spec: unknown }>;
    };
    const golden = catalog.scenarios.filter(
      (entry) => entry.source === "golden",
    );
    expect(golden).toHaveLength(40);
    for (const entry of golden) {
      const created = await page.request.post(`${origin}/api/runner/runs`, {
        data: { spec: entry.spec },
      });
      expect(created.ok()).toBe(true);
      const { runId } = (await created.json()) as { runId: string };
      let run:
        | {
            status: string;
            report?: {
              outcome: string;
              findings: Array<{ evidenceIds: string[] }>;
              evidence: Array<{ id: string; runId: string }>;
            };
          }
        | undefined;
      for (let attempt = 0; attempt < 300; attempt += 1) {
        run = (await (
          await page.request.get(`${origin}/api/runner/runs/${runId}`)
        ).json()) as typeof run;
        if (["completed", "failed", "cancelled"].includes(run!.status)) break;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      expect(run?.status, entry.id).toBe("completed");
      expect(run?.report?.outcome, entry.id).toBe(
        expected.get(entry.id)?.outcome,
      );
      const evidence = new Map(
        run?.report?.evidence.map((item) => [item.id, item.runId]),
      );
      for (const finding of run?.report?.findings ?? []) {
        expect(finding.evidenceIds.length).toBeGreaterThan(0);
        for (const id of finding.evidenceIds) {
          expect(evidence.get(id), `${entry.id} evidence ${id}`).toBe(runId);
        }
      }
    }
  } finally {
    await application.close();
  }
});
