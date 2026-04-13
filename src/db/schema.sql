create table if not exists tasks (
  id text primary key,
  title text not null,
  status text not null check (status in ('open', 'done')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists change_log (
  change_id bigserial primary key,
  entity_type text not null,
  entity_id text not null,
  event_type text not null,
  tenant_scope text not null default 'local',
  payload jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_change_log_entity
  on change_log (entity_type, entity_id);

create index if not exists idx_change_log_scope_change
  on change_log (tenant_scope, change_id);
