-- Run once in Supabase → SQL Editor. Safe to re-run (idempotent).

-- ---------- Table privileges ----------
-- Newer Supabase projects do not auto-grant new tables to the API roles.
-- RLS policies above still decide WHICH rows each role can touch.
grant execute on function public.is_admin() to authenticated;
grant select on public.admins to authenticated;
grant select, insert, update, delete on public.reservations to authenticated;
grant select on public.site_content to anon, authenticated;
grant insert, update, delete on public.site_content to authenticated;
-- Rollback: revoke select on public.admins from authenticated; (etc.)

-- Rollback: drop the objects at the bottom of this file.

-- ---------- Staff allow-list ----------
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

drop policy if exists "admins read self" on public.admins;
create policy "admins read self" on public.admins for select to authenticated using (user_id = auth.uid());

-- ---------- Reservations ----------
create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8)),
  service_id text not null,
  service_name text not null,
  duration int not null check (duration between 5 and 600),
  stylist_id text,                      -- null = any stylist
  stylist_name text not null default 'Any stylist',
  date date not null,
  time time not null,
  name text not null check (char_length(name) between 1 and 120),
  phone text not null check (char_length(phone) between 5 and 40),
  email text check (email is null or char_length(email) <= 200),
  notes text check (notes is null or char_length(notes) <= 1000),
  status text not null default 'pending' check (status in ('pending','confirmed','completed','cancelled','no_show')),
  created_at timestamptz not null default now()
);
-- Migration for projects created before the 'pending' status existed (safe to re-run).
alter table public.reservations drop constraint if exists reservations_status_check;
alter table public.reservations add constraint reservations_status_check
  check (status in ('pending','confirmed','completed','cancelled','no_show'));
alter table public.reservations alter column status set default 'pending';
create index if not exists reservations_date_idx on public.reservations (date, time);
alter table public.reservations enable row level security;

-- Visitors have NO direct table access. They go through the two functions below.
drop policy if exists "admin all" on public.reservations;
create policy "admin all" on public.reservations for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Public availability: only time/duration/stylist, never personal data.
create or replace function public.booked_slots(p_date date)
returns table ("time" text, duration int, stylist text)
language sql stable security definer set search_path = public as $$
  select to_char(r.time, 'HH24:MI'), r.duration, r.stylist_id
  from public.reservations r
  where r.date = p_date and r.status in ('pending','confirmed','completed');
$$;

-- Public booking: validates and rejects double bookings server-side.
create or replace function public.create_reservation(
  p_service_id text, p_service_name text, p_duration int,
  p_stylist_id text, p_stylist_name text,
  p_date date, p_time time,
  p_name text, p_phone text, p_email text, p_notes text
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_ref text; v_clash int; v_cap constant int := 7; -- 7 = number of stylists
begin
  if p_date < current_date or p_date > current_date + 120 then
    raise exception 'Invalid date';
  end if;
  select count(*) into v_clash from public.reservations r
   where r.date = p_date and r.status in ('pending','confirmed','completed')
     and (p_stylist_id is null or r.stylist_id = p_stylist_id)
     and p_time < r.time + make_interval(mins => r.duration)
     and r.time < p_time + make_interval(mins => p_duration);
  if (p_stylist_id is not null and v_clash > 0) or (p_stylist_id is null and v_clash >= v_cap) then
    raise exception 'That time was just taken. Please pick another slot.';
  end if;
  insert into public.reservations
    (service_id, service_name, duration, stylist_id, stylist_name, date, time, name, phone, email, notes)
  values
    (p_service_id, p_service_name, p_duration, nullif(p_stylist_id,''), coalesce(nullif(p_stylist_name,''),'Any stylist'),
     p_date, p_time, trim(p_name), trim(p_phone), nullif(trim(p_email),''), nullif(trim(p_notes),''))
  returning ref into v_ref;
  return v_ref;
end $$;

revoke all on function public.create_reservation(text,text,int,text,text,date,time,text,text,text,text) from public;
grant execute on function public.create_reservation(text,text,int,text,text,date,time,text,text,text,text) to anon, authenticated;
grant execute on function public.booked_slots(date) to anon, authenticated;

-- ---------- Website content (editable from /#/admin) ----------
-- One row per config block: site, hero, story, services, stylists, testimonials, hours, clientPhotos, salonPhotos
create table if not exists public.site_content (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.site_content enable row level security;
drop policy if exists "content public read" on public.site_content;
create policy "content public read" on public.site_content for select to anon, authenticated using (true);
drop policy if exists "content admin write" on public.site_content;
create policy "content admin write" on public.site_content for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------- After creating your staff user (Authentication → Users → Add user) ----------
-- insert into public.admins (user_id) select id from auth.users where email = 'YOU@EXAMPLE.COM';

-- ---------- Rollback ----------
-- drop function if exists public.create_reservation(text,text,int,text,text,date,time,text,text,text,text);
-- drop function if exists public.booked_slots(date);
-- drop table if exists public.site_content, public.reservations, public.admins;
-- drop function if exists public.is_admin();

-- ---------- Image uploads (admin → Contenu du site) ----------
insert into storage.buckets (id, name, public)
values ('site-images', 'site-images', true)
on conflict (id) do nothing;

drop policy if exists "site images public read" on storage.objects;
create policy "site images public read" on storage.objects for select to anon, authenticated
  using (bucket_id = 'site-images');
drop policy if exists "site images admin write" on storage.objects;
create policy "site images admin write" on storage.objects for all to authenticated
  using (bucket_id = 'site-images' and public.is_admin())
  with check (bucket_id = 'site-images' and public.is_admin());
-- Rollback: drop both policies; delete from storage.buckets where id = 'site-images';
