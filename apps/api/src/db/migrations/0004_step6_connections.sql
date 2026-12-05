-- Step 6: Connections (Connections-only, Composio) - additive
CREATE TABLE "connections" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"user_id" varchar(64) NOT NULL,
	"provider" varchar(64) NOT NULL,
	"display_name" varchar(200) NOT NULL,
	"status" varchar(32) DEFAULT 'not_connected' NOT NULL,
	"external_account_id" varchar(128),
	"account_label" varchar(320),
	"scopes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"capabilities" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"health" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"last_sync_at" timestamp with time zone,
	"last_error" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "connection_auth_states" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"user_id" varchar(64) NOT NULL,
	"provider" varchar(64) NOT NULL,
	"state" varchar(128) NOT NULL,
	"connection_id" varchar(64),
	"redirect_to" text,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "connection_auth_states_state_unique" UNIQUE("state")
);
--> statement-breakpoint
ALTER TABLE "connections" ADD CONSTRAINT "connections_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "connection_auth_states" ADD CONSTRAINT "connection_auth_states_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "connection_auth_states" ADD CONSTRAINT "connection_auth_states_connection_id_connections_id_fk" FOREIGN KEY ("connection_id") REFERENCES "public"."connections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "connections_user_provider_idx" ON "connections" USING btree ("user_id","provider");--> statement-breakpoint
CREATE INDEX "connections_user_updated_idx" ON "connections" USING btree ("user_id","updated_at");--> statement-breakpoint
CREATE INDEX "connection_auth_states_user_provider_idx" ON "connection_auth_states" USING btree ("user_id","provider");--> statement-breakpoint
CREATE INDEX "connection_auth_states_expires_idx" ON "connection_auth_states" USING btree ("expires_at");
