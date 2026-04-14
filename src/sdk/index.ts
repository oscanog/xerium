import { createAuthApi } from "./auth.ts";
import { createJsonTransport, type XeriumClientConfig } from "./client.ts";
import { createProjectsApi } from "./projects.ts";
import { createRealtimeClient } from "./realtime.ts";
import { createTasksApi } from "./tasks.ts";

export function createClient(config: XeriumClientConfig) {
  const transport = createJsonTransport(config);

  return {
    auth: createAuthApi(transport),
    getSessionToken: transport.getSessionToken,
    projects: createProjectsApi(transport),
    setSessionToken: transport.setSessionToken,
    tasks: createTasksApi(transport),
  };
}

export type XeriumClient = ReturnType<typeof createClient>;

export { createRealtimeClient };
export { XeriumClientError, type RuntimeErrorBody, type XeriumClientConfig } from "./client.ts";
export type { RealtimeClient, TaskSubscription } from "./realtime.ts";
export * from "./generated/contracts.ts";
export { generatedClientManifest } from "./generated/operations.ts";