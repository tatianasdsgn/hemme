# Подготовка Supabase
Создайте отдельный учебный проект. Войдите в Supabase CLI, свяжите локальную папку с этим проектом и примените миграции. Загрузите supabase/seed.sql с тремя домиками. В панели Authentication создайте два тестовых аккаунта с подтверждёнными адресами. После регистрации триггер создаёт профили с ролью guest.

Администратора назначает владелец базы в SQL Editor. Замените <ADMIN_UUID> идентификатором выбранного тестового аккаунта:

```sql
begin;
update public.profiles set role = 'admin' where id = '<ADMIN_UUID>';
update public.properties set admin_id = '<ADMIN_UUID>' where id = '00000000-0000-4000-8000-000000000001';
commit;
```

Заполните NEXT_PUBLIC_SUPABASE_URL и NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY для сборки приложения. После подключения войдите через «Профиль». Без публичных настроек работает локальная демонстрация. Приложение не использует ключ с ролью service_role.
