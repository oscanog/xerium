import type { Context, Hono } from "hono";
import { deleteCookie, setCookie } from "hono/cookie";

import type { AuthenticatedSession } from "./auth.ts";
import { countUsers } from "./auth-db.ts";
import type { CurrentUserOutput, ProjectConsoleOutput } from "./contracts.ts";
import {
  RuntimeError,
  runtime,
  runtimeNames,
  type RuntimeRequestOptions,
} from "./runtime/index.ts";

declare module "hono" {
  interface ContextVariableMap {
    requestId: string;
    auth: AuthenticatedSession | null;
  }
}

type Flash = {
  kind: "notice" | "error";
  title: string;
  message: string;
  code?: string;
};

const adminRoles = new Set(["owner", "admin"]);
const projectRoles = ["owner", "maintainer", "developer", "viewer"] as const;
const providerStatuses = ["active", "disabled"] as const;
const styles = `
:root{--bg:#f5ecde;--panel:rgba(255,251,245,.92);--ink:#1f2430;--muted:#66635d;--line:rgba(31,36,48,.12);--teal:#0f6264;--teal-soft:#d8efea;--orange:#c56235;--danger:#8e3125;--danger-soft:#f3d9d2;--shadow:0 24px 56px rgba(31,36,48,.12);font-family:"Avenir Next","Segoe UI Variable Display","Trebuchet MS",sans-serif}*{box-sizing:border-box}body{margin:0;min-height:100vh;color:var(--ink);background:radial-gradient(circle at top left,rgba(15,98,100,.18),transparent 34%),radial-gradient(circle at top right,rgba(197,98,53,.16),transparent 28%),linear-gradient(180deg,#fbf7ef,#efe3d1)}a{color:inherit}.public,.shell{padding:24px}.public{min-height:100vh;display:grid;place-items:center}.public-card,.rail,.main-card,.hero,.flash{background:var(--panel);border:1px solid rgba(255,255,255,.78);box-shadow:var(--shadow);border-radius:26px}.public-card{width:min(780px,100%);padding:28px}.kicker{display:inline-flex;gap:10px;align-items:center;font-size:.74rem;text-transform:uppercase;letter-spacing:.16em;color:var(--teal);font-weight:800}.kicker:before{content:"";width:40px;height:1px;background:currentColor}h1{margin:14px 0 8px;font-size:clamp(2.3rem,4vw,3.8rem);line-height:.95;letter-spacing:-.05em}p{line-height:1.6}.muted{color:var(--muted)}.grid,.forms,.cards,.envs,.keys{display:grid;gap:16px}.grid,.cards,.envs,.keys{grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}.forms{grid-template-columns:repeat(auto-fit,minmax(180px,1fr))}.shell{display:grid;grid-template-columns:280px minmax(0,1fr);gap:22px}.rail{padding:22px;background:rgba(24,34,42,.92);color:#f8f3eb;position:sticky;top:24px;align-self:start}.brand{font-size:1.2rem;font-weight:900;letter-spacing:.16em;text-transform:uppercase}.rail-copy{color:rgba(248,243,235,.7)}.rail h3{margin:24px 0 10px;font-size:.8rem;letter-spacing:.14em;text-transform:uppercase;color:rgba(248,243,235,.56)}.nav-link,.project-link{display:block;padding:12px 14px;border-radius:16px;text-decoration:none;background:rgba(255,255,255,.05);margin-bottom:10px}.project-link.active{background:linear-gradient(135deg,rgba(15,98,100,.9),rgba(30,128,124,.7))}.main{display:grid;gap:18px}.hero{padding:24px;background:linear-gradient(135deg,rgba(15,98,100,.96),rgba(26,92,118,.88));color:#f8f3eb}.hero .muted{color:rgba(248,243,235,.78)}.metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:14px;margin-top:18px}.metric{padding:16px;border-radius:18px;background:rgba(255,255,255,.08)}.metric strong{display:block;margin-top:8px;font-size:1.5rem}.main-card{padding:22px}.row{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between}.stack{display:grid;gap:14px}.pill{display:inline-flex;padding:7px 12px;border-radius:999px;font-size:.82rem;font-weight:800}.pill.active,.pill.owner,.pill.success,.pill.ok{background:var(--teal-soft);color:var(--teal)}.pill.archived{background:#f4e4ba;color:#7e5d05}.pill.deleted,.pill.failure,.pill.denied{background:var(--danger-soft);color:var(--danger)}.pill.viewer,.pill.maintainer,.pill.developer,.pill.disabled{background:rgba(31,36,48,.08);color:var(--ink)}label{display:grid;gap:8px;font-weight:700}input,textarea,select,button{font:inherit}input,textarea,select{width:100%;padding:12px 14px;border-radius:15px;border:1px solid var(--line);background:rgba(255,255,255,.76);color:var(--ink)}textarea{min-height:100px;resize:vertical;font-family:"IBM Plex Mono","Consolas",monospace;font-size:.92rem}button{border:0;border-radius:14px;padding:12px 18px;font-weight:800;cursor:pointer;background:linear-gradient(135deg,var(--orange),#d87845);color:#fff8f1}.soft{background:rgba(31,36,48,.08);color:var(--ink)}.danger{background:linear-gradient(135deg,var(--danger),#ba4a3e);color:#fff6f4}.flash{padding:18px}.flash.error{background:rgba(255,244,241,.94)}.item{padding:16px;border:1px solid rgba(31,36,48,.08);border-radius:18px;background:rgba(255,255,255,.6)}pre{margin:0;padding:14px;border-radius:16px;background:#19232d;color:#f6f1ea;overflow:auto;font-family:"IBM Plex Mono","Consolas",monospace;font-size:.9rem}.checkbox{display:flex;gap:10px;align-items:center;font-weight:700}.checkbox input{width:auto;margin:0}@media (max-width:1080px){.shell{grid-template-columns:1fr}.rail{position:relative;top:0}}
`;

