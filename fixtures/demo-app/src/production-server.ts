import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { inventoryItems, isFixtureMode } from "./inventory";

const root = path.resolve(process.env.DEMO_ROOT!);
const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

const server = createServer((request, response) => {
  void (async () => {
    const url = new URL(request.url ?? "/", "http://localhost");
    if (url.pathname === "/api/inventory") {
      const requestedMode = url.searchParams.get("mode");
      const mode = isFixtureMode(requestedMode) ? requestedMode : "normal";
      response.setHeader("Content-Type", "application/json; charset=utf-8");
      response.setHeader("Cache-Control", "no-store");
      if (mode === "api_error") {
        const requestedStatus = Number(url.searchParams.get("status"));
        response.statusCode =
          Number.isInteger(requestedStatus) &&
          requestedStatus >= 400 &&
          requestedStatus <= 599
            ? requestedStatus
            : 503;
        response.end(
          JSON.stringify({
            code: "INVENTORY_UNAVAILABLE",
            defectId: "api.inventory.unavailable",
          }),
        );
        return;
      }
      if (mode === "slow_response") {
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
      response.statusCode = 200;
      response.end(
        JSON.stringify({ items: mode === "empty_state" ? [] : inventoryItems }),
      );
      return;
    }
    const pathname = url.pathname === "/" ? "/index.html" : url.pathname;
    const filePath = path.resolve(root, `.${decodeURIComponent(pathname)}`);
    if (!filePath.startsWith(`${root}${path.sep}`)) {
      response.writeHead(403);
      response.end();
      return;
    }
    const info = await stat(filePath);
    if (!info.isFile()) throw new Error("Not a file");
    response.writeHead(200, {
      "Content-Type":
        types[path.extname(filePath)] ?? "application/octet-stream",
      "Cache-Control": "no-store",
    });
    response.end(await readFile(filePath));
  })().catch(() => {
    if (!response.headersSent) response.writeHead(404);
    response.end("Not found");
  });
});

const port = Number(process.env.DEMO_PORT ?? 5173);
server.listen(port, process.env.DEMO_HOST ?? "127.0.0.1", () => {
  console.log(`FEQA production demo listening on http://127.0.0.1:${port}`);
});
process.once("SIGTERM", () => server.close(() => process.exit(0)));
