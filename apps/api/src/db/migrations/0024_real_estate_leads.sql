CREATE TABLE IF NOT EXISTS "real_estate_leads" (
  "id" varchar(64) PRIMARY KEY NOT NULL,
  "user_id" varchar(64) NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "name" varchar(240) NOT NULL,
  "phone" varchar(64),
  "email" varchar(320),
  "source" varchar(64) NOT NULL DEFAULT 'manual',
  "status" varchar(32) NOT NULL DEFAULT 'new',
  "assigned_user_id" varchar(64) REFERENCES "users"("id") ON DELETE SET NULL,
  "notes" text NOT NULL DEFAULT '',
  "follow_up_at" timestamptz,
  "archived_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "real_estate_leads_user_updated_idx" ON "real_estate_leads" ("user_id","updated_at");
CREATE INDEX IF NOT EXISTS "real_estate_leads_user_status_idx" ON "real_estate_leads" ("user_id","status");
CREATE INDEX IF NOT EXISTS "real_estate_leads_user_followup_idx" ON "real_estate_leads" ("user_id","follow_up_at");
