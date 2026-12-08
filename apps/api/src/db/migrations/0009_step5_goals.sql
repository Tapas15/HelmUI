-- Step 5: Goals (local-first, owner-scoped)
create table if not exists goals (
  id varchar(64) primary key,
  user_id varchar(64) not null references users(id) on delete cascade,
  title varchar(500) not null,
  description text not null default '',
  category varchar(120) not null default 'Personal',
  status varchar(32) not null default 'active',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists goals_user_status_idx on goals(user_id, status);
create index if not exists goals_user_created_idx on goals(user_id, created_at desc);

create table if not exists goal_milestones (
  id varchar(64) primary key,
  goal_id varchar(64) not null references goals(id) on delete cascade,
  user_id varchar(64) not null references users(id) on delete cascade,
  title varchar(500) not null,
  done boolean not null default false,
  completed_at timestamptz,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists goal_milestones_goal_idx on goal_milestones(goal_id);
create index if not exists goal_milestones_user_idx on goal_milestones(user_id);
