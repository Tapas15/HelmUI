-- Step 10: Files/Documents local-first storage (metadata + bytes path), additive
create table if not exists files (
  id varchar(64) primary key,
  user_id varchar(64) not null references users(id) on delete cascade,
  name varchar(500) not null,
  mime_type varchar(200) not null default 'application/octet-stream',
  size_bytes integer not null default 0,
  storage_key text not null,
  source varchar(64) not null default 'upload',
  status varchar(32) not null default 'ready',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists files_user_created_idx on files(user_id, created_at desc);
create index if not exists files_user_source_idx on files(user_id, source);
