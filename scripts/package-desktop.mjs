import { execFileSync } from "node:child_process";
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium } from "../apps/desktop/node_modules/playwright/index.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(root, "artifacts", "desktop-resources");
const services = path.join(output, "services");
await rm(output, { recursive: true, force: true });
await mkdir(services, { recursive: true });

const runnerOutput = path.join(services, "runner");
const workspacePackages = [
  ["contracts", "packages/contracts"],
  ["browser", "packages/browser"],
  ["analysis", "packages/analysis"],
  ["reporting", "packages/reporting"],
  ["eval", "packages/eval"],
];
const dependencies = {};
for (const manifestPath of [
  "apps/runner/package.json",
  ...workspacePackages.map(([, directory]) => `${directory}/package.json`),
]) {
  const manifest = JSON.parse(
    await readFile(path.join(root, manifestPath), "utf8"),
  );
  for (const [name, version] of Object.entries(manifest.dependencies ?? {})) {
    if (!name.startsWith("@feqa/")) dependencies[name] = version;
  }
}
await mkdir(runnerOutput, { recursive: true });
await writeFile(
  path.join(runnerOutput, "package.json"),
  JSON.stringify({ private: true, type: "module", dependencies }),
  "utf8",
);
execFileSync(
  "npm",
  ["install", "--omit=dev", "--ignore-scripts", "--no-audit", "--no-fund"],
  { cwd: runnerOutput, stdio: "inherit", shell: process.platform === "win32" },
);
await cp(
  path.join(root, "apps", "runner", "dist"),
  path.join(runnerOutput, "dist"),
  {
    recursive: true,
  },
);
for (const [name, directory] of workspacePackages) {
  const destination = path.join(runnerOutput, "node_modules", "@feqa", name);
  await mkdir(destination, { recursive: true });
  await cp(path.join(root, directory, "dist"), path.join(destination, "dist"), {
    recursive: true,
  });
  await cp(
    path.join(root, directory, "package.json"),
    path.join(destination, "package.json"),
  );
}

const webOutput = path.join(services, "web");
await cp(
  path.join(root, "apps", "web", ".next", "standalone", "apps", "web"),
  path.join(webOutput, "apps", "web"),
  { recursive: true },
);
await rm(path.join(webOutput, "apps", "web", "node_modules"), {
  recursive: true,
  force: true,
});
await writeFile(
  path.join(webOutput, "package.json"),
  JSON.stringify({
    private: true,
    type: "module",
    dependencies: {
      next: "16.5.3",
      react: "19.3.1",
      "react-dom": "19.3.1",
      "@swc/helpers": "0.5.24",
    },
  }),
  "utf8",
);
execFileSync(
  "npm",
  ["install", "--omit=dev", "--ignore-scripts", "--no-audit", "--no-fund"],
  {
    cwd: webOutput,
    stdio: "inherit",
    shell: process.platform === "win32",
  },
);
await cp(
  path.join(root, "apps", "web", ".next", "static"),
  path.join(services, "web", "apps", "web", ".next", "static"),
  { recursive: true },
);
await cp(
  path.join(root, "fixtures", "demo-app", "dist"),
  path.join(services, "demo", "dist"),
  { recursive: true },
);
await build({
  entryPoints: [
    path.join(root, "fixtures", "demo-app", "src", "production-server.ts"),
  ],
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  outfile: path.join(services, "demo", "server.js"),
});
await cp(path.join(root, "evals"), path.join(output, "evals"), {
  recursive: true,
});

const executable = chromium.executablePath();
const chromiumDirectory = path.resolve(path.dirname(executable), "..");
const browserOutput = path.join(output, "chromium");
await mkdir(browserOutput, { recursive: true });
const headlessDirectory = chromiumDirectory.replace(
  "chromium-",
  "chromium_headless_shell-",
);
if (existsSync(headlessDirectory)) {
  await cp(
    headlessDirectory,
    path.join(browserOutput, path.basename(headlessDirectory)),
    { recursive: true },
  );
} else {
  await cp(
    chromiumDirectory,
    path.join(browserOutput, path.basename(chromiumDirectory)),
    { recursive: true },
  );
}
async function assertNoSymlinks(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const filePath = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) {
      throw new Error(`Desktop resources contain a symlink: ${filePath}`);
    }
    if (entry.isDirectory()) await assertNoSymlinks(filePath);
  }
}

await assertNoSymlinks(output);
console.log(`Desktop resources prepared at ${output}`);
