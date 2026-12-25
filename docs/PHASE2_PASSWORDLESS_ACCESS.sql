-- Fase 2 — accesso senza password.
-- Idempotente. Applicare sul database di prova. Non cancella dati utente.

alter table public.profiles
  add column if not exists birth_date date,
  add column if not exists onboarding_completed_at timestamptz,
  add column if not exists signup_intent text;

alter table public.profiles
  drop constraint if exists profiles_signup_intent_check;
alter table public.profiles
  add constraint profiles_signup_intent_check
  check (signup_intent is null or signup_intent in ('party', 'venue'));

alter table public.email_login_tokens
  add column if not exists code_hash text,
  add column if not exists attempts integer not null default 0,
  add column if not exists purpose text not null default 'login';

alter table public.email_login_tokens
  drop constraint if exists email_login_tokens_purpose_check;
alter table public.email_login_tokens
  add constraint email_login_tokens_purpose_check
  check (purpose in ('login', 'unlock', 'delete_account'));

create index if not exists email_login_tokens_code_hash_idx
  on public.email_login_tokens (email, purpose, created_at desc);

create table if not exists public.email_change_requests (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  new_email text not null,
  code_hash text not null,
  attempts integer not null default 0,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.email_change_requests enable row level security;
revoke all on table public.email_change_requests from anon, authenticated;
grant select, insert, update, delete on table public.email_change_requests to service_role;

alter table public.consent_log
  alter column signup_id drop not null;

alter table public.consent_log
  add column if not exists user_id uuid references public.profiles (id) on delete cascade;

alter table public.consent_log
  drop constraint if exists consent_log_subject_check;
alter table public.consent_log
  add constraint consent_log_subject_check
  check (signup_id is not null or user_id is not null);

create index if not exists consent_log_user_id_idx
  on public.consent_log (user_id, created_at);
