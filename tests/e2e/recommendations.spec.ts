import { test, expect } from "@playwright/test";

test("состояния подбора открываются по ссылке и не расходуют запросы", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  let calls = 0;
  await page.route("**/api/recommendations", (route) => {
    calls++;
    return route.abort();
  });
  for (const [state, text] of [
    ["loading", "Ищу домик…"],
    ["error", "Не получается подобрать домик."],
    ["timeout", "Я не успела подобрать домик."],
  ]) {
    await page.goto("/?llm=" + state);
    const panel = page.locator(".assistant");
    await expect(panel.getByText(text, { exact: false })).toBeVisible();
    await expect(panel.getByRole("button")).toBeDisabled();
    await expect(panel.getByRole("link", { name: "Открыть подбор" })).toBeInViewport();
  }
  expect(calls).toBe(0);
});

test("пустой ввод, повтор после ошибки и переход из ответа в домик", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 730 });
  let calls = 0;
  await page.route("**/api/recommendations", (route) => {
    calls++;
    expect(route.request().postDataJSON()).toEqual({ query: "Хочу баню" });
    return calls === 1
      ? route.fulfill({ status: 504, json: { message: "Попробуй ещё раз." } })
      : route.fulfill({ json: { answer: "Здесь есть баня на дровах (id=forest).", cabins: ["forest"] } });
  });
  await page.goto("/?llm=open");
  const panel = page.locator(".assistant");
  const submit = panel.getByRole("button", { name: "Подобрать с ИИ" });
  await submit.click();
  await expect(panel.getByRole("status")).toContainText("Расскажи");
  expect(calls).toBe(0);
  await panel.getByRole("textbox").fill("Хочу баню");
  await submit.click();
  await expect(panel.getByRole("status")).toContainText("Попробуй ещё раз");
  await submit.click();
  await expect(panel.getByText("Здесь есть баня на дровах.", { exact: true })).toBeVisible();
  await expect(panel).not.toContainText("id=forest");
  const link = panel.getByRole("link", { name: /Лесная тишина/ });
  await expect(page.locator("nav")).toHaveCount(0);
  await expect(link).toBeInViewport();
  await link.click();
  await expect(page).toHaveURL(/#home\/forest\/assistant$/);
  await page.getByRole("link", { name: "Назад к подбору Ёлы" }).click();
  await expect(panel.getByText("Здесь есть баня на дровах.")).toBeVisible();
  expect(calls).toBe(2);
});

test("плашка слева от фильтров, подсказки Ёлы и сохранение подборки", async ({ page }) => {
  let calls = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/api/recommendations")) calls++;
  });
  await page.goto("/");
  const open = page.getByRole("link", { name: "ИИ-помощник" });
  const filters = page.getByRole("button", { name: "Фильтры" });
  for (const width of [320, 360, 375, 430, 393]) {
    await page.setViewportSize({ width, height: 852 });
    const left = await open.boundingBox();
    const right = await filters.boundingBox();
    expect(left && right && left.x + left.width < right.x).toBe(true);
    expect(left!.y).toBeGreaterThan(80);
    expect(left!.y + left!.height / 2).toBeCloseTo(right!.y + right!.height / 2);
  }
  await open.click();
  await expect(page.getByText("Привет, я Ёла!")).toBeVisible();
  await expect(page.locator(".assistant-prompts button")).toHaveCount(5);
  await expect(page.locator(".assistant-privacy")).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: "Хочу домик у воды" }).click();
  await expect(page.getByText("Нашла два домика")).toBeVisible();
  await expect(page.locator(".assistant-reply p")).toContainText("Что тебе ближе");
  await expect(page.locator(".cabin-card h3")).toHaveText(["Сосновый берег", "На скалах"]);
  await expect(page.locator(".cabin-card").last()).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: "В избранное: На скалах" }).click();
  await page.getByRole("link", { name: /Открыть домик «На скалах»/ }).click();
  await page.getByRole("link", { name: "Подробнее о доме" }).click();
  await page.getByRole("link", { name: "Назад к домику" }).click();
  await page.getByRole("link", { name: "Назад к подбору Ёлы" }).click();
  await expect(page.getByRole("textbox")).toHaveValue("Хочу домик у воды");
  await expect(page.getByRole("button", { name: "Убрать из избранного: На скалах" })).toBeVisible();
  await page.getByRole("link", { name: "Очистить поиск" }).click();
  await expect(page.getByRole("textbox")).toHaveValue("");
  await page.getByText("Подбери домик для двоих").click();
  await expect(page.locator(".assistant-reply p")).toContainText("Я бы выбрала");
  await expect(page.locator(".cabin-card h3")).toHaveText(["Сосновый берег"]);
  await page.getByRole("link", { name: "Назад к подсказкам" }).click();
  await page.getByRole("link", { name: "Назад на главную" }).click();
  await expect(filters).toBeVisible();
  await page.getByRole("link", { name: "Избранное" }).click();
  await expect(page.locator(".cabin-card h3")).toHaveText(["На скалах"]);
  expect(calls).toBe(0);
});

