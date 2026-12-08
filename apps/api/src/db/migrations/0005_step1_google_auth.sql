-- Step 1: Google Sign-In app access (identity only)
create table if not exists auth_accounts (
  id varchar(64) primary key,
  user_id varchar(64) not null references users(id) on delete cascade,
  provider varchar(32) not null,
  provider_account_id varchar(255) not null,
  email varchar(320),
  email_verified boolean not null default false,
  display_name varchar(200),
  avatar_url text,
  scope text,
  access_token text,
  refresh_token text,
  token_expires_at timestamptz,
  raw_profile jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists auth_accounts_provider_account_idx on auth_accounts(provider, provider_account_id);
create index if not exists auth_accounts_user_provider_idx on auth_accounts(user_id, provider);

create table if not exists oauth_states (
  id varchar(64) primary key,
  provider varchar(32) not null,
  state varchar(128) not null unique,
  nonce varchar(128),
  code_verifier varchar(128),
  redirect_to text,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists oauth_states_expires_idx on oauth_states(expires_at);
