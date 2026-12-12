CREATE TABLE IF NOT EXISTS agent_runs (
  id varchar(64) PRIMARY KEY,
  user_id varchar(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  thread_id varchar(64) REFERENCES threads(id) ON DELETE SET NULL,
  objective text NOT NULL,
  status varchar(32) NOT NULL DEFAULT 'queued',
  mode varchar(32) NOT NULL DEFAULT 'autonomous',
  source varchar(32) NOT NULL DEFAULT 'manual',
  current_cycle integer NOT NULL DEFAULT 0,
  max_cycles integer NOT NULL DEFAULT 8,
  max_tool_calls integer NOT NULL DEFAULT 16,
  max_duration_ms integer NOT NULL DEFAULT 120000,
  tool_calls integer NOT NULL DEFAULT 0,
  last_error text,
  result jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agent_runs_user_created_idx ON agent_runs(user_id, created_at);
CREATE INDEX IF NOT EXISTS agent_runs_status_idx ON agent_runs(status, updated_at);
CREATE INDEX IF NOT EXISTS agent_runs_user_status_idx ON agent_runs(user_id, status);

CREATE TABLE IF NOT EXISTS agent_run_cycles (
  id varchar(64) PRIMARY KEY,
  run_id varchar(64) NOT NULL REFERENCES agent_runs(id) ON DELETE CASCADE,
  user_id varchar(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  cycle_no integer NOT NULL,
  status varchar(32) NOT NULL DEFAULT 'running',
  selected_tool varchar(120),
  tool_input jsonb,
  tool_run_id varchar(64),
  observation jsonb,
  error text,
  idempotency_key varchar(200),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS agent_run_cycles_run_cycle_idx ON agent_run_cycles(run_id, cycle_no);
CREATE INDEX IF NOT EXISTS agent_run_cycles_run_idx ON agent_run_cycles(run_id, created_at);
CREATE INDEX IF NOT EXISTS agent_run_cycles_user_idx ON agent_run_cycles(user_id, created_at);

CREATE TABLE IF NOT EXISTS agent_run_events (
  id varchar(64) PRIMARY KEY,
  run_id varchar(64) NOT NULL REFERENCES agent_runs(id) ON DELETE CASCADE,
  user_id varchar(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  seq integer NOT NULL,
  cycle_no integer,
  event varchar(64) NOT NULL,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS agent_run_events_run_seq_idx ON agent_run_events(run_id, seq);
CREATE INDEX IF NOT EXISTS agent_run_events_run_idx ON agent_run_events(run_id, created_at);
