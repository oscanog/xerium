import postgres from "postgres";
import type { Sql, TransactionSql } from "postgres";

import { config } from "./config.ts";
import type {
  AuditOutcome,
  AuditRecord,
  Change,
  CreateTaskInput,
  CreateTaskOutput,
  Task,
  TaskStatus,
} from "./contracts.ts";

export type RuntimeActor = {
  type: "user" | "service_account" | "api_key" | "session" | "system";
  userId?: string | null;
  serviceAccountId?: string | null;
  apiKeyId?: string | null;
  sessionId?: string | null;
  label?: string | null;
};

export type RuntimeScope = {
  tenantScope: string;
  teamId?: string | null;
  projectId?: string | null;
  environmentId?: string | null;
};

export type ChangeDraft = RuntimeScope & {
  entityType: string;
  entityId: string;
  eventType: string;
  payload: unknown;
  actor: RuntimeActor;
  requestId?: string | null;
};

export type AuditDraft = RuntimeScope & {
  changeId?: number | null;
  actor: RuntimeActor;
  action: string;
  resourceType: string;
  resourceId: string;
  outcome: AuditOutcome;
  details?: Record<string, unknown>;
};

export type DbClient = Sql<Record<string, never>>;
export type DbTx = TransactionSql<Record<string, never>>;
export type DbExecutor = DbClient | DbTx;

export function createDbClient(): DbClient {
  return postgres(config.DATABASE_URL, {
    max: 20,
    idle_timeout: 20,
    prepare: false,
  });
}

export const sql = createDbClient();

export async function withTransaction<T>(callback: (tx: DbTx) => Promise<T>): Promise<T> {
  return sql.begin((tx) => callback(tx)) as Promise<T>;
}

export async function closeDb() {
  await sql.end({ timeout: 5 });
}

function normalizeScope(scope: RuntimeScope | Partial<RuntimeScope>): Required<RuntimeScope> {
  return {
    tenantScope: scope.tenantScope ?? "local",
    teamId: scope.teamId ?? null,
    projectId: scope.projectId ?? null,
    environmentId: scope.environmentId ?? null,
  };
}

function normalizeActor(actor: RuntimeActor) {
  return {
    type: actor.type,
    userId: actor.userId ?? null,
    serviceAccountId: actor.serviceAccountId ?? null,
    apiKeyId: actor.apiKeyId ?? null,
    sessionId: actor.sessionId ?? null,
    label: actor.label ?? null,
  };
}

export async function listTasks(limit = 50, db: DbExecutor = sql) {
  return db<Task[]>`
    select
      id,
      title,
      status,
      created_at as "createdAt",
      updated_at as "updatedAt"
    from tasks
    order by created_at desc
    limit ${limit}
  `;
}

export async function getTaskById(taskId: string, db: DbExecutor = sql) {
  const [task] = await db<Task[]>`
    select
      id,
      title,
      status,
      created_at as "createdAt",
      updated_at as "updatedAt"
    from tasks
    where id = ${taskId}
    limit 1
  `;

  return task ?? null;
}

export async function insertTask(
  db: DbExecutor,
  input: CreateTaskInput & { id?: string },
) {
  const id = input.id ?? `task_${crypto.randomUUID()}`;
  const [task] = await db<Task[]>`
    insert into tasks (id, title, status)
    values (${id}, ${input.title}, ${input.status})
    returning
      id,
      title,
      status,
      created_at as "createdAt",
      updated_at as "updatedAt"
  `;

  return task;
}

export async function updateTaskStatus(
  db: DbExecutor,
  taskId: string,
  status: TaskStatus,
) {
  const [task] = await db<Task[]>`
    update tasks
    set status = ${status}
    where id = ${taskId}
    returning
      id,
      title,
      status,
      created_at as "createdAt",
      updated_at as "updatedAt"
  `;

  return task ?? null;
}

