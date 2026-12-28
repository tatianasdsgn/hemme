import { test, expect, type Locator, type Page } from "@playwright/test";

async function reachable(element: Locator) {
  await expect(element).toBeInViewport({ ratio: 1 });
  await expect.poll(() => element.evaluate(el => {
    const b = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
  }), { timeout: 1500 }).toBe(true);
}

async function scroll(page: Page, y: number) {
  await page.evaluate(top => window.scrollTo(0, top), y);
}

test("В пустых бронированиях действие и история помещаются над меню", async ({ page }) => {
  await page.goto("/?state=empty#bookings");
  const action = page.locator(".empty-action .primary");
  const history = page.locator(".kit-history-link");
  for (const [width, height] of [[320,568], [360,600], [393,852], [568,320], [667,375]]) {
    await page.setViewportSize({ width, height });
    await reachable(action);
    await reachable(history);
    const item = (await history.boundingBox())!;
    expect(item.y + item.height).toBeLessThan((await page.locator("nav").boundingBox())!.y);
  }
});

test("Меню и быстрый поиск без общей подложки защищают от случайных нажатий", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 740 });
  await page.goto("/?state=success#home");
  await expect(page.locator(".find")).toBeVisible();
  await scroll(page, 400);
  const search = page.getByRole("group", { name: "Быстрый поиск" });
  await expect(search).toHaveAttribute("data-settled", /.*/);
  for (const bar of [page.locator("nav"), search]) {
    await expect(bar).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    const buttons = bar.locator(":is(button, a):visible");
    await expect(buttons).toHaveCount(4);
    for (const button of await buttons.all()) await reachable(button);
    expect(await bar.evaluate(el => {
      const rect = el.getBoundingClientRect();
      const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
      return hit === el && getComputedStyle(el, "::before").content === "none";
    })).toBe(true);
  }
});

test("Название удобства видно с мышью, клавиатурой и на телефоне", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.goto("/?state=success#request/pine/form");
  const icon = page.locator(".amenity-labels .water");
  const water = page.locator(".amenity-name").filter({ hasText: "У воды" });
  await expect(water).toHaveCSS("opacity", "0");
  await icon.hover();
  await expect(water).toHaveCSS("opacity", "1");
  await page.mouse.move(0, 0);
  await page.keyboard.press("Tab");
  await page.locator(".request-layout .card-link").focus();
  await expect(water).toHaveCSS("opacity", "1");
  await page.setViewportSize({ width: 360, height: 600 });
  await page.locator(".request-layout .card-link").blur();
  await expect(water).toHaveCSS("position", "static");
  await expect(water).toHaveCSS("opacity", "1");
});

test("Следующее фото показывает свою миниатюру без сдвига кнопки", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/hemme/photos/pine-2-*.jpg", async route => {
    await held;
    await route.continue();
  });
  await page.goto("/?state=success#home/pine");
  const photo = page.locator(".gallery-photo");
  const action = page.locator(".booking-bar .primary");
  await expect(photo).toBeVisible();
  const preview = () => photo.evaluate(el => getComputedStyle(el).backgroundImage);
  const first = await preview();
  const initial = await action.boundingBox();
  try {
    await page.getByRole("button", { name: "Фото 2" }).click();
    await expect(photo).toHaveAttribute("alt", /фото 2/);
    expect(await preview()).toContain("data:image/jpeg");
    expect(await preview()).not.toEqual(first);
    expect(await photo.evaluate(el => (el as HTMLImageElement).complete)).toBe(false);
    await expect(photo).toHaveCSS("animation-name", "none");
    await reachable(action);
    expect(await action.boundingBox()).toEqual(initial);
  } finally {
    release();
  }
  await photo.evaluate(el => (el as HTMLImageElement).decode());
  expect(await photo.evaluate(el => (el as HTMLImageElement).currentSrc)).toMatch(/pine-2-\d+\.jpg$/);
  expect(await action.boundingBox()).toEqual(initial);
});

test("Цена и действие остаются над меню на всём пути к заявке", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/#home/pine");
  const action = page.getByRole("link", { name: "Забронировать" });
  await expect(action).toBeVisible();
  for (const y of [104, 0, 10000]) {
    await scroll(page, y);
    await reachable(action);
    expect((await action.boundingBox())!.y + 48).toBeLessThan((await page.getByRole("navigation").boundingBox())!.y);
  }
  await action.click();
  const send = page.getByRole("button", { name: "Отправить заявку" });
  await reachable(send);
  const menu = page.getByRole("navigation");
  for (const y of [0, 104, 180, 280, 500]) {
    await scroll(page, y);
    await reachable(send);
    const hidden = await menu.evaluate(nav => {
      const rect = nav.getBoundingClientRect();
      const target = document.elementFromPoint(rect.left - 8, rect.top + 8);
      return !!target?.closest("a, button, textarea, input");
    });
    expect(hidden).toBe(false);
  }
});

