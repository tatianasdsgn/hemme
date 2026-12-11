import { test, expect } from "@playwright/test";

for (const route of ["home/removed", "request/removed", "request"]) {
  test(`недоступный домик по ссылке #${route} не заменяется другим`, async ({
    page,
  }) => {
    await page.goto("/#" + route);
    await expect(
      page.getByRole("heading", { name: "Домик не найден" }),
    ).toBeVisible({ timeout: 3000 });
    await expect(
      page.getByRole("button", { name: "Отправить заявку" }),
    ).toHaveCount(0);
    await page.getByRole("link", { name: "Вернуться в каталог" }).click();
    await expect(
      page.getByRole("heading", { name: "Где остановиться" }),
    ).toBeVisible();
  });
}
