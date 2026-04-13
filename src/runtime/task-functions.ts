import {
  completeTaskInputSchema,
  completeTaskOutputSchema,
  createTaskInputSchema,
  createTaskOutputSchema,
  listTasksInputSchema,
  listTasksOutputSchema,
  taskJobOutputSchema,
  type CompleteTaskOutput,
} from "../contracts.ts";
import {
  getTaskById,
  insertTask,
  listTasks,
  updateTaskStatus,
} from "../db.ts";
import { RuntimeError } from "./errors.ts";
import { type RuntimeEngine } from "./engine.ts";

export const TASKS_LIST_QUERY = "tasks.list";
export const TASKS_CREATE_MUTATION = "tasks.create";
export const TASKS_MARK_DONE_ACTION = "tasks.markDone";
export const TASKS_COMPLETE_JOB = "tasks.completeFromJob";

async function requireTask(taskId: string, tx: Parameters<typeof getTaskById>[1]) {
  const task = await getTaskById(taskId, tx);

  if (!task) {
    throw new RuntimeError("not_found", `Task '${taskId}' not found.`, 404);
  }

  return task;
}

export function registerTaskFunctions(runtime: RuntimeEngine) {
  runtime.registerQuery({
    name: TASKS_LIST_QUERY,
    description: "Deterministic task list query for bootstrap surface.",
    input: listTasksInputSchema,
    output: listTasksOutputSchema,
    deterministic: true,
    execute: async (_context, input) => ({
      tasks: await listTasks(input.limit),
    }),
  });

  runtime.registerMutation({
    name: TASKS_CREATE_MUTATION,
    description: "Client-facing task creation mutation with atomic change-log append.",
    input: createTaskInputSchema,
    output: createTaskOutputSchema,
    execute: async (context, input) => {
      const task = await insertTask(context.tx, input);
      const change = await context.appendChange({
        entityType: "task",
        entityId: task.id,
        eventType: "task.created",
        payload: task,
      });

      return {
        task,
        change,
      };
    },
  });

  runtime.registerAction({
    name: TASKS_MARK_DONE_ACTION,
    description: "Internal system action for retry-safe task completion.",
    input: completeTaskInputSchema,
    output: completeTaskOutputSchema,
    retrySafe: true,
    allowedActorTypes: ["system", "service_account"],
    execute: async (context, input) => {
      const existingTask = await requireTask(input.taskId, context.tx);

      if (existingTask.status === "done") {
        return {
          task: existingTask,
          change: null,
          auditId: null,
        };
      }

      const task = await updateTaskStatus(context.tx, input.taskId, "done");

      if (!task) {
        throw new RuntimeError("not_found", `Task '${input.taskId}' not found.`, 404);
      }

      const change = await context.appendChange({
        entityType: "task",
        entityId: task.id,
        eventType: "task.completed",
        payload: task,
      });

      const audit = await context.appendAudit({
        changeId: change.changeId,
        action: "task.mark_done",
        resourceType: "task",
        resourceId: task.id,
        outcome: "success",
        details: {
          functionName: context.functionName,
          retrySafe: context.retrySafe,
        },
      });

      return {
        task,
        change,
        auditId: audit.id,
      };
    },
  });

  runtime.registerJob({
    name: TASKS_COMPLETE_JOB,
    description: "Scheduler/system job that must route through internal action boundary.",
    input: completeTaskInputSchema,
    output: taskJobOutputSchema,
    retrySafe: true,
    schedule: {
      kind: "manual",
      description: "Manual or scheduler-triggered completion job for local bootstrap runtime.",
    },
    execute: async (context, input) => {
      const result = await context.runAction<CompleteTaskOutput>(
        TASKS_MARK_DONE_ACTION,
        input,
      );

      return {
        ...result,
        jobName: context.jobName,
      };
    },
  });
}
