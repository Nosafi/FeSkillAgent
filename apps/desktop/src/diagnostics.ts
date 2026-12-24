import { appendFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

function sanitize(value: string): string {
  return value
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .replace(
      /("(?:api[-_]?key|token|secret|password)"\s*:\s*")[^"]*(")/gi,
      "$1[redacted]$2",
    );
}

export class DesktopDiagnostics {
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(private readonly directory: string) {}

  record(service: string, line: string): void {
    this.writeQueue = this.writeQueue.then(async () => {
      await mkdir(this.directory, { recursive: true });
      await appendFile(
        path.join(this.directory, "desktop.log"),
        `${new Date().toISOString()} ${service} ${sanitize(line)}\n`,
        "utf8",
      );
    });
  }

  async export(value: unknown): Promise<string> {
    await this.writeQueue;
    await mkdir(this.directory, { recursive: true });
    const filePath = path.join(
      this.directory,
      `diagnostics-${Date.now()}.json`,
    );
    await writeFile(filePath, JSON.stringify(value, null, 2), {
      encoding: "utf8",
      mode: 0o600,
    });
    return filePath;
  }
}
