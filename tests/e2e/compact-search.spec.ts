import { test, expect, type Page } from "@playwright/test";

const quick = (page: Page) => page.getByRole("group", { name: "Быстрый поиск" });
async function move(page: Page, y: number) {
  await page.evaluate((top) => window.scrollTo(0, top), y);
  await expect(quick(page)).toHaveCount(y ? 1 : 0);
}
async function open(page: Page, index: number) {
  await quick(page).getByRole("button").nth(index).click();
  return page.getByRole("dialog");
}

for (const [width, height] of [[320, 568], [375, 812], [393, 852], [768, 1024], [1440, 900]]) {
  test("Главная и четыре кнопки при ширине " + width, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(page.getByRole("link", { name: "ИИ-помощник" })).toBeVisible();
    await expect(quick(page)).toHaveCount(0);
    const nav = page.getByRole("navigation");
    const initial = await nav.boundingBox();
    await move(page, 294);
    const dock = quick(page);
    const buttons = dock.getByRole("button");
    await expect(buttons).toHaveCount(4);
    for (const [index, name] of [/Фильтры/, /Расположение/, /Даты/, /Гости/].entries()) {
      await expect(buttons.nth(index)).toHaveAccessibleName(name);
    }
    await expect.poll(async () => (await dock.boundingBox())?.y).toBe(16);
    await expect.poll(async () => (await buttons.last().boundingBox())?.width).toBe(50);
    const box = await dock.boundingBox();
    expect((box!.x + box!.width / 2)).toBeCloseTo(width / 2);
    await move(page, 540);
    expect(await dock.boundingBox()).toEqual(box);
    expect(await nav.boundingBox()).toEqual(initial);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const dialog = await open(page, 1);
    await expect(dialog.getByRole("button", { name: "Найти" })).toBeInViewport();
    await expect(dialog.getByRole("link", { name: /Спросить Ёлу/ })).toBeInViewport();
    expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBeTruthy();
    await page.keyboard.press("Escape");
    await move(page, 0);
    await expect(page.getByRole("button", { name: "Найти" })).toBeVisible();
  });
}

test("Найти, один домик, отмена ввода, пустая выдача и переход к Ёле", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  let requests = 0;
  page.on("request", (req) => { if (req.url().includes("/api/recommendations")) requests++; });
  await page.goto("/");
  await move(page, 520);
  const box = page.getByRole("searchbox", { name: "Регион или название домика" });
  const dialog = await open(page, 1);
  await box.fill("скалах");
  await dialog.getByRole("button", { name: "Найти" }).click();
  await expect(page.locator(".cabin-card")).toHaveCount(1);
  await expect(page.locator(".cabin-card")).toContainText("На скалах");
  await expect.poll(async () => (await page.locator(".catalog").boundingBox())?.y).toBe(90);
  await open(page, 1);
  await box.fill("отменить");
  await page.keyboard.press("Escape");
  await open(page, 1);
  await expect(box).toHaveValue("скалах");
  await box.fill("несуществующаябаза");
  await box.press("Enter");
  await expect(page.getByText("Домиков не найдено")).toBeVisible();
  await expect(quick(page)).toBeInViewport();
  await page.getByRole("button", { name: "Сбросить поиск" }).click();
  await expect(page.locator(".cabin-card")).toHaveCount(3);
  await open(page, 1);
  await expect(box).toHaveValue("");
  await dialog.getByRole("link", { name: /Спросить Ёлу/ }).click();
  await expect(page.getByRole("region", { name: "Ёла" })).toBeVisible();
  await expect(quick(page)).toHaveCount(0);
  await expect(dialog).toHaveCount(0);
  expect(requests).toBe(0);
});

test("Даты, большие группы и фильтры сохраняются при раскрытии", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await move(page, 300);
  await expect(quick(page)).toHaveCSS("transition-duration", "0s");
  const dialog = await open(page, 2);
  await dialog.getByLabel("Следующий месяц").click();
  await dialog.locator("button.calendar-day").nth(4).click();
  await dialog.locator("button.calendar-day").nth(6).click();
  await dialog.getByRole("button", { name: "Применить даты" }).click();
  const buttons = quick(page).getByRole("button");
  await expect(buttons.nth(2)).toHaveAccessibleName(/5–7/);
  await open(page, 3);
  await dialog.getByLabel("Ещё: взрослые").click();
  await dialog.getByRole("spinbutton", { name: "Взрослые" }).fill("6");
  await dialog.getByRole("button", { name: "Готово" }).click();
  await expect(buttons.last()).toHaveAccessibleName(/6 гостей/);
  await open(page, 0);
  await dialog.getByRole("button", { name: "Баня", exact: true }).click();
  await dialog.getByRole("button", { name: "Показать варианты" }).click();
  await expect(buttons.first()).toHaveAccessibleName(/Фильтры · 1/);
  await move(page, 0);
  const form = page.locator(".hero");
  await expect(form.getByRole("button", { name: /Фильтры · 1/ })).toBeVisible();
  await expect(form.getByRole("button", { name: /6 гостей/ })).toBeVisible();
  await expect(form.getByRole("button", { name: /5–7/ })).toBeVisible();
  await move(page, 260);
  await page.getByRole("link", { name: "Избранное", exact: true }).click();
  await expect(page.locator(".catalog")).toHaveCount(0);
  await expect(quick(page)).toHaveCount(0);
});

test("Поля сужаются в кнопки и возвращаются без пересечения значков", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await expect(page.locator(".hero")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const sample = (y: number) => page.evaluate(async (y) => {
    const dock = document.querySelector<HTMLElement>('[aria-label="Быстрый поиск"]')!;
    const buttons = Array.from(dock.querySelectorAll("button"));
    const widths: number[] = [];
    let minDistance = Infinity;
    window.scrollTo(0, y);
    for (let frame = 0; frame < 90; frame++) {
      await new Promise(requestAnimationFrame);
      if (!dock.hasAttribute("data-morph")) {
        if (y === 0) break;
        continue;
      }
      const rects = buttons.map((el) => el.querySelector("img")!.getBoundingClientRect());
      const width = buttons[1].getBoundingClientRect().width;
      widths.push(width);
      for (let i = 0; i < rects.length; i++) {
        for (let j = i + 1; j < rects.length; j++) {
          const a = rects[i], b = rects[j];
          minDistance = Math.min(minDistance, Math.hypot(a.left - b.left, a.top - b.top));
        }
      }
      if (y && rects[0].top === rects[3].top) break;
    }
    return { widths, minDistance };
  }, y);
  const before = await page.locator(".hero label").boundingBox();
  for (const y of [200, 0]) {
    const { widths, minDistance } = await sample(y);
    expect(widths.some((w) => w > 52 && w < before!.width - 2)).toBeTruthy();
    expect(minDistance).toBeGreaterThan(40);
    if (y) {
      expect(widths.at(-1)).toBe(50);
      await expect(quick(page)).toBeVisible();
    } else {
      await expect(quick(page)).toHaveCount(0);
      await expect(page.locator(".hero label")).toHaveCSS("opacity", "1");
    }
  }
});
