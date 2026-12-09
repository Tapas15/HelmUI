CREATE TABLE IF NOT EXISTS "skill_scans" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"user_id" varchar(64) NOT NULL,
	"source_type" varchar(32) NOT NULL,
	"source_ref" text NOT NULL,
	"skill_name" varchar(120) NOT NULL,
	"version" varchar(64),
	"hash" varchar(128) NOT NULL,
	"scanner_version" varchar(64) NOT NULL,
	"decision" varchar(32) NOT NULL,
	"score" integer DEFAULT 0 NOT NULL,
	"findings" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"files" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "skill_installations" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"user_id" varchar(64) NOT NULL,
	"skill_name" varchar(120) NOT NULL,
	"source_type" varchar(32) NOT NULL,
	"source_ref" text NOT NULL,
	"version" varchar(64),
	"hash" varchar(128) NOT NULL,
	"status" varchar(32) DEFAULT 'disabled' NOT NULL,
	"decision" varchar(32) NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"approved_by_user_id" varchar(64),
	"approved_at" timestamp with time zone,
	"latest_scan_id" varchar(64),
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "skill_scans" ADD CONSTRAINT "skill_scans_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "skill_installations" ADD CONSTRAINT "skill_installations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "skill_installations" ADD CONSTRAINT "skill_installations_approved_by_user_id_users_id_fk" FOREIGN KEY ("approved_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "skill_installations" ADD CONSTRAINT "skill_installations_latest_scan_id_skill_scans_id_fk" FOREIGN KEY ("latest_scan_id") REFERENCES "public"."skill_scans"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "skill_scans_user_created_idx" ON "skill_scans" USING btree ("user_id","created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "skill_scans_user_name_idx" ON "skill_scans" USING btree ("user_id","skill_name");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "skill_scans_hash_idx" ON "skill_scans" USING btree ("hash");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "skill_installations_user_name_idx" ON "skill_installations" USING btree ("user_id","skill_name");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "skill_installations_user_enabled_idx" ON "skill_installations" USING btree ("user_id","enabled");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "skill_installations_status_idx" ON "skill_installations" USING btree ("status","updated_at");
