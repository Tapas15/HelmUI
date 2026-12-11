CREATE TABLE IF NOT EXISTS procedure_skills (
  id varchar(64) PRIMARY KEY,
  user_id varchar(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name varchar(240) NOT NULL,
  description text NOT NULL DEFAULT '',
  status varchar(32) NOT NULL DEFAULT 'draft',
  active_version integer,
  latest_version integer NOT NULL DEFAULT 0,
  source_type varchar(32) NOT NULL DEFAULT 'manual',
  source_id varchar(64),
  provenance jsonb NOT NULL DEFAULT '{}'::jsonb,
  success_count integer NOT NULL DEFAULT 0,
  failure_count integer NOT NULL DEFAULT 0,
  last_used_at timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS procedure_skills_user_updated_idx ON procedure_skills(user_id, updated_at);
CREATE INDEX IF NOT EXISTS procedure_skills_user_status_idx ON procedure_skills(user_id, status);

CREATE TABLE IF NOT EXISTS procedure_skill_versions (
  id varchar(64) PRIMARY KEY,
  skill_id varchar(64) NOT NULL REFERENCES procedure_skills(id) ON DELETE CASCADE,
  user_id varchar(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  version integer NOT NULL,
  status varchar(32) NOT NULL DEFAULT 'draft',
  description text NOT NULL DEFAULT '',
  instructions text NOT NULL DEFAULT '',
  inputs jsonb NOT NULL DEFAULT '[]'::jsonb,
  prerequisites jsonb NOT NULL DEFAULT '[]'::jsonb,
  tool_requirements jsonb NOT NULL DEFAULT '[]'::jsonb,
  steps jsonb NOT NULL DEFAULT '[]'::jsonb,
  validation_report jsonb,
  test_report jsonb,
  provenance jsonb NOT NULL DEFAULT '{}'::jsonb,
  approved_by_user_id varchar(64) REFERENCES users(id) ON DELETE SET NULL,
  approved_at timestamptz,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS procedure_skill_versions_skill_version_idx ON procedure_skill_versions(skill_id, version);
CREATE INDEX IF NOT EXISTS procedure_skill_versions_user_skill_idx ON procedure_skill_versions(user_id, skill_id);

CREATE TABLE IF NOT EXISTS procedure_skill_runs (
  id varchar(64) PRIMARY KEY,
  skill_id varchar(64) NOT NULL REFERENCES procedure_skills(id) ON DELETE CASCADE,
  skill_version integer,
  user_id varchar(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source_run_id varchar(64),
  status varchar(32) NOT NULL,
  note text,
  error text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS procedure_skill_runs_skill_created_idx ON procedure_skill_runs(skill_id, created_at);
CREATE INDEX IF NOT EXISTS procedure_skill_runs_user_created_idx ON procedure_skill_runs(user_id, created_at);
