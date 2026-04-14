import { z } from "zod";

export const taskStatusSchema = z.enum(["open", "done"]);
export const realtimeChannelSchema = z.literal("tasks");
export const changeCursorSchema = z.coerce.number().int().min(0);

const timestampSchema = z.union([z.string(), z.date()]).transform((value) =>
  value instanceof Date ? value.toISOString() : value,
);
const nullableTimestampSchema = z.union([z.string(), z.date(), z.null()]).transform((value) =>
  value instanceof Date ? value.toISOString() : value,
);
const jsonObjectSchema = z.record(z.unknown());
const stringArraySchema = z.array(z.string().trim().min(1)).default([]);

export const userStatusSchema = z.enum(["active", "disabled", "deleted"]);
export const teamStatusSchema = z.enum(["active", "archived", "deleted"]);
export const projectStatusSchema = z.enum(["active", "archived", "deleted"]);
export const environmentStatusSchema = z.enum(["active", "archived", "deleted"]);
export const identityStatusSchema = z.enum(["active", "disabled", "deleted"]);
export const serviceAccountStatusSchema = z.enum(["active", "disabled", "deleted"]);
export const authProviderStatusSchema = z.enum(["active", "disabled", "deleted"]);
export const teamRoleSchema = z.enum(["owner", "admin", "member", "viewer"]);
export const teamMembershipStatusSchema = z.enum(["invited", "active", "suspended", "removed"]);
export const projectRoleSchema = z.enum(["owner", "maintainer", "developer", "viewer"]);
export const projectMembershipStatusSchema = z.enum([
  "invited",
  "active",
  "suspended",
  "removed",
]);
export const environmentKindSchema = z.enum([
  "development",
  "preview",
  "staging",
  "production",
  "custom",
]);
export const effectiveProjectRoleSchema = z.enum([
  "owner",
  "maintainer",
  "developer",
  "viewer",
]);

