# Материалы для микрозаданий

## МЗ-1 · Окружение
При проверке 11 декабря 2026 года команды вернули Node v26.13.1 и git version 2.50.1 (Apple Git-155). [Профиль GitHub](https://github.com/tatianasdsgn). К ответу нужен снимок терминала с обеими командами и результатами.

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
[Работающее приложение](https://hemme-seven.vercel.app) опубликовано из ветки main [приватного репозитория Hemme](https://github.com/tatianasdsgn/hemme). В Vercel для Production и Preview заданы `NEXT_PUBLIC_SUPABASE_URL` и `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. [Первый деплой в Vercel](https://vercel.com/tatianasdsgn/hemme/DANbAgcfBBRFvCpnDNyLKyvup5mD) содержит версию, на которой гость и администратор проверили бронирование. К сдаче осталось приложить снимок Settings → Git с названием репозитория и снимок списка переменных, на котором видны только их имена.

## МЗ-5 · Документация
[README](../README.md) содержит запуск, окружение, команды проверок и путь по интерфейсу. [CLAUDE.md](../CLAUDE.md) фиксирует правила заявок и календаря. В [DECISIONS.md](../DECISIONS.md) записано, почему подтверждение делает администратор и чем локальный режим отличается от общей базы.

Дополнительные имена для ИИ-подбора — HEMME_LLM_ENDPOINT, HEMME_LLM_MODEL, HEMME_LLM_KEY. Значение ключа остаётся на сервере.
