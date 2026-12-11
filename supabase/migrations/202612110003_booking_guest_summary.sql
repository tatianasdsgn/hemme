alter table public.bookings add column guest_summary jsonb;

-- The original request function performs the ownership and availability checks inside this transaction.
create function public.hemme_save_request(
  p_cabin text, p_in date, p_out date, p_adults integer, p_children integer,
  p_comment text, p_booking uuid, p_guest_summary jsonb
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  saved uuid;
begin
  if p_guest_summary is not null then
    if jsonb_typeof(p_guest_summary) <> 'object' then raise exception 'INVALID_TRIP'; end if;
    if exists (
      select 1 from jsonb_each(p_guest_summary) f
      where f.key not in ('name','food','breakfast','room')
         or jsonb_typeof(f.value) <> 'string' or char_length(f.value #>> '{}') > 250
    ) then raise exception 'INVALID_TRIP'; end if;
  end if;
  saved := public.hemme_request(p_cabin,p_in,p_out,p_adults,p_children,p_comment,p_booking);
  update public.bookings set guest_summary=nullif(p_guest_summary,'{}'::jsonb) where id=saved;
  return saved;
end;
$$;
revoke all on function public.hemme_save_request(text,date,date,integer,integer,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.hemme_save_request(text,date,date,integer,integer,text,uuid,jsonb) to authenticated;
