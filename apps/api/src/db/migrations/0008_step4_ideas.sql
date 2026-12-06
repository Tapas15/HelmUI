-- Step 4: Ideas (local-first, owner-scoped)
create table if not exists ideas (
  id varchar(64) primary key,
  user_id varchar(64) not null references users(id) on delete cascade,
  title varchar(500) not null,
  reason text not null default '',
  prompt text not null default '',
  kind varchar(32) not null default 'agent',
  input jsonb not null default '{}'::jsonb,
  evidence jsonb not null default '[]'::jsonb,
  status varchar(32) not null default 'new',
  task_id varchar(64),
  dismissed_reason text,
  source_key varchar(200),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ideas_user_status_created_idx on ideas(user_id, status, created_at desc);
create unique index if not exists ideas_user_source_key_idx on ideas(user_id, source_key) where source_key is not null;
