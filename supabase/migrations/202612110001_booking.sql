-- Hemme: public catalogue, private requests and owner decisions.
create schema if not exists private;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'guest' check (role in ('guest', 'admin'))
);
create function private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;
create trigger create_hemme_profile after insert on auth.users
for each row execute function private.create_profile();
insert into public.profiles(id) select id from auth.users on conflict do nothing;

create table public.properties (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  admin_id uuid references public.profiles(id)
);
create table public.cabins (
  id text primary key,
  property_id uuid not null references public.properties(id),
  name text not null,
  nightly_price integer not null check (nightly_price > 0)
);
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  guest_id uuid not null references public.profiles(id),
  cabin_id text not null references public.cabins(id),
  check_in date not null,
  check_out date not null check (check_out > check_in),
  adults integer not null check (adults between 1 and 6),
  children integer not null check (children between 0 and 4),
  comment text not null default '' check (char_length(comment) <= 600),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  created_at timestamptz not null default now()
);
create index bookings_guest on public.bookings(guest_id);
create index bookings_calendar on public.bookings(cabin_id, check_in, check_out) where status='approved';

alter table public.profiles enable row level security;
alter table public.properties enable row level security;
alter table public.cabins enable row level security;
alter table public.bookings enable row level security;

revoke all privileges on public.profiles, public.properties, public.cabins, public.bookings from public, anon, authenticated;
grant select on public.profiles, public.properties, public.bookings to authenticated;
grant select on public.cabins to anon, authenticated;
create policy own_profile on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy own_property on public.properties for select to authenticated
using (admin_id = (select auth.uid()) and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));
create policy catalogue on public.cabins for select using (true);
create policy visible_bookings on public.bookings for select to authenticated using (
  guest_id = (select auth.uid()) or exists (
    select 1 from public.cabins c join public.properties p on p.id=c.property_id where c.id=cabin_id
  )
);

-- The calendar exposes only occupied nights, without names, comments or booking IDs.
create function public.hemme_calendar() returns table(cabin_id text, check_in date, check_out date)
language sql stable security definer set search_path = '' as $$
  select b.cabin_id, b.check_in, b.check_out from public.bookings b
  where b.status='approved' and b.check_out >= current_date;
$$;

-- All mutations lock the cabin first. Availability checks and writes use the same transaction.
create function public.hemme_request(
  p_cabin text, p_in date, p_out date, p_adults integer, p_children integer,
  p_comment text, p_booking uuid default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  saved uuid;
begin
  if actor is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_in is null or p_out is null or p_in < current_date or p_out <= p_in
     or p_adults is null or p_adults not between 1 and 6
     or p_children is null or p_children not between 0 and 4
     or char_length(coalesce(p_comment,'')) > 600 then raise exception 'INVALID_TRIP'; end if;
  perform 1 from public.cabins where id=p_cabin for update;
  if not found then raise exception 'UNKNOWN_CABIN'; end if;
  if exists (select 1 from public.bookings b where b.cabin_id=p_cabin and b.status='approved' and b.check_in<p_out and p_in<b.check_out) then
    raise exception 'DATES_TAKEN';
  end if;
  if p_booking is null then
    insert into public.bookings(guest_id,cabin_id,check_in,check_out,adults,children,comment)
    values(actor,p_cabin,p_in,p_out,p_adults,p_children,trim(coalesce(p_comment,''))) returning id into saved;
  else
    update public.bookings set check_in=p_in,check_out=p_out,adults=p_adults,children=p_children,comment=trim(coalesce(p_comment,''))
    where id=p_booking and cabin_id=p_cabin and guest_id=actor and status='pending' returning id into saved;
    if not found then raise exception 'REQUEST_UNAVAILABLE'; end if;
  end if;
  return saved;
end;
$$;

create function public.hemme_cancel(p_booking uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.bookings where id=p_booking and guest_id=auth.uid() and status='pending';
  if not found then raise exception 'REQUEST_UNAVAILABLE'; end if;
end;
$$;

create function public.hemme_decide(p_booking uuid,p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  target public.bookings%rowtype;
begin
  if p_status is null or p_status not in ('approved','declined') then raise exception 'INVALID_DECISION'; end if;
  perform 1 from public.cabins c join public.bookings b on b.cabin_id=c.id
  join public.properties p on p.id=c.property_id join public.profiles a on a.id=p.admin_id
  where b.id=p_booking and a.id=auth.uid() and a.role='admin' for update of c,p;
  if not found then raise exception 'REQUEST_UNAVAILABLE'; end if;
  select * into target from public.bookings where id=p_booking and status='pending' for update;
  if not found then raise exception 'REQUEST_UNAVAILABLE'; end if;
  if p_status='approved' and exists (select 1 from public.bookings b where b.cabin_id=target.cabin_id and b.status='approved' and b.check_in<target.check_out and target.check_in<b.check_out) then
    raise exception 'DATES_TAKEN';
  end if;
  update public.bookings set status=p_status where id=p_booking;
end;
$$;

revoke all on function private.create_profile() from public, anon, authenticated;
revoke all on function public.hemme_calendar() from public, anon, authenticated;
grant execute on function public.hemme_calendar() to anon, authenticated;
revoke all on function public.hemme_request(text,date,date,integer,integer,text,uuid), public.hemme_cancel(uuid), public.hemme_decide(uuid,text) from public, anon, authenticated;
grant execute on function public.hemme_request(text,date,date,integer,integer,text,uuid), public.hemme_cancel(uuid), public.hemme_decide(uuid,text) to authenticated;

