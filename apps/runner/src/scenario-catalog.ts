import { readFileSync } from "node:fs";
import {
  runSpecSchema,
  scenarioSchema,
  type RunSpec,
  type Scenario,
} from "@feqa/contracts";
import type { ResolvedRunRequest } from "./run-worker.js";

export interface GoldenScenario {
  description: string;
  category: string;
  request: ResolvedRunRequest;
  expected: {
    outcome: "passed" | "failed";
    defectIds: string[];
    invalidActionCount: number;
  };
}

interface GoldenFile {
  schemaVersion: "1.0";
  defaults: Omit<RunSpec, "scenarioId" | "scenarioVersion">;
  scenarios: Array<{
    description: string;
    category: string;
    scenario: Scenario;
    specOverrides?: Partial<RunSpec>;
    expected: GoldenScenario["expected"];
  }>;
}

export class ScenarioCatalog {
  private readonly entries = new Map<string, GoldenScenario>();

  constructor(filePaths: string | string[]) {
    for (const filePath of Array.isArray(filePaths) ? filePaths : [filePaths]) {
      this.load(filePath);
    }
  }

  private load(filePath: string): void {
    const parsed = JSON.parse(readFileSync(filePath, "utf8")) as GoldenFile;
    for (const entry of parsed.scenarios) {
      const scenario = scenarioSchema.parse(entry.scenario);
      const spec = runSpecSchema.parse({
        ...parsed.defaults,
        ...entry.specOverrides,
        targetId: scenario.targetId,
        scenarioId: scenario.id,
        scenarioVersion: scenario.version,
      });
      if (this.entries.has(scenario.id)) {
        throw new Error(`Duplicate scenario ID: ${scenario.id}`);
      }
      this.entries.set(scenario.id, {
        description: entry.description,
        category: entry.category,
        request: { spec, scenario },
        expected: entry.expected,
      });
    }
  }

  get(id: string): GoldenScenario | undefined {
    return this.entries.get(id);
  }

  all(): GoldenScenario[] {
    return [...this.entries.values()];
  }
}
