import {
  createDefaultDesktopConfig,
  desktopConfigSchema,
  type DesktopConfig,
} from "@feqa/contracts";
import { readFile, rename } from "node:fs/promises";
import { writeJsonAtomic } from "./json-file.js";

export class DesktopConfigStore {
  constructor(private readonly filePath: string) {}

  async load(): Promise<DesktopConfig> {
    let raw: string;
    try {
      raw = await readFile(this.filePath, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      const defaults = createDefaultDesktopConfig();
      await this.save(defaults);
      return defaults;
    }
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (
        typeof parsed === "object" &&
        parsed !== null &&
        "schemaVersion" in parsed &&
        parsed.schemaVersion === "0.9"
      ) {
        const migrated = desktopConfigSchema.parse({
          ...createDefaultDesktopConfig(),
          ...parsed,
          schemaVersion: "1.0",
        });
        await this.save(migrated);
        return migrated;
      }
      return desktopConfigSchema.parse(parsed);
    } catch {
      await rename(
        this.filePath,
        `${this.filePath}.corrupted-${Date.now()}`,
      ).catch(() => undefined);
      const defaults = createDefaultDesktopConfig();
      await this.save(defaults);
      return defaults;
    }
  }

  async save(config: DesktopConfig): Promise<void> {
    const validated = desktopConfigSchema.parse(config);
    await writeJsonAtomic(this.filePath, validated, true);
  }
}
