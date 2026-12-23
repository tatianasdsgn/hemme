# Hemme

Hemme — приложение для поиска и бронирования домиков в глэмпингах и на базах отдыха. Здесь можно выбрать место для поездки, отправить заявку и после подтверждения открыть маршрут, инструкции по заселению и чат с хозяином.

**Бронь подтверждает администратор объекта.** До этого гость видит в «Моих бронированиях» статус «Ожидает подтверждения».

[Открыть Hemme](https://hemme-seven.vercel.app/) · [Попробовать обе роли без входа](https://hemme-seven.vercel.app/?state=success#request/pine/form) · [Календарь владельца](https://hemme-seven.vercel.app/?state=success#admin/single) · [Посмотреть макет в Figma](https://www.figma.com/design/6T4kR5FCfwUCuN1DqjXrYX/?node-id=39-25164) · [Запустить локально](#запуск)

<p align="center">
  <a href="https://hemme-seven.vercel.app/?state=success#home"><img src="docs/screens/home-success-375.png" width="24%" alt="Каталог и поиск домиков"></a>
  <a href="https://hemme-seven.vercel.app/?state=success#home/pine"><img src="docs/screens/cabin-success-375.png" width="24%" alt="Условия проживания в Сосновом берегу"></a>
  <a href="https://hemme-seven.vercel.app/?state=success#bookings"><img src="docs/screens/bookings-success-375.png" width="24%" alt="Заявка в ожидании подтверждения у гостя"></a>
  <a href="https://hemme-seven.vercel.app/?state=success#admin"><img src="docs/screens/admin-success-375.png" width="24%" alt="Та же заявка в кабинете администратора"></a>
</p>

Сейчас это адаптивный веб-прототип с тремя учебными домиками. В нём можно пройти весь путь до отзыва о поездке. Используйте вымышленные данные. Паспорт и код от ключницы показаны на учебных примерах.

## Как устроено бронирование

**Гость** выбирает даты, указывает число взрослых и детей, сравнивает домики и может поделиться избранным с попутчиками. В заявке можно оставить комментарий и добавить пожелания из профиля. Пока заявка ожидает решения, её можно изменить или отменить в «Моих бронированиях».

**Администратор** видит заявки по своему объекту. Для каждой заявки он сверяет даты с календарём домика и выбирает «Подтвердить» или «Отклонить». Эту роль может выполнять сам владелец.

После решения администратора статус меняется в той же заявке. Если администратор подтвердил поездку с 12 по 14 февраля, в этом домике заняты ночи 12 и 13 февраля. Следующий гость может заехать 14-го. Ожидающие и отклонённые заявки оставляют даты свободными.

## Как пройти сценарий

1. Откройте [пример заявки на «Сосновый берег»](https://hemme-seven.vercel.app/?state=success#request/pine/form). Добавьте комментарий и нажмите «Отправить пример заявки».
2. Перейдите в «Мои бронирования». У заявки появится статус «Ожидает подтверждения».
3. Нажмите «Как видит администратор», проверьте даты и подтвердите заявку. В календаре станут заняты две ночи.
4. Выберите «Как видит гость». Проверьте статус «Подтверждена». Обновите страницу, чтобы попробовать отказ.

Пример работает в одной вкладке без входа. При обновлении страницы изменения сбрасываются. Для проверки сохранения заявки выберите один из режимов ниже.

## Как работает календарь одного домика

[Откройте пример без входа](https://hemme-seven.vercel.app/?state=success#admin/single). Над календарём видны две первые заявки и ближайшие заезды и выезды. Нажмите «Показать все (3)», чтобы увидеть третью заявку. Подтвердите заявку Ирины на 12–14 февраля. В календаре появится бронь, а у Ольги на 13–15 февраля появится пометка «Даты заняты». Решения в примере сбрасываются при обновлении страницы.

[Снимки экрана](DESIGN.md#календарь-владельца-одного-домика) · [Макеты в Figma](https://www.figma.com/design/6T4kR5FCfwUCuN1DqjXrYX/Hemme?node-id=136-30369) · [Схема в FigJam](https://www.figma.com/board/VatuKBVpug4wDD14STdWiZ/Hemme?node-id=35-7246)

## Запуск

Понадобятся [Node.js 24](https://nodejs.org/), npm и Git. Для первого запуска достаточно этих команд.

```sh
git clone https://github.com/tatianasdsgn/hemme.git
cd hemme
npm ci
npm run dev
```

Откройте адрес из терминала. На главной появится каталог «Где остановиться». Чтобы остановить сервер, нажмите `Ctrl+C`.

**Локальная демонстрация.** В чистой копии без настройки сервисов откройте домик, нажмите «Забронировать» и отправьте заявку на свободные даты. В той же вкладке откройте «Профиль» → «Открыть админку». Подтвердите заявку и вернитесь в «Мои бронирования». Заявки, профиль и чат переживут обновление страницы до закрытия вкладки. Используйте вымышленные данные.

## Режим общей базы

Для проверки с двумя аккаунтами пройдите [инструкцию по подключению Supabase](supabase/README.md). Гость и администратор входят через «Профиль» по электронной почте и паролю в разных профилях браузера. Вход по номеру телефона проверяется отдельно на тестовых номерах без отправки SMS. После решения администратора обновите список у гостя. Убедитесь, что статус сохранился, а занятые ночи недоступны в календаре выбранного домика.

## Ёла и подбор по описанию

[Ёла](https://hemme-seven.vercel.app/?llm=open) помогает выбрать домик и найти нужный раздел. Попробуйте подсказки «Хочу домик у воды» и «Как проходит заселение?». Готовые подсказки работают внутри Hemme. Для подбора через языковую модель нужны вход и подключённый сервис.

Ёла предлагает варианты из каталога. Даты проверяйте в календаре, заявку отправляйте в карточке домика. Текст свободного запроса может обрабатывать внешний сервис. Не указывайте в нём контакты, пароли и данные документов.

## Как устроен проект

Интерфейс написан на React и TypeScript с использованием Next.js. Браузер отправляет действия серверу Hemme. Сервер проверяет сессию через Supabase Auth и обращается к базе с правами пользователя. PostgreSQL хранит заявки и проверяет, кто может принять решение. Запросы к языковой модели проходят отдельно через серверный маршрут Hemme.

| Задача | С чего начать |
| --- | --- |
| Понять продукт и роли | [Описание продукта](PRODUCT.md) · [Критерии приёмки](docs/acceptance.md) |
| Сверить экран с макетом | [Дизайн и токены](DESIGN.md) · [Адаптив](#как-выглядит-адаптив) · [Экраны поездки](docs/screens/journey) |
| Проследить путь заявки | [Интерфейс](components/hemme-app.tsx) → [Клиент](lib/cloud.ts) → [Сервер](app/api/data/route.ts) → [Схема данных](docs/schema.md) · [Права доступа](docs/security.md) |
| Настроить проект и проверить изменения | [Руководство разработчика](docs/development.md) · [Правила для агентов](AGENTS.md) · [Инструкции для Claude](CLAUDE.md) |
| Найти причину решения | [Спецификации](docs/specs) · [Журнал решений](DECISIONS.md) · [Исправленные ошибки](docs/bugs.md) |
| Разобраться со входом и ограничениями | [Вход по телефону](docs/development.md#вход-по-телефону) · [Проверка безопасности](docs/pilot-security.md) |
| Проверить помощника | [Серверный маршрут Ёлы](app/api/recommendations/route.ts) · [Примеры запросов и результаты](docs/llm-evals.md) |

## Проверки

Из корня проекта запустите `npm run typecheck` и `npm test`. Для проверки сборки выполните `npm run build`. [Инструкция по браузерным тестам](docs/development.md#браузерные-тесты) описывает проверку обеих ролей и календаря.

Материалы курса ИТМО · [Обзор](docs/course.md) · [Микрозадания](docs/microtasks.md) · [Состояния КТ-2](#проверяемые-состояния-кт-2) · [Качество и публикация](docs/kt4.md)

## Как выглядит адаптив

На телефоне карточки идут в одну колонку, а меню находится внизу. На планшете карточки занимают две колонки, на компьютере — три. На широком экране в кабинете одного домика заявки и дела стоят рядом над календарём. Если домиков несколько, календарь выбранного дома виден рядом с заявками.

<details>
<summary>Сравнить шесть экранов на ширине 375, 768 и 1440 пикселей</summary>

| Экран | Телефон | Планшет | Компьютер |
| --- | --- | --- | --- |
| Каталог | [375 px](docs/screens/home-success-375.png) | [768 px](docs/screens/home-success-768.png) | [1440 px](docs/screens/home-success-1440.png) |
| Поиск при прокрутке | [375 px](docs/screens/home-compact-375.png) | [768 px](docs/screens/home-compact-768.png) | [1440 px](docs/screens/home-compact-1440.png) |
| Домик | [375 px](docs/screens/cabin-success-375.png) | [768 px](docs/screens/cabin-success-768.png) | [1440 px](docs/screens/cabin-success-1440.png) |
| Оформление | [375 px](docs/screens/request-form-375.png) | [768 px](docs/screens/request-form-768.png) | [1440 px](docs/screens/request-form-1440.png) |
| Заявки гостя | [375 px](docs/screens/bookings-success-375.png) | [768 px](docs/screens/bookings-success-768.png) | [1440 px](docs/screens/bookings-success-1440.png) |
| Админка | [375 px](docs/screens/admin-success-375.png) | [768 px](docs/screens/admin-success-768.png) | [1440 px](docs/screens/admin-success-1440.png) |

[Сценарий проверки](docs/specs/responsive.md) включает смену ширины при открытом поиске и подтверждение заявки с проверкой календаря.

</details>

## Проверяемые состояния КТ-2

Каждую ссылку можно открыть в чистом браузере без входа. В примере поездка с 12 по 14 февраля 2027 года. Даты и избранное заданы для сравнения со снимками. Пример хранится в памяти вкладки, перезагрузка возвращает исходное состояние.

<details>
<summary>Открыть примеры загрузки, результата, пустого экрана и ошибки</summary>

| Экран | Успех | Загрузка | Пустой результат | Ошибка |
| --- | --- | --- | --- | --- |
| Каталог | [Открыть](https://hemme-seven.vercel.app/?state=success#home) | [Загрузка](https://hemme-seven.vercel.app/?state=loading#home) | [Пусто](https://hemme-seven.vercel.app/?state=empty#home) | [Ошибка](https://hemme-seven.vercel.app/?state=error#home) |
| Домик | [Открыть](https://hemme-seven.vercel.app/?state=success#home/pine) | [Загрузка](https://hemme-seven.vercel.app/?state=loading#home/pine) | [Пусто](https://hemme-seven.vercel.app/?state=empty#home/pine) | [Ошибка](https://hemme-seven.vercel.app/?state=error#home/pine) |
| Бронирования гостя | [Открыть](https://hemme-seven.vercel.app/?state=success#bookings) | [Загрузка](https://hemme-seven.vercel.app/?state=loading#bookings) | [Пусто](https://hemme-seven.vercel.app/?state=empty#bookings) | [Ошибка](https://hemme-seven.vercel.app/?state=error#bookings) |
| Кабинет объекта | [Открыть](https://hemme-seven.vercel.app/?state=success#admin) | [Загрузка](https://hemme-seven.vercel.app/?state=loading#admin) | [Пусто](https://hemme-seven.vercel.app/?state=empty#admin) | [Ошибка](https://hemme-seven.vercel.app/?state=error#admin) |
| Оформление заявки | [Открыть](https://hemme-seven.vercel.app/?state=success#request/pine) | Форма открывается сразу. Во время отправки блокируется повторное нажатие | Списка нет. Гость заполняет поля формы | [Ошибка](https://hemme-seven.vercel.app/?state=error#request/pine) |

[Открыть форму до отправки](https://hemme-seven.vercel.app/?state=success#request/pine/form). Нажмите «Отправить пример заявки», затем «Мои бронирования» и «Как видит администратор». Подтвердите или отклоните заявку и выберите «Как видит гость». При подтверждении две ночи становятся занятыми, день выезда остаётся свободным.

В [обычном приложении](https://hemme-seven.vercel.app/) без параметра `state` для работы с общей базой требуется войти. Демонстрация не выдаёт роль администратора и не создаёт настоящих заявок.

</details>

### Кнопка поиска на главной

[Правка в GitHub](https://github.com/tatianasdsgn/hemme/commit/56f90be6f8fa6e08f016fb9ab0a6eeb969a1dd88) · [До изменения](https://github.com/tatianasdsgn/hemme/blob/90a43196cfc9651510a3a57497cefb8b73a514ad/docs/screens/home-success-375.png) · [После изменения](docs/screens/home-success-375.png)

На телефоне кнопка «Найти» стала на 56 px шире. Высота кнопки и положение полей поиска сохранились. На планшете и компьютере ширина кнопки осталась прежней.

### Снимки для сверки

<details>
<summary>Сравнить состояния по снимкам экранов</summary>

В каждой ячейке указана ширина окна в пикселях. У главной все четыре состояния показаны на трёх ширинах. Для формы отдельно показан экран до отправки.

| Экран | Успех | Загрузка | Пустой результат | Ошибка |
| --- | --- | --- | --- | --- |
| Каталог | [375](docs/screens/home-success-375.png) · [768](docs/screens/home-success-768.png) · [1440](docs/screens/home-success-1440.png) | [375](docs/screens/home-loading-375.png) · [768](docs/screens/home-loading-768.png) · [1440](docs/screens/home-loading-1440.png) | [375](docs/screens/home-empty-375.png) · [768](docs/screens/home-empty-768.png) · [1440](docs/screens/home-empty-1440.png) | [375](docs/screens/home-error-375.png) · [768](docs/screens/home-error-768.png) · [1440](docs/screens/home-error-1440.png) |
| Домик | [375](docs/screens/cabin-success-375.png) · [768](docs/screens/cabin-success-768.png) · [1440](docs/screens/cabin-success-1440.png) | [375](docs/screens/cabin-loading-375.png) | [375](docs/screens/cabin-empty-375.png) | [375](docs/screens/cabin-error-375.png) |
| Бронирования гостя | [375](docs/screens/bookings-success-375.png) · [768](docs/screens/bookings-success-768.png) · [1440](docs/screens/bookings-success-1440.png) | [375](docs/screens/bookings-loading-375.png) | [375](docs/screens/bookings-empty-375.png) | [375](docs/screens/bookings-error-375.png) |
| Кабинет объекта | [375](docs/screens/admin-success-375.png) · [768](docs/screens/admin-success-768.png) · [1440](docs/screens/admin-success-1440.png) | [375](docs/screens/admin-loading-375.png) | [375](docs/screens/admin-empty-375.png) | [375](docs/screens/admin-error-375.png) |
| Оформление заявки | [375](docs/screens/request-success-375.png) · [768](docs/screens/request-success-768.png) · [1440](docs/screens/request-success-1440.png) | — | — | [375](docs/screens/request-error-375.png) |

Форма до отправки — [375](docs/screens/request-form-375.png) · [768](docs/screens/request-form-768.png) · [1440](docs/screens/request-form-1440.png). [Все снимки](docs/screens/) · [Правила и токены](DESIGN.md) · [Сценарий проверки](docs/specs/kt2-states.md) · [Решения](DECISIONS.md).

Чтобы проверить компактный поиск, прокрутите каталог до первого домика и нажмите на лупу. Снимки этих шагов начинаются с `home-compact` и `home-search`. Для автоматической проверки ссылок из таблицы выполните `npx playwright test kt2.spec.ts`.

</details>
