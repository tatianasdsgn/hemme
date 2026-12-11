import { test, expect } from "@playwright/test";

test("календарь блокирует занятые ночи и разрешает выезд в день следующего заезда", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2027-02-01T12:00:00Z"));
  await page.addInitScript(() => {
    localStorage.setItem(
      "hemme:bookings:v1",
      JSON.stringify([
        {
          id: "calendar-demo",
          cabin: "pine",
          start: "2027-02-12",
          end: "2027-02-14",
          adults: 2,
          children: 0,
          comment: "",
          status: "approved",
        },
      ]),
    );
  });
  await page.goto("/#request/pine");
  await page.getByRole("button", { name: "Календарь домика" }).click();
  const day = (n: number) =>
    page.getByRole("button", { name: new RegExp("^" + n + " февраля 2027") });
  await expect(day(12)).toBeDisabled();
  await expect(day(14)).toBeEnabled();
  await day(11).click();
  await expect(day(12)).toBeEnabled();
  await expect(day(13)).toBeDisabled();
  await day(12).click();
  await page.getByRole("button", { name: "Применить", exact: true }).click();
  await expect(page.getByLabel("Заезд", { exact: true })).toHaveValue(
    "2027-02-11",
  );
  await expect(page.getByLabel("Выезд", { exact: true })).toHaveValue(
    "2027-02-12",
  );
  await expect(
    page.getByRole("button", { name: "Отправить заявку" }),
  ).toBeEnabled();
  await page.goto("/#admin");
  await page.getByRole("button", { name: "Календарь домика" }).click();
  await expect(page.getByLabel(/^12 февраля 2027.*ночь занята/)).toBeVisible();
  await expect(
    page.getByLabel(/^14 февраля 2027.*ночь свободна/),
  ).toBeVisible();
});
