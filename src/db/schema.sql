create extension if not exists pgcrypto;

create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists tasks (
  id text primary key,
  title text not null check (length(btrim(title)) > 0),
  status text not null check (status in ('open', 'done')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  slug text not null check (length(btrim(slug)) > 0),
  display_name text not null check (length(btrim(display_name)) > 0),
  email text not null check (length(btrim(email)) > 0),
  email_normalized text generated always as (lower(btrim(email))) stored,
  status text not null default 'active' check (status in ('active', 'disabled', 'deleted')),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint users_slug_key unique (slug),
  constraint users_email_key unique (email_normalized)
);

create table if not exists identities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  provider text not null check (length(btrim(provider)) > 0),
  subject text not null check (length(btrim(subject)) > 0),
  email text,
  claims jsonb not null default '{}'::jsonb check (jsonb_typeof(claims) = 'object'),
  status text not null default 'active' check (status in ('active', 'disabled', 'deleted')),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint identities_provider_subject_key unique (provider, subject),
  constraint identities_user_provider_subject_key unique (user_id, provider, subject)
);

create index if not exists idx_identities_user_id
  on identities (user_id);

create table if not exists teams (
  id uuid primary key default gen_random_uuid(),
  slug text not null check (length(btrim(slug)) > 0),
  name text not null check (length(btrim(name)) > 0),
  status text not null default 'active' check (status in ('active', 'archived', 'deleted')),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint teams_slug_key unique (slug)
);

