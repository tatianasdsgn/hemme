import { test, expect } from "@playwright/test";
import { cabins } from "../../lib/hemme";

test("гость отправляет заявку, администратор подтверждает её, даты становятся занятыми", async ({
  page,
}) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.clock.setFixedTime(new Date("2027-02-11T12:00:00Z"));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Где остановиться" }),
  ).toBeVisible();
  const cabin = cabins[0].name;
  await page
    .getByRole("link", { name: "Открыть домик «" + cabin + "»" })
    .click();
  await page.getByRole("link", { name: "Забронировать" }).click();
  await expect(page.getByRole("button", { name: /^Заезд и выезд/ })).toContainText(
    "12–14 февраля",
  );
  await page.getByLabel("Комментарий к заявке").fill("Приедем вечером");
  await page.getByRole("button", { name: "Отправить заявку" }).click();
  await expect(page.getByText("Ожидает подтверждения")).toBeVisible();
  await page.reload();
  const request = page.getByRole("article").filter({ hasText: "Приедем вечером" });
  await expect(request.getByRole("heading", { name: cabin })).toBeVisible();
  await expect(request).toContainText("12–14 февраля");
  await expect(request).toContainText("Ожидает подтверждения");
  await page.getByRole("link", { name: "Профиль" }).click();
  await page.getByRole("link", { name: "Открыть админку" }).click();
  await page.getByLabel("Объект администратора").selectOption("forest");
  await expect(page.getByText("Заявок пока нет")).toBeVisible();
  await page.getByLabel("Объект администратора").selectOption("pine");
  await expect(request).toContainText("12–14 февраля");
  await expect(request).toContainText("Даты свободны");
  await request.getByRole("button", { name: "Подтвердить", exact: true }).click();
  await page.getByRole("link", { name: "Мои бронирования" }).click();
  await expect(
    page.getByText("Поездка подтверждена", { exact: true }),
  ).toBeVisible();
  await page.goto("/#request/pine");
  await expect(page.getByText("Этот домик уже занят. Выберите другие даты.")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Отправить заявку" }),
  ).toBeDisabled();
});

test("поиск, избранное и отказ работают в мобильном интерфейсе", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Расположение или домик").fill("скалах");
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
  await page.goto("/#request/rock");
  await expect(page.getByRole("button", { name: "Отправить заявку" })).toBeEnabled();
});

test("большая группа сохраняется из поиска в заявку и кабинет администратора", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.getByRole("button", { name: "2 гостя, 1 ребёнок" }).click();
  const dialog = page.getByRole("dialog", { name: "Гости" });
  const adults = dialog.getByRole("spinbutton", { name: "Взрослые" });
  const children = dialog.getByRole("spinbutton", { name: "Дети" });
  const done = dialog.getByRole("button", { name: "Готово" });
  await dialog.getByRole("button", { name: "Ещё: взрослые" }).click();
  await adults.fill("8");
  await dialog.getByRole("button", { name: "Ещё: дети" }).click();
  await children.fill("5");
  await done.click();
  await expect(
    page.getByRole("button", { name: "8 гостей, 5 детей" }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Открыть домик «Сосновый берег»" })
    .click();
  await page.getByRole("link", { name: "Забронировать" }).click();
  const guests = page.getByRole("button", { name: /Гости 8 гостей, 5 детей/ });
  await guests.click();
  await expect(adults).toHaveValue("8");
  await expect(children).toHaveValue("5");
  await adults.fill("0");
  await done.click();
  await expect(dialog).toBeVisible();
  await adults.fill("12");
  await children.fill("-1");
  await done.click();
  await expect(dialog).toBeVisible();
  await children.fill("2.5");
  await done.click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(guests).toBeVisible();
  await guests.click();
  await adults.fill("12");
  await children.fill("7");
  await done.click();
  await page.getByRole("button", { name: "Отправить заявку" }).click();
  await expect(
    page.getByText("Ожидает подтверждения", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/12 гостей, 7 детей/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/12 гостей, 7 детей/)).toBeVisible();
  await page.goto("/#admin");
  await expect(page.getByText(/12 гостей, 7 детей/)).toBeVisible();
});
