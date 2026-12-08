-- Step 14: workflow run engine + live history
create table if not exists workflow_runs (
  id varchar(64) primary key,
  user_id varchar(64) not null references users(id) on delete cascade,
  playbook_id varchar(64) not null references playbooks(id) on delete cascade,
  playbook_version integer not null,
  status varchar(32) not null default 'queued',
  trigger varchar(32) not null default 'manual',
  input jsonb not null default '{}'::jsonb,
  step_states jsonb not null default '[]'::jsonb,
  current_step_id varchar(64),
  result jsonb,
  error text,
  requested_by varchar(64),
  idempotency_key varchar(200),
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists workflow_runs_user_created_idx on workflow_runs(user_id, created_at);
create index if not exists workflow_runs_playbook_idx on workflow_runs(playbook_id, created_at);
create index if not exists workflow_runs_status_idx on workflow_runs(status, updated_at);

create table if not exists workflow_run_events (
  id varchar(64) primary key,
  run_id varchar(64) not null references workflow_runs(id) on delete cascade,
  user_id varchar(64) not null references users(id) on delete cascade,
  seq integer not null,
  event varchar(120) not null,
  step_id varchar(64),
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists workflow_run_events_run_seq_idx on workflow_run_events(run_id, seq);