test("В горизонтальном окне все пункты меню получают нажатие", async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto("/");
  await expect(page.locator(".find")).toBeVisible();
  for (const link of await page.locator("nav a:visible").all()) await reachable(link);
  await reachable(page.locator(".find"));
  await page.getByRole("link", { name: "Мои бронирования" }).click();
  await expect(page).toHaveURL(/#bookings$/);
});

test("Удобства не уводят из оформления, черновики разделены по домикам", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/#request/pine");
  const comment = page.getByRole("textbox", { name: "Комментарий к заявке" });
  await comment.fill("Приедем вечером");
  await page.locator(".tiles .tile").nth(1).click();
  await expect(page).toHaveURL(/#request\/pine$/);
  await page.locator(".request-layout .card-link").click();
  await page.goBack();
  await expect(comment).toHaveValue("Приедем вечером");
  await page.goto("/#request/forest");
  await expect(comment).toHaveValue("");
  await page.goto("/#request/pine");
  await expect(comment).toHaveValue("Приедем вечером");
});

test("В окне дат доступны закрытие и подтверждение, фон не прокручивается", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/?state=success#home");
  const dates = page.locator(".search-row button").first();
  await dates.click();
  const dialog = page.getByRole("dialog");
  for (const [width, height] of [[375,667],[320,568],[667,375],[844,390],[768,1024],[1280,720]]) {
    await page.setViewportSize({ width, height });
    await reachable(dialog.getByRole("button", { name: "Применить даты" }));
    await reachable(dialog.getByRole("button", { name: "Закрыть" }));
  }
  await page.mouse.move(18, 45);
  await page.mouse.wheel(0, 500);
  await page.keyboard.press("Escape");
  await expect(dates).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test("Комментарий и ссылка на карту остаются видимыми при переходе с клавиатуры", async ({ page, browserName }) => {
  // В WebKit на macOS Option+Tab включает ссылки и кнопки в обход страницы.
  const tab = browserName === "webkit" && process.platform === "darwin" ? "Alt+Tab" : "Tab";
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#details/pine");
  const map = page.getByRole("link", { name: "Открыть карту" });
  await page.locator(".detail").waitFor();
  for (let i = 0; i < 24 && !await map.evaluate(el => el.matches(":focus")); i++)
    await page.keyboard.press(tab);
  await expect(map).toBeFocused();
  await reachable(map);
  await page.locator(".booking-bar a").click();
  const textarea = page.locator(".form-panel textarea");
  await page.getByRole("button", { name: "Добавить данные из профиля" }).focus();
  await page.keyboard.press(tab);
  await expect(textarea).toBeFocused();
  await reachable(textarea);
  await page.setViewportSize({ width: 667, height: 375 });
  await reachable(textarea);
});

test("Пауза во время набора не закрывает поиск, возврат восстанавливает последний домик", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/");
  const field = page.getByLabel("Расположение или домик");
  await field.fill("Сос");
  await scroll(page, 65);
  // Longer than the former idle timeout and animation combined.
  await page.waitForTimeout(680);
  await expect(field).toBeFocused();
  await page.keyboard.type("на");
  await expect(field).toHaveValue("Сосна");
  await field.fill("");
  await field.blur();
  const card = page.locator(".catalog .card-link").last();
  for (const browserBack of [false, true]) {
    await scroll(page, 10000);
    await expect(page.getByRole("group", { name: "Быстрый поиск" })).toBeVisible();
    const top = (await card.boundingBox())!.y;
    await card.click();
    await expect(page).toHaveURL(/#home\/rock$/);
    if (browserBack) await page.goBack();
    else await page.getByLabel("Назад к поиску").click();
    await expect(card).toBeFocused();
    await expect.poll(async () => (await card.boundingBox())?.y).toBeCloseTo(top, 0);
  }
});

test("В галерее свайп меняет одно фото, вертикальный жест сохраняет выбор", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/#home/pine");
  const gallery = page.locator(".gallery");
  const current = page.locator(".gallery .dots [aria-pressed=true]");
  await expect(current).toHaveAccessibleName("Фото 1");
  async function swipe(target: Locator, x: number, y: number) {
    await target.dispatchEvent("pointerdown", { isPrimary: true, pointerType: "touch", clientX: 240, clientY: 100 });
    await target.dispatchEvent("pointerup", { isPrimary: true, pointerType: "touch", clientX: x, clientY: y });
  }
  await swipe(gallery, 60, 110);
  await expect(current).toHaveAccessibleName("Фото 2");
  await swipe(gallery, 190, 240);
  await expect(current).toHaveAccessibleName("Фото 2");
  await page.getByRole("button", { name: "Все фото" }).click();
  await swipe(page.locator(".gallery-image-area"), 60, 110);
  await expect(page.locator("dialog .dots [aria-pressed=true]")).toHaveAccessibleName("Фото 3");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Все фото" })).toBeFocused();
  await expect(current).toHaveAccessibleName("Фото 3");
});

