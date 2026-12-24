import { copyFile, mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export async function writeJsonAtomic(
  filePath: string,
  value: unknown,
  backup = false,
): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  if (backup) {
    try {
      await copyFile(filePath, `${filePath}.backup`);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }
  const temporary = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, {
    encoding: "utf8",
    mode: 0o600,
  });
  await rename(temporary, filePath);
}
