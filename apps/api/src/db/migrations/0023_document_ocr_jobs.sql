CREATE TABLE IF NOT EXISTS document_ocr_jobs (
  id varchar(64) PRIMARY KEY,
  user_id varchar(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  file_id varchar(64) NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  derivative_id varchar(64) REFERENCES file_derivatives(id) ON DELETE SET NULL,
  local_job_id varchar(64),
  ocr_submission_id varchar(128) NOT NULL,
  remote_job_id varchar(128),
  status varchar(48) NOT NULL DEFAULT 'ocr_pending_submit',
  source_hash varchar(128) NOT NULL,
  page_range jsonb NOT NULL DEFAULT '{"mode":"all"}'::jsonb,
  model_name varchar(128) NOT NULL DEFAULT 'PaddleOCR-VL',
  model_version varchar(64) NOT NULL DEFAULT '1.8',
  pipeline_version varchar(128) NOT NULL DEFAULT 'paddlex-vl-1.8-default',
  options_hash varchar(128) NOT NULL,
  ocr_result_hash varchar(128),
  markdown_render_key varchar(256),
  artifact_expires_at timestamptz,
  last_reconcile_at timestamptz,
  attempt_count integer NOT NULL DEFAULT 0,
  last_error_code varchar(128),
  last_error_message text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS document_ocr_jobs_submission_idx ON document_ocr_jobs(ocr_submission_id);
CREATE INDEX IF NOT EXISTS document_ocr_jobs_user_file_idx ON document_ocr_jobs(user_id, file_id, created_at);
CREATE INDEX IF NOT EXISTS document_ocr_jobs_local_job_idx ON document_ocr_jobs(local_job_id);
CREATE INDEX IF NOT EXISTS document_ocr_jobs_status_idx ON document_ocr_jobs(status, updated_at);
