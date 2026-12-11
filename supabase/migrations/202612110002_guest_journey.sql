create table public.guest_settings (
  guest_id uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  preferences jsonb not null default '{}' check (jsonb_typeof(preferences)='object' and octet_length(preferences::text)<=5000)
);
create table public.trip_progress (
  booking_id uuid primary key references public.bookings(id) on delete cascade,
  stage text not null check(stage in ('before','arrival','stay','checkout','finished')),
  departure_note text not null default '' check(char_length(departure_note)<=600),
  rating integer check(rating between 1 and 5),
  review text not null default '' check(char_length(review)<=600)
);
create table public.trip_messages (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles(id),
  body text not null check(char_length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
alter table public.guest_settings enable row level security;
alter table public.trip_progress enable row level security;
alter table public.trip_messages enable row level security;
revoke all on public.guest_settings,public.trip_progress,public.trip_messages from public,anon,authenticated;
grant select,insert,update on public.guest_settings to authenticated;
grant select,insert,update on public.trip_progress to authenticated;
grant select on public.trip_messages to authenticated;
grant insert (booking_id, body) on public.trip_messages to authenticated;
create policy settings_owner on public.guest_settings to authenticated using (guest_id=auth.uid()) with check(guest_id=auth.uid());
create policy progress_read on public.trip_progress for select to authenticated using(exists(select 1 from public.bookings b where b.id=booking_id and b.status='approved'));
create policy progress_create on public.trip_progress for insert to authenticated with check(exists(select 1 from public.bookings b where b.id=booking_id and b.guest_id=auth.uid() and b.status='approved'));
create policy progress_update on public.trip_progress for update to authenticated using(exists(select 1 from public.bookings b where b.id=booking_id and b.guest_id=auth.uid() and b.status='approved')) with check(exists(select 1 from public.bookings b where b.id=booking_id and b.guest_id=auth.uid() and b.status='approved'));
create policy messages_read on public.trip_messages for select to authenticated using(exists(select 1 from public.bookings b where b.id=booking_id and b.status='approved'));
create policy messages_create on public.trip_messages for insert to authenticated with check(sender_id=auth.uid() and exists(select 1 from public.bookings b where b.id=booking_id and b.status='approved'));

