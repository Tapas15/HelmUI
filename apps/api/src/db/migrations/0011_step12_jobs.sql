-- Step 12: durable jobs/outbox
create table if not exists jobs (
  id varchar(64) primary key,
  user_id varchar(64) references users(id) on delete cascade,
  kind varchar(120) not null,
  status varchar(32) not null default 'queued',
  payload jsonb not null default '{}'::jsonb,
  result jsonb,
  error text,
  attempts integer not null default 0,
  max_attempts integer not null default 5,
  idempotency_key varchar(200),
  run_after timestamptz not null default now(),
  locked_at timestamptz,
  locked_by varchar(120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists jobs_status_run_after_idx on jobs(status, run_after);
create index if not exists jobs_user_created_idx on jobs(user_id, created_at desc);
create unique index if not exists jobs_user_kind_idempotency_idx on jobs(user_id, kind, idempotency_key) where idempotency_key is not null;
