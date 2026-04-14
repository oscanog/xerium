import type {
  CreateTaskInput,
  CreateTaskOutput,
  ListTasksInput,
  ListTasksOutput,
} from "../contracts.ts";
import type { JsonTransport } from "./client.ts";
import { createRealtimeClient } from "./realtime.ts";

export function createTasksApi(transport: JsonTransport) {
  return {
    async create(input: CreateTaskInput): Promise<CreateTaskOutput> {
      return transport.request<CreateTaskOutput>("tasksCreate", {
        body: input,
      });
    },
    async list(input: Partial<ListTasksInput> = {}): Promise<ListTasksOutput> {
      return transport.request<ListTasksOutput>("tasksList", {
        query: { limit: input.limit },
      });
    },
    async subscribe(options: { after?: number } = {}) {
      const realtime = createRealtimeClient({
        baseUrl: transport.getBaseUrl(),
      });

      return realtime.subscribeTasks(options.after ?? 0);
    },
  };
}

export type TasksApi = ReturnType<typeof createTasksApi>;