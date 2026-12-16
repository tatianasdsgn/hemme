# Hemme

Адаптивный прототип поиска домиков и оформления заявок по [макету Hemme](https://www.figma.com/design/6T4kR5FCfwUCuN1DqjXrYX/?node-id=39-25164).

[Открыть Hemme](https://hemme-seven.vercel.app) · [КТ-2. Состояния и скриншоты](#проверяемые-состояния-кт-2) · [Проверка бронирования на опубликованной версии](docs/acceptance.md) · [КТ-4](docs/kt4.md)

## Запуск
Установите [Node.js](https://nodejs.org/) версии 24 с npm и Git. Откройте терминал в пустой папке. Проверьте, что `node -v` показывает v24, а `npm -v` и `git --version` выводят версии. Чтобы получить проект, выполните

```sh
git clone https://github.com/tatianasdsgn/hemme.git
cd hemme
git rev-parse HEAD
```

Если проверяете конкретный коммит, выполните `git switch --detach SHA`, заменив SHA полным идентификатором из задания. Вариант без базы позволяет пройти интерфейс в одном браузере. Для проверки двух аккаунтов сначала выполните `npm ci`, пройдите [инструкцию для отдельной базы](supabase/README.md) и запустите приложение с настройками своего проекта.

Для локальной демонстрации в папке репозитория выполните

```sh
npm ci
npm run dev
```

Откройте локальный адрес из терминала. Переменные окружения для прототипа не требуются. Для производственной сборки выполните `npm run build`, затем `npm start`.

## Переменные окружения

Для запуска на своём компьютере создайте `.env.local` в корне рядом с `package.json`. [Образец](.env.example) содержит только имена. После изменения настроек перезапустите сервер, для публикации пересоберите приложение. Не добавляйте значения в Git.

| Где нужны | Имена | Назначение |
| --- | --- | --- |
| Два аккаунта и общие данные | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Адрес и публичный ключ своего проекта Supabase |
| Свободные запросы к Ёле | `TOKENHARBOR_API_KEY` | Только сервер, бесплатный маршрут Token Harbor |
| Другой провайдер | `HEMME_LLM_ENDPOINT`, `HEMME_LLM_MODEL`, `HEMME_LLM_KEY` | Альтернатива Token Harbor при отсутствии его ключа |
| Проверки | `CI`, `PLAYWRIGHT_CHANNEL`, `HEMME_PREVIEW_URL`, `HEMME_SCREEN_DIR` | Автоматический прогон, выбор браузера, адрес и папка для съёмки экранов. Для запуска сайта не нужны |

## Как пройти сценарий
1. В каталоге откройте «Сосновый берег», нажмите «Забронировать», выберите даты, гостей и введите комментарий.
2. Отправьте заявку. Она появится в «Моих бронированиях» в статусе «Ожидает подтверждения».
3. В локальной демонстрации откройте «Профиль» → «Открыть админку», выберите тот же объект и подтвердите или отклоните заявку. В режиме общей базы войдите как администратор своего объекта в отдельном браузере.
4. Вернитесь в «Мои бронирования». После подтверждения пересекающиеся даты этого домика недоступны для новой заявки. День выезда доступен следующему гостю.
5. Откройте подтверждённую поездку. Гостю доступны маршрут с фотографиями, заселение по шагам и чат с хозяином. После выезда можно оценить поездку и найти отзыв в профиле.
6. В «Избранном» нажмите «Поделиться подборкой». По ссылке выбранные домики доступны другому посетителю.

Без настроек Supabase заявки и переписка сохраняются в текущем браузере. Подключённая общая база использует вход по почте и паролю, связывает заявки и сообщения с аккаунтами и ограничивает доступ администратора назначенным объектом. Каталог содержит три учебных домика. В разделе документов показан образец без персональных данных.

## Проверки
```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Снимки пяти основных экранов находятся в [docs/screens](docs/screens). В [папке journey](docs/screens/journey) есть 24 дополнительных варианта экрана на ширинах 375, 768 и 1440 px, включая заселение, переписку, профиль и отзыв. Чтобы повторить съёмку в демонстрационном режиме, запустите приложение на порту 3100, затем выполните `node scripts/course-screens.mjs`. Для съёмки только КТ-2 добавьте к команде `--kt2-only`. Для установленного Chrome можно задать `PLAYWRIGHT_CHANNEL=chrome`. Для отдельной проверки на движке Safari установите `npx playwright install webkit` и запустите `PLAYWRIGHT_BROWSER=webkit npm run test:e2e`.

[Описание продукта](PRODUCT.md) · [Правила разработки](CLAUDE.md) · [Токены интерфейса](DESIGN.md) · [История решений](DECISIONS.md) · [Материалы к сдаче](docs/course.md) · [Микрозадания](docs/microtasks.md) · [Критерии приёмки](docs/acceptance.md)

## Как выглядит адаптив

| Экран | Телефон | Планшет | Компьютер |
| --- | --- | --- | --- |
| Каталог | [375 px](docs/screens/home-success-375.png) | [768 px](docs/screens/home-success-768.png) | [1440 px](docs/screens/home-success-1440.png) |
| Поиск при прокрутке | [375 px](docs/screens/home-compact-375.png) | [768 px](docs/screens/home-compact-768.png) | [1440 px](docs/screens/home-compact-1440.png) |
| Домик | [375 px](docs/screens/cabin-success-375.png) | [768 px](docs/screens/cabin-success-768.png) | [1440 px](docs/screens/cabin-success-1440.png) |
| Оформление | [375 px](docs/screens/request-form-375.png) | [768 px](docs/screens/request-form-768.png) | [1440 px](docs/screens/request-form-1440.png) |
| Заявки гостя | [375 px](docs/screens/bookings-success-375.png) | [768 px](docs/screens/bookings-success-768.png) | [1440 px](docs/screens/bookings-success-1440.png) |
| Админка | [375 px](docs/screens/admin-success-375.png) | [768 px](docs/screens/admin-success-768.png) | [1440 px](docs/screens/admin-success-1440.png) |

[Сценарий проверки](docs/specs/responsive.md) включает смену ширины при открытом поиске и подтверждение заявки с проверкой календаря.

## Проверяемые состояния КТ-2

Каждую ссылку можно открыть в чистом браузере без входа. В примере поездка с 12 по 14 февраля 2027 года. Даты и избранное заданы для сравнения со снимками. Пример хранится в памяти вкладки, перезагрузка возвращает исходное состояние.

| Экран | Успех | Загрузка | Пустой результат | Ошибка |
| --- | --- | --- | --- | --- |
| Каталог | [Открыть](https://hemme-seven.vercel.app/?state=success#home) | [Загрузка](https://hemme-seven.vercel.app/?state=loading#home) | [Пусто](https://hemme-seven.vercel.app/?state=empty#home) | [Ошибка](https://hemme-seven.vercel.app/?state=error#home) |
| Домик | [Открыть](https://hemme-seven.vercel.app/?state=success#home/pine) | [Загрузка](https://hemme-seven.vercel.app/?state=loading#home/pine) | [Пусто](https://hemme-seven.vercel.app/?state=empty#home/pine) | [Ошибка](https://hemme-seven.vercel.app/?state=error#home/pine) |
| Бронирования гостя | [Открыть](https://hemme-seven.vercel.app/?state=success#bookings) | [Загрузка](https://hemme-seven.vercel.app/?state=loading#bookings) | [Пусто](https://hemme-seven.vercel.app/?state=empty#bookings) | [Ошибка](https://hemme-seven.vercel.app/?state=error#bookings) |
| Кабинет объекта | [Открыть](https://hemme-seven.vercel.app/?state=success#admin) | [Загрузка](https://hemme-seven.vercel.app/?state=loading#admin) | [Пусто](https://hemme-seven.vercel.app/?state=empty#admin) | [Ошибка](https://hemme-seven.vercel.app/?state=error#admin) |
| Оформление заявки | [Открыть](https://hemme-seven.vercel.app/?state=success#request/pine) | Форма открывается сразу. Во время отправки блокируется повторное нажатие | Списка нет. Гость заполняет поля формы | [Ошибка](https://hemme-seven.vercel.app/?state=error#request/pine) |

[Открыть форму до отправки](https://hemme-seven.vercel.app/?state=success#request/pine/form). Нажмите «Отправить пример заявки», затем «Мои бронирования» и «Как видит администратор». Подтвердите или отклоните заявку и выберите «Как видит гость». При подтверждении две ночи становятся занятыми, день выезда остаётся свободным.

В [обычном приложении](https://hemme-seven.vercel.app/) без параметра `state` для работы с общей базой требуется войти. Демонстрация не выдаёт роль администратора и не создаёт настоящих заявок.

### Кнопка поиска на главной

[Правка в GitHub](https://github.com/tatianasdsgn/hemme/commit/56f90be6f8fa6e08f016fb9ab0a6eeb969a1dd88) · [До изменения](https://github.com/tatianasdsgn/hemme/blob/90a43196cfc9651510a3a57497cefb8b73a514ad/docs/screens/home-success-375.png) · [После изменения](docs/screens/home-success-375.png)

На телефоне кнопка «Найти» стала на 56 px шире. Высота кнопки и положение полей поиска сохранились. На планшете и компьютере ширина кнопки осталась прежней.

### Снимки для сверки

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

## Режим общей базы
Установка тестовой базы и двух аккаунтов описана в [supabase/README.md](supabase/README.md). Для работы с Supabase задайте NEXT_PUBLIC_SUPABASE_URL и NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY при сборке. При отсутствии обеих переменных доступна локальная демонстрация.

## Ёла и подбор по описанию
Откройте ИИ-помощник рядом с фильтрами или перейдите на `/#assistant`. Например, нажмите «Хочу домик у воды». Ёла покажет две карточки. Можно добавить домик в избранное, посмотреть подробности и вернуться к подборке. При перезагрузке результат сбрасывается.

Пять готовых подсказок работают внутри Hemme. Сведения о заявках и ссылки на чат зависят от ваших поездок. Чтобы проверить именно модель, войдите в профиль, откройте [подбор](https://hemme-seven.vercel.app/?llm=open) и напишите своими словами «Хочу террасу и выход к воде». Даты и окончательную стоимость проверьте в карточке.

Обработчик `POST /api/recommendations` проверяет вход через Supabase и обращается к DeepSeek V4.1 Flash через Token Harbor. Он передаёт текст из формы и сведения из открытого каталога с учётом распознанного бюджета за ночь. Не вводите контакты, пароли или данные документов.

- Для подбора нужен один серверный ключ `TOKENHARBOR_API_KEY`. В [кабинете Token Harbor](https://tokenharbor.ai/dashboard/api-keys) ознакомьтесь с [условиями бесплатных моделей](https://tokenharbor.ai/privacy). Если вы согласны с обработкой данных, включите бесплатный доступ и создайте ключ. Без согласия остаётся обычный поиск. Для демонстрации используйте только вымышленные пожелания.
- Локально сохраните ключ в `.env.local`. Для сайта задайте его в Vercel в Settings → Environment Variables для Production и доверенной Preview и сделайте новый деплой. В коде указан только бесплатный маршрут `deepseek-v4.1-flash:free`. При исчерпании лимита платная модель не вызывается.
- Длина описания ограничена 500 символами. Сервер ожидает модель до 15 секунд. В одном экземпляре серверной функции для каждого гостя разрешено шесть запросов за скользящую минуту. Между экземплярами счётчик не синхронизируется. Общая квота принадлежит аккаунту провайдера.
- Для отдельной установки с другим совместимым API вместо ключа Token Harbor задайте `HEMME_LLM_ENDPOINT` (полный HTTPS-адрес Chat Completions), `HEMME_LLM_MODEL` и `HEMME_LLM_KEY`. При смене провайдера обновите предупреждение в форме.
- Для показа [ожидания](https://hemme-seven.vercel.app/?llm=loading), [ошибки](https://hemme-seven.vercel.app/?llm=error) и [таймаута](https://hemme-seven.vercel.app/?llm=timeout) запросы к модели не выполняются. [Критерии и инструкция к прогону](docs/llm-evals.md). Для повторной проверки на сайте выполните `npm run evals` и войдите гостем в открывшемся браузере.
