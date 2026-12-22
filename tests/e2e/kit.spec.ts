import { expect, test } from "@playwright/test";

test("пустые экраны используют иллюстрацию из UI kit и ведут к поиску и истории", async ({
  page,
}) => {
  await page.goto("/#favorites");
  await expect(
    page.getByRole("heading", { name: "Пока тут ничего не сохранено" }),
  ).toBeVisible();
  await expect(page.locator(".empty-art")).toHaveAttribute(
    "src",
    "/hemme/favorites-empty.png",
  );
  await page.getByRole("link", { name: "Выбрать", exact: true }).click();
  await page
    .getByRole("button", { name: "В избранное: Сосновый берег" })
    .click();
  await page.getByRole("link", { name: "Избранное", exact: true }).click();
  await page
    .getByRole("button", { name: "Убрать из избранного: Сосновый берег" })
    .click();
  await expect(page.locator(".empty-art")).toBeVisible();
  await page.getByRole("link", { name: "Мои бронирования" }).click();
  await expect(
    page.getByRole("heading", { name: "Пока нет бронирований" }),
  ).toBeVisible();
  await page.getByRole("link", { name: /История поездок/ }).click();
  await expect(
    page.getByRole("heading", { name: "История поездок", exact: true }),
  ).toBeVisible();
});

test("шесть групп фильтров, сочетание, отмена черновика и сброс", async ({
  page,
}) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto("/");
  const open = () => page.getByRole("button", { name: /^Фильтры/ }).click();
  await open();
  const panel = page.getByRole("dialog", { name: "Фильтры" });
  await expect(panel.getByRole("group")).toHaveCount(6);
  await panel.getByRole("button", { name: "До 9 000 ₽", exact: true }).click();
  await panel.getByRole("button", { name: "Баня", exact: true }).click();
  await panel.getByRole("button", { name: "Показать варианты" }).click();
  await expect(page.locator(".cabin-card")).toHaveCount(1);
  await expect(
    page.getByRole("link", { name: /Открыть домик «Лесная тишина»/ }),
  ).toBeVisible();
  await open();
  await panel.getByRole("button", { name: "Сапы", exact: true }).click();
  await panel.getByRole("button", { name: "Закрыть" }).click();
  await open();
  await expect(
    panel.getByRole("button", { name: "Баня", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await panel.getByRole("button", { name: "Сбросить" }).click();
  await expect(page.locator(".cabin-card")).toHaveCount(3);
});

test("варианты выдачи из UI kit и три направления", async ({ page }) => {
  const cases: [string, string[]][] = [
    ["До 8 000 ₽", ["forest"]],
    ["До 9 000 ₽", ["forest", "pine"]],
    ["Дом", ["pine", "forest"]],
    ["А-фрейм", ["rock"]],
    ["От 4,5", ["pine", "forest", "rock"]],
    ["От 4,8", ["rock"]],
    ["Кухня", ["pine", "forest"]],
    ["Баня", ["forest"]],
    ["Wi-Fi", ["pine", "forest"]],
    ["Сапы", ["rock"]],
    ["С питомцем", ["pine", "forest"]],
    ["Самозаезд", ["pine", "rock"]],
    ["По цене", ["forest", "pine", "rock"]],
  ];
  await page.goto("/");
  const cards = page.locator(".cabin-card .card-link");
  for (const [label, ids] of cases) {
    await page.getByRole("button", { name: /^Фильтры/ }).click();
    const panel = page.getByRole("dialog", { name: "Фильтры" });
    await panel.getByRole("button", { name: label, exact: true }).click();
    await panel.getByRole("button", { name: "Показать варианты" }).click();
    await expect(cards).toHaveCount(ids.length);
    for (const [i, id] of ids.entries())
      await expect(cards.nth(i)).toHaveAttribute("href", "#home/" + id);
    await page.getByRole("button", { name: /^Фильтры/ }).click();
    await panel.getByRole("button", { name: "Сбросить" }).click();
  }
  for (const [area, id] of [
    ["Приозерский район", "pine"],
    ["Выборгский район", "forest"],
    ["Карельский перешеек", "rock"],
  ]) {
    await page.getByLabel("Расположение или домик").click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: new RegExp(area) })
      .click();
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toHaveAttribute("href", "#home/" + id);
  }
});
test("личная и общая подборка для каждого состава, возврат к списку", async ({
  page,
}) => {
  const cabins = ["pine", "forest", "rock"];
  // Дожидаемся запуска приложения перед событиями storage и hashchange.
  await page.goto("/#favorites");
  await expect(page.locator(".empty-art")).toBeVisible();
  for (let mask = 0; mask < 8; mask++) {
    const ids = cabins.filter((_, i) => !!(mask & (1 << i)));
    await page.evaluate((ids) => {
      localStorage.setItem("hemme:favorites:v1", JSON.stringify(ids));
      window.dispatchEvent(new Event("storage"));
      location.hash = "favorites";
    }, ids);
    const links = page.locator(".cabin-card .card-link");
    await expect(links).toHaveCount(ids.length);
    if (!ids.length) {
      await expect(page.locator(".empty-art")).toBeVisible();
      continue;
    }
    await links.first().click();
    await page.getByRole("link", { name: "Назад к подборке" }).click();
    await expect(links).toHaveCount(ids.length);
    await page.getByRole("button", { name: "Поделиться подборкой" }).click();
    const url = await page.getByLabel("Ссылка на подборку").inputValue();
    await page.goto(url);
    await expect(
      page.getByRole("heading", { name: "Места для отдыха" }),
    ).toBeVisible();
    await expect(links).toHaveCount(ids.length);
    await expect(page.locator(".favorite")).toHaveCount(0);
  }
});
test("пять оценок меняют рейтинг домика и открываются из профиля", async ({
  page,
}) => {
  const expected = ["3,3", "3,7", "4", "4,3", "4,7"];
  await page.goto("/#bookings");
  await expect(page.locator(".empty-art")).toBeVisible();
  await page.evaluate(() => {
    sessionStorage.setItem(
      "hemme:bookings:v1",
      JSON.stringify([
        {
          id: "rated",
          cabin: "pine",
          status: "approved",
          start: "2026-12-12",
          end: "2026-12-14",
          adults: 2,
          children: 0,
          comment: "",
        },
      ]),
    );
    window.dispatchEvent(new Event("storage"));
  });
  for (const [i, score] of expected.entries()) {
    await page.evaluate(() => {
      sessionStorage.setItem(
        "hemme:stay:v1:rated",
        JSON.stringify({
          stage: "finished",
          rating: null,
          review: "",
          departure_note: "",
        }),
      );
      location.hash = "trip/rated/review";
    });
    await page
      .getByRole("button", { name: i + 1 + " из 5", exact: true })
      .click();
    const review = "Отзыв гостя, оценка " + (i + 1);
    await page.getByLabel("Ваш отзыв").fill(review);
    await page.getByRole("button", { name: "Опубликовать отзыв" }).click();
    await page.getByRole("link", { name: "Мои отзывы", exact: true }).click();
    await page.getByRole("link").filter({ hasText: review }).click();
    await expect(
      page.getByLabel("Оценка " + score, { exact: true }),
    ).toBeVisible();
    await expect(page.getByText(review, { exact: true })).toBeVisible();
  }
});

