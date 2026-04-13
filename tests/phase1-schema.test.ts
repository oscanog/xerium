import { afterAll, beforeAll, expect, test } from "bun:test";

import { sql } from "../src/db.ts";

const schemaFile = Bun.file(new URL("../src/db/schema.sql", import.meta.url));
const schemaSql = await schemaFile.text();

beforeAll(async () => {
  await sql.unsafe(schemaSql);
});

afterAll(async () => {
  await sql.end({ timeout: 5 });
});

test("phase 1 core entity graph inserts cleanly", async () => {
  const slug = crypto.randomUUID().slice(0, 8);
  const email = `user-${slug}@example.com`;
  const now = Date.now();

  const [user] = await sql<{ id: string }[]>`
    insert into users (slug, display_name, email)
    values (${`user-${slug}`}, ${`User ${slug}`}, ${email})
    returning id
  `;

  const [identity] = await sql<{ id: string }[]>`
    insert into identities (user_id, provider, subject, email)
    values (${user.id}, 'password', ${`subject-${slug}`}, ${email})
    returning id
  `;

  const [team] = await sql<{ id: string }[]>`
    insert into teams (slug, name)
    values (${`team-${slug}`}, ${`Team ${slug}`})
    returning id
  `;

  const [teamMembership] = await sql<{ id: string }[]>`
    insert into team_memberships (team_id, user_id, role)
    values (${team.id}, ${user.id}, 'owner')
    returning id
  `;

  const [project] = await sql<{ id: string }[]>`
    insert into projects (team_id, slug, name)
    values (${team.id}, ${`project-${slug}`}, ${`Project ${slug}`})
    returning id
  `;

  const [projectMembership] = await sql<{ id: string }[]>`
    insert into project_memberships (team_id, project_id, user_id, role)
    values (${team.id}, ${project.id}, ${user.id}, 'owner')
    returning id
  `;

  const [environment] = await sql<{ id: string }[]>`
    insert into environments (team_id, project_id, slug, name, kind, is_protected)
    values (${team.id}, ${project.id}, 'production', 'Production', 'production', true)
    returning id
  `;

  const [deployment] = await sql<{ id: string }[]>`
    insert into deployments (team_id, project_id, environment_id, status, source_kind, source_ref, commit_sha)
    values (${team.id}, ${project.id}, ${environment.id}, 'queued', 'manual', 'phase1-test', ${slug.padEnd(40, "0")})
    returning id
  `;

  const [session] = await sql<{ id: string }[]>`
    insert into sessions (user_id, session_token_hash, expires_at)
    values (${user.id}, ${`session-${slug}`}, ${new Date(now + 3600_000).toISOString()})
    returning id
  `;

  const [apiKey] = await sql<{ id: string }[]>`
    insert into api_keys (team_id, project_id, user_id, name, key_prefix, secret_hash, scopes)
    values (${team.id}, ${project.id}, ${user.id}, 'Primary API Key', ${`pk_${slug}`}, ${`hash-${slug}`}, ${sql.json(["deployments:read"])})
    returning id
  `;

  const [serviceAccount] = await sql<{ id: string }[]>`
    insert into service_accounts (team_id, project_id, slug, name)
    values (${team.id}, ${project.id}, ${`svc-${slug}`}, 'CI Agent')
    returning id
  `;

  const [serviceAccountKey] = await sql<{ id: string }[]>`
    insert into service_account_keys (service_account_id, key_prefix, secret_hash, scopes)
    values (${serviceAccount.id}, ${`sak_${slug}`}, ${`svc-hash-${slug}`}, ${sql.json(["deployments:write"])})
    returning id
  `;

  const [projectAuthProvider] = await sql<{ id: string }[]>`
    insert into project_auth_providers (team_id, project_id, provider, config)
    values (${team.id}, ${project.id}, 'google', ${sql.json({ clientId: 'test-client' })})
    returning id
  `;

  const [change] = await sql<{ changeId: string }[]>`
    insert into change_log (team_id, project_id, environment_id, entity_type, entity_id, event_type, actor_type, actor_user_id, actor_session_id, payload)
    values (${team.id}, ${project.id}, ${environment.id}, 'project', ${project.id}, 'admin.project.created', 'user', ${user.id}, ${session.id}, ${sql.json({ projectId: project.id })})
    returning change_id as "changeId"
  `;

  const [audit] = await sql<{ id: string }[]>`
    insert into audit_records (change_id, team_id, project_id, environment_id, actor_type, actor_user_id, actor_session_id, action, resource_type, resource_id, outcome)
    values (${change.changeId}, ${team.id}, ${project.id}, ${environment.id}, 'user', ${user.id}, ${session.id}, 'project.create', 'project', ${project.id}, 'success')
    returning id::text as id
  `;

  expect(typeof identity.id).toBe("string");
  expect(typeof teamMembership.id).toBe("string");
  expect(typeof projectMembership.id).toBe("string");
  expect(typeof deployment.id).toBe("string");
  expect(typeof apiKey.id).toBe("string");
  expect(typeof serviceAccountKey.id).toBe("string");
  expect(typeof projectAuthProvider.id).toBe("string");
  expect(typeof change.changeId).toBe("string");
  expect(typeof audit.id).toBe("string");

  await sql`
    delete from teams where id = ${team.id}
  `;
  await sql`
    delete from users where id = ${user.id}
  `;
});

test("phase 1 constraints reject duplicate emails and mismatched project membership scope", async () => {
  const slug = crypto.randomUUID().slice(0, 8);
  const email = `dupe-${slug}@example.com`;

  const [user] = await sql<{ id: string }[]>`
    insert into users (slug, display_name, email)
    values (${`dupe-a-${slug}`}, 'User A', ${email})
    returning id
  `;

  let duplicateEmailErrored = false;

  try {
    await sql`
      insert into users (slug, display_name, email)
      values (${`dupe-b-${slug}`}, 'User B', ${email.toUpperCase()})
    `;
  } catch {
    duplicateEmailErrored = true;
  }

  const [otherUser] = await sql<{ id: string }[]>`
    insert into users (slug, display_name, email)
    values (${`member-${slug}`}, 'Member', ${`member-${slug}@example.com`})
    returning id
  `;

  const [teamA] = await sql<{ id: string }[]>`
    insert into teams (slug, name)
    values (${`team-a-${slug}`}, 'Team A')
    returning id
  `;

  const [teamB] = await sql<{ id: string }[]>`
    insert into teams (slug, name)
    values (${`team-b-${slug}`}, 'Team B')
    returning id
  `;

  await sql`
    insert into team_memberships (team_id, user_id, role)
    values (${teamA.id}, ${otherUser.id}, 'member')
  `;

  const [projectB] = await sql<{ id: string }[]>`
    insert into projects (team_id, slug, name)
    values (${teamB.id}, ${`project-b-${slug}`}, 'Project B')
    returning id
  `;

  let mismatchedScopeErrored = false;

  try {
    await sql`
      insert into project_memberships (team_id, project_id, user_id, role)
      values (${teamA.id}, ${projectB.id}, ${otherUser.id}, 'viewer')
    `;
  } catch {
    mismatchedScopeErrored = true;
  }

  expect(duplicateEmailErrored).toBe(true);
  expect(mismatchedScopeErrored).toBe(true);

  await sql`
    delete from teams where id in (${teamA.id}, ${teamB.id})
  `;
  await sql`
    delete from users where id in (${user.id}, ${otherUser.id})
  `;
});
