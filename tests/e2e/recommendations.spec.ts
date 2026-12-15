import { test, expect } from "@playwright/test";

test("состояния подбора открываются по ссылке и не расходуют запросы", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  let calls = 0;
  await page.route("**/api/recommendations", (route) => {
    calls++;
    return route.abort();
  });
  for (const [state, text] of [
    ["loading", "Подбираем…"],
    ["error", "Подбор временно недоступен."],
    ["timeout", "Подбор занял слишком много времени."],
  ]) {
    await page.goto("/?llm=" + state);
    const panel = page.locator(".assistant-disclosure");
    await expect(panel.getByText(text, { exact: false })).toBeVisible();
    await expect(panel.getByRole("button")).toBeDisabled();
    await expect(panel.getByRole("link", { name: "Открыть подбор" })).toBeInViewport();
  }
  expect(calls).toBe(0);
});

test("пустой ввод, повтор после ошибки и переход из ответа в домик", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 730 });
  let calls = 0;
  await page.route("**/api/recommendations", (route) => {
    calls++;
    expect(route.request().postDataJSON()).toEqual({ query: "Хочу баню" });
    return calls === 1
      ? route.fulfill({ status: 504, json: { message: "Попробуйте ещё раз." } })
      : route.fulfill({ json: { answer: "Здесь есть баня на дровах (id=forest).", cabins: ["forest"] } });
  });
  await page.goto("/?llm=open");
  const panel = page.locator(".assistant-disclosure");
  const submit = panel.getByRole("button", { name: "Подобрать с ИИ" });
  await submit.click();
  await expect(panel.getByRole("status")).toContainText("Опишите");
  expect(calls).toBe(0);
  await panel.getByRole("textbox").fill("Хочу баню");
  await submit.click();
  await expect(panel.getByRole("status")).toContainText("Попробуйте ещё раз");
  await submit.click();
  await expect(panel.getByText("Здесь есть баня на дровах.", { exact: true })).toBeVisible();
  await expect(panel).not.toContainText("id=forest");
  const link = panel.getByRole("link", { name: /Лесная тишина/ });
  await expect.poll(async () => {
    const rect = await link.boundingBox();
    const nav = await page.locator("nav").boundingBox();
    return !!rect && !!nav && rect.y + rect.height <= nav.y;
  }).toBe(true);
  await link.click();
  await expect(page).toHaveURL(/#home\/forest$/);
  expect(calls).toBe(2);
});
