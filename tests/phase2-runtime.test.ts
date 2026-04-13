import { afterAll, afterEach, beforeAll, expect, test } from "bun:test";

import { closeDb, sql } from "../src/db.ts";
import { runtime, runtimeNames } from "../src/runtime/index.ts";

const schemaFile = Bun.file(new URL("../src/db/schema.sql", import.meta.url));
const schemaSql = await schemaFile.text();

const createdTaskIds = new Set<string>();
const createdChangeIds = new Set<number>();
const createdAuditIds = new Set<number>();

beforeAll(async () => {
  await sql.unsafe(schemaSql);
});

afterEach(async () => {
  for (const auditId of createdAuditIds) {
    await sql`
      delete from audit_records
      where id = ${auditId}
    `;
  }

  for (const changeId of createdChangeIds) {
    await sql`
      delete from change_log
      where change_id = ${changeId}
    `;
  }

  for (const taskId of createdTaskIds) {
    await sql`
      delete from tasks
      where id = ${taskId}
    `;
  }

  createdAuditIds.clear();
  createdChangeIds.clear();
  createdTaskIds.clear();
});

afterAll(async () => {
  await closeDb();
});

test("phase 2 query registry validates input and stays deterministic for same state", async () => {
  const first = await runtime.executeQuery<{ tasks: unknown[] }>(
    runtimeNames.queries.tasksList,
    { limit: 5 },
    { requestId: crypto.randomUUID() },
  );
  const second = await runtime.executeQuery<{ tasks: unknown[] }>(
    runtimeNames.queries.tasksList,
    { limit: 5 },
    { requestId: crypto.randomUUID() },
  );

  expect(first).toEqual(second);

  let errorCode = "";

  try {
    await runtime.executeQuery(runtimeNames.queries.tasksList, { limit: 0 });
  } catch (error) {
    errorCode = (error as { code?: string }).code ?? "";
  }

  expect(errorCode).toBe("invalid_input");
});

test("phase 2 mutation wrapper writes task and change-log atomically", async () => {
  const requestId = crypto.randomUUID();
  const result = await runtime.executeMutation<{
    task: { id: string; title: string };
    change: { changeId: number };
  }>(
    runtimeNames.mutations.tasksCreate,
    {
      title: "phase2 mutation task",
    },
    {
      requestId,
    },
  );

  createdTaskIds.add(result.task.id);
  createdChangeIds.add(result.change.changeId);

  const [changeRow] = await sql<{
    requestId: string | null;
    actorType: string | null;
    entityId: string;
  }[]>`
    select
      request_id::text as "requestId",
      actor_type as "actorType",
      entity_id as "entityId"
    from change_log
    where change_id = ${result.change.changeId}
  `;

  expect(changeRow.requestId).toBe(requestId);
  expect(changeRow.actorType).toBe("system");
  expect(changeRow.entityId).toBe(result.task.id);
});

test("phase 2 internal action blocks user actor before write", async () => {
  let errorCode = "";

  try {
    await runtime.executeAction(
      runtimeNames.actions.tasksMarkDone,
      { taskId: "missing-task" },
      {
        actor: {
          type: "user",
          userId: crypto.randomUUID(),
        },
      },
    );
  } catch (error) {
    errorCode = (error as { code?: string }).code ?? "";
  }

  expect(errorCode).toBe("forbidden");
});

test("phase 2 job runs through internal action and preserves retry-safe no-op", async () => {
  const created = await runtime.executeMutation<{
    task: { id: string };
    change: { changeId: number };
  }>(runtimeNames.mutations.tasksCreate, {
    title: "phase2 job task",
  });

  createdTaskIds.add(created.task.id);
  createdChangeIds.add(created.change.changeId);

  const firstRun = await runtime.executeJob<{
    task: { status: string };
    change: { changeId: number } | null;
    auditId: number | null;
    jobName: string;
  }>(runtimeNames.jobs.tasksComplete, {
    taskId: created.task.id,
  });

  expect(firstRun.jobName).toBe(runtimeNames.jobs.tasksComplete);
  expect(firstRun.task.status).toBe("done");
  expect(firstRun.change).not.toBeNull();
  expect(firstRun.auditId).not.toBeNull();

  if (firstRun.change) {
    createdChangeIds.add(firstRun.change.changeId);
  }

  if (firstRun.auditId) {
    createdAuditIds.add(firstRun.auditId);
  }

  const secondRun = await runtime.executeJob<{
    task: { status: string };
    change: { changeId: number } | null;
    auditId: number | null;
  }>(runtimeNames.jobs.tasksComplete, {
    taskId: created.task.id,
  });

  expect(secondRun.task.status).toBe("done");
  expect(secondRun.change).toBeNull();
  expect(secondRun.auditId).toBeNull();

  const [completedCount] = await sql<{ total: number }[]>`
    select count(*)::int as total
    from change_log
    where entity_type = 'task'
      and entity_id = ${created.task.id}
      and event_type = 'task.completed'
  `;

  expect(completedCount.total).toBe(1);
});
