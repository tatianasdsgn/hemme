import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

const table = readFileSync("README.md", "utf8").split("## Проверяемые состояния КТ-2")[1].split("\n## ")[0];
const links = [...table.matchAll(/\]\(https:\/\/hemme-seven\.vercel\.app(\/\?state=\w+#[^)]*)\)/g)]
  .map((match) => match[1]);

const selectors: Record<string, string> = {
  home: ".catalog .cabin-card",
  "home/pine": ".detail .booking-bar",
  "request/pine": ".state-view [role=status] h3",
  "request/pine/form": ".form-panel",
  bookings: ".booking-list .booking-block",
  admin: ".admin-layout .booking-block",
};

for (const width of [375, 768, 1440]) {
  test("Ссылки из README и размеры экранов КТ-2 · " + width, async ({ page }) => {
    test.setTimeout(90000);
    expect(new Set(links).size).toBe(19);
    await page.setViewportSize({ width, height: 852 });
    for (const link of links) {
      const [query, hash] = link.split("#");
      const state = query.split("=")[1];
      if (width !== 375 && hash !== "home" && state !== "success") continue;
      await test.step(link, async () => {
        await page.goto(link);
        const selector = state === "loading" ? ".state-view .skeleton"
          : state === "error" ? ".state-view [role=alert] button"
          : state === "empty" ? (hash === "bookings" ? ".empty-action a" : ".state-view .panel a")
          : selectors[hash];
        await expect(page.locator(selector).first()).toBeVisible();
        if (state === "success" && hash === "home")
          await expect(page.locator(".favorite[aria-pressed=true]")).toHaveCount(2);
        await page.evaluate(() => document.fonts.ready);
        const overflow = await page.evaluate(() => {
          const blocks = document.querySelectorAll<HTMLElement>(
            "main,.inner,.panel,.booking-block,.card-grid,.cabin-card,.month-calendar,.field span,.amenities > div,h1,h2,h3,p,button,a",
          );
          return [...blocks].filter((e) => {
            const rect = e.getBoundingClientRect();
            return e.clientWidth && (rect.left < -1 || rect.right > innerWidth + 1 ||
              (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).textOverflow !== "ellipsis"));
          }).map((e) => e.className || e.tagName);
        });
        expect(overflow).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      });
    }
  });
}

test("Пример из формы не меняет настоящие записи, обе роли видят решение", async ({ page }) => {
  await page.goto("/?state=success#request/pine/form");
  const saved = await page.evaluate(() => {
    localStorage.setItem("hemme:favorites:v1", '["rock"]');
    localStorage.setItem("hemme:bookings:v1", '[]');
    return JSON.stringify(localStorage);
  });
  await page.getByLabel("Комментарий к заявке").fill("Нужна детская кроватка");
  await page.getByRole("button", { name: "Отправить пример заявки" }).click();
  await page.locator(".state-view").getByText("Мои бронирования").click();
  await expect(page.locator(".booking-block")).toContainText("Нужна детская кроватка");
  await page.getByText("Как видит администратор").click();
  await expect(page.locator(".booking-block")).toContainText("Даты свободны");
  await page.getByRole("button", { name: "Подтвердить", exact: true }).click();
  await expect(page.locator(".inline-calendar .booked-night")).toHaveCount(2);
  await page.getByText("Как видит гость").click();
  await expect(page.locator(".booking-block .status")).toHaveText("Подтверждена");
  await page.reload();
  await expect(page.locator(".booking-block .status")).toHaveText("Ожидает подтверждения");
  await page.getByText("Как видит администратор").click();
  await page.getByRole("button", { name: "Отклонить" }).click();
  await expect(page.locator(".inline-calendar .booked-night")).toHaveCount(0);
  await page.getByText("Как видит гость").click();
  await expect(page.locator(".booking-block .status")).toHaveText("Отклонена");
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(saved);
  await page.goto("/#bookings");
  await expect(page.locator(".empty-art")).toBeVisible();
});

test("При ошибке повтор открывает нужный пример, пустой список предлагает действие", async ({ page }) => {
  for (const route of ["home", "home/pine", "bookings", "admin", "request/pine"]) {
    await page.goto("/?state=error#" + route);
    await page.getByRole("button", { name: "Повторить" }).click();
    const target = route === "request/pine" ? "request/pine/form" : route;
    await expect(page.locator(selectors[target]).first()).toBeVisible();
    if (route === "request/pine") continue;
    await page.goto("/?state=empty#" + route);
    await page.locator(".empty-action a, .state-view .panel a").click();
    await expect(page.locator(selectors[route === "admin" ? "admin" : "home"]).first()).toBeVisible();
  }
});
