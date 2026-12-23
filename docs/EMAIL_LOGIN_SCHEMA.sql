-- One-time email login links. Only the SHA-256 hash is stored.
create table if not exists public.email_login_tokens (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  email text not null,
  next_path text not null default '/',
  expires_at timestamptz not null,
  used_at timestamptz,
  mail_id text,
  created_at timestamptz not null default now()
);

alter table public.email_login_tokens
  add column if not exists mail_id text;

create index if not exists email_login_tokens_email_idx
  on public.email_login_tokens (email, created_at desc);

alter table public.email_login_tokens enable row level security;
revoke all on table public.email_login_tokens from anon, authenticated;
grant select, insert, update, delete on table public.email_login_tokens to service_role;
