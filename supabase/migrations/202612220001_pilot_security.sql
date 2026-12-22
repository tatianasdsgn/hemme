-- Additive migration. Existing profiles are left untouched.
begin;
set local lock_timeout = '4s';

create function public.hemme_valid_preferences(p jsonb) returns boolean
language sql immutable strict set search_path = '' as $$
  select case when jsonb_typeof(p) <> 'object' then false else not exists (
    select from jsonb_each(p) as fields(k,v)
    where case
      when k = 'demoDocument' then jsonb_typeof(v) <> 'boolean'
      when k not in ('first','last','phone','email','food','breakfast','room') then true
      when jsonb_typeof(v) <> 'string' or char_length(p->>k) > 120 then true
      when k = 'phone' and p->>k <> '' then
        char_length(p->>k) > 32 or p->>k !~ '^[+]?[0-9 ()-]+$'
        or char_length(regexp_replace(p->>k, '[^0-9]', '', 'g')) not between 7 and 15
      when k = 'email' and p->>k <> '' then p->>k !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
      else false end
  ) end;
$$;
revoke all on function public.hemme_valid_preferences(jsonb) from public, anon;
grant execute on function public.hemme_valid_preferences(jsonb) to authenticated;
alter table public.guest_settings add constraint hemme_preferences_fields
  check (public.hemme_valid_preferences(preferences)) not valid;

create schema hemme_private;
revoke all on schema hemme_private from public, anon, authenticated;
create table hemme_private.windows (
  bucket text primary key,
  hits timestamptz[] not null default '{}',
  expires timestamptz not null default now()
);
alter table hemme_private.windows enable row level security;
revoke all on hemme_private.windows from public, anon, authenticated;
create index hemme_window_expiry on hemme_private.windows(expires);

-- Serialize decisions for one bucket. Keep only timestamps within its window.
create function hemme_private.take(k text, n int, span interval) returns boolean
language plpgsql set search_path = '' as $$
declare
  ts timestamptz := clock_timestamp();
  recent timestamptz[];
begin
  insert into hemme_private.windows(bucket,expires) values (k,ts+span)
    on conflict (bucket) do nothing;
  select hits into strict recent from hemme_private.windows where bucket=k for update;
  recent := array(select t from unnest(recent) t where t > ts-span);
  if cardinality(recent) >= n then return false; end if;
  update hemme_private.windows set hits=array_append(recent,ts), expires=ts+span where bucket=k;
  return true;
end;
$$;
revoke all on function hemme_private.take(text,int,interval) from public, anon, authenticated;

create function public.hemme_take_recommendation() returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return false; end if;
  delete from hemme_private.windows where expires < now() - interval '1 hour';
  return hemme_private.take('model:' || auth.uid()::text, 6, interval '1 minute');
end;
$$;
revoke all on function public.hemme_take_recommendation() from public, anon;
grant execute on function public.hemme_take_recommendation() to authenticated;

-- Bind verification to the browser that requested the code. A successful
-- verification atomically consumes its challenge, including for test OTPs.
create table hemme_private.challenges (
  recipient text primary key,
  proof text not null,
  expires timestamptz not null
);
alter table hemme_private.challenges enable row level security;
revoke all on hemme_private.challenges from public, anon, authenticated;

-- Only the SMS gateway can submit pseudonymous identifiers. No raw numbers or IPs.
create function public.hemme_take_sms(operation text, recipient text, source text, proof text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if recipient is null or source is null or recipient !~ '^[a-f0-9]{64}$'
    or source !~ '^[a-f0-9]{64}$' or proof is null or proof !~ '^[a-f0-9]{64}$' then return false; end if;
  delete from hemme_private.windows where expires < now() - interval '1 hour';
  delete from hemme_private.challenges c where c.expires <= now();
  if operation='send' then
    if not hemme_private.take('send-ip:'||source,10,interval '1 hour') then return false; end if;
    if not hemme_private.take('cooldown:'||recipient,1,interval '1 minute') then return false; end if;
    if not hemme_private.take('send:'||recipient,3,interval '1 hour') then return false; end if;
    if not hemme_private.take('sms',30,interval '1 hour') then return false; end if;
    insert into hemme_private.challenges values ($2,$4,now()+interval '3 minutes')
      on conflict on constraint challenges_pkey do update set proof=excluded.proof, expires=excluded.expires;
    return true;
  elsif operation='verify' then
    if not exists(select from hemme_private.challenges c
      where c.recipient=$2 and c.proof=$4 and c.expires > now()) then return false; end if;
    if not hemme_private.take('check-ip:'||source,20,interval '10 minutes') then return false; end if;
    return hemme_private.take('check:'||recipient,5,interval '10 minutes');
  elsif operation='consume' then
    delete from hemme_private.challenges c where c.recipient=$2 and c.proof=$4 and c.expires > now();
    return found;
  end if;
  return false;
end;
$$;
revoke all on function public.hemme_take_sms(text,text,text,text) from public, anon, authenticated;
do $$
begin
  if exists(select from pg_roles where rolname='service_role') then
    grant execute on function public.hemme_take_sms(text,text,text,text) to service_role;
  end if;
end;
$$;
commit;
