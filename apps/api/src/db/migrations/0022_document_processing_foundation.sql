CREATE TABLE IF NOT EXISTS file_derivatives (
  id varchar(64) PRIMARY KEY,
  file_id varchar(64) NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  user_id varchar(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind varchar(32) NOT NULL,
  version integer NOT NULL DEFAULT 1,
  status varchar(32) NOT NULL DEFAULT 'queued',
  storage_key text,
  mime_type varchar(200) NOT NULL DEFAULT 'text/markdown',
  char_count integer NOT NULL DEFAULT 0,
  page_count integer NOT NULL DEFAULT 0,
  extractor_version varchar(64),
  error text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS file_derivatives_file_kind_version_idx ON file_derivatives(file_id, kind, version);
CREATE INDEX IF NOT EXISTS file_derivatives_user_file_idx ON file_derivatives(user_id, file_id, created_at);
CREATE INDEX IF NOT EXISTS file_derivatives_status_idx ON file_derivatives(status, updated_at);
