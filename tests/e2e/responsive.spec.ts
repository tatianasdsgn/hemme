import { expect, test, type Locator, type Page } from "@playwright/test";

async function box(element: Locator) {
  await expect(element).toBeVisible();
  return (await element.boundingBox())!;
}

async function fits(page: Page) {
  const overflow = await page.evaluate(() => {
    const items = document.querySelectorAll<HTMLElement>(
      "main, .inner, .catalog, .card-grid, .cabin-card, .detail, .panel, .booking-block, .month-calendar, .amenities > div",
    );
    return [...items].filter((item) => {
      const rect = item.getBoundingClientRect();
      return rect.left < -1 || rect.right > innerWidth + 1 || item.scrollWidth > item.clientWidth + 1;
    }).map((item) => item.className);
  });
  expect(overflow).toEqual([]);
}

for (const [width, columns] of [[375, 1], [768, 2], [1440, 3]]) {
  test("Каталог и заявка на ширине " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 852 });
    await page.clock.setFixedTime(new Date("2027-02-11T12:00:00Z"));
    await page.goto("/");
    const cards = page.locator(".catalog .cabin-card");
    await expect(cards).toHaveCount(3);
    await page.evaluate(() => document.fonts.ready);
    const first = await box(cards.first());
    const nav = await box(page.getByRole("navigation"));
    const row = await cards.evaluateAll((items) =>
      items.filter((item) => item.getBoundingClientRect().top === items[0].getBoundingClientRect().top).length,
    );
    expect(row).toBe(columns);
    if (columns === 1) {
      expect(first.y + first.height).toBeLessThanOrEqual(nav.y);
    } else {
      expect(nav.y).toBe(0);
      expect((await box(page.locator(".hero"))).width).toBeGreaterThan(width * 0.8);
    }
    await fits(page);
    await cards.first().getByRole("link").click();
    const photo = await box(page.locator(".gallery"));
    const details = await box(page.locator(".detail"));
    if (columns > 1) expect(photo.x + photo.width).toBeLessThan(details.x);
    else expect(details.y).toBeGreaterThan(photo.y);
    await fits(page);

    await page.getByRole("link", { name: "Забронировать" }).click();
    const form = await box(page.locator(".request-layout form"));
    const card = await box(page.locator(".request-layout .cabin-card"));
    if (columns > 1) {
      expect(card.y).toBeCloseTo(form.y);
      expect(card.x + card.width).toBeLessThan(form.x);
    } else {
      expect(card.y + card.height).toBeLessThan(form.y);
    }
    await fits(page);
    await page.getByRole("button", { name: "Отправить заявку" }).click();
    await expect(page.getByText("Ожидает подтверждения")).toBeVisible();
    await fits(page);
    await page.getByRole("link", { name: "Профиль" }).click();
    await page.getByRole("link", { name: "Открыть админку" }).click();
    const record = await box(page.locator(".booking-block"));
    const calendar = page.locator(".inline-calendar");
    if (columns > 1) {
      const month = await box(calendar);
      expect(month.x + month.width).toBeLessThan(record.x);
    } else {
      await expect(calendar).toBeHidden();
      await expect(page.getByRole("button", { name: "Календарь домика" })).toBeVisible();
    }
    await fits(page);
    await page.getByRole("button", { name: "Подтвердить", exact: true }).click();
    await expect(page.locator(".booking-block .approved")).toBeVisible();
    if (columns > 1) await expect(calendar.locator(".booked-night")).toHaveCount(2);
  });
}

test("При смене ширины компактный поиск не перекрывает меню и сохраняет ввод", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByLabel("Расположение или домик").fill("берег");
  await page.locator(".catalog").evaluate((node) => node.scrollIntoView());
  const dock = page.getByRole("group", { name: "Быстрый поиск" });
  for (const width of [700, 768, 950, 1080, 1440]) {
    await page.setViewportSize({ width, height: 852 });
    const search = await box(dock);
    const logo = await box(page.locator(".desktop-brand"));
    const firstTab = await box(page.getByRole("link", { name: "Поиск", exact: true }));
    expect(logo.x + logo.width).toBeLessThan(search.x);
    expect(search.x + search.width).toBeLessThan(firstTab.x);
    await fits(page);
  }
  await dock.getByRole("button", { name: "Расположение или домик" }).click();
  await expect(page.getByRole("searchbox")).toHaveValue("берег");
  await page.setViewportSize({ width: 375, height: 812 });
  const dialog = await box(page.getByRole("dialog"));
  expect(dialog.x + dialog.width).toBeLessThanOrEqual(375);
  await page.getByRole("searchbox").press("Enter");
  // Запрос есть в названии первого домика и в адресе второго.
  await expect(page.locator(".cabin-card h3")).toHaveText(["Сосновый берег", "На скалах"]);
});
