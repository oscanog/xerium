import { startAppServer } from "./server.ts";

const appServer = await startAppServer({
  closeDatabaseOnShutdown: true,
});

console.log(`XERIUM server listening on http://localhost:${appServer.server.port}`);

async function shutdown() {
  console.log("Shutting down...");
  await appServer.shutdown(true);
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
