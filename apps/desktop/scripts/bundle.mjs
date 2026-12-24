import { build } from "esbuild";

await build({
  entryPoints: ["src/main.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  external: ["electron"],
  outfile: "dist/main.js",
});
await build({
  entryPoints: ["src/preload.cts"],
  bundle: true,
  platform: "node",
  format: "cjs",
  target: "node22",
  external: ["electron"],
  outfile: "dist/preload.cjs",
});
