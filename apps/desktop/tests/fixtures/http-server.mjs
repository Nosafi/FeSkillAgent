import { createServer } from "node:http";
import { existsSync, writeFileSync } from "node:fs";

if (process.env.CRASH_MARKER && !existsSync(process.env.CRASH_MARKER)) {
  writeFileSync(process.env.CRASH_MARKER, "crashed");
  setTimeout(() => process.exit(1), 100);
}

const server = createServer((request, response) => {
  if (request.url === "/health") {
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ status: "ok" }));
    return;
  }
  response.writeHead(404);
  response.end();
});
server.listen(Number(process.env.PORT), "127.0.0.1");
process.once("SIGTERM", () => server.close(() => process.exit(0)));
