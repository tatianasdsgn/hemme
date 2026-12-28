import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const url = "https://hemme-seven.vercel.app/";
const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
});
try {
  const page = await browser.newPage({ viewport: { width: 393, height: 852 } });
  page.setDefaultTimeout(20000);
  const [home, calendar] = await Promise.all([
    page.goto(url, { waitUntil: "domcontentloaded" }),
    page.waitForResponse((response) => {
      const endpoint = new URL(response.url());
      return (
        endpoint.pathname === "/api/data" && response.request().postDataJSON()?.action === "snapshot" &&
        response.request().method() === "POST"
      );
    }),
  ]);
  assert.equal(home?.status(), 200);
  assert.equal(calendar.status(), 200);
  const publicData = await calendar.json();
  assert.ok(Array.isArray(publicData.dates));
  assert.equal(publicData.account, null);
  assert.deepEqual(publicData.records, []);
  assert.match(home.headers()["content-security-policy"], /frame-ancestors 'none'/);
  assert.equal(home.headers()["x-content-type-options"], "nosniff");
  assert.equal(home.headers()["x-frame-options"], "DENY");
  await page.getByRole("heading", { name: "Где остановиться" }).waitFor();
  console.log("Public catalog and Supabase calendar returned 200.");

  await page.getByRole("link", { name: "Профиль", exact: true }).click();
  await page.getByRole("heading", { name: "Вход в Hemme" }).waitFor();
  await page.getByRole("button", { name: /^(Войти|Получить код)$/ }).waitFor();
  console.log("Sign-in form visible without an existing browser session.");

  await page.goto(url + "#bookings");
  const login = page.locator(".empty-action button");
  await login.waitFor();
  for (const [width, height] of [[320,568], [360,600], [393,852], [667,375]]) {
    await page.setViewportSize({ width, height });
    assert.ok(await login.evaluate(el => {
      const b = el.getBoundingClientRect();
      const menu = document.querySelector("nav").getBoundingClientRect();
      return b.top >= 0 && b.bottom < menu.top &&
        el.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2));
    }), "Sign-in button must be above the menu at " + width);
    await login.click();
    const dialog = page.getByRole("dialog", { name: "Вход в Hemme" });
    await dialog.waitFor();
    await dialog.getByRole("button", { name: "Закрыть" }).click();
    await dialog.waitFor({ state: "hidden" });
  }
  console.log("Booking sign-in reachable on four small viewports.");

  const invalid = await page.request.post(url + "api/recommendations", {
    headers: { "Content-Type": "application/json", Origin: new URL(url).origin },
    // A string would be JSON-quoted by Playwright. Send one raw byte.
    data: Buffer.from("{"),
  });
  assert.equal(invalid.status(), 400);
  assert.equal((await invalid.json()).message, "Опиши поездку.");
  console.log("Invalid JSON returned 400 as expected.");
} finally {
  await browser.close();
}
