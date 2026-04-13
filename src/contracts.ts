import { z } from "zod";

export const taskStatusSchema = z.enum(["open", "done"]);

export const createTaskInputSchema = z.object({
  title: z.string().trim().min(1).max(160),
  status: taskStatusSchema.default("open"),
});

export const subscribeMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("subscribe"),
    channel: z.literal("tasks"),
  }),
  z.object({
    type: z.literal("unsubscribe"),
    channel: z.literal("tasks"),
  }),
  z.object({
    type: z.literal("ping"),
  }),
]);

export type CreateTaskInput = z.infer<typeof createTaskInputSchema>;
export type SubscribeMessage = z.infer<typeof subscribeMessageSchema>;
export type TaskStatus = z.infer<typeof taskStatusSchema>;

export type Task = {
  id: string;
  title: string;
  status: TaskStatus;
  createdAt: string;
  updatedAt: string;
};

export type Change = {
  changeId: number;
  entityType: string;
  entityId: string;
  eventType: string;
  tenantScope: string;
  payload: unknown;
  createdAt: string;
};

