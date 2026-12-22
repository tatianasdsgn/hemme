-- Validate existing profiles separately, without overwriting legacy values.
begin;
set local lock_timeout = '4s';
alter table public.guest_settings validate constraint hemme_preferences_fields;
commit;
