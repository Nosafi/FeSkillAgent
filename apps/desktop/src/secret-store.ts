import { readFile } from "node:fs/promises";
import { writeJsonAtomic } from "./json-file.js";

export interface SecretEncryption {
  isEncryptionAvailable: () => boolean;
  encryptString: (value: string) => Buffer;
  decryptString: (value: Buffer) => string;
}

export class SecretStore {
  constructor(
    private readonly filePath: string,
    private readonly encryption: SecretEncryption,
  ) {}

  private async read(): Promise<Record<string, string>> {
    try {
      return JSON.parse(await readFile(this.filePath, "utf8")) as Record<
        string,
        string
      >;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
      throw error;
    }
  }

  async set(name: string, value: string): Promise<void> {
    if (!this.encryption.isEncryptionAvailable()) {
      throw new Error("OS encryption is unavailable; secret was not stored");
    }
    const values = await this.read();
    values[name] = this.encryption.encryptString(value).toString("base64");
    await writeJsonAtomic(this.filePath, values, true);
  }

  async get(name: string): Promise<string | undefined> {
    const encrypted = (await this.read())[name];
    if (!encrypted) return undefined;
    return this.encryption.decryptString(Buffer.from(encrypted, "base64"));
  }

  async has(name: string): Promise<boolean> {
    return Boolean((await this.read())[name]);
  }

  async delete(name: string): Promise<void> {
    const values = await this.read();
    delete values[name];
    await writeJsonAtomic(this.filePath, values, true);
  }
}
