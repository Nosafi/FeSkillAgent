import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import type { IncomingMessage, ServerResponse } from "node:http";
import { inventoryItems, isFixtureMode } from "./src/inventory.ts";

function inventoryApi(): Plugin {
  const handler = (
    request: IncomingMessage,
    response: ServerResponse,
    next: (error?: Error) => void,
  ) => {
    const url = new URL(request.url ?? "/", "http://localhost");

    if (url.pathname !== "/api/inventory") {
      next();
      return;
    }

    response.setHeader("Content-Type", "application/json; charset=utf-8");
    response.setHeader("Cache-Control", "no-store");

    if (request.method !== "GET") {
      response.statusCode = 405;
      response.end(JSON.stringify({ code: "METHOD_NOT_ALLOWED" }));
      return;
    }

    const requestedMode = url.searchParams.get("mode");
    const mode = isFixtureMode(requestedMode) ? requestedMode : "normal";

    if (mode === "api_error") {
      response.statusCode = 503;
      response.end(
        JSON.stringify({
          code: "INVENTORY_UNAVAILABLE",
          defectId: "api.inventory.unavailable",
        }),
      );
      return;
    }

    response.statusCode = 200;
    response.end(JSON.stringify({ items: inventoryItems }));
  };

  return {
    name: "inventory-fixture-api",
    configureServer(server) {
      server.middlewares.use(handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler);
    },
  };
}

export default defineConfig({
  plugins: [react(), inventoryApi()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: "127.0.0.1",
    port: 4173,
    strictPort: true,
  },
});
