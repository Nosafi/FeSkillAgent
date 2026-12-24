import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import type { IncomingMessage, ServerResponse } from "node:http";
import { inventoryItems, isFixtureMode } from "./src/inventory.ts";

function inventoryApi(): Plugin {
  const handler = async (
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
    allowedHosts: ["demo-app", "127.0.0.1", "localhost"],
  },
});
