-- Step 7/8: Mail + Calendar minimal persistence (drafts/cache), additive
create table if not exists mail_drafts (
  id varchar(64) primary key,
  user_id varchar(64) not null references users(id) on delete cascade,
  thread_id varchar(64),
  to_json jsonb not null default '[]'::jsonb,
  cc_json jsonb not null default '[]'::jsonb,
  bcc_json jsonb not null default '[]'::jsonb,
  subject text not null default '',
  body text not null default '',
  attachment_ids jsonb not null default '[]'::jsonb,
  status varchar(32) not null default 'draft',
  provider varchar(32) not null default 'gmail',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists mail_drafts_user_updated_idx on mail_drafts(user_id, updated_at desc);

create table if not exists mail_messages (
  id varchar(64) primary key,
  user_id varchar(64) not null references users(id) on delete cascade,
  provider varchar(32) not null default 'gmail',
  provider_message_id varchar(255),
  thread_id varchar(255),
  from_email text not null default '',
  from_name text not null default '',
  to_json jsonb not null default '[]'::jsonb,
  subject text not null default '',
  snippet text not null default '',
  body_text text not null default '',
  body_html text not null default '',
  label varchar(64) not null default 'inbox',
  unread boolean not null default false,
  has_attachments boolean not null default false,
  attachments jsonb not null default '[]'::jsonb,
  raw jsonb not null default '{}'::jsonb,
  received_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists mail_messages_user_received_idx on mail_messages(user_id, received_at desc);
create index if not exists mail_messages_user_label_idx on mail_messages(user_id, label);
create unique index if not exists mail_messages_user_provider_id_idx on mail_messages(user_id, provider, provider_message_id) where provider_message_id is not null;

create table if not exists calendar_events_cache (
  id varchar(64) primary key,
  user_id varchar(64) not null references users(id) on delete cascade,
  provider varchar(32) not null default 'google-calendar',
  provider_event_id varchar(255),
  calendar_id varchar(255) not null default 'primary',
  title text not null default '',
  description text not null default '',
  location text not null default '',
  start_at timestamptz,
  end_at timestamptz,
  all_day boolean not null default false,
  timezone varchar(128) not null default 'UTC',
  attendees jsonb not null default '[]'::jsonb,
  raw jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists calendar_events_user_start_idx on calendar_events_cache(user_id, start_at);
create unique index if not exists calendar_events_user_provider_id_idx on calendar_events_cache(user_id, provider, provider_event_id) where provider_event_id is not null;
