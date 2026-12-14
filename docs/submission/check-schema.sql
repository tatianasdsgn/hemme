-- КТ-4. Сверка с четырьмя миграциями Hemme от 11 и 12 декабря 2026.
-- Только чтение. Для функций сравниваем MD5 тела без пробельных символов
-- с последним определением из supabase/migrations в порядке имён файлов.
with expected(fn, digest) as (
  values
    ('private.create_profile','663d2ebf9fd7c2fa48161981447f23e7'),
    ('public.hemme_calendar','13392340d172dedfa65778cfe038dcaa'),
    ('public.hemme_request','a18c49cf2bf00cb32e48ad59693399a0'),
    ('public.hemme_cancel','f4406bbfff1c32ac7ae64b09e0400803'),
    ('public.hemme_decide','c8025c62eee789fe47d864c10ad1631a'),
    ('public.hemme_save_request','96a4075d7b886c20045be515807126b0')
), functions_ok as (
  select fn, md5(regexp_replace(p.prosrc, '[[:space:]]', '', 'g')) = digest and p.prosecdef as ok
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  join expected e on n.nspname || '.' || p.proname=e.fn
)
select
  (select count(*) from pg_class where relnamespace='public'::regnamespace
    and relrowsecurity and relname in ('profiles','properties','cabins','bookings','guest_settings','trip_messages','trip_progress')) as rls_of_7,
  (select count(*) from pg_policies where schemaname='public' and policyname in
    ('own_profile','own_property','catalogue','visible_bookings','settings_owner','progress_read','progress_create','progress_update','messages_read','messages_create')) as policies_of_10,
  (select count(distinct fn) from functions_ok where ok) as functions_of_6,
  exists(select 1 from pg_trigger where tgname='create_hemme_profile' and tgrelid='auth.users'::regclass and tgenabled='O') as profile_trigger,
  exists(select 1 from information_schema.columns where table_schema='public' and table_name='bookings' and column_name='guest_summary' and data_type='jsonb') as guest_summary,
  (select count(*) from pg_constraint where conrelid='public.bookings'::regclass and convalidated
    and pg_get_constraintdef(oid) in ('CHECK ((adults >= 1))','CHECK ((children >= 0))')) as limits_of_2;