create table if not exists team_memberships (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references teams(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'member', 'viewer')),
  status text not null default 'active' check (status in ('invited', 'active', 'suspended', 'removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint team_memberships_team_user_key unique (team_id, user_id)
);

create index if not exists idx_team_memberships_user_id
  on team_memberships (user_id);

create table if not exists projects (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references teams(id) on delete cascade,
  slug text not null check (length(btrim(slug)) > 0),
  name text not null check (length(btrim(name)) > 0),
  description text,
  status text not null default 'active' check (status in ('active', 'archived', 'deleted')),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint projects_id_team_key unique (id, team_id),
  constraint projects_team_slug_key unique (team_id, slug)
);

create index if not exists idx_projects_team_id
  on projects (team_id);

create table if not exists project_memberships (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null,
  project_id uuid not null,
  user_id uuid not null references users(id) on delete cascade,
  role text not null check (role in ('owner', 'maintainer', 'developer', 'viewer')),
  status text not null default 'active' check (status in ('invited', 'active', 'suspended', 'removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_memberships_project_user_key unique (project_id, user_id),
  constraint project_memberships_project_fk
    foreign key (project_id, team_id)
    references projects (id, team_id)
    on delete cascade,
  constraint project_memberships_team_membership_fk
    foreign key (team_id, user_id)
    references team_memberships (team_id, user_id)
    on delete cascade
);

create index if not exists idx_project_memberships_user_id
  on project_memberships (user_id);

create table if not exists environments (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null,
  project_id uuid not null,
  slug text not null check (length(btrim(slug)) > 0),
  name text not null check (length(btrim(name)) > 0),
  kind text not null check (kind in ('development', 'preview', 'staging', 'production', 'custom')),
  status text not null default 'active' check (status in ('active', 'archived', 'deleted')),
  is_protected boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint environments_id_project_team_key unique (id, project_id, team_id),
  constraint environments_project_slug_key unique (project_id, slug),
  constraint environments_project_fk
    foreign key (project_id, team_id)
    references projects (id, team_id)
    on delete cascade
);

create index if not exists idx_environments_project_id
  on environments (project_id);

create table if not exists deployments (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null,
  project_id uuid not null,
  environment_id uuid not null,
  status text not null check (status in ('queued', 'running', 'succeeded', 'failed', 'canceled')),
  source_kind text not null check (source_kind in ('manual', 'git', 'api', 'rollback')),
  source_ref text,
  commit_sha text,
  artifact_ref text,
  initiated_by_user_id uuid references users(id) on delete set null,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint deployments_environment_fk
    foreign key (environment_id, project_id, team_id)
    references environments (id, project_id, team_id)
    on delete cascade
);

create index if not exists idx_deployments_environment_id
  on deployments (environment_id, created_at desc);

create index if not exists idx_deployments_project_id
  on deployments (project_id, created_at desc);

create table if not exists sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  session_token_hash text not null,
  ip_address inet,
  user_agent text,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sessions_token_hash_key unique (session_token_hash)
);

create index if not exists idx_sessions_user_id
  on sessions (user_id);

create table if not exists api_keys (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null,
  project_id uuid not null,
  user_id uuid references users(id) on delete set null,
  name text not null check (length(btrim(name)) > 0),
  key_prefix text not null check (length(btrim(key_prefix)) > 0),
  secret_hash text not null,
  scopes jsonb not null default '[]'::jsonb check (jsonb_typeof(scopes) = 'array'),
  expires_at timestamptz,
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint api_keys_key_prefix_key unique (key_prefix),
  constraint api_keys_project_fk
    foreign key (project_id, team_id)
    references projects (id, team_id)
    on delete cascade
);

create index if not exists idx_api_keys_project_id
  on api_keys (project_id);

create index if not exists idx_api_keys_user_id
  on api_keys (user_id);

create table if not exists service_accounts (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null,
  project_id uuid not null,
  slug text not null check (length(btrim(slug)) > 0),
  name text not null check (length(btrim(name)) > 0),
  description text,
  status text not null default 'active' check (status in ('active', 'disabled', 'deleted')),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint service_accounts_project_slug_key unique (project_id, slug),
  constraint service_accounts_project_fk
    foreign key (project_id, team_id)
    references projects (id, team_id)
    on delete cascade
);

create index if not exists idx_service_accounts_project_id
  on service_accounts (project_id);

create table if not exists project_auth_providers (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null,
  project_id uuid not null,
  provider text not null check (length(btrim(provider)) > 0),
  status text not null default 'active' check (status in ('active', 'disabled', 'deleted')),
  config jsonb not null default '{}'::jsonb check (jsonb_typeof(config) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_auth_providers_project_provider_key unique (project_id, provider),
  constraint project_auth_providers_project_fk
    foreign key (project_id, team_id)
    references projects (id, team_id)
    on delete cascade
);

create index if not exists idx_project_auth_providers_project_id
  on project_auth_providers (project_id);

create table if not exists service_account_keys (
  id uuid primary key default gen_random_uuid(),
  service_account_id uuid not null references service_accounts(id) on delete cascade,
  key_prefix text not null check (length(btrim(key_prefix)) > 0),
  secret_hash text not null,
  scopes jsonb not null default '[]'::jsonb check (jsonb_typeof(scopes) = 'array'),
  expires_at timestamptz,
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint service_account_keys_prefix_key unique (key_prefix),
  constraint service_account_keys_service_prefix_key unique (service_account_id, key_prefix)
);

create index if not exists idx_service_account_keys_service_account_id
  on service_account_keys (service_account_id);

create table if not exists change_log (
  change_id bigint generated always as identity primary key,
  tenant_scope text not null default 'local',
  team_id uuid,
  project_id uuid,
  environment_id uuid,
  entity_type text not null check (length(btrim(entity_type)) > 0),
  entity_id text not null check (length(btrim(entity_id)) > 0),
  event_type text not null check (length(btrim(event_type)) > 0),
  actor_type text check (actor_type in ('user', 'service_account', 'api_key', 'session', 'system')),
  actor_user_id uuid references users(id) on delete set null,
  actor_service_account_id uuid references service_accounts(id) on delete set null,
  actor_api_key_id uuid references api_keys(id) on delete set null,
  actor_session_id uuid references sessions(id) on delete set null,
  request_id uuid,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

alter table change_log
  add column if not exists team_id uuid,
  add column if not exists project_id uuid,
  add column if not exists environment_id uuid,
  add column if not exists actor_type text,
  add column if not exists actor_user_id uuid,
  add column if not exists actor_service_account_id uuid,
  add column if not exists actor_api_key_id uuid,
  add column if not exists actor_session_id uuid,
  add column if not exists request_id uuid;

create index if not exists idx_change_log_entity
  on change_log (entity_type, entity_id);

create index if not exists idx_change_log_scope_change
  on change_log (tenant_scope, change_id);

create index if not exists idx_change_log_team_change
  on change_log (team_id, change_id);

create index if not exists idx_change_log_project_change
  on change_log (project_id, change_id);

create index if not exists idx_change_log_environment_change
  on change_log (environment_id, change_id);

create table if not exists audit_records (
  id bigint generated always as identity primary key,
  change_id bigint unique references change_log(change_id) on delete set null,
  team_id uuid,
  project_id uuid,
  environment_id uuid,
  actor_type text not null check (actor_type in ('user', 'service_account', 'api_key', 'session', 'system')),
  actor_user_id uuid references users(id) on delete set null,
  actor_service_account_id uuid references service_accounts(id) on delete set null,
  actor_api_key_id uuid references api_keys(id) on delete set null,
  actor_session_id uuid references sessions(id) on delete set null,
  action text not null check (length(btrim(action)) > 0),
  resource_type text not null check (length(btrim(resource_type)) > 0),
  resource_id text not null check (length(btrim(resource_id)) > 0),
  outcome text not null check (outcome in ('success', 'failure', 'denied')),
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_records_team_created
  on audit_records (team_id, created_at desc);

create index if not exists idx_audit_records_project_created
  on audit_records (project_id, created_at desc);

create index if not exists idx_audit_records_resource
  on audit_records (resource_type, resource_id);

drop trigger if exists trg_tasks_updated_at on tasks;
create trigger trg_tasks_updated_at
before update on tasks
for each row execute function set_updated_at();

drop trigger if exists trg_users_updated_at on users;
create trigger trg_users_updated_at
before update on users
for each row execute function set_updated_at();

drop trigger if exists trg_identities_updated_at on identities;
create trigger trg_identities_updated_at
before update on identities
for each row execute function set_updated_at();

drop trigger if exists trg_teams_updated_at on teams;
create trigger trg_teams_updated_at
before update on teams
for each row execute function set_updated_at();

drop trigger if exists trg_team_memberships_updated_at on team_memberships;
create trigger trg_team_memberships_updated_at
before update on team_memberships
for each row execute function set_updated_at();

drop trigger if exists trg_projects_updated_at on projects;
create trigger trg_projects_updated_at
before update on projects
for each row execute function set_updated_at();

drop trigger if exists trg_project_memberships_updated_at on project_memberships;
create trigger trg_project_memberships_updated_at
before update on project_memberships
for each row execute function set_updated_at();

drop trigger if exists trg_environments_updated_at on environments;
create trigger trg_environments_updated_at
before update on environments
for each row execute function set_updated_at();

drop trigger if exists trg_deployments_updated_at on deployments;
create trigger trg_deployments_updated_at
before update on deployments
for each row execute function set_updated_at();

drop trigger if exists trg_sessions_updated_at on sessions;
create trigger trg_sessions_updated_at
before update on sessions
for each row execute function set_updated_at();

drop trigger if exists trg_api_keys_updated_at on api_keys;
create trigger trg_api_keys_updated_at
before update on api_keys
for each row execute function set_updated_at();

drop trigger if exists trg_service_accounts_updated_at on service_accounts;
create trigger trg_service_accounts_updated_at
before update on service_accounts
for each row execute function set_updated_at();

drop trigger if exists trg_project_auth_providers_updated_at on project_auth_providers;
create trigger trg_project_auth_providers_updated_at
before update on project_auth_providers
for each row execute function set_updated_at();

drop trigger if exists trg_service_account_keys_updated_at on service_account_keys;
create trigger trg_service_account_keys_updated_at
before update on service_account_keys
for each row execute function set_updated_at();