test("поиск поездки и подсказки по заселению работают внутри Hemme", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  let requests = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/api/recommendations")) requests++;
  });
  await page.addInitScript(() => sessionStorage.setItem("hemme:bookings:v1", JSON.stringify([
    { id: "ok", cabin: "pine", status: "approved", start: "2027-06-11", end: "2027-06-12", adults: 2, children: 0, comment: "" },
    { id: "wait", cabin: "forest", status: "pending", start: "2027-07-01", end: "2027-07-02", adults: 2, children: 0, comment: "" },
  ])));
  await page.goto("/#assistant");
  await page.getByText("Где посмотреть мои бронирования?").click();
  await expect(page.getByText("Ожидает подтверждения")).toBeVisible();
  await expect(page.getByText("Подтверждена", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Назад к подсказкам" }).click();
  await page.getByText("Как проходит заселение?").click();
  await expect(page.locator('a[href="#trip/ok/overview"]')).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Лесная тишина");
  await page.getByRole("link", { name: "Очистить поиск" }).click();
  await page.getByText("Как связаться с хозяином?").click();
  await page.locator('a[href="#trip/ok/chat"]').click();
  await expect(page).toHaveURL(/#trip\/ok\/chat$/);
  await expect(page.getByText("Хозяин · Сосновый берег")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Сообщение" })).toBeVisible();
  await page.goBack();
  const search = page.getByRole("textbox", { name: "Что хочешь найти?" });
  await expect(search).toHaveValue("Как связаться с хозяином?");
  await search.fill("Где моё избранное?");
  await search.press("Enter");
  await page.getByRole("link", { name: "Открыть избранное" }).click();
  await expect(page).toHaveURL(/#favorites$/);
  expect(requests).toBe(0);
});

test("выход из подбора во время запроса оставляет гостя на главной", async ({ page, browserName }) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/recommendations", async (route) => {
    await gate;
    await route.fulfill({ json: { answer: "Есть терраса.", cabins: ["pine"] } });
  });
  await page.goto("/#assistant");
  if (browserName === "webkit") {
    // Для перехваченного запроса WebKit не сообщает requestfailed до ответа.
    // Проверяем сигнал именно того запроса, который получил fetch.
    await page.evaluate(() => {
      const send = window.fetch.bind(window);
      window.fetch = (input, options) => {
        if (input === "/api/recommendations")
          options?.signal?.addEventListener("abort", () => {
            document.documentElement.dataset.requestAborted = "yes";
          });
        return send(input, options);
      };
    });
  }
  const request = page.waitForRequest("**/api/recommendations");
  await page.getByRole("textbox").fill("Хочу террасу и выход к воде");
  await page.getByRole("textbox").press("Enter");
  await request;
  await expect(page.getByRole("status")).toHaveText("Ищу домик…");
  await expect(page.getByRole("button", { name: "Подобрать с ИИ" })).toBeDisabled();
  const cancelled = browserName === "webkit"
    ? page.waitForFunction(() => document.documentElement.dataset.requestAborted === "yes", null, { timeout: 5000 })
    : page.waitForEvent("requestfailed", {
        predicate: (r) => r.url().endsWith("/api/recommendations"),
        timeout: 5000,
      });
  await page.getByRole("link", { name: "Назад на главную" }).click();
  await cancelled;
  release();
  await expect(page.getByRole("link", { name: "ИИ-помощник" })).toBeVisible();
  await expect(page).toHaveURL(/#home$/);
});

test("фильтры, гости и даты сохраняются при переходе через Ёлу к оформлению", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.clock.setFixedTime(new Date("2027-02-11T12:00:00Z"));
  await page.goto("/");
  await page.getByRole("button", { name: "2 гостя, 1 ребёнок" }).click();
  const guestPanel = page.getByRole("dialog", { name: "Гости" });
  await guestPanel.getByRole("button", { name: "0", exact: true }).click();
  await guestPanel.getByRole("button", { name: "Готово" }).click();
  await page.getByRole("button", { name: "Фильтры" }).click();
  await page.getByRole("button", { name: "Сапы", exact: true }).click();
  await page.getByRole("button", { name: "Показать варианты" }).click();
  const dock = page.getByRole("group", { name: "Быстрый поиск" });
  await dock.getByRole("button", { name: "Расположение или домик" }).click();
  const search = page.getByRole("dialog", { name: "Поиск" });
  await search.getByRole("link", { name: /Спросить Ёлу/ }).click();
  await page.getByRole("link", { name: "Назад на главную" }).click();
  await expect(page.locator(".cabin-card h3")).toHaveText(["На скалах"]);
  await page.getByRole("link", { name: "ИИ-помощник" }).click();
  await page.getByRole("button", { name: "Хочу домик у воды" }).click();
  await page.getByRole("link", { name: /Открыть домик «На скалах»/ }).click();
  await page.getByRole("link", { name: "Забронировать" }).click();
  await expect(page.getByRole("button", { name: /^Заезд и выезд/ })).toContainText("12–14 февраля");
  await expect(page.getByRole("button", { name: /^Гости/ })).toHaveText("Гости2 гостя");
});
