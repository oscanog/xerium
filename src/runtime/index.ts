import { RuntimeEngine } from "./engine.ts";
import {
  registerTaskFunctions,
  TASKS_COMPLETE_JOB,
  TASKS_CREATE_MUTATION,
  TASKS_LIST_QUERY,
  TASKS_MARK_DONE_ACTION,
} from "./task-functions.ts";

export const runtime = new RuntimeEngine();

registerTaskFunctions(runtime);

export const runtimeNames = {
  queries: {
    tasksList: TASKS_LIST_QUERY,
  },
  mutations: {
    tasksCreate: TASKS_CREATE_MUTATION,
  },
  actions: {
    tasksMarkDone: TASKS_MARK_DONE_ACTION,
  },
  jobs: {
    tasksComplete: TASKS_COMPLETE_JOB,
  },
} as const;

export { createRequestId, type RuntimeRequestOptions } from "./engine.ts";
export {
  RuntimeError,
  isRuntimeError,
  normalizeRuntimeError,
  runtimeErrorResponse,
} from "./errors.ts";