test("Владелец видит решение и возвращается к следующей заявке", async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto("/?state=success#admin/single");
  const dialog = page.getByRole("dialog");
  await page.getByRole("button", { name: /Показать все/ }).click();
  await dialog.getByText("Ирина").click();
  const confirm = dialog.getByRole("button", { name: /Подтвердить за/ });
  await reachable(confirm);
  await reachable(dialog.getByRole("button", { name: "Отклонить" }));
  await confirm.click();
  await expect(dialog.getByRole("status")).toBeFocused();
  await expect(dialog.getByRole("status")).toHaveText("Подтверждена");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /Антон Нужен ответ/ })).toBeFocused();
});

test("Возврат из описания сохраняет режим редактирования одной и той же заявки", async ({ page }) => {
  await page.goto("/#request/pine");
  const comment = page.getByLabel("Комментарий к заявке");
  const edit = page.getByRole("button", { name: "Изменить", exact: true });
  await comment.fill("В 16 часов");
  await page.getByRole("button", { name: "Отправить заявку" }).click();
  await edit.click();
  await expect(comment).toHaveValue("В 16 часов");
  await comment.fill("В 18 часов");
  await page.locator(".request-layout .card-link").click();
  await expect(page.locator(".booking-bar")).toBeVisible();
  await page.goBack();
  await expect(comment).toHaveValue("В 18 часов");
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(edit).toHaveCount(1);
  await edit.click();
  await expect(comment).toHaveValue("В 18 часов");
  await page.goto("/#request/forest");
  await expect(comment).toHaveValue("");
  await expect(page.getByRole("button", { name: "Отправить заявку" })).toBeVisible();
});

test("Нажатие отличается от наведения и учитывает уменьшенное движение", async ({ page }) => {
  await page.goto("/");
  const find = page.getByRole("button", { name: "Найти", exact: true });
  await find.hover();
  await expect(find).toHaveCSS("filter", "brightness(0.94)");
  await page.mouse.down();
  await expect(find).toHaveCSS("scale", "0.97");
  await expect(find).toHaveCSS("filter", "brightness(0.87)");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(find).toHaveCSS("scale", "1");
  await expect(find).toHaveCSS("transition-duration", "0s");
  await page.mouse.move(0, 0);
  await page.mouse.up();
  await expect(find).toHaveCSS("filter", "none");
});

test("После касания поля можно сразу печатать и найти домик", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/");
  await page.getByLabel("Расположение или домик").click();
  const dialog = page.getByRole("dialog", { name: "Расположение" });
  const text = dialog.getByRole("searchbox");
  await expect(text).toBeFocused();
  await page.keyboard.insertText("скалах");
  await expect(text).toHaveValue("скалах");
  await text.press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect(page.locator(".catalog .card-link")).toHaveCount(1);
  await expect(page.locator(".catalog .card-link")).toHaveAttribute("href", "#home/rock");
});

test("Поиск сохраняет текст, введённый до загрузки скриптов", async ({ page }) => {
  let resume!: () => void;
  const loading = new Promise<void>(resolve => { resume = resolve; });
  await page.route("**/_next/static/**/*.js*", async route => {
    await loading;
    await route.continue();
  });
  await page.goto("/", { waitUntil: "commit" });
  const field = page.locator(".search-form input");
  try {
    await field.fill("берег", { timeout: 5000 });
  } finally {
    resume();
  }
  await page.waitForLoadState();
  await scroll(page, 620);
  const dock = page.getByRole("group", { name: "Быстрый поиск" });
  await dock.getByRole("button", { name: "Расположение или домик" }).click();
  await expect(page.getByRole("searchbox")).toHaveValue("берег");
});
