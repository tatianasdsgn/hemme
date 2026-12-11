import { expect, test } from "@playwright/test";

test("администратор получает выбранные гостем сведения на момент отправки", async ({
  page,
}) => {
  await page.goto("/#personal");
  await page.getByLabel("Имя", { exact: true }).fill("Ирина");
  await page.getByLabel("Телефон", { exact: true }).fill("00000000000");
  await page
    .getByLabel("Пожелания к завтраку", { exact: true })
    .fill("Овсяное молоко");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Профиль", exact: true }),
  ).toBeVisible();
  await page.goto("/#request/pine");
  await page
    .getByRole("button", { name: "Добавить данные из профиля" })
    .click();
  await expect(
    page.getByRole("dialog").getByText("Ирина", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("dialog").getByText("00000000000")).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Добавить данные к заявке" }).click();
  await page.getByRole("button", { name: "Отправить заявку" }).click();
  await expect(page.getByText("Ожидает подтверждения")).toBeVisible();
  await page.goto("/#personal");
  await page
    .getByLabel("Пожелания к завтраку", { exact: true })
    .fill("Чёрный чай");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Профиль", exact: true }),
  ).toBeVisible();
  await page.goto("/#admin");
  await expect(page.getByText("Овсяное молоко", { exact: true })).toBeVisible();
  await expect(page.getByText("Чёрный чай", { exact: true })).toHaveCount(0);
  await expect(page.getByText("00000000000")).toHaveCount(0);
});
