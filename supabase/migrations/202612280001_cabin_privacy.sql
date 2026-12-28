-- A missing row is unknown. Only explicit owner choices are public.
create table public.cabin_privacy (
  cabin_id text primary key references public.cabins(id) on delete cascade,
  terrace text not null default 'unknown' check (terrace in ('unknown','private','visible','absent')),
  tub text not null default 'unknown' check (tub in ('unknown','private','visible','absent')),
  bedroom text not null default 'unknown' check (bedroom in ('unknown','private','visible','absent')),
  yard text not null default 'unknown' check (yard in ('unknown','private','shared'))
);

alter table public.cabin_privacy enable row level security;
revoke all privileges on public.cabin_privacy from public, anon, authenticated;
grant select on public.cabin_privacy to anon, authenticated;
grant insert, update on public.cabin_privacy to authenticated;
create policy read_cabin_privacy on public.cabin_privacy for select to anon, authenticated using (true);

-- own_property on properties also requires an admin profile.
create policy add_cabin_privacy on public.cabin_privacy for insert to authenticated
with check (exists (
  select 1 from public.cabins c join public.properties p on p.id = c.property_id
  where c.id = cabin_id and p.admin_id = (select auth.uid())
));
create policy edit_cabin_privacy on public.cabin_privacy for update to authenticated
using (exists (
  select 1 from public.cabins c join public.properties p on p.id = c.property_id
  where c.id = cabin_id and p.admin_id = (select auth.uid())
))
with check (exists (
  select 1 from public.cabins c join public.properties p on p.id = c.property_id
  where c.id = cabin_id and p.admin_id = (select auth.uid())
));
