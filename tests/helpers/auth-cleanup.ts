import { sql } from "../../src/db.ts";

export type AuthTestTracker = {
  auditIds: Set<number>;
  changeIds: Set<number>;
  teamIds: Set<string>;
  userIds: Set<string>;
};

export function createAuthTestTracker(): AuthTestTracker {
  return {
    auditIds: new Set<number>(),
    changeIds: new Set<number>(),
    teamIds: new Set<string>(),
    userIds: new Set<string>(),
  };
}

export async function cleanupAuthTestTracker(tracker: AuthTestTracker) {
  for (const auditId of tracker.auditIds) {
    await sql`
      delete from audit_records
      where id = ${auditId}
    `;
  }

  for (const teamId of tracker.teamIds) {
    await sql`
      delete from audit_records
      where team_id = ${teamId}
    `;
  }

  for (const userId of tracker.userIds) {
    await sql`
      delete from audit_records
      where actor_user_id = ${userId}
    `;
  }

  for (const changeId of tracker.changeIds) {
    await sql`
      delete from change_log
      where change_id = ${changeId}
    `;
  }

  for (const teamId of tracker.teamIds) {
    await sql`
      delete from change_log
      where team_id = ${teamId}
    `;
  }

  for (const userId of tracker.userIds) {
    await sql`
      delete from change_log
      where actor_user_id = ${userId}
    `;
  }

  for (const teamId of tracker.teamIds) {
    await sql`
      delete from teams
      where id = ${teamId}
    `;
  }

  for (const userId of tracker.userIds) {
    await sql`
      delete from users
      where id = ${userId}
    `;
  }

  tracker.auditIds.clear();
  tracker.changeIds.clear();
  tracker.teamIds.clear();
  tracker.userIds.clear();
}