function opts(c: Context, auth: AuthenticatedSession | null): RuntimeRequestOptions {
  return { requestId: c.get("requestId"), actor: auth?.actor };
}

function e(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function dt(value: string | null | undefined): string {
  if (!value) return "Not yet";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-SG", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function label(value: string | null | undefined): string {
  if (!value) return "Unknown";
  return value.split(/[_\s-]+/).filter(Boolean).map((part) => part[0]?.toUpperCase() + part.slice(1)).join(" ");
}

function status(value: string): string {
  if (["active", "owner", "success", "ok"].includes(value)) return `pill ${value}`;
  if (["deleted", "failure", "denied"].includes(value)) return `pill ${value}`;
  if (value === "archived") return "pill archived";
  return `pill ${value}`;
}

function val(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function scopes(input: string): string[] {
  return input.split(/[\n,]/).map((part) => part.trim()).filter(Boolean);
}

function path(target: string, params: Record<string, string | null | undefined> = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) search.set(key, value);
  const query = search.toString();
  return query ? `${target}?${query}` : target;
}

function queryFlash(c: Context): Flash | null {
  const notice = c.req.query("notice");
  if (notice) return { kind: "notice", title: "Saved", message: notice };
  const error = c.req.query("error");
  if (error) return { kind: "error", title: "Action blocked", message: error };
  return null;
}

function flashHtml(flash: Flash | null): string {
  if (!flash) return "";
  return `<section class="flash ${e(flash.kind)}"><strong>${e(flash.title)}</strong><p class="muted">${e(flash.message)}</p>${flash.code ? `<pre>${e(flash.code)}</pre>` : ""}</section>`;
}

function adminTeams(currentUser: CurrentUserOutput) {
  return currentUser.teams.filter((entry) => adminRoles.has(entry.membership.role));
}

function page(title: string, body: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>${e(title)}</title><style>${styles}</style></head><body>${body}</body></html>`;
}

function publicPage(mode: "bootstrap" | "sign-in", flash: Flash | null): string {
  const bootstrap = mode === "bootstrap";
  const action = bootstrap ? "/app/bootstrap" : "/app/sign-in";
  return page(
    bootstrap ? "Bootstrap XERIUM" : "Sign In",
    `<main class="public"><section class="public-card"><span class="kicker">XERIUM Control Plane</span><h1>${bootstrap ? "Bring The Console Online" : "Start A Browser Session"}</h1><p class="muted">${bootstrap ? "Create the first owner, team, and project so Phase 5 has a live control plane to work with." : "Use the current dev sign-in path and land directly in the admin console."}</p>${flashHtml(flash)}<form method="post" action="${action}" class="stack">${bootstrap ? `<div class="forms"><label>Email<input type="email" name="email" required /></label><label>Display Name<input type="text" name="displayName" required /></label><label>Team Slug<input type="text" name="teamSlug" required /></label><label>Team Name<input type="text" name="teamName" required /></label><label>Project Slug<input type="text" name="projectSlug" required /></label><label>Project Name<input type="text" name="projectName" required /></label></div>` : `<div class="forms"><label>Email<input type="email" name="email" required /></label><label>Display Name<input type="text" name="displayName" /></label></div>`}<div class="row"><button type="submit">${bootstrap ? "Create Workspace" : "Sign In"}</button></div></form></section></main>`,
  );
}

function createProjectForm(currentUser: CurrentUserOutput, returnProjectId?: string): string {
  const teams = adminTeams(currentUser);
  if (teams.length === 0) {
    return `<div class="item"><p class="muted">Project creation is only available to team owners and team admins.</p></div>`;
  }
  const teamField = teams.length === 1
    ? `<input type="hidden" name="teamId" value="${e(teams[0]!.team.id)}" />`
    : `<label>Team<select name="teamId" required>${teams.map((entry) => `<option value="${e(entry.team.id)}">${e(entry.team.name)} (${e(label(entry.membership.role))})</option>`).join("")}</select></label>`;
  return `<form method="post" action="/app/projects/create" class="stack">${teamField}${returnProjectId ? `<input type="hidden" name="returnProjectId" value="${e(returnProjectId)}" />` : ""}<div class="forms"><label>Project Name<input type="text" name="name" required /></label><label>Project Slug<input type="text" name="slug" required /></label></div><label>Description<textarea name="description"></textarea></label><button type="submit">Create Project</button></form>`;
}

function emptyPage(currentUser: CurrentUserOutput, flash: Flash | null): string {
  return page("XERIUM Control Plane", `<main class="public"><section class="public-card"><span class="kicker">XERIUM Control Plane</span><h1>No Active Project Console</h1><p class="muted">${e(currentUser.user.displayName)} is signed in, but there are no active projects to land on yet.</p>${flashHtml(flash)}${createProjectForm(currentUser)}</section></main>`);
}

function membersBlock(state: ProjectConsoleOutput): string {
  if (!state.access.canManageMembers) {
    return `<div class="item"><p class="muted">Membership controls are hidden for your current role.</p></div>`;
  }
  return `<div class="stack"><form method="post" action="/app/projects/${e(state.project.id)}/members" class="stack"><div class="forms"><label>Email<input type="email" name="email" required /></label><label>Display Name<input type="text" name="displayName" /></label><label>Project Role<select name="role" required>${projectRoles.map((role) => `<option value="${role}">${e(label(role))}</option>`).join("")}</select></label></div><button type="submit">Add Or Reactivate Member</button></form>${state.projectMembers.map((entry) => `<div class="item"><div class="row"><div><strong>${e(entry.user.displayName)}</strong><p class="muted">${e(entry.user.email)}</p></div><div><span class="${status(entry.membership.role)}">${e(label(entry.membership.role))}</span>${entry.teamMembership ? ` <span class="pill viewer">Team ${e(label(entry.teamMembership.role))}</span>` : ""}</div></div><form method="post" action="/app/projects/${e(state.project.id)}/members/${e(entry.user.id)}/role" class="row"><select name="role">${projectRoles.map((role) => `<option value="${role}" ${role === entry.membership.role ? "selected" : ""}>${e(label(role))}</option>`).join("")}</select><button type="submit" class="soft">Update Role</button></form></div>`).join("")}<div class="item"><strong>Tenant roster</strong><div class="stack">${state.teamMembers.map((entry) => `<div class="row"><div><strong>${e(entry.user.displayName)}</strong><p class="muted">${e(entry.user.email)}</p></div><span class="${status(entry.membership.role)}">${e(label(entry.membership.role))}</span></div>`).join("")}</div></div></div>`;
}

function authBlock(state: ProjectConsoleOutput): string {
  if (!state.access.canManageAuth) {
    return `<div class="item"><p class="muted">Auth provider controls are hidden for your current role.</p></div>`;
  }
  return `<div class="stack"><form method="post" action="/app/projects/${e(state.project.id)}/providers" class="stack"><div class="forms"><label>Provider<input type="text" name="provider" required /></label><label>Status<select name="status">${providerStatuses.map((value) => `<option value="${value}">${e(label(value))}</option>`).join("")}</select></label></div><label>Config JSON<textarea name="configJson">{}</textarea></label><label>Policy Note<textarea name="policyNote" required></textarea></label><label class="checkbox"><input type="checkbox" name="reviewed" value="true" required />Review acknowledged</label><button type="submit">Save Provider</button></form>${state.authProviders.map((provider) => `<div class="item"><div class="row"><div><strong>${e(provider.provider)}</strong><p class="muted">Updated ${e(dt(provider.updatedAt))}</p></div><span class="${status(provider.status)}">${e(label(provider.status))}</span></div><pre>${e(JSON.stringify(provider.config, null, 2))}</pre></div>`).join("")}</div>`;
}

function keysBlock(state: ProjectConsoleOutput): string {
  if (!state.access.canIssueKeys) {
    return `<div class="item"><p class="muted">Key issuance is hidden for your current role.</p></div>`;
  }
  return `<div class="cards"><div class="main-card"><h2>API Keys</h2><p class="muted">Secrets are shown once. Move them into a secure store immediately.</p><form method="post" action="/app/projects/${e(state.project.id)}/api-keys" class="stack"><div class="forms"><label>Name<input type="text" name="name" required /></label><label>Scopes<input type="text" name="scopes" /></label><label>Expiry<input type="text" name="expiresAt" /></label></div><button type="submit">Issue API Key</button></form><div class="keys">${state.apiKeys.length ? state.apiKeys.map((entry) => `<div class="item"><strong>${e(entry.apiKey.name)}</strong><p class="muted">${e(entry.apiKey.keyPrefix)} - ${e(entry.issuedBy?.displayName ?? "System")}</p><p class="muted">Scopes: ${e(entry.apiKey.scopes.join(", ") || "none")}</p></div>`).join("") : `<div class="item"><p class="muted">No API keys issued yet.</p></div>`}</div></div><div class="main-card"><h2>Service Accounts</h2><p class="muted">Create a workload identity and issue its first key in one audited step.</p><form method="post" action="/app/projects/${e(state.project.id)}/service-accounts" class="stack"><div class="forms"><label>Name<input type="text" name="name" required /></label><label>Slug<input type="text" name="slug" required /></label><label>Scopes<input type="text" name="scopes" /></label><label>Expiry<input type="text" name="expiresAt" /></label></div><label>Description<textarea name="description"></textarea></label><button type="submit">Create Service Account</button></form><div class="stack">${state.serviceAccounts.length ? state.serviceAccounts.map((entry) => `<div class="item"><div class="row"><div><strong>${e(entry.serviceAccount.name)}</strong><p class="muted">${e(entry.serviceAccount.slug)}</p></div><span class="${status(entry.serviceAccount.status)}">${e(label(entry.serviceAccount.status))}</span></div><p class="muted">${e(entry.serviceAccount.description ?? "No description yet.")}</p><div class="keys">${entry.keys.length ? entry.keys.map((key) => `<div class="item"><strong>${e(key.keyPrefix)}</strong><p class="muted">Scopes: ${e(key.scopes.join(", ") || "none")}</p></div>`).join("") : `<div class="item"><p class="muted">No keys recorded yet.</p></div>`}</div></div>`).join("") : `<div class="item"><p class="muted">No service accounts created yet.</p></div>`}</div></div></div>`;
}
function runtimeBlock(state: ProjectConsoleOutput): string {
  return `<div class="stack"><div class="cards"><div class="item"><strong>Health</strong><p class="muted">${e(label(state.runtime.health))} � watermark ${e(state.runtime.serverWatermark)}</p></div><div class="item"><strong>Active member sessions</strong><p class="muted">${e(state.runtime.activeMemberSessionCount)} sessions with current project access.</p></div><div class="item"><strong>Latest project event</strong><p class="muted">${e(dt(state.runtime.lastProjectChangeAt))}</p></div></div><div class="envs">${state.environments.map((environment) => `<div class="item"><div class="row"><div><strong>${e(environment.name)}</strong><p class="muted">${e(label(environment.kind))}</p></div><div><span class="${status(environment.status)}">${e(label(environment.status))}</span>${environment.isProtected ? ' <span class="pill archived">Protected</span>' : ""}</div></div></div>`).join("")}</div></div>`;
}

function activityBlock(state: ProjectConsoleOutput): string {
  if (!state.activity.length) {
    return `<div class="item"><p class="muted">No admin activity recorded yet.</p></div>`;
  }
  return `<div class="stack">${state.activity.map((entry) => `<div class="item"><div class="row"><div><strong>${e(label(entry.action))}</strong><p class="muted">${e(entry.actor.label ?? entry.actor.type)} � ${e(dt(entry.createdAt))}</p></div><span class="${status(entry.outcome)}">${e(label(entry.outcome))}</span></div><p class="muted">${e(entry.resourceType)} <code>${e(entry.resourceId)}</code></p><pre>${e(JSON.stringify(entry.details, null, 2))}</pre></div>`).join("")}</div>`;
}

function projectPage(currentUser: CurrentUserOutput, state: ProjectConsoleOutput, flash: Flash | null): string {
  const team = currentUser.teams.find((entry) => entry.team.id === state.project.teamId) ?? null;
  const rail = currentUser.projects.map((entry) => `<a class="project-link ${entry.project.id === state.project.id ? "active" : ""}" href="/app/projects/${e(entry.project.id)}">${e(entry.project.name)}<br /><span class="rail-copy">${e(label(entry.access.effectiveRole ?? "viewer"))}</span></a>`).join("");
  return page(
    `XERIUM Control Plane � ${state.project.name}`,
    `<div class="shell"><aside class="rail"><div class="brand">XERIUM</div><p class="rail-copy">Phase 5 control plane for project lifecycle, membership, auth settings, keys, runtime status, and audit review.</p><h3>Projects</h3>${rail}<h3>Sections</h3><a class="nav-link" href="#project">Project</a><a class="nav-link" href="#members">Members</a><a class="nav-link" href="#auth">Auth</a><a class="nav-link" href="#keys">Keys</a><a class="nav-link" href="#runtime">Runtime</a><a class="nav-link" href="#activity">Activity</a><h3>Operator</h3><div class="item"><strong>${e(currentUser.user.displayName)}</strong><p class="rail-copy">${e(currentUser.user.email)}</p><p class="rail-copy">${e(team?.team.name ?? "Unknown team")} � ${e(label(state.access.effectiveRole ?? "viewer"))}</p></div><form method="post" action="/app/logout"><button type="submit" class="soft">Sign Out</button></form></aside><main class="main"><section class="hero"><span class="kicker">Control Plane Shell</span><h1>${e(state.project.name)}</h1><p class="muted">${e(state.project.description ?? "Phase 5 now exposes project management, auth configuration, runtime visibility, and admin activity inside one browser surface.")}</p><div class="row"><div><span class="${status(state.project.status)}">${e(label(state.project.status))}</span> <span class="pill viewer">${e(team?.team.name ?? "Unknown team")}</span> <span class="pill viewer">${e(label(state.access.effectiveRole ?? "viewer"))}</span></div><div class="muted">Last project event ${e(dt(state.runtime.lastProjectChangeAt))}</div></div><div class="metrics"><div class="metric"><span>Watermark</span><strong>${e(state.runtime.serverWatermark)}</strong></div><div class="metric"><span>Environments</span><strong>${e(state.runtime.environmentCount)}</strong></div><div class="metric"><span>Protected</span><strong>${e(state.runtime.protectedEnvironmentCount)}</strong></div><div class="metric"><span>Sessions</span><strong>${e(state.runtime.activeMemberSessionCount)}</strong></div></div></section>${flashHtml(flash)}<section class="main-card" id="project"><h2>Project Settings</h2><p class="muted">Rename the project, create another one inside your team, or move this one out of the active console.</p>${state.access.canManageMembers ? `<form method="post" action="/app/projects/${e(state.project.id)}/settings" class="stack"><div class="forms"><label>Project Name<input type="text" name="name" required value="${e(state.project.name)}" /></label></div><label>Description<textarea name="description">${e(state.project.description ?? "")}</textarea></label><button type="submit">Save Project Details</button></form><div class="stack" style="margin-top:16px;">${createProjectForm(currentUser, state.project.id)}<div class="cards"><form method="post" action="/app/projects/${e(state.project.id)}/archive" class="item stack"><strong>Archive Project</strong><label>Reason<textarea name="reason" required></textarea></label><button type="submit" class="soft">Archive</button></form><form method="post" action="/app/projects/${e(state.project.id)}/delete" class="item stack"><strong>Delete Project</strong><label>Reason<textarea name="reason" required></textarea></label><label>Type slug to confirm<input type="text" name="confirmation" required placeholder="${e(state.project.slug)}" /></label><button type="submit" class="danger">Delete</button></form></div></div>` : `<div class="item"><p class="muted">Project settings are read-only for your current role.</p></div>`}</section><section class="main-card" id="members"><h2>Membership</h2><p class="muted">Tenant and project membership flows are role-gated and auditable.</p>${membersBlock(state)}</section><section class="main-card" id="auth"><h2>Auth Providers</h2><p class="muted">Dangerous auth changes require an explicit review note.</p>${authBlock(state)}</section><section class="main-card" id="keys"><h2>Keys And Service Accounts</h2><p class="muted">Project secrets are displayed once and must be stored outside the console.</p>${keysBlock(state)}</section><section class="main-card" id="runtime"><h2>Runtime Status</h2><p class="muted">Environment presence, active sessions, and the latest project change are visible here.</p>${runtimeBlock(state)}</section><section class="main-card" id="activity"><h2>Admin Activity</h2><p class="muted">Recent audit evidence for lifecycle, membership, auth, and key actions.</p>${activityBlock(state)}</section></main></div>`,
  );
}

function requireAuth(c: Context): AuthenticatedSession {
  const auth = c.get("auth");
  if (!auth) throw new RuntimeError("forbidden", "Sign in required.", 403);
  return auth;
}

async function currentUser(c: Context, auth: AuthenticatedSession) {
  return runtime.executeQuery<CurrentUserOutput>(runtimeNames.queries.authCurrentUser, {}, opts(c, auth));
}

async function projectState(c: Context, auth: AuthenticatedSession, projectId: string) {
  return runtime.executeQuery<ProjectConsoleOutput>(runtimeNames.queries.projectsConsole, { projectId }, opts(c, auth));
}

async function renderProject(c: Context, auth: AuthenticatedSession, projectId: string, flash: Flash | null) {
  const [user, state] = await Promise.all([currentUser(c, auth), projectState(c, auth, projectId)]);
  return c.html(projectPage(user, state, flash));
}

async function renderHome(c: Context, auth: AuthenticatedSession, flash: Flash | null) {
  const user = await currentUser(c, auth);
  const firstProject = user.projects[0]?.project.id;
  if (firstProject) {
    return c.redirect(path(`/app/projects/${firstProject}`, {
      notice: flash?.kind === "notice" ? flash.message : null,
      error: flash?.kind === "error" ? flash.message : null,
    }));
  }
  return c.html(emptyPage(user, flash));
}

function message(error: unknown): string {
  return error instanceof RuntimeError ? error.message : "The control-plane action failed unexpectedly.";
}

export function registerControlPlaneRoutes(app: Hono) {
  app.get("/", (c) => c.redirect("/app"));

  app.get("/app", async (c) => {
    const auth = c.get("auth");
    const flash = queryFlash(c);
    if (!auth) {
      const bootstrap = (await countUsers()) === 0;
      return c.html(publicPage(bootstrap ? "bootstrap" : "sign-in", flash));
    }
    return renderHome(c, auth, flash);
  });

  app.get("/app/projects/:projectId", async (c) => renderProject(c, requireAuth(c), c.req.param("projectId"), queryFlash(c)));

  app.post("/app/bootstrap", async (c) => {
    try {
      const form = await c.req.raw.formData();
      const result = await runtime.executeMutation<{ sessionToken: string; project: { id: string } }>(runtimeNames.mutations.authBootstrap, {
        email: val(form, "email"),
        displayName: val(form, "displayName"),
        teamSlug: val(form, "teamSlug"),
        teamName: val(form, "teamName"),
        projectSlug: val(form, "projectSlug"),
        projectName: val(form, "projectName"),
      }, { requestId: c.get("requestId") });
      setCookie(c, "xerium_session", result.sessionToken, { httpOnly: true, path: "/", sameSite: "Lax" });
      return c.redirect(path(`/app/projects/${result.project.id}`, { notice: "Bootstrap complete. The control plane is live." }), 303);
    } catch (error) {
      return c.html(publicPage("bootstrap", { kind: "error", title: "Bootstrap blocked", message: message(error) }), 400);
    }
  });

  app.post("/app/sign-in", async (c) => {
    try {
      const form = await c.req.raw.formData();
      const result = await runtime.executeMutation<{ sessionToken: string; projects: Array<{ project: { id: string } }> }>(runtimeNames.mutations.authDevSignIn, {
        email: val(form, "email"),
        displayName: val(form, "displayName") || undefined,
      }, { requestId: c.get("requestId") });
      setCookie(c, "xerium_session", result.sessionToken, { httpOnly: true, path: "/", sameSite: "Lax" });
      const target = result.projects[0]?.project.id ? `/app/projects/${result.projects[0].project.id}` : "/app";
      return c.redirect(path(target, { notice: "Signed in with a browser session." }), 303);
    } catch (error) {
      return c.html(publicPage("sign-in", { kind: "error", title: "Sign-in blocked", message: message(error) }), 400);
    }
  });

  app.post("/app/logout", (c) => {
    deleteCookie(c, "xerium_session", { path: "/" });
    return c.redirect(path("/app", { notice: "Signed out." }), 303);
  });

  app.post("/app/projects/create", async (c) => {
    const auth = requireAuth(c);
    const form = await c.req.raw.formData();
    const fallback = val(form, "returnProjectId");
    try {
      const result = await runtime.executeMutation<{ project: { id: string } }>(runtimeNames.mutations.projectsCreate, {
        teamId: val(form, "teamId"),
        name: val(form, "name"),
        slug: val(form, "slug"),
        description: val(form, "description") || undefined,
      }, opts(c, auth));
      return c.redirect(path(`/app/projects/${result.project.id}`, { notice: "Project created with initial environments." }), 303);
    } catch (error) {
      const flash: Flash = { kind: "error", title: "Project creation blocked", message: message(error) };
      return fallback ? renderProject(c, auth, fallback, flash) : renderHome(c, auth, flash);
    }
  });

  app.post("/app/projects/:projectId/settings", async (c) => {
    const auth = requireAuth(c);
    const projectId = c.req.param("projectId");
    const form = await c.req.raw.formData();
    try {
      await runtime.executeMutation(runtimeNames.mutations.projectsUpdate, {
        projectId,
        name: val(form, "name"),
        description: val(form, "description") || undefined,
      }, opts(c, auth));
      return renderProject(c, auth, projectId, { kind: "notice", title: "Project updated", message: "Project settings were saved." });
    } catch (error) {
      return renderProject(c, auth, projectId, { kind: "error", title: "Settings blocked", message: message(error) });
    }
  });

  app.post("/app/projects/:projectId/archive", async (c) => {
    const auth = requireAuth(c);
    const projectId = c.req.param("projectId");
    const form = await c.req.raw.formData();
    try {
      await runtime.executeMutation(runtimeNames.mutations.projectsLifecycleSet, {
        projectId,
        status: "archived",
        reason: val(form, "reason"),
      }, opts(c, auth));
      return c.redirect(path("/app", { notice: "Project archived and removed from the active console list." }), 303);
    } catch (error) {
      return renderProject(c, auth, projectId, { kind: "error", title: "Archive blocked", message: message(error) });
    }
  });

  app.post("/app/projects/:projectId/delete", async (c) => {
    const auth = requireAuth(c);
    const projectId = c.req.param("projectId");
    const form = await c.req.raw.formData();
    try {
      const state = await projectState(c, auth, projectId);
      if (val(form, "confirmation") !== state.project.slug) {
        throw new RuntimeError("invalid_input", "Type the exact project slug before deleting the project.", 400);
      }
      await runtime.executeMutation(runtimeNames.mutations.projectsLifecycleSet, {
        projectId,
        status: "deleted",
        reason: val(form, "reason"),
      }, opts(c, auth));
      return c.redirect(path("/app", { notice: "Project deleted and removed from the control plane." }), 303);
    } catch (error) {
      return renderProject(c, auth, projectId, { kind: "error", title: "Delete blocked", message: message(error) });
    }
  });

  app.post("/app/projects/:projectId/members", async (c) => {
    const auth = requireAuth(c);
    const projectId = c.req.param("projectId");
    const form = await c.req.raw.formData();
    try {
      await runtime.executeMutation(runtimeNames.mutations.projectsMembersAdd, {
        projectId,
        email: val(form, "email"),
        displayName: val(form, "displayName") || undefined,
        role: val(form, "role"),
      }, opts(c, auth));
      return renderProject(c, auth, projectId, { kind: "notice", title: "Member updated", message: "The project membership roster was updated." });
    } catch (error) {
      return renderProject(c, auth, projectId, { kind: "error", title: "Membership blocked", message: message(error) });
    }
  });

  app.post("/app/projects/:projectId/members/:userId/role", async (c) => {
    const auth = requireAuth(c);
    const projectId = c.req.param("projectId");
    const form = await c.req.raw.formData();
    try {
      await runtime.executeMutation(runtimeNames.mutations.projectsMembersSetRole, {
        projectId,
        userId: c.req.param("userId"),
        role: val(form, "role"),
      }, opts(c, auth));
      return renderProject(c, auth, projectId, { kind: "notice", title: "Role updated", message: "Project role changes were saved." });
    } catch (error) {
      return renderProject(c, auth, projectId, { kind: "error", title: "Role change blocked", message: message(error) });
    }
  });

  app.post("/app/projects/:projectId/providers", async (c) => {
    const auth = requireAuth(c);
    const projectId = c.req.param("projectId");
    const form = await c.req.raw.formData();
    try {
      const config = JSON.parse(val(form, "configJson") || "{}") as Record<string, unknown>;
      await runtime.executeMutation(runtimeNames.mutations.projectsAuthProvidersUpsert, {
        projectId,
        provider: val(form, "provider"),
        status: val(form, "status"),
        config,
        reviewed: val(form, "reviewed") === "true",
        policyNote: val(form, "policyNote"),
      }, opts(c, auth));
      return renderProject(c, auth, projectId, { kind: "notice", title: "Provider saved", message: "Auth provider metadata and review evidence were recorded." });
    } catch (error) {
      return renderProject(c, auth, projectId, { kind: "error", title: "Auth change blocked", message: message(error) });
    }
  });

  app.post("/app/projects/:projectId/api-keys", async (c) => {
    const auth = requireAuth(c);
    const projectId = c.req.param("projectId");
    const form = await c.req.raw.formData();
    try {
      const result = await runtime.executeMutation<{ secret: string }>(runtimeNames.mutations.projectsApiKeysCreate, {
        projectId,
        name: val(form, "name"),
        scopes: scopes(val(form, "scopes")),
        expiresAt: val(form, "expiresAt") || undefined,
      }, opts(c, auth));
      return renderProject(c, auth, projectId, { kind: "notice", title: "API key issued", message: "This secret is displayed once. Move it into a secure store now.", code: result.secret });
    } catch (error) {
      return renderProject(c, auth, projectId, { kind: "error", title: "API key blocked", message: message(error) });
    }
  });

  app.post("/app/projects/:projectId/service-accounts", async (c) => {
    const auth = requireAuth(c);
    const projectId = c.req.param("projectId");
    const form = await c.req.raw.formData();
    try {
      const result = await runtime.executeMutation<{ secret: string }>(runtimeNames.mutations.projectsServiceAccountsCreate, {
        projectId,
        name: val(form, "name"),
        slug: val(form, "slug"),
        description: val(form, "description") || undefined,
        scopes: scopes(val(form, "scopes")),
        expiresAt: val(form, "expiresAt") || undefined,
      }, opts(c, auth));
      return renderProject(c, auth, projectId, { kind: "notice", title: "Service account created", message: "The first service-account key is shown once. Store it before leaving this page.", code: result.secret });
    } catch (error) {
      return renderProject(c, auth, projectId, { kind: "error", title: "Service account blocked", message: message(error) });
    }
  });
}
