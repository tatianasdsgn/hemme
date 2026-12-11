import { test, expect } from "@playwright/test";

test("путь гостя от подтверждения до опубликованного отзыва и истории", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.setItem(
      "hemme:bookings:v1",
      JSON.stringify([
        {
          id: "trip-demo",
          cabin: "pine",
          start: "2026-12-12",
          end: "2026-12-14",
          adults: 2,
          children: 0,
          comment: "",
          status: "approved",
        },
      ]),
    );
  });
  await page.reload();
  await page.getByRole("link", { name: "Мои бронирования" }).click();
  await page.getByRole("link", { name: "Открыть поездку" }).click();
  await page
    .getByRole("link", { name: "Как добраться", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "Приозерский район" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Увеличить: Поворот с шоссе" }).click();
  await expect(page.getByAltText("Фото-ориентир крупным планом")).toBeVisible();
  await page.goto("/#trip/trip-demo/overview");
  await page.getByRole("button", { name: "Начать заселение" }).click();
  for (const name of [
    "Ключница найдена",
    "Ключ получен",
    "Дверь открыта",
    "Я заселился",
  ])
    await page.getByRole("button", { name, exact: true }).click();
  await page.getByRole("link", { name: "Чат с хозяином", exact: true }).click();
  await page
    .getByLabel("Сообщение", { exact: true })
    .fill("Спасибо, мы на месте");
  await page.getByRole("button", { name: "Отправить", exact: true }).click();
  await expect(page.getByText("Спасибо, мы на месте")).toBeVisible();
  await page.getByLabel("Назад", { exact: true }).click();
  await page.getByRole("button", { name: "Перейти к выезду" }).click();
  await page.getByRole("button", { name: "Подтвердить выезд" }).click();
  await page.getByRole("link", { name: "Оставить отзыв" }).click();
  await page.getByRole("button", { name: "4 из 5" }).click();
  await page.getByLabel("Ваш отзыв").fill("Тихо у озера.");
  await page.getByRole("button", { name: "Опубликовать отзыв" }).click();
  await expect(page.getByText("★ 4 / 5 · Тихо у озера.")).toBeVisible();
  await page.getByRole("link", { name: "Профиль", exact: true }).click();
  await expect(page.getByText("Тихо у озера.", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: /История поездок/ }).click();
  await expect(
    page.getByRole("heading", { name: "История поездок", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Сосновый берег", exact: true }),
  ).toBeVisible();
});

test("общая подборка открывается в другом контексте без аккаунта", async ({
  page,
  browser,
}) => {
  await page.goto("/#favorites");
  await page.getByRole("button", { name: "Поделиться подборкой" }).click();
  const url = await page.getByLabel("Ссылка на подборку").inputValue();
  const viewer = await browser.newContext();
  const shared = await viewer.newPage();
  await shared.goto(url);
  await expect(
    shared.getByRole("heading", { name: "Подборка по ссылке" }),
  ).toBeVisible();
  await expect(shared.locator(".cabin-card")).toHaveCount(2);
  await viewer.close();
});

test("ожидающую заявку можно изменить и отменить", async ({ page }) => {
  await page.goto("/#request/pine");
  await page.getByRole("button", { name: "Отправить заявку" }).click();
  await page.getByRole("button", { name: "Изменить", exact: true }).click();
  await page.getByLabel("Комментарий к заявке").fill("Другое время приезда");
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(
    page.getByText("Другое время приезда", { exact: true }),
  ).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Отменить заявку" }).click();
  await expect(
    page.getByRole("heading", { name: "Заявок пока нет" }),
  ).toBeVisible();
});

test("из галереи выбранного домика можно вернуться в свою подборку", async ({
  page,
}) => {
  await page.goto("/#favorites");
  await page
    .getByRole("link", { name: "Открыть домик «Сосновый берег»" })
    .click();
  await page.getByRole("button", { name: "Все фото", exact: true }).click();
  await page.getByRole("button", { name: "Увеличить фото 2" }).click();
  await expect(page.getByRole("dialog").getByText("2 / 3")).toBeVisible();
  await page.getByRole("button", { name: "Далее", exact: true }).click();
  await expect(page.getByRole("dialog").getByText("3 / 3")).toBeVisible();
  await page.getByRole("button", { name: "Закрыть", exact: true }).click();
  await page.getByRole("link", { name: "Назад к подборке" }).click();
  await expect(
    page.getByRole("heading", { name: "Избранное", exact: true }),
  ).toBeVisible();
});