export async function appendChangeLog(db: DbExecutor, draft: ChangeDraft) {
  const scope = normalizeScope(draft);
  const actor = normalizeActor(draft.actor);

  const [change] = await db<Change[]>`
    insert into change_log (
      tenant_scope,
      team_id,
      project_id,
      environment_id,
      entity_type,
      entity_id,
      event_type,
      actor_type,
      actor_user_id,
      actor_service_account_id,
      actor_api_key_id,
      actor_session_id,
      request_id,
      payload
    )
    values (
      ${scope.tenantScope},
      ${scope.teamId},
      ${scope.projectId},
      ${scope.environmentId},
      ${draft.entityType},
      ${draft.entityId},
      ${draft.eventType},
      ${actor.type},
      ${actor.userId},
      ${actor.serviceAccountId},
      ${actor.apiKeyId},
      ${actor.sessionId},
      ${draft.requestId ?? null},
      ${db.json(draft.payload as never)}
    )
    returning
      change_id as "changeId",
      entity_type as "entityType",
      entity_id as "entityId",
      event_type as "eventType",
      tenant_scope as "tenantScope",
      payload,
      created_at as "createdAt"
  `;

  return change;
}

export async function appendAuditRecord(db: DbExecutor, draft: AuditDraft) {
  const scope = normalizeScope(draft);
  const actor = normalizeActor(draft.actor);

  const [audit] = await db<AuditRecord[]>`
    insert into audit_records (
      change_id,
      team_id,
      project_id,
      environment_id,
      actor_type,
      actor_user_id,
      actor_service_account_id,
      actor_api_key_id,
      actor_session_id,
      action,
      resource_type,
      resource_id,
      outcome,
      details
    )
    values (
      ${draft.changeId ?? null},
      ${scope.teamId},
      ${scope.projectId},
      ${scope.environmentId},
      ${actor.type},
      ${actor.userId},
      ${actor.serviceAccountId},
      ${actor.apiKeyId},
      ${actor.sessionId},
      ${draft.action},
      ${draft.resourceType},
      ${draft.resourceId},
      ${draft.outcome},
      ${db.json((draft.details ?? {}) as never)}
    )
    returning
      id,
      action,
      resource_type as "resourceType",
      resource_id as "resourceId",
      outcome,
      created_at as "createdAt"
  `;

  return audit;
}

export async function createTask(input: CreateTaskInput): Promise<CreateTaskOutput> {
  return withTransaction(async (tx) => {
    const task = await insertTask(tx, input);
    const change = await appendChangeLog(tx, {
      tenantScope: "local",
      entityType: "task",
      entityId: task.id,
      eventType: "task.created",
      actor: {
        type: "system",
        label: "legacy-bootstrap",
      },
      payload: task,
    });

    return { task, change };
  });
}

export async function listChangesAfter(
  afterChangeId: number,
  limit = 100,
  db: DbExecutor = sql,
) {
  return db<Change[]>`
    select
      change_id as "changeId",
      entity_type as "entityType",
      entity_id as "entityId",
      event_type as "eventType",
      tenant_scope as "tenantScope",
      payload,
      created_at as "createdAt"
    from change_log
    where change_id > ${afterChangeId}
    order by change_id asc
    limit ${limit}
  `;
}

export async function listChangesBetween(
  afterChangeId: number,
  upToChangeId: number,
  limit = 100,
  db: DbExecutor = sql,
) {
  return db<Change[]>`
    select
      change_id as "changeId",
      entity_type as "entityType",
      entity_id as "entityId",
      event_type as "eventType",
      tenant_scope as "tenantScope",
      payload,
      created_at as "createdAt"
    from change_log
    where change_id > ${afterChangeId}
      and change_id <= ${upToChangeId}
    order by change_id asc
    limit ${limit}
  `;
}

export async function getLatestChangeId(db: DbExecutor = sql) {
  const [row] = await db<{ changeId: number }[]>`
    select coalesce(max(change_id), 0)::int as "changeId"
    from change_log
  `;

  return row?.changeId ?? 0;
}
