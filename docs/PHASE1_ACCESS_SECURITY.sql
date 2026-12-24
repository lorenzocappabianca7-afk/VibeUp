-- Fase 1 — sicurezza accesso.
-- Idempotente: si può rieseguire. Non cancella dati utente.
-- Incolla tutto nel SQL Editor di Supabase (produzione).
-- Poi, se hai altre email admin oltre a info@, aggiungile in fondo.

-- ---------------------------------------------------------------------------
-- 1) Nuovi utenti: ruolo sempre consumer. Il ruolo non arriva più dai metadati.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name, role, phone)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(
      new.raw_user_meta_data->>'display_name',
      split_part(coalesce(new.email, 'utente'), '@', 1)
    ),
    'consumer'::public.app_role,
    nullif(new.raw_user_meta_data->>'phone', '')
  )
  on conflict (id) do update
    set email = excluded.email,
        display_name = excluded.display_name,
        phone = coalesce(excluded.phone, public.profiles.phone);

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2) Nessun client può cambiare profiles.role. Solo service_role / postgres.
-- ---------------------------------------------------------------------------
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
as $$
begin
  if new.role is distinct from old.role
     and current_user not in ('service_role', 'postgres', 'supabase_admin') then
    raise exception 'profiles.role can only be changed by the server';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_role on public.profiles;
create trigger profiles_protect_role
  before update on public.profiles
  for each row execute function public.protect_profile_role();

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select p.role from public.profiles p where p.id = auth.uid())
  );

revoke update on table public.profiles from authenticated;
do $$
declare
  cols text;
begin
  select string_agg(quote_ident(column_name), ', ' order by column_name)
    into cols
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'profiles'
    and column_name in (
      'display_name',
      'phone',
      'avatar_url',
      'updated_at',
      'notification_channel',
      'notification_whatsapp_number',
      'notification_email'
    );
  if cols is not null then
    execute format('grant update (%s) on table public.profiles to authenticated', cols);
  end if;
end $$;
grant select on table public.profiles to authenticated;
grant select, insert, update, delete on table public.profiles to service_role;

-- ---------------------------------------------------------------------------
-- 3) Catalogo: authenticated/anon possono solo leggere, non inserire/modificare.
-- ---------------------------------------------------------------------------
alter table public.listings enable row level security;
alter table public.listing_media enable row level security;

revoke insert, update, delete on table public.listings from anon, authenticated;
revoke insert, update, delete on table public.listing_media from anon, authenticated;
grant select on table public.listings to anon, authenticated;
grant select on table public.listing_media to anon, authenticated;
grant select, insert, update, delete on table public.listings to service_role;
grant select, insert, update, delete on table public.listing_media to service_role;

-- ---------------------------------------------------------------------------
-- 4) Foto catalogo: lettura pubblica, scrittura solo service_role (API admin).
-- ---------------------------------------------------------------------------
drop policy if exists "listing_media_auth_insert" on storage.objects;
drop policy if exists "listing_media_auth_update" on storage.objects;
drop policy if exists "listing_media_auth_delete" on storage.objects;

drop policy if exists "listing_media_public_read" on storage.objects;
create policy "listing_media_public_read"
  on storage.objects
  for select
  using (bucket_id = 'listing-media');

-- ---------------------------------------------------------------------------
-- 5) Admin nelle policy prenotazioni: email staff, non profiles.role.
-- ---------------------------------------------------------------------------
create table if not exists public.staff_admin_emails (
  email text primary key
);

alter table public.staff_admin_emails enable row level security;
revoke all on table public.staff_admin_emails from anon, authenticated;
grant select, insert, update, delete on table public.staff_admin_emails to service_role;

insert into public.staff_admin_emails (email)
values ('info@vibeupevents.com')
on conflict (email) do nothing;

insert into public.staff_admin_emails (email)
select distinct lower(email)
from public.profiles
where role = 'admin' and email is not null and email <> ''
on conflict (email) do nothing;

create or replace function public.is_staff_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.staff_admin_emails
    where email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

revoke all on function public.is_staff_admin() from public;
grant execute on function public.is_staff_admin() to authenticated, service_role;

drop policy if exists "availability_requests_select_admin" on public.availability_requests;
create policy "availability_requests_select_admin"
  on public.availability_requests
  for select
  using (public.is_staff_admin());

drop policy if exists "availability_requests_update_admin" on public.availability_requests;
create policy "availability_requests_update_admin"
  on public.availability_requests
  for update
  using (public.is_staff_admin())
  with check (public.is_staff_admin());

