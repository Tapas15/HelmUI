-- Step 14 correction: first-class workflow step runs (additive, no destructive changes).
CREATE TABLE IF NOT EXISTS workflow_step_runs (
  id varchar(64) PRIMARY KEY,
  run_id varchar(64) NOT NULL REFERENCES workflow_runs(id) ON DELETE CASCADE,
  user_id varchar(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  step_id varchar(64) NOT NULL,
  step_index integer NOT NULL DEFAULT 0,
  kind varchar(40) NOT NULL,
  title text NOT NULL DEFAULT '',
  status varchar(32) NOT NULL DEFAULT 'pending',
  attempt integer NOT NULL DEFAULT 0,
  input jsonb NOT NULL DEFAULT '{}'::jsonb,
  tool varchar(120),
  action varchar(120),
  output jsonb,
  error text,
  idempotency_key varchar(200),
  action_id varchar(64),
  evidence jsonb NOT NULL DEFAULT '[]'::jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS workflow_step_runs_run_step_idx ON workflow_step_runs(run_id, step_id);
CREATE INDEX IF NOT EXISTS workflow_step_runs_run_idx ON workflow_step_runs(run_id, step_index);
CREATE INDEX IF NOT EXISTS workflow_step_runs_user_run_idx ON workflow_step_runs(user_id, run_id);
CREATE INDEX IF NOT EXISTS workflow_step_runs_status_idx ON workflow_step_runs(status, updated_at);
