-- Step 13: workflow playbook foundation
create table if not exists playbooks (
  id varchar(64) primary key,
  user_id varchar(64) not null references users(id) on delete cascade,
  name varchar(240) not null,
  description text not null default '',
  status varchar(32) not null default 'active',
  latest_version integer not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists playbooks_user_updated_idx on playbooks(user_id, updated_at);

create table if not exists playbook_versions (
  id varchar(64) primary key,
  playbook_id varchar(64) not null references playbooks(id) on delete cascade,
  user_id varchar(64) not null references users(id) on delete cascade,
  version integer not null,
  name varchar(240) not null,
  description text not null default '',
  status varchar(32) not null default 'draft',
  steps jsonb not null default '[]'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create unique index if not exists playbook_versions_playbook_version_idx on playbook_versions(playbook_id, version);
create index if not exists playbook_versions_user_playbook_idx on playbook_versions(user_id, playbook_id);
