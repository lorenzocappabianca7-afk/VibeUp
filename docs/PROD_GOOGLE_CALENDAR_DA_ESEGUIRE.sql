-- Produzione: sync Google Calendar per i gestori.
-- Rieseguibile. Non cancella e non modifica i dati già presenti.
-- Incolla tutto nel SQL Editor di Supabase del progetto di produzione.

alter table public.provider_calendars
  add column if not exists last_freebusy_at timestamptz;

alter table public.provider_calendars
  add column if not exists needs_reconnect boolean not null default false;

alter table public.provider_calendars
  drop constraint if exists provider_calendars_google_credentials;

alter table public.provider_calendars
  add constraint provider_calendars_google_credentials check (
    calendar_type <> 'google'
    or refresh_token_encrypted is not null
    or revoked_at is not null
  );

create table if not exists public.listing_google_busy_dates (
  listing_id uuid not null references public.listings (id) on delete cascade,
  busy_on date not null,
  primary key (listing_id, busy_on)
);

create table if not exists public.listing_google_events (
  request_id uuid primary key references public.availability_requests (id) on delete cascade,
  listing_id uuid not null references public.listings (id) on delete cascade,
  google_event_id text not null,
  updated_at timestamptz not null default now()
);

create index if not exists listing_google_events_listing_idx
  on public.listing_google_events (listing_id);

alter table public.listing_google_busy_dates enable row level security;
alter table public.listing_google_events enable row level security;

revoke all on table public.listing_google_busy_dates from public, anon, authenticated;
revoke all on table public.listing_google_events from public, anon, authenticated;

grant select, insert, update, delete on table public.listing_google_busy_dates to service_role;
grant select, insert, update, delete on table public.listing_google_events to service_role;

do $$ begin
  if to_regclass('public.provider_calendars') is not null then
    execute 'revoke all on table public.provider_calendars from public, anon, authenticated';
    execute 'grant select, insert, update, delete on table public.provider_calendars to service_role';
  end if;
  if to_regclass('public.provider_calendar_reservations') is not null then
    execute 'revoke all on table public.provider_calendar_reservations from public, anon, authenticated';
    execute 'grant select, insert, update, delete on table public.provider_calendar_reservations to service_role';
  end if;
  if exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'upsert_provider_calendar'
  ) then
    execute 'revoke all on function public.upsert_provider_calendar(text, calendar_provider_role, text, provider_calendar_type, text, text, text, text, text, text, text, timestamptz, text) from public, anon, authenticated';
    execute 'grant execute on function public.upsert_provider_calendar(text, calendar_provider_role, text, provider_calendar_type, text, text, text, text, text, text, text, timestamptz, text) to service_role';
    execute 'revoke all on function public.get_provider_calendar(text, text) from public, anon, authenticated';
    execute 'grant execute on function public.get_provider_calendar(text, text) to service_role';
  end if;
end $$;
