-- Keep the minimum party size and let the property administrator assess the request.
alter table public.bookings
  drop constraint bookings_adults_check,
  drop constraint bookings_children_check,
  add constraint bookings_adults_check check (adults >= 1),
  add constraint bookings_children_check check (children >= 0);

create or replace function public.hemme_request(
  p_cabin text, p_in date, p_out date, p_adults integer, p_children integer,
  p_comment text, p_booking uuid default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  saved uuid;
begin
  if actor is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_in is null or p_out is null or p_in < current_date or p_out <= p_in
     or p_adults is null or p_adults < 1
     or p_children is null or p_children < 0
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
