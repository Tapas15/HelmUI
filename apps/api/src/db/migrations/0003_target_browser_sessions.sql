-- Target track: Browser/Desktop computer sessions
CREATE TABLE "browser_sessions" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"user_id" varchar(64) NOT NULL,
	"thread_id" varchar(64),
	"mode" varchar(16) NOT NULL,
	"provider" varchar(64) NOT NULL,
	"status" varchar(32) DEFAULT 'starting' NOT NULL,
	"control_state" varchar(32) DEFAULT 'agent' NOT NULL,
	"title" varchar(300) DEFAULT '' NOT NULL,
	"url" text DEFAULT '' NOT NULL,
	"screenshot_artifact_id" varchar(64),
	"last_error" jsonb,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "browser_session_events" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"session_id" varchar(64) NOT NULL,
	"user_id" varchar(64) NOT NULL,
	"kind" varchar(32) NOT NULL,
	"title" varchar(300) NOT NULL,
	"detail" text DEFAULT '' NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "browser_sessions" ADD CONSTRAINT "browser_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "browser_sessions" ADD CONSTRAINT "browser_sessions_thread_id_threads_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."threads"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "browser_session_events" ADD CONSTRAINT "browser_session_events_session_id_browser_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."browser_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "browser_session_events" ADD CONSTRAINT "browser_session_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "browser_sessions_user_updated_idx" ON "browser_sessions" USING btree ("user_id","updated_at");--> statement-breakpoint
CREATE INDEX "browser_sessions_user_thread_mode_idx" ON "browser_sessions" USING btree ("user_id","thread_id","mode");--> statement-breakpoint
CREATE INDEX "browser_sessions_user_status_idx" ON "browser_sessions" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "browser_session_events_session_created_idx" ON "browser_session_events" USING btree ("session_id","created_at");--> statement-breakpoint
CREATE INDEX "browser_session_events_user_created_idx" ON "browser_session_events" USING btree ("user_id","created_at");
