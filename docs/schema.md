# Схема данных Hemme

[Схема для МЗ‑3 в FigJam](https://www.figma.com/board/VatuKBVpug4wDD14STdWiZ). В приложении семь таблиц в схеме public. Их создают [миграции Supabase](../supabase/migrations).

| Таблица | Что хранит | Поля |
| --- | --- | --- |
| profiles | Роль пользователя | id (UUID, ссылка на auth.users), role (guest или admin) |
| properties | Объект размещения под управлением администратора | id (UUID), admin_id (UUID), name |
| cabins | Домик внутри объекта | id, property_id (UUID), name, nightly_price (целые рубли) |
| bookings | **Основная сущность — заявка на бронирование** | id (UUID), guest_id (UUID), cabin_id, check_in и check_out (даты), adults и children (целые), comment, status, created_at (timestamptz), guest_summary (JSONB) |
| guest_settings | Предпочтения одного гостя | guest_id (UUID, ключ и ссылка на profiles), preferences (JSONB) |
| trip_progress | Этап поездки, пожелания при выезде и отзыв | booking_id (UUID, ключ и ссылка на bookings), stage, departure_note, rating (целое число), review |
| trip_messages | Одно сообщение между гостем и администратором | id (UUID), booking_id (UUID, ссылка на bookings), sender_id (UUID, ссылка на profiles), body, created_at (timestamptz) |

Один администратор ведёт несколько объектов, у объекта может быть один назначенный администратор. До назначения поле admin_id пустое. В одном объекте может быть несколько домиков. У гостя может быть несколько заявок. На один домик могут поступить несколько заявок. Каждая заявка относится к одному гостю и одному домику.

Дата выезда освобождает домик для следующего заезда. Заявки в ожидании могут пересекаться. Подтвердить можно только одну из пересекающихся заявок одного домика.

У пользователя может быть одна запись предпочтений. У подтверждённой заявки может быть одна запись прогресса и несколько сообщений. У каждого сообщения один отправитель.

Необязательное поле bookings.guest_summary хранит только сведения, которые гость прикрепил к этой заявке. Доступ совпадает с доступом к самой заявке.
