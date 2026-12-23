import { loadConfig } from "./config.js";
import { startRunnerService } from "./server.js";

const service = await startRunnerService(loadConfig());
console.log(`FEQA runner listening on ${service.baseUrl}`);

const shutdown = async () => {
  await service.close();
  process.exit(0);
};

process.once("SIGINT", () => void shutdown());
process.once("SIGTERM", () => void shutdown());
