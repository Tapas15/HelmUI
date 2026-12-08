CREATE TABLE IF NOT EXISTS "workflow_recordings" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"user_id" varchar(64) NOT NULL,
	"session_id" varchar(64),
	"session_mode" varchar(32) NOT NULL,
	"status" varchar(32) DEFAULT 'recording' NOT NULL,
	"name" varchar(240) NOT NULL,
	"source" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"events" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"evidence" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"draft_playbook_id" varchar(64),
	"draft_version" integer,
	"error" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"stopped_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "workflow_recordings" ADD CONSTRAINT "workflow_recordings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "workflow_recordings" ADD CONSTRAINT "workflow_recordings_session_id_browser_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."browser_sessions"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "workflow_recordings" ADD CONSTRAINT "workflow_recordings_draft_playbook_id_playbooks_id_fk" FOREIGN KEY ("draft_playbook_id") REFERENCES "public"."playbooks"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "workflow_recordings_user_created_idx" ON "workflow_recordings" USING btree ("user_id","created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "workflow_recordings_session_idx" ON "workflow_recordings" USING btree ("session_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "workflow_recordings_status_idx" ON "workflow_recordings" USING btree ("status","updated_at");
