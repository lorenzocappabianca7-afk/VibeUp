-- Private iCal feed and blocked dates for venue managers.
-- Safe to run again. Only service_role can read or write.

create table if not exists public.listing_blocked_dates (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  blocked_on date not null,
  reason text,
  created_at timestamptz not null default now(),
  unique (listing_id, blocked_on)
);

create index if not exists listing_blocked_dates_listing_idx
  on public.listing_blocked_dates (listing_id, blocked_on);

create table if not exists public.listing_calendar_feeds (
  listing_id uuid primary key references public.listings (id) on delete cascade,
  token text not null unique,
  copied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.listing_blocked_dates enable row level security;
alter table public.listing_calendar_feeds enable row level security;

revoke all on table public.listing_blocked_dates from anon, authenticated;
revoke all on table public.listing_calendar_feeds from anon, authenticated;

grant select, insert, update, delete on table public.listing_blocked_dates to service_role;
grant select, insert, update, delete on table public.listing_calendar_feeds to service_role;
