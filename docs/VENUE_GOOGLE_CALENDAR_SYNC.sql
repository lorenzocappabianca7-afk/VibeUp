-- Google Calendar two-way sync for venue managers.
-- Tokens stay in provider_calendars, encrypted. Only free/busy dates and
-- VibeUp-created event ids are stored here. Safe to run again.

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

revoke all on table public.listing_google_busy_dates from anon, authenticated;
revoke all on table public.listing_google_events from anon, authenticated;

grant select, insert, update, delete on table public.listing_google_busy_dates to service_role;
grant select, insert, update, delete on table public.listing_google_events to service_role;
