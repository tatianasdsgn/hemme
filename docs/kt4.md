# Hemme · КТ-4. Качество и доставка

[Приложение](https://hemme-seven.vercel.app/) · [Проверки main](https://github.com/tatianasdsgn/hemme/actions/workflows/ci.yml?query=branch%3Amain) · [Открытый PR для ревью Hemme](https://github.com/tatianasdsgn/hemme/pull/2)

Гость выбирает домик и отправляет заявку. Администратор сверяет даты и принимает решение. После подтверждения гость видит новый статус, а занятые ночи недоступны для следующей заявки.

## 1. Критерии и тесты

[Критерии приёмки](acceptance.md) связывают каждый сценарий с тестом. В [основном тесте](../tests/e2e/start.spec.ts) проверяются сохранение заявки после перезагрузки, видимость у нужного администратора, результат решения и доступность тех же дат. [Тест календаря](../tests/e2e/calendar.spec.ts) проверяет границу между выездом и следующим заездом.

[GitHub Actions](../.github/workflows/ci.yml) запускает проверку типов, Vitest, сборку и Playwright на каждом push и pull request. Браузерные тесты работают в локальном режиме. Проверка с двумя аккаунтами вынесена в раздел 4.

## 2. Исправление ошибки

Старая ссылка открывала первый домик каталога. [Журнал](bugs.md) содержит шаги воспроизведения, гипотезу и способ проверки. В [логе до исправления](cabin-link-before.log) упали три проверки. В [логе после исправления](cabin-link-after.log) все три прошли. Ветка `fix/missing-cabin-link` влита через [PR № 1](https://github.com/tatianasdsgn/hemme/pull/1).

## 3. Ревью чужого кода

В [ревью TripService](https://github.com/mukhamadievaekaterina1-lab/TripService/pull/1#pullrequestreview-6335538178) четыре комментария от tatianasdsgn. Проверялось, что увидит турист при сохранении старой формы, если администратор уже подтвердил платёж. Отдельные замечания касаются сообщения об ошибке, удаления и остатка по счёту.

Для встречного ревью Hemme доступен [PR № 2](https://github.com/tatianasdsgn/hemme/pull/2/changes) с регистрацией гостя и обновлением статуса.

## 4. Публикация

1. В [профиле](https://hemme-seven.vercel.app/#profile) войдите гостем. Откройте [Сосновый берег](https://hemme-seven.vercel.app/#home/pine), выберите свободные ночи и отправьте заявку с комментарием.
2. Во втором браузере войдите администратором и откройте [админку](https://hemme-seven.vercel.app/#admin). Сверьте домик, даты и комментарий. Подтвердите заявку.
3. Обновите [Мои бронирования](https://hemme-seven.vercel.app/#bookings) в первом браузере. Проверьте статус и попробуйте снова выбрать те же ночи. Они заняты, а день выезда доступен для заезда, если на него нет другой брони.

[Видео с двумя ролями](submission/hemme-booking.mp4) · [Подключение Git](submission/vercel-git.png) · [Настройки окружения без значений](submission/vercel-environment.png) · [Проверка Supabase](security.md) · [Статус Preview в PR](https://github.com/tatianasdsgn/hemme/pull/2#issuecomment-7716974918)

При отправке в main последним шагом тестирования в GitHub Actions запускается [проверка публичного адреса](../scripts/check-production.mjs). В чистом браузере она открывает каталог, проверяет ответ календаря Supabase, наличие формы входа и обработку неполного JSON. Учётные данные для этого шага не нужны. Скрипт проверяет сайт, доступный по адресу в момент запуска.

## 5. Откат

Учебная версия отвечала 500 на неполный JSON. После [git revert](https://github.com/tatianasdsgn/hemme/commit/512f4a36cbe1494faa04844605a90974229ab092) Vercel автоматически выпустил рабочую версию. На том же запросе снова получен ответ 400. [Список деплоев](submission/vercel-rollback.png) · [Решение и команда для повторной проверки](../DECISIONS.md)

## 6. Мониторинг

[Событие Vercel](submission/vercel-monitoring.png) показывает путь `/api/recommendations` и сообщение об ошибке. Оно совпадает со [строкой в коде учебной версии](https://github.com/tatianasdsgn/hemme/blob/59b4ed379b20770df42cd13e9710b24d5d0d2ff6/app/api/recommendations/route.ts#L29). После отката добавлен [тест на неполный JSON](../tests/unit/recommendations.test.ts).