export const taskSchema = z.object({
  id: z.string(),
  title: z.string(),
  status: taskStatusSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const userSchema = z.object({
  id: z.string(),
  slug: z.string(),
  displayName: z.string(),
  email: z.string(),
  status: userStatusSchema,
  deletedAt: nullableTimestampSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const identitySchema = z.object({
  id: z.string(),
  userId: z.string(),
  provider: z.string(),
  subject: z.string(),
  email: z.string().nullable(),
  claims: jsonObjectSchema,
  status: identityStatusSchema,
  deletedAt: nullableTimestampSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const teamSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  status: teamStatusSchema,
  deletedAt: nullableTimestampSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const teamMembershipSchema = z.object({
  id: z.string(),
  teamId: z.string(),
  userId: z.string(),
  role: teamRoleSchema,
  status: teamMembershipStatusSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const projectSchema = z.object({
  id: z.string(),
  teamId: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  status: projectStatusSchema,
  deletedAt: nullableTimestampSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const projectMembershipSchema = z.object({
  id: z.string(),
  teamId: z.string(),
  projectId: z.string(),
  userId: z.string(),
  role: projectRoleSchema,
  status: projectMembershipStatusSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const environmentSchema = z.object({
  id: z.string(),
  teamId: z.string(),
  projectId: z.string(),
  slug: z.string(),
  name: z.string(),
  kind: environmentKindSchema,
  status: environmentStatusSchema,
  isProtected: z.boolean(),
  deletedAt: nullableTimestampSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const sessionSchema = z.object({
  id: z.string(),
  userId: z.string(),
  ipAddress: z.string().nullable(),
  userAgent: z.string().nullable(),
  expiresAt: timestampSchema,
  revokedAt: nullableTimestampSchema,
  lastSeenAt: nullableTimestampSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const projectAuthProviderSchema = z.object({
  id: z.string(),
  teamId: z.string(),
  projectId: z.string(),
  provider: z.string(),
  status: authProviderStatusSchema,
  config: jsonObjectSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const apiKeySchema = z.object({
  id: z.string(),
  teamId: z.string(),
  projectId: z.string(),
  userId: z.string().nullable(),
  name: z.string(),
  keyPrefix: z.string(),
  scopes: z.array(z.string()),
  expiresAt: nullableTimestampSchema,
  revokedAt: nullableTimestampSchema,
  lastUsedAt: nullableTimestampSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const serviceAccountSchema = z.object({
  id: z.string(),
  teamId: z.string(),
  projectId: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  status: serviceAccountStatusSchema,
  deletedAt: nullableTimestampSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const serviceAccountKeySchema = z.object({
  id: z.string(),
  serviceAccountId: z.string(),
  keyPrefix: z.string(),
  scopes: z.array(z.string()),
  expiresAt: nullableTimestampSchema,
  revokedAt: nullableTimestampSchema,
  lastUsedAt: nullableTimestampSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const projectAccessSchema = z.object({
  teamId: z.string(),
  projectId: z.string(),
  teamRole: teamRoleSchema.nullable(),
  projectRole: projectRoleSchema.nullable(),
  effectiveRole: effectiveProjectRoleSchema.nullable(),
  inheritedFromTeamAdmin: z.boolean(),
  canRead: z.boolean(),
  canManageMembers: z.boolean(),
  canManageAuth: z.boolean(),
  canIssueKeys: z.boolean(),
});

export const teamMembershipViewSchema = z.object({
  team: teamSchema,
  membership: teamMembershipSchema,
});

export const projectAccessEntrySchema = z.object({
  project: projectSchema,
  access: projectAccessSchema,
});

export const teamMemberViewSchema = z.object({
  membership: teamMembershipSchema,
  user: userSchema,
});

export const projectMemberViewSchema = z.object({
  membership: projectMembershipSchema,
  user: userSchema,
  teamMembership: teamMembershipSchema.nullable(),
});

export const apiKeyViewSchema = z.object({
  apiKey: apiKeySchema,
  issuedBy: userSchema.nullable(),
});

export const serviceAccountWithKeysSchema = z.object({
  serviceAccount: serviceAccountSchema,
  keys: z.array(serviceAccountKeySchema),
});

export const auditOutcomeSchema = z.enum(["success", "failure", "denied"]);

export const adminActivityActorSchema = z.object({
  type: z.enum(["user", "service_account", "api_key", "session", "system"]),
  user: userSchema.nullable(),
  label: z.string().nullable(),
});

export const adminActivityEntrySchema = z.object({
  id: z.coerce.number().int(),
  changeId: z.union([z.null(), z.coerce.number().int()]),
  action: z.string(),
  resourceType: z.string(),
  resourceId: z.string(),
  outcome: auditOutcomeSchema,
  details: jsonObjectSchema,
  createdAt: timestampSchema,
  actor: adminActivityActorSchema,
});

export const projectRuntimeStatusSchema = z.object({
  health: z.literal("ok"),
  serverWatermark: changeCursorSchema,
  lastProjectChangeAt: nullableTimestampSchema,
  environmentCount: z.number().int().min(0),
  protectedEnvironmentCount: z.number().int().min(0),
  activeMemberSessionCount: z.number().int().min(0),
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

export const bootstrapSetupInputSchema = z.object({
  email: z.string().trim().min(3).max(320),
  displayName: z.string().trim().min(1).max(120),
  teamSlug: z.string().trim().min(2).max(64),
  teamName: z.string().trim().min(1).max(120),
  projectSlug: z.string().trim().min(2).max(64),
  projectName: z.string().trim().min(1).max(120),
});

export const bootstrapSetupOutputSchema = z.object({
  sessionToken: z.string(),
  user: userSchema,
  identity: identitySchema,
  session: sessionSchema,
  team: teamSchema,
  teamMembership: teamMembershipSchema,
  project: projectSchema,
  projectMembership: projectMembershipSchema,
  environments: z.array(environmentSchema),
  change: changeSchema,
  auditId: z.coerce.number().int(),
});

export const currentUserOutputSchema = z.object({
  user: userSchema,
  session: sessionSchema,
  teams: z.array(teamMembershipViewSchema),
  projects: z.array(projectAccessEntrySchema),
});

export const devSignInInputSchema = z.object({
  email: z.string().trim().min(3).max(320),
  displayName: z.string().trim().min(1).max(120).optional(),
});

export const devSignInOutputSchema = currentUserOutputSchema.extend({
  sessionToken: z.string(),
  identity: identitySchema,
  change: changeSchema,
  auditId: z.coerce.number().int(),
});

export const projectDetailInputSchema = z.object({
  projectId: z.string().trim().min(1),
});

export const projectDetailOutputSchema = z.object({
  project: projectSchema,
  access: projectAccessSchema,
  authProviders: z.array(projectAuthProviderSchema),
});

export const projectConsoleInputSchema = z.object({
  projectId: z.string().trim().min(1),
});

export const projectConsoleOutputSchema = z.object({
  project: projectSchema,
  access: projectAccessSchema,
  teamMembers: z.array(teamMemberViewSchema),
  projectMembers: z.array(projectMemberViewSchema),
  environments: z.array(environmentSchema),
  authProviders: z.array(projectAuthProviderSchema),
  apiKeys: z.array(apiKeyViewSchema),
  serviceAccounts: z.array(serviceAccountWithKeysSchema),
  activity: z.array(adminActivityEntrySchema),
  runtime: projectRuntimeStatusSchema,
});

export const createProjectInputSchema = z.object({
  teamId: z.string().trim().min(1),
  slug: z.string().trim().min(2).max(64),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).optional(),
});

export const createProjectOutputSchema = z.object({
  project: projectSchema,
  projectMembership: projectMembershipSchema,
  environments: z.array(environmentSchema),
  change: changeSchema,
  auditId: z.coerce.number().int(),
});

export const updateProjectInputSchema = z.object({
  projectId: z.string().trim().min(1),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).optional(),
});

export const updateProjectOutputSchema = z.object({
  project: projectSchema,
  change: changeSchema,
  auditId: z.coerce.number().int(),
});

export const setProjectLifecycleInputSchema = z.object({
  projectId: z.string().trim().min(1),
  status: z.enum(["archived", "deleted"]),
  reason: z.string().trim().min(8).max(500),
});

export const setProjectLifecycleOutputSchema = z.object({
  project: projectSchema,
  change: changeSchema,
  auditId: z.coerce.number().int(),
});

export const addProjectMemberInputSchema = z.object({
  projectId: z.string().trim().min(1),
  email: z.string().trim().min(3).max(320),
  displayName: z.string().trim().min(1).max(120).optional(),
  role: projectRoleSchema,
});

export const addProjectMemberOutputSchema = z.object({
  user: userSchema,
  teamMembership: teamMembershipSchema,
  projectMembership: projectMembershipSchema,
  change: changeSchema,
  auditId: z.coerce.number().int(),
});

export const updateProjectMemberRoleInputSchema = z.object({
  projectId: z.string().trim().min(1),
  userId: z.string().trim().min(1),
  role: projectRoleSchema,
});

export const updateProjectMemberRoleOutputSchema = z.object({
  projectMembership: projectMembershipSchema,
  change: changeSchema,
  auditId: z.coerce.number().int(),
});

export const revokeSessionInputSchema = z.object({
  sessionId: z.string().trim().min(1),
  projectId: z.string().trim().min(1).optional(),
  reason: z.string().trim().min(4).max(500),
});

export const revokeSessionOutputSchema = z.object({
  session: sessionSchema,
  change: changeSchema,
  auditId: z.coerce.number().int(),
});

export const upsertProjectAuthProviderInputSchema = z.object({
  projectId: z.string().trim().min(1),
  provider: z.string().trim().min(1).max(80),
  status: authProviderStatusSchema.default("active"),
  config: jsonObjectSchema.default({}),
  reviewed: z.literal(true),
  policyNote: z.string().trim().min(8).max(500),
});

export const upsertProjectAuthProviderOutputSchema = z.object({
  authProvider: projectAuthProviderSchema,
  change: changeSchema,
  auditId: z.coerce.number().int(),
});

export const createApiKeyInputSchema = z.object({
  projectId: z.string().trim().min(1),
  name: z.string().trim().min(1).max(120),
  scopes: stringArraySchema,
  expiresAt: z.string().trim().min(1).optional(),
});

export const createApiKeyOutputSchema = z.object({
  apiKey: apiKeySchema,
  secret: z.string(),
  change: changeSchema,
  auditId: z.coerce.number().int(),
});

export const createServiceAccountInputSchema = z.object({
  projectId: z.string().trim().min(1),
  slug: z.string().trim().min(2).max(64),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).optional(),
  scopes: stringArraySchema,
  expiresAt: z.string().trim().min(1).optional(),
});

export const createServiceAccountOutputSchema = z.object({
  serviceAccount: serviceAccountSchema,
  key: serviceAccountKeySchema,
  secret: z.string(),
  change: changeSchema,
  auditId: z.coerce.number().int(),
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

export type AddProjectMemberInput = z.infer<typeof addProjectMemberInputSchema>;
export type AddProjectMemberOutput = z.infer<typeof addProjectMemberOutputSchema>;
export type ApiKey = z.infer<typeof apiKeySchema>;
export type ApiKeyView = z.infer<typeof apiKeyViewSchema>;
export type AdminActivityActor = z.infer<typeof adminActivityActorSchema>;
export type AdminActivityEntry = z.infer<typeof adminActivityEntrySchema>;
export type AuditOutcome = z.infer<typeof auditOutcomeSchema>;
export type AuditRecord = z.infer<typeof auditRecordSchema>;
export type BootstrapSetupInput = z.infer<typeof bootstrapSetupInputSchema>;
export type BootstrapSetupOutput = z.infer<typeof bootstrapSetupOutputSchema>;
export type Change = z.infer<typeof changeSchema>;
export type ChangeCursor = z.infer<typeof changeCursorSchema>;
export type CompleteTaskInput = z.infer<typeof completeTaskInputSchema>;
export type CompleteTaskOutput = z.infer<typeof completeTaskOutputSchema>;
export type CreateProjectInput = z.infer<typeof createProjectInputSchema>;
export type CreateProjectOutput = z.infer<typeof createProjectOutputSchema>;
export type CreateApiKeyInput = z.infer<typeof createApiKeyInputSchema>;
export type CreateApiKeyOutput = z.infer<typeof createApiKeyOutputSchema>;
export type CreateServiceAccountInput = z.infer<typeof createServiceAccountInputSchema>;
export type CreateServiceAccountOutput = z.infer<typeof createServiceAccountOutputSchema>;
export type CreateTaskInput = z.infer<typeof createTaskInputSchema>;
export type CreateTaskOutput = z.infer<typeof createTaskOutputSchema>;
export type CurrentUserOutput = z.infer<typeof currentUserOutputSchema>;
export type DevSignInInput = z.infer<typeof devSignInInputSchema>;
export type DevSignInOutput = z.infer<typeof devSignInOutputSchema>;
export type Environment = z.infer<typeof environmentSchema>;
export type Identity = z.infer<typeof identitySchema>;
export type ListTasksInput = z.infer<typeof listTasksInputSchema>;
export type ListTasksOutput = z.infer<typeof listTasksOutputSchema>;
export type Project = z.infer<typeof projectSchema>;
export type ProjectAccess = z.infer<typeof projectAccessSchema>;
export type ProjectAccessEntry = z.infer<typeof projectAccessEntrySchema>;
export type ProjectAuthProvider = z.infer<typeof projectAuthProviderSchema>;
export type ProjectConsoleOutput = z.infer<typeof projectConsoleOutputSchema>;
export type ProjectDetailInput = z.infer<typeof projectDetailInputSchema>;
export type ProjectDetailOutput = z.infer<typeof projectDetailOutputSchema>;
export type ProjectMemberView = z.infer<typeof projectMemberViewSchema>;
export type ProjectMembership = z.infer<typeof projectMembershipSchema>;
export type ProjectRole = z.infer<typeof projectRoleSchema>;
export type ProjectRuntimeStatus = z.infer<typeof projectRuntimeStatusSchema>;
export type RealtimeChannel = z.infer<typeof realtimeChannelSchema>;
export type RevokeSessionInput = z.infer<typeof revokeSessionInputSchema>;
export type RevokeSessionOutput = z.infer<typeof revokeSessionOutputSchema>;
export type ServiceAccountWithKeys = z.infer<typeof serviceAccountWithKeysSchema>;
export type ServiceAccount = z.infer<typeof serviceAccountSchema>;
export type ServiceAccountKey = z.infer<typeof serviceAccountKeySchema>;
export type SetProjectLifecycleInput = z.infer<typeof setProjectLifecycleInputSchema>;
export type SetProjectLifecycleOutput = z.infer<typeof setProjectLifecycleOutputSchema>;
export type Session = z.infer<typeof sessionSchema>;
export type SubscribeMessage = z.infer<typeof subscribeMessageSchema>;
export type SyncMessage = z.infer<typeof syncMessageSchema>;
export type Task = z.infer<typeof taskSchema>;
export type TaskJobOutput = z.infer<typeof taskJobOutputSchema>;
export type TaskStatus = z.infer<typeof taskStatusSchema>;
export type Team = z.infer<typeof teamSchema>;
export type TeamMemberView = z.infer<typeof teamMemberViewSchema>;
export type TeamMembership = z.infer<typeof teamMembershipSchema>;
export type TeamMembershipView = z.infer<typeof teamMembershipViewSchema>;
export type UpsertProjectAuthProviderInput = z.infer<typeof upsertProjectAuthProviderInputSchema>;
export type UpsertProjectAuthProviderOutput = z.infer<typeof upsertProjectAuthProviderOutputSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectInputSchema>;
export type UpdateProjectOutput = z.infer<typeof updateProjectOutputSchema>;
export type UpdateProjectMemberRoleInput = z.infer<typeof updateProjectMemberRoleInputSchema>;
export type UpdateProjectMemberRoleOutput = z.infer<typeof updateProjectMemberRoleOutputSchema>;
export type User = z.infer<typeof userSchema>;