test("сердце и возврат у всех трёх карточек для каждого состава избранного", async ({
  page,
}) => {
  const ids = ["pine", "forest", "rock"];
  // Дожидаемся запуска приложения перед событиями storage и hashchange.
  await page.goto("/#favorites");
  await expect(page.locator(".empty-art")).toBeVisible();
  for (let mask = 0; mask < 8; mask++) {
    const saved = ids.filter((_, i) => !!(mask & (1 << i)));
    await page.evaluate((saved) => {
      localStorage.setItem("hemme:favorites:v1", JSON.stringify(saved));
      window.dispatchEvent(new Event("storage"));
    }, saved);
    for (const id of ids)
      for (const origin of ["home", "favorites"]) {
        await page.evaluate(
          ([id, origin]) => {
            location.hash =
              "home/" + id + (origin === "favorites" ? "/favorites" : "");
          },
          [id, origin],
        );
        const heart = page.locator(".gallery-tools button[aria-pressed]");
        await expect(heart).toHaveAttribute(
          "aria-pressed",
          String(saved.includes(id)),
        );
        await expect(page.locator(".gallery-tools a")).toHaveAttribute(
          "href",
          "#" + origin,
        );
      }
  }
});
test("панель закрывается с клавиатуры и помещается на коротком экране", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  const button = page.getByRole("button", { name: "Фильтры", exact: true });
  await button.click();
  const panel = page.getByRole("dialog", { name: "Фильтры" });
  await panel.getByRole("button", { name: "По цене", exact: true }).click();
  const box = await panel.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThanOrEqual(568);
  await expect(
    panel.getByRole("button", { name: "Показать варианты" }),
  ).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(button).toBeFocused();
});
test("предпросмотр хозяина сохраняет черновик личных пожеланий", async ({
  page,
}) => {
  await page.goto("/#personal");
  await page.getByLabel("Пожелания к завтраку").fill("Овсяное молоко");
  await page.getByRole("link", { name: "Что увидит хозяин" }).click();
  await expect(page.getByText(/Овсяное молоко/)).toBeVisible();
  await page.getByRole("link", { name: "Закрыть", exact: true }).click();
  await expect(page.getByLabel("Пожелания к завтраку")).toHaveValue(
    "Овсяное молоко",
  );
});
