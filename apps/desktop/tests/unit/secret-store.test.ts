import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SecretStore, type SecretEncryption } from "../../src/secret-store.js";

const encryption: SecretEncryption = {
  isEncryptionAvailable: () => true,
  encryptString: (value) => Buffer.from(`encrypted:${value}`, "utf8"),
  decryptString: (value) => value.toString("utf8").slice("encrypted:".length),
};

describe("SecretStore", () => {
  it("stores encrypted values and deletes them", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "feqa-secret-"));
    const filePath = path.join(directory, "secrets.json");
    const store = new SecretStore(filePath, encryption);
    await store.set("ai", "super-secret-value");
    expect(await store.get("ai")).toBe("super-secret-value");
    expect(await store.has("ai")).toBe(true);
    expect(await readFile(filePath, "utf8")).not.toContain(
      "super-secret-value",
    );
    await store.delete("ai");
    expect(await store.get("ai")).toBeUndefined();
  });

  it("refuses plaintext storage when encryption is unavailable", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "feqa-secret-"));
    const store = new SecretStore(path.join(directory, "secrets.json"), {
      ...encryption,
      isEncryptionAvailable: () => false,
    });
    await expect(store.set("ai", "secret")).rejects.toThrow(
      "OS encryption is unavailable",
    );
  });
});
