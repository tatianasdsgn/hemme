# Материалы для микрозаданий

## МЗ-1 · Окружение
12 декабря 2026 года в локальном сеансе zsh на Mac команда `node -v` вернула `v26.13.1`, а `git --version` — `git version 2.50.1 (Apple Git-155)`. [Снимок терминала](submission/terminal-versions.png) · [Профиль GitHub](https://github.com/tatianasdsgn).

По [условию МЗ-1](https://lms.itmo.ru/mod/assign/view.php?id=54284) снимок и ссылку на профиль отправляют в чат курса. Указанный срок — 13 ноября 2026 года, 18:50 МСК. По общему правилу после начала следующей встречи микрозадание уже не принимается.

## МЗ-2 · Свойства компонента
Компонент CourseCard находится в [components/course-card.tsx](../components/course-card.tsx).

| Свойство | Тип | Что меняется на экране |
| --- | --- | --- |
| title | string, обязательное | Заголовок карточки, например «Сосновый берег». |
| caption | string, обязательное | Текст описания под заголовком. |
| available | boolean, необязательное, по умолчанию true | При true над заголовком написано «Есть места», при false — «Мест нет». |
| compact | boolean, необязательное, по умолчанию false | При true меньше внутренние отступы (p-4 вместо p-6). |

## МЗ-3 · Сущности
[Редактируемая схема FigJam](https://www.figma.com/board/VatuKBVpug4wDD14STdWiZ). Основная сущность — заявка на бронирование. [Поля и связи](schema.md).

## МЗ-4 · Публикация
[Работающее приложение](https://hemme-seven.vercel.app) опубликовано из ветки main [публичного репозитория Hemme](https://github.com/tatianasdsgn/hemme). В Vercel для Production и Preview заданы `NEXT_PUBLIC_SUPABASE_URL` и `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. [Первый деплой в Vercel](https://vercel.com/tatianasdsgn/hemme/DANbAgcfBBRFvCpnDNyLKyvup5mD) содержит версию, на которой гость и администратор проверили бронирование. К ответу приложены [снимок Settings → Git](submission/vercel-git.png) и [снимок имён переменных](submission/vercel-environment.png).

## МЗ-5 · Документация
[README](../README.md) содержит запуск, окружение, команды проверок и путь по интерфейсу. [CLAUDE.md](../CLAUDE.md) фиксирует правила заявок и календаря. В [DECISIONS.md](../DECISIONS.md) записано, почему подтверждение делает администратор и чем локальный режим отличается от общей базы.

Для МЗ-4 дополнительно перечисляю переменные подбора. VERCEL определяет среду, VERCEL_OIDC_TOKEN нужен для локального запуска через шлюз. На сайте Vercel передаёт временный токен серверной функции при запросе. HEMME_LLM_ENDPOINT, HEMME_LLM_MODEL и HEMME_LLM_KEY позволяют подключить отдельный API. В скриптах проверок используются CI, PLAYWRIGHT_CHANNEL и HEMME_PREVIEW_URL.
