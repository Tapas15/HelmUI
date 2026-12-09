ALTER TABLE "agent_identities" ADD COLUMN IF NOT EXISTS "pov" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "agent_identities" ALTER COLUMN "avatar" TYPE text;--> statement-breakpoint
ALTER TABLE "agent_identities" ALTER COLUMN "avatar" SET DEFAULT 'sky';