drop policy if exists "availability_requests_update_own" on public.availability_requests;
create policy "availability_requests_update_own"
  on public.availability_requests
  for update
  using (
    auth.uid() = requester_id
    or exists (
      select 1 from public.listings l
      where l.id = availability_requests.listing_id
        and l.owner_id = auth.uid()
    )
    or public.is_staff_admin()
  );

drop policy if exists "bookings_select_own" on public.bookings;
create policy "bookings_select_own"
  on public.bookings
  for select
  using (
    auth.uid() = organizer_id
    or exists (
      select 1 from public.listings l
      where l.id = bookings.listing_id
        and l.owner_id = auth.uid()
    )
    or public.is_staff_admin()
  );

drop policy if exists "bookings_update_own" on public.bookings;
create policy "bookings_update_own"
  on public.bookings
  for update
  using (
    auth.uid() = organizer_id
    or public.is_staff_admin()
  );

drop policy if exists "booking_payments_select_own" on public.booking_payments;
create policy "booking_payments_select_own"
  on public.booking_payments
  for select
  using (
    exists (
      select 1 from public.bookings b
      where b.id = booking_payments.booking_id
        and (
          b.organizer_id = auth.uid()
          or exists (
            select 1 from public.listings l
            where l.id = b.listing_id and l.owner_id = auth.uid()
          )
          or public.is_staff_admin()
        )
    )
  );

-- ---------------------------------------------------------------------------
-- 6) Rate limit persistente. Solo service_role.
-- ---------------------------------------------------------------------------
create table if not exists public.rate_limit_buckets (
  bucket_key text primary key,
  hit_count integer not null,
  reset_at timestamptz not null
);

alter table public.rate_limit_buckets enable row level security;
revoke all on table public.rate_limit_buckets from anon, authenticated;
grant select, insert, update, delete on table public.rate_limit_buckets to service_role;

create or replace function public.consume_rate_limit(
  p_key text,
  p_limit integer,
  p_window_ms integer
)
returns table (allowed boolean, retry_after integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  now_ts timestamptz := clock_timestamp();
  rec public.rate_limit_buckets%rowtype;
  window_interval interval := make_interval(secs => greatest(p_window_ms, 1) / 1000.0);
begin
  if p_key is null or length(trim(p_key)) = 0 or p_limit < 1 then
    allowed := false;
    retry_after := 1;
    return next;
    return;
  end if;

  insert into public.rate_limit_buckets (bucket_key, hit_count, reset_at)
  values (p_key, 1, now_ts + window_interval)
  on conflict (bucket_key) do update
    set hit_count = case
          when public.rate_limit_buckets.reset_at <= now_ts then 1
          else public.rate_limit_buckets.hit_count + 1
        end,
        reset_at = case
          when public.rate_limit_buckets.reset_at <= now_ts then now_ts + window_interval
          else public.rate_limit_buckets.reset_at
        end
  returning * into rec;

  if rec.hit_count > p_limit then
    allowed := false;
    retry_after := greatest(1, ceil(extract(epoch from (rec.reset_at - now_ts)))::integer);
  else
    allowed := true;
    retry_after := 0;
  end if;
  return next;
end;
$$;

revoke all on function public.consume_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer) to service_role;

-- ---------------------------------------------------------------------------
-- 7) Richieste accesso locale + assegnazioni gestore in attesa.
-- ---------------------------------------------------------------------------
create table if not exists public.venue_access_requests (
  id uuid primary key default gen_random_uuid(),
  venue_name text not null,
  address text not null,
  phone text not null,
  email text not null,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  constraint venue_access_requests_status_check
    check (status in ('pending', 'approved', 'rejected'))
);

create index if not exists venue_access_requests_email_idx
  on public.venue_access_requests (email, created_at desc);

alter table public.venue_access_requests enable row level security;
revoke all on table public.venue_access_requests from anon, authenticated;
grant select, insert, update, delete on table public.venue_access_requests to service_role;

create table if not exists public.pending_manager_assignments (
  email text primary key,
  listing_id uuid not null references public.listings (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.pending_manager_assignments enable row level security;
revoke all on table public.pending_manager_assignments from anon, authenticated;
grant select, insert, update, delete on table public.pending_manager_assignments to service_role;

-- Se usi altre email admin oltre a info@, aggiungile qui (una riga per email):
-- insert into public.staff_admin_emails (email) values ('altra@email.it')
-- on conflict (email) do nothing;
