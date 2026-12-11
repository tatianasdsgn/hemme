import { test, expect } from "@playwright/test";
import { cabins } from "../../lib/hemme";

test("гость отправляет заявку, администратор подтверждает её, даты становятся занятыми", async ({
  page,
}) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Где остановиться" }),
  ).toBeVisible();
  const cabin = cabins[0].name;
  await page
    .getByRole("link", { name: "Открыть домик «" + cabin + "»" })
    .click();
  await page.getByRole("link", { name: "Забронировать" }).click();
  await page.getByLabel("Комментарий к заявке").fill("Приедем вечером");
  await page.getByRole("button", { name: "Отправить заявку" }).click();
  await expect(page.getByText("Ожидает подтверждения")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Приедем вечером")).toBeVisible();
  await page.getByRole("link", { name: "Профиль" }).click();
  await page.getByRole("link", { name: "Открыть админку" }).click();
  await page.getByLabel("Объект администратора").selectOption("forest");
  await expect(page.getByText("Заявок пока нет")).toBeVisible();
  await page.getByLabel("Объект администратора").selectOption("pine");
  await page.getByRole("button", { name: "Подтвердить", exact: true }).click();
  await page.getByRole("link", { name: "Мои бронирования" }).click();
  await expect(page.getByText("Подтверждена", { exact: true })).toBeVisible();
  await page.goto("/#request/pine");
  await expect(
    page.getByRole("button", { name: "Отправить заявку" }),
  ).toBeDisabled();
});

test("поиск, избранное и отказ работают в мобильном интерфейсе", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("textbox", { name: "Расположение или домик" })
    .fill("скалах");
  await page.getByRole("button", { name: "Найти", exact: true }).click();
  await expect(page.locator(".cabin-card")).toHaveCount(1);
  await page.getByRole("button", { name: "В избранное: На скалах" }).click();
  await page.getByRole("link", { name: "Избранное", exact: true }).click();
  await page.getByRole("link", { name: "Открыть домик «На скалах»" }).click();
  await page.getByRole("link", { name: "Забронировать" }).click();
  await page.getByRole("button", { name: "Отправить заявку" }).click();
  await expect(page.getByText("Ожидает подтверждения")).toBeVisible();
  await page.getByRole("link", { name: "Профиль" }).click();
  await page.getByRole("link", { name: "Открыть админку" }).click();
  await page.getByLabel("Объект администратора").selectOption("rock");
  await page.getByRole("button", { name: "Отклонить" }).click();
  await page.goto("/#bookings");
  await expect(page.getByText("Отклонена", { exact: true })).toBeVisible();
});
