import postgres from "postgres";

import { config } from "./config.ts";
import type { Change, CreateTaskInput, Task } from "./contracts.ts";

export const sql = postgres(config.DATABASE_URL, {
  max: 20,
  idle_timeout: 20,
  prepare: false,
});

export async function closeDb() {
  await sql.end({ timeout: 5 });
}

export async function listTasks(limit = 50) {
  return sql<Task[]>`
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

export async function createTask(input: CreateTaskInput) {
  const id = `task_${crypto.randomUUID()}`;

  return sql.begin(async (tx) => {
    const [task] = await tx<Task[]>`
      insert into tasks (id, title, status)
      values (${id}, ${input.title}, ${input.status})
      returning
        id,
        title,
        status,
        created_at as "createdAt",
        updated_at as "updatedAt"
    `;

    const [change] = await tx<Change[]>`
      insert into change_log (
        entity_type,
        entity_id,
        event_type,
        tenant_scope,
        payload
      )
      values (
        'task',
        ${task.id},
        'task.created',
        'local',
        ${tx.json(task)}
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
  });
}

export async function listChangesAfter(afterChangeId: number, limit = 100) {
  return sql<Change[]>`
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

