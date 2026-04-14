import { z } from "zod";

import {
  addProjectMemberInputSchema,
  addProjectMemberOutputSchema,
  bootstrapSetupInputSchema,
  bootstrapSetupOutputSchema,
  createApiKeyInputSchema,
  createApiKeyOutputSchema,
  createProjectInputSchema,
  createProjectOutputSchema,
  createServiceAccountInputSchema,
  createServiceAccountOutputSchema,
  createTaskInputSchema,
  createTaskOutputSchema,
  currentUserOutputSchema,
  devSignInInputSchema,
  devSignInOutputSchema,
  listTasksInputSchema,
  listTasksOutputSchema,
  projectConsoleInputSchema,
  projectConsoleOutputSchema,
  projectDetailInputSchema,
  projectDetailOutputSchema,
  revokeSessionInputSchema,
  revokeSessionOutputSchema,
  setProjectLifecycleInputSchema,
  setProjectLifecycleOutputSchema,
  subscribeMessageSchema,
  syncMessageSchema,
  updateProjectInputSchema,
  updateProjectOutputSchema,
  updateProjectMemberRoleInputSchema,
  updateProjectMemberRoleOutputSchema,
  upsertProjectAuthProviderInputSchema,
  upsertProjectAuthProviderOutputSchema,
} from "./contracts.ts";

export type ClientAuthMode = "public" | "optional_session" | "required_session";
export type ClientTransport = "json" | "websocket";
export type HttpMethod = "GET" | "POST" | "PATCH";

type JsonOperationMetadata = {
  auth: ClientAuthMode;
  inputSchema: z.ZodTypeAny | null;
  method: HttpMethod;
  outputSchema: z.ZodTypeAny;
  path: string;
  transport: "json";
};

export const clientJsonOperations = {
  authBootstrap: {
    auth: "public",
    inputSchema: bootstrapSetupInputSchema,
    method: "POST",
    outputSchema: bootstrapSetupOutputSchema,
    path: "/api/setup/bootstrap",
    transport: "json",
  },
  authCurrentUser: {
    auth: "required_session",
    inputSchema: null,
    method: "GET",
    outputSchema: currentUserOutputSchema,
    path: "/api/auth/me",
    transport: "json",
  },
  authDevSignIn: {
    auth: "public",
    inputSchema: devSignInInputSchema,
    method: "POST",
    outputSchema: devSignInOutputSchema,
    path: "/api/auth/dev/sign-in",
    transport: "json",
  },
  authSessionsRevoke: {
    auth: "required_session",
    inputSchema: revokeSessionInputSchema,
    method: "POST",
    outputSchema: revokeSessionOutputSchema,
    path: "/api/auth/sessions/revoke",
    transport: "json",
  },
  projectsApiKeysCreate: {
    auth: "required_session",
    inputSchema: createApiKeyInputSchema,
    method: "POST",
    outputSchema: createApiKeyOutputSchema,
    path: "/api/projects/:projectId/api-keys",
    transport: "json",
  },
  projectsAuthProvidersUpsert: {
    auth: "required_session",
    inputSchema: upsertProjectAuthProviderInputSchema,
    method: "POST",
    outputSchema: upsertProjectAuthProviderOutputSchema,
    path: "/api/projects/:projectId/auth-providers",
    transport: "json",
  },
  projectsConsole: {
    auth: "required_session",
    inputSchema: projectConsoleInputSchema,
    method: "GET",
    outputSchema: projectConsoleOutputSchema,
    path: "/api/projects/:projectId/console",
    transport: "json",
  },
  projectsCreate: {
    auth: "required_session",
    inputSchema: createProjectInputSchema,
    method: "POST",
    outputSchema: createProjectOutputSchema,
    path: "/api/teams/:teamId/projects",
    transport: "json",
  },
  projectsGet: {
    auth: "required_session",
    inputSchema: projectDetailInputSchema,
    method: "GET",
    outputSchema: projectDetailOutputSchema,
    path: "/api/projects/:projectId",
    transport: "json",
  },
  projectsLifecycleSet: {
    auth: "required_session",
    inputSchema: setProjectLifecycleInputSchema,
    method: "POST",
    outputSchema: setProjectLifecycleOutputSchema,
    path: "/api/projects/:projectId/lifecycle",
    transport: "json",
  },
  projectsMembersAdd: {
    auth: "required_session",
    inputSchema: addProjectMemberInputSchema,
    method: "POST",
    outputSchema: addProjectMemberOutputSchema,
    path: "/api/projects/:projectId/memberships",
    transport: "json",
  },
  projectsMembersSetRole: {
    auth: "required_session",
    inputSchema: updateProjectMemberRoleInputSchema,
    method: "PATCH",
    outputSchema: updateProjectMemberRoleOutputSchema,
    path: "/api/projects/:projectId/memberships/:userId",
    transport: "json",
  },
  projectsServiceAccountsCreate: {
    auth: "required_session",
    inputSchema: createServiceAccountInputSchema,
    method: "POST",
    outputSchema: createServiceAccountOutputSchema,
    path: "/api/projects/:projectId/service-accounts",
    transport: "json",
  },
  projectsUpdate: {
    auth: "required_session",
    inputSchema: updateProjectInputSchema,
    method: "PATCH",
    outputSchema: updateProjectOutputSchema,
    path: "/api/projects/:projectId",
    transport: "json",
  },
  tasksCreate: {
    auth: "optional_session",
    inputSchema: createTaskInputSchema,
    method: "POST",
    outputSchema: createTaskOutputSchema,
    path: "/api/tasks",
    transport: "json",
  },
  tasksList: {
    auth: "optional_session",
    inputSchema: listTasksInputSchema,
    method: "GET",
    outputSchema: listTasksOutputSchema,
    path: "/api/tasks",
    transport: "json",
  },
} as const satisfies Record<string, JsonOperationMetadata>;

export const clientRealtimeSurface = {
  auth: "optional_session" as ClientAuthMode,
  channels: ["tasks"] as const,
  subscribeSchema: subscribeMessageSchema,
  syncMessageSchema,
  transport: "websocket" as ClientTransport,
  websocketPath: "/ws",
};

export const clientAuthSurface = {
  bearerHeader: "Authorization",
  browserSessionCookie: "xerium_session",
  browserSessionCookieAudience: "control_plane_html_only",
} as const;

export type ClientJsonOperationName = keyof typeof clientJsonOperations;