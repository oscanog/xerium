import {
  AUTH_BOOTSTRAP_MUTATION,
  AUTH_CURRENT_USER_QUERY,
  AUTH_DEV_SIGN_IN_MUTATION,
  AUTH_SESSION_REVOKE_MUTATION,
  PROJECT_API_KEY_CREATE_MUTATION,
  PROJECT_AUTH_PROVIDER_UPSERT_MUTATION,
  PROJECT_CONSOLE_QUERY,
  PROJECT_CREATE_MUTATION,
  PROJECT_GET_QUERY,
  PROJECT_MEMBER_ADD_MUTATION,
  PROJECT_MEMBER_SET_ROLE_MUTATION,
  PROJECT_SERVICE_ACCOUNT_CREATE_MUTATION,
  PROJECT_SET_LIFECYCLE_MUTATION,
  PROJECT_UPDATE_MUTATION,
  registerAuthFunctions,
} from "./auth-functions.ts";
import { RuntimeEngine } from "./engine.ts";
import {
  registerTaskFunctions,
  TASKS_COMPLETE_JOB,
  TASKS_CREATE_MUTATION,
  TASKS_LIST_QUERY,
  TASKS_MARK_DONE_ACTION,
} from "./task-functions.ts";

export const runtime = new RuntimeEngine();

registerAuthFunctions(runtime);
registerTaskFunctions(runtime);

export const runtimeNames = {
  queries: {
    authCurrentUser: AUTH_CURRENT_USER_QUERY,
    projectsConsole: PROJECT_CONSOLE_QUERY,
    projectsGetAccessible: PROJECT_GET_QUERY,
    tasksList: TASKS_LIST_QUERY,
  },
  mutations: {
    authBootstrap: AUTH_BOOTSTRAP_MUTATION,
    authDevSignIn: AUTH_DEV_SIGN_IN_MUTATION,
    authSessionsRevoke: AUTH_SESSION_REVOKE_MUTATION,
    projectsApiKeysCreate: PROJECT_API_KEY_CREATE_MUTATION,
    projectsAuthProvidersUpsert: PROJECT_AUTH_PROVIDER_UPSERT_MUTATION,
    projectsCreate: PROJECT_CREATE_MUTATION,
    projectsLifecycleSet: PROJECT_SET_LIFECYCLE_MUTATION,
    projectsMembersAdd: PROJECT_MEMBER_ADD_MUTATION,
    projectsMembersSetRole: PROJECT_MEMBER_SET_ROLE_MUTATION,
    projectsServiceAccountsCreate: PROJECT_SERVICE_ACCOUNT_CREATE_MUTATION,
    projectsUpdate: PROJECT_UPDATE_MUTATION,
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
