-- Fix: PostgREST/service_role cannot read/write catalog + bookings tables.
-- Symptom in app: request fails (often "permission denied" or "Invalid API key"
-- depending on which key/role hits the API).
-- Run once in Supabase → SQL Editor.

-- Catalog
grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on table public.profiles to service_role;
grant select, update on table public.profiles to authenticated;

grant select, insert, update, delete on table public.listings to service_role;
grant select on table public.listings to anon, authenticated;
grant insert, update on table public.listings to authenticated;

grant select, insert, update, delete on table public.listing_media to service_role;
grant select on table public.listing_media to anon, authenticated;
grant insert, update, delete on table public.listing_media to authenticated;

-- Bookings / availability
grant select, insert, update, delete on table public.availability_requests to service_role;
grant select, insert, update on table public.availability_requests to authenticated;

grant select, insert, update, delete on table public.bookings to service_role;
grant select, insert, update on table public.bookings to authenticated;

grant select, insert, update, delete on table public.booking_payments to service_role;
grant select, insert, update on table public.booking_payments to authenticated;

-- Chat in-app
do $$ begin
  if to_regclass('public.chat_participants') is not null then
    execute 'grant select, insert, update, delete on table public.chat_participants to service_role';
    execute 'grant select, insert, update, delete on table public.chat_conversations to service_role';
    execute 'grant select, insert, update, delete on table public.chat_messages to service_role';
  end if;
end $$;

-- Calendar tokens and reservations: service_role only
do $$ begin
  if to_regclass('public.provider_calendars') is not null then
    execute 'grant select, insert, update, delete on table public.provider_calendars to service_role';
    execute 'grant select, insert, update, delete on table public.provider_calendar_reservations to service_role';
  end if;
  if exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'upsert_provider_calendar'
  ) then
    execute 'grant execute on function public.upsert_provider_calendar(text, calendar_provider_role, text, provider_calendar_type, text, text, text, text, text, text, text, timestamptz, text) to service_role';
    execute 'grant execute on function public.get_provider_calendar(text, text) to service_role';
  end if;
end $$;

-- Venue blocked dates and private iCal tokens
do $$ begin
  if to_regclass('public.listing_blocked_dates') is not null then
    execute 'grant select, insert, update, delete on table public.listing_blocked_dates to service_role';
    execute 'grant select, insert, update, delete on table public.listing_calendar_feeds to service_role';
  end if;
  if to_regclass('public.listing_google_busy_dates') is not null then
    execute 'grant select, insert, update, delete on table public.listing_google_busy_dates to service_role';
    execute 'grant select, insert, update, delete on table public.listing_google_events to service_role';
  end if;
end $$;

-- Demo (isolated from profiles / bookings; service_role only)
do $$ begin
  if to_regclass('public.demo_submissions') is not null then
    execute 'grant select, insert, update, delete on table public.demo_submissions to service_role';
  end if;
end $$;

-- Sequences (if any future serials); safe no-op when none exist
do $$ begin
  execute 'grant usage, select on all sequences in schema public to service_role';
  execute 'grant usage, select on all sequences in schema public to authenticated';
exception when others then null;
end $$;
