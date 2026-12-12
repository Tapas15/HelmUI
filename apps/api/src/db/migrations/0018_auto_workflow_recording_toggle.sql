ALTER TABLE "user_preferences" ADD COLUMN IF NOT EXISTS "auto_workflow_recording" boolean DEFAULT true NOT NULL;
