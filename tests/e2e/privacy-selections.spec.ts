import { test, expect, type Page } from "@playwright/test";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const link = (page: Page, name: string) => page.getByRole("link", { name, exact: true });

test("Пока нет сведений о зоне, фильтр объясняет пустой результат", async ({ page }) => {
  await page.goto("/#home");
  await button(page, "Фильтры").click();
  await button(page, "Терраса").click();
  await expect(page.getByText(/Владельцы пока не указали эти условия/)).toBeVisible();
  await expect(button(page, "Нет вариантов")).toBeDisabled();
  await button(page, "Терраса").click();
  await expect(page.getByText(/Владельцы пока не указали эти условия/)).toHaveCount(0);
  await button(page, "Показать варианты").click();
  await expect(page.locator(".cabin-card")).toHaveCount(3);
});

for (const width of [320, 393, 1280]) {
  test("владелец и гость · черновик, сохранение, отбор и деморежим · " + width, async ({ page }) => {
    const requests: string[] = [];
    page.on("request", r => { if (r.url().includes("/api/")) requests.push(r.url()); });
    await page.setViewportSize({ width, height: width === 320 ? 568 : 852 });
    await page.goto("/?state=success#admin/single/privacy");
    const dialog = page.getByRole("dialog", { name: "Приватность" });
    const tub = dialog.getByRole("combobox", { name: "Купель" });
    const save = button(page, "Сохранить");
    await expect(save).toBeInViewport();
    await tub.selectOption("absent");
    await expect(dialog.getByRole("region")).toContainText("Нет купели");
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await button(page, "Приватность").click();
    await expect(tub).toHaveValue("visible");
    await tub.selectOption("private");
    await dialog.getByRole("combobox", { name: "Участок" }).selectOption("private");
    await dialog.getByRole("region").scrollIntoViewIfNeeded();
    await expect(save).toBeInViewport();
    await save.click();
    await link(page, "Открыть карточку гостя").click();
    const details = page.getByRole("region", { name: "Приватность" });
    await expect(details.getByText("Не видно", { exact: true })).toHaveCount(3);
    await expect(details).toContainText("Отдельный");
    await link(page, "Назад к поиску").click();
    await button(page, "Фильтры").click();
    await button(page, "Купель").click();
    await expect(button(page, "Показать 2 домика")).toBeInViewport();
    await button(page, "Спальня").click();
    await page.getByRole("switch", { name: "Отдельный участок" }).click();
    await button(page, "Показать 1 домик").click();
    await expect(page.locator(".cabin-card")).toHaveCount(1);
    await expect(page.locator(".cabin-card")).toContainText("Сосновый берег");
    await button(page, "Спальня скрыта ×").click();
    await expect(page.locator(".cabin-card")).toHaveCount(2);
    await page.reload();
    await expect(page.locator(".cabin-card").first()).toContainText("Терраса и спальня скрыты");
    expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
    expect(requests).toEqual([]);
  });
}

test("при нескольких домиках настройки изолированы, неизвестные зоны не проходят фильтр", async ({ page }) => {
  await page.goto("/#admin");
  await page.getByLabel("Объект администратора").selectOption("rock");
  await button(page, "Приватность").click();
  await page.getByRole("combobox", { name: "Терраса" }).selectOption("private");
  await button(page, "Сохранить").click();
  await button(page, "Закрыть").click();
  await page.getByLabel("Объект администратора").selectOption("pine");
  await button(page, "Приватность").click();
  await expect(page.getByRole("combobox", { name: "Терраса" })).toHaveValue("unknown");
  await page.keyboard.press("Escape");
  await page.goto("/#home");
  await page.reload();
  await button(page, "Фильтры").click();
  await button(page, "Купель").click();
  await expect(button(page, "Нет вариантов")).toBeDisabled();
  await button(page, "Купель").click();
  await button(page, "Терраса").click();
  await button(page, "Показать 1 домик").click();
  await expect(page.locator(".cabin-card")).toContainText("На скалах");
});

test("темы Hemme переключают выдачу, домик можно сохранить сразу в две подборки", async ({ page }) => {
  await page.goto("/?state=success#home");
  await button(page, "Своим кругом 2 домика").click();
  await expect(page.locator(".cabin-card")).toHaveCount(2);
  await button(page, "Своим кругом ×").click();
  await button(page, "У воды 2 домика").click();
  await button(page, "Выбрать подборки: На скалах").click();
  await page.getByLabel("Вдвоём", { exact: true }).check();
  await page.getByRole("checkbox", { name: "У воды" }).check();
  await button(page, "Сохранить").click();
  await link(page, "Избранное").click();
  await expect(link(page, "Вдвоём 2 домика")).toBeVisible();
  await expect(link(page, "У воды 3 домика")).toBeVisible();
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

test("создание и правка подборки, возврат, общая ссылка и удаление без потери сердец", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/#favorites");
  await button(page, "Создать подборку").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Название").fill("На выходные");
  await dialog.getByLabel("Лесная тишина").check();
  await dialog.getByRole("button", { name: "Создать подборку" }).click();
  await link(page, "На выходные 1 домик").click();
  await page.reload();
  await link(page, "Открыть домик «Лесная тишина»").click();
  await link(page, "Назад к подборке").click();
  await button(page, "Изменить").click();
  await dialog.getByLabel("Название").fill("Семейная поездка");
  await dialog.getByLabel("Сосновый берег").check();
  await dialog.getByLabel("Лесная тишина").uncheck();
  await button(page, "Сохранить").click();
  await expect(page.getByRole("heading", { name: "Семейная поездка" })).toBeVisible();
  await button(page, "Поделиться подборкой").click();
  expect(new URL(await page.getByLabel("Ссылка на подборку").inputValue()).hash).toBe("#shared/pine");
  await page.keyboard.press("Escape");
  await button(page, "Изменить").click();
  await button(page, "Удалить подборку").click();
  await button(page, "Удалить").click();
  await expect(page.locator(".cabin-card")).toHaveCount(2);
  await expect(page.getByText("Семейная поездка")).toHaveCount(0);
});
