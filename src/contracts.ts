import { z } from "zod";

export const taskStatusSchema = z.enum(["open", "done"]);
export const realtimeChannelSchema = z.literal("tasks");
export const changeCursorSchema = z.coerce.number().int().min(0);

const timestampSchema = z.union([z.string(), z.date()]).transform((value) =>
  value instanceof Date ? value.toISOString() : value,
);

export const taskSchema = z.object({
  id: z.string(),
  title: z.string(),
  status: taskStatusSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const changeSchema = z.object({
  changeId: z.coerce.number().int(),
  entityType: z.string(),
  entityId: z.string(),
  eventType: z.string(),
  tenantScope: z.string(),
  payload: z.unknown(),
  createdAt: timestampSchema,
});

export const auditOutcomeSchema = z.enum(["success", "failure", "denied"]);

export const auditRecordSchema = z.object({
  id: z.coerce.number().int(),
  action: z.string(),
  resourceType: z.string(),
  resourceId: z.string(),
  outcome: auditOutcomeSchema,
  createdAt: timestampSchema,
});

export const createTaskInputSchema = z.object({
  title: z.string().trim().min(1).max(160),
  status: taskStatusSchema.default("open"),
});

export const createTaskOutputSchema = z.object({
  task: taskSchema,
  change: changeSchema,
});

export const listTasksInputSchema = z.object({
  limit: z.number().int().min(1).max(200).default(50),
});

export const listTasksOutputSchema = z.object({
  tasks: z.array(taskSchema),
});

export const completeTaskInputSchema = z.object({
  taskId: z.string().trim().min(1),
});

export const completeTaskOutputSchema = z.object({
  task: taskSchema,
  change: changeSchema.nullable(),
  auditId: z.union([z.null(), z.coerce.number().int()]),
});

export const taskJobOutputSchema = completeTaskOutputSchema.extend({
  jobName: z.string(),
});

export const subscribeMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("subscribe"),
    channel: realtimeChannelSchema,
    after: changeCursorSchema.optional(),
  }),
  z.object({
    type: z.literal("unsubscribe"),
    channel: realtimeChannelSchema,
  }),
  z.object({
    type: z.literal("ping"),
    lastSeenChangeId: changeCursorSchema.optional(),
  }),
]);

export const readyMessageSchema = z.object({
  type: z.literal("ready"),
  protocolVersion: z.literal(1),
  channels: z.array(realtimeChannelSchema),
  serverWatermark: changeCursorSchema,
  resumeSupported: z.literal(true),
});

export const subscribedMessageSchema = z.object({
  type: z.literal("subscribed"),
  channel: realtimeChannelSchema,
  after: changeCursorSchema,
  replayed: z.number().int().min(0),
  serverWatermark: changeCursorSchema,
});

export const unsubscribedMessageSchema = z.object({
  type: z.literal("unsubscribed"),
  channel: realtimeChannelSchema,
  serverWatermark: changeCursorSchema,
});

export const pongMessageSchema = z.object({
  type: z.literal("pong"),
  serverWatermark: changeCursorSchema,
  lastSeenChangeId: z.union([z.null(), changeCursorSchema]),
});

export const errorMessageSchema = z.object({
  type: z.literal("error"),
  error: z.string(),
  message: z.string().nullable().optional(),
});

export const taskChangedMessageSchema = z.object({
  type: z.literal("task.changed"),
  channel: realtimeChannelSchema,
  delivery: z.enum(["replay", "live"]),
  change: changeSchema,
  watermark: changeCursorSchema,
});

export const syncMessageSchema = z.discriminatedUnion("type", [
  readyMessageSchema,
  subscribedMessageSchema,
  unsubscribedMessageSchema,
  pongMessageSchema,
  errorMessageSchema,
  taskChangedMessageSchema,
]);

export type AuditOutcome = z.infer<typeof auditOutcomeSchema>;
export type AuditRecord = z.infer<typeof auditRecordSchema>;
export type Change = z.infer<typeof changeSchema>;
export type ChangeCursor = z.infer<typeof changeCursorSchema>;
export type CompleteTaskInput = z.infer<typeof completeTaskInputSchema>;
export type CompleteTaskOutput = z.infer<typeof completeTaskOutputSchema>;
export type CreateTaskInput = z.infer<typeof createTaskInputSchema>;
export type CreateTaskOutput = z.infer<typeof createTaskOutputSchema>;
export type ListTasksInput = z.infer<typeof listTasksInputSchema>;
export type ListTasksOutput = z.infer<typeof listTasksOutputSchema>;
export type RealtimeChannel = z.infer<typeof realtimeChannelSchema>;
export type SubscribeMessage = z.infer<typeof subscribeMessageSchema>;
export type SyncMessage = z.infer<typeof syncMessageSchema>;
export type Task = z.infer<typeof taskSchema>;
export type TaskJobOutput = z.infer<typeof taskJobOutputSchema>;
export type TaskStatus = z.infer<typeof taskStatusSchema>;
