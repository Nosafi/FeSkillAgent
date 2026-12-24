import { readFileSync, readdirSync, existsSync } from "node:fs";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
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
  source: "golden" | "custom";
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

const customScenarioFileSchema = z
  .object({
    schemaVersion: z.literal("1.0"),
    description: z.string().min(1).max(1000),
    category: z.string().min(1).max(100),
    spec: runSpecSchema,
    scenario: scenarioSchema,
  })
  .strict();

export type CustomScenarioFile = z.infer<typeof customScenarioFileSchema>;

function validateCustom(value: unknown): CustomScenarioFile {
  const parsed = customScenarioFileSchema.parse(value);
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/.test(parsed.scenario.id)) {
    throw new Error("Custom scenario ID contains unsupported characters");
  }
  if (
    new Set(parsed.scenario.steps.map((step) => step.id)).size !==
    parsed.scenario.steps.length
  ) {
    throw new Error("Scenario step IDs must be unique");
  }
  const unsupportedAction = parsed.scenario.steps.find(
    (step) => !parsed.scenario.allowedActions.includes(step.action),
  );
  if (unsupportedAction) {
    throw new Error(`Action ${unsupportedAction.action} is not allowlisted`);
  }
  if (
    parsed.spec.scenarioId !== parsed.scenario.id ||
    parsed.spec.scenarioVersion !== parsed.scenario.version ||
    parsed.spec.targetId !== parsed.scenario.targetId
  ) {
    throw new Error("RunSpec and scenario identity do not match");
  }
  return parsed;
}

function customEntry(value: CustomScenarioFile): GoldenScenario {
  return {
    description: value.description,
    category: value.category,
    source: "custom",
    request: { spec: value.spec, scenario: value.scenario },
    expected: { outcome: "passed", defectIds: [], invalidActionCount: 0 },
  };
}

export class ScenarioCatalog {
  private readonly entries = new Map<string, GoldenScenario>();
  private readonly customEntries = new Map<string, GoldenScenario>();

  constructor(
    filePaths: string | string[],
    private readonly userDirectory?: string,
  ) {
    for (const filePath of Array.isArray(filePaths) ? filePaths : [filePaths]) {
      this.load(filePath);
    }
    if (userDirectory) this.loadCustomDirectory();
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
        source: "golden",
        request: { spec, scenario },
        expected: entry.expected,
      });
    }
  }

  private loadCustomDirectory(): void {
    if (!this.userDirectory || !existsSync(this.userDirectory)) return;
    for (const file of readdirSync(this.userDirectory)) {
      if (!file.endsWith(".json")) continue;
      const value = validateCustom(
        JSON.parse(readFileSync(path.join(this.userDirectory, file), "utf8")),
      );
      if (
        this.entries.has(value.scenario.id) ||
        this.customEntries.has(value.scenario.id)
      ) {
        throw new Error(`Duplicate scenario ID: ${value.scenario.id}`);
      }
      this.customEntries.set(value.scenario.id, customEntry(value));
    }
  }

  get(id: string): GoldenScenario | undefined {
    return this.customEntries.get(id) ?? this.entries.get(id);
  }

  all(): GoldenScenario[] {
    return [...this.entries.values()];
  }

  list(): GoldenScenario[] {
    return [...this.entries.values(), ...this.customEntries.values()];
  }

  getCustom(id: string): CustomScenarioFile | undefined {
    const entry = this.customEntries.get(id);
    if (!entry) return undefined;
    return {
      schemaVersion: "1.0",
      description: entry.description,
      category: entry.category,
      spec: entry.request.spec,
      scenario: entry.request.scenario,
    };
  }

  async saveCustom(value: unknown): Promise<GoldenScenario> {
    if (!this.userDirectory)
      throw new Error("Custom scenario library is disabled");
    const parsed = validateCustom(value);
    const { id } = parsed.scenario;
    if (this.entries.has(id))
      throw new Error("Built-in scenarios are read-only");
    await mkdir(this.userDirectory, { recursive: true });
    const filePath = path.join(this.userDirectory, `${id}.json`);
    const temporary = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(temporary, `${JSON.stringify(parsed, null, 2)}\n`, "utf8");
    await rename(temporary, filePath);
    const entry = customEntry(parsed);
    this.customEntries.set(id, entry);
    return entry;
  }

  async deleteCustom(id: string): Promise<void> {
    if (!this.userDirectory || !this.customEntries.has(id)) {
      throw new Error("Custom scenario was not found");
    }
    await rm(path.join(this.userDirectory, `${id}.json`), { force: true });
    this.customEntries.delete(id);
  }
}
