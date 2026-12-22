import { test, expect } from "@playwright/test";

test("путь гостя от подтверждения до опубликованного отзыва и истории", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => {
    sessionStorage.setItem(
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
  await expect(
    page.getByText("Поездка подтверждена", { exact: true }),
  ).toBeVisible();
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
    "Показать код",
    "Ключ у меня",
    "Дверь открыта",
    "Я заселился",
  ])
    await page.getByRole("button", { name, exact: true }).click();
  await page.getByRole("link", { name: "К поездке", exact: true }).click();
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
  await expect(page.getByText("Отзыв опубликован")).toBeVisible();
  await page.getByRole("link", { name: "Мои отзывы", exact: true }).click();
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
  browserName,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "hemme:favorites:v1",
      JSON.stringify(["pine", "forest"]),
    ),
  );
  await page.goto("/#favorites");
  await page.getByRole("button", { name: "Поделиться подборкой" }).click();
  const url = await page.getByLabel("Ссылка на подборку").inputValue();
  if (browserName === "chromium") {
    await page.context().grantPermissions(["clipboard-write", "clipboard-read"], {
      origin: new URL(url).origin,
    });
  }
  await page.getByRole("button", { name: "Скопировать ссылку" }).click();
  await expect(
    page.getByRole("dialog", { name: "Ссылка скопирована" }),
  ).toBeVisible();
  if (browserName === "webkit") {
    // WebKit не поддерживает разрешение clipboard-read в Playwright.
    await page.evaluate(() => {
      const field = document.createElement("textarea");
      document.querySelector("dialog[open]")!.append(field);
      field.focus();
    });
    await page.keyboard.press(process.platform === "darwin" ? "Meta+v" : "Control+v");
    await expect(page.locator("dialog[open] textarea")).toHaveValue(url);
  } else {
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(url);
  }
  await page.getByRole("button", { name: "Готово", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const viewer = await browser.newContext();
  const shared = await viewer.newPage();
  await shared.goto(url);
  await expect(
    shared.getByRole("heading", { name: "Места для отдыха" }),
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
    page.getByRole("heading", { name: "Пока нет бронирований" }),
  ).toBeVisible();
});

test("из галереи выбранного домика можно вернуться в свою подборку", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "hemme:favorites:v1",
      JSON.stringify(["pine", "forest"]),
    ),
  );
  await page.goto("/#favorites");
  await page
    .getByRole("link", { name: "Открыть домик «Сосновый берег»" })
    .click();
  await page.getByRole("button", { name: "Все фото", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Все фото" })
    .getByRole("button", { name: "Фото 2", exact: true })
    .click();
  await expect(page.getByRole("dialog").getByText("2 / 3")).toBeVisible();
  await page
    .getByRole("button", { name: "Следующее фото", exact: true })
    .click();
  await expect(page.getByRole("dialog").getByText("3 / 3")).toBeVisible();
  await page.getByRole("button", { name: "Закрыть", exact: true }).click();
  await page.getByRole("link", { name: "Назад к подборке" }).click();
  await expect(
    page.getByRole("heading", { name: "Избранное", exact: true }),
  ).toBeVisible();
});
