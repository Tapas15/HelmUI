-- Step 12: durable chat run events for SSE replay
create table if not exists chat_run_events (
  id varchar(64) primary key,
  run_id varchar(64) not null references chat_runs(id) on delete cascade,
  user_id varchar(64) not null references users(id) on delete cascade,
  seq integer not null,
  event varchar(120) not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists chat_run_events_run_seq_idx on chat_run_events(run_id, seq);
