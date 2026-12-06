-- Step 11: Agent tool execution receipts (owner-scoped, auditable)
create table if not exists agent_tool_runs (
  id varchar(64) primary key,
  user_id varchar(64) not null references users(id) on delete cascade,
  tool_name varchar(120) not null,
  status varchar(32) not null default 'completed',
  risk varchar(16) not null default 'low',
  requires_approval boolean not null default false,
  action_id varchar(64) references actions(id) on delete set null,
  input_json jsonb not null default '{}'::jsonb,
  output_json jsonb not null default '{}'::jsonb,
  error text,
  idempotency_key varchar(200),
  request_hash varchar(128),
  created_at timestamptz not null default now()
);
create index if not exists agent_tool_runs_user_created_idx on agent_tool_runs(user_id, created_at desc);
create index if not exists agent_tool_runs_user_tool_idx on agent_tool_runs(user_id, tool_name);
create unique index if not exists agent_tool_runs_user_idempotency_idx on agent_tool_runs(user_id, tool_name, idempotency_key) where idempotency_key is not null;
