import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
const origin = process.env.HEMME_PREVIEW_URL || "http://127.0.0.1:3100";
const output = process.env.HEMME_SCREEN_DIR || "docs/screens";
const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
});
async function capture(page, width, name) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      [...document.images].map((img) => img.decode().catch(() => {})),
    );
  });
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    width,
  );
  assert.equal(
    await page.evaluate(
      () => [...document.images].filter((img) => !img.naturalWidth).length,
    ),
    0,
  );
  // Проверяем сами блоки, даже если overflow-x у родителя скрывает ошибку.
  const problems = await page.evaluate(() => {
    const blocks = document.querySelectorAll(
      "main, .inner, .panel, .search-form, .card-grid, .cabin-card, .detail, .booking-block, .kit-dialog[open]",
    );
    return [...blocks].filter((el) => {
      const box = el.getBoundingClientRect();
      return box.left < -1 || box.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1;
    }).map((el) => el.className);
  });
  assert.deepEqual(problems, [], name + " " + width + " — блок выходит за границы");
  await page.screenshot({
    animations: "disabled",
    path: output + "/" + name + "-" + width + ".png",
  });
}

try {
  const page = await browser.newPage();
  await mkdir(output, { recursive: true });
  page.setDefaultTimeout(12000);
  const screens = [
    ["home", "home", ".catalog"],
    ["cabin", "home/pine", ".detail"],
    ["request", "request/pine", ".form-panel"],
    ["bookings", "bookings", ".booking-block"],
    ["admin", "admin", ".booking-block"],
  ];
  for (const width of [375, 768, 1440]) {
    await page.setViewportSize({ width, height: 852 });
    for (const [name, hash, selector] of screens) {
      const states =
        width === 375 || name === "home"
          ? name === "request"
            ? ["form", "success", "error"]
            : ["success", "loading", "empty", "error"]
          : name === "request" ? ["form", "success"] : ["success"];
      for (const state of states) {
        const param = state === "form" ? "success" : state;
        const route = state === "form" ? hash + "/form" : hash;
        await page.goto(origin + "/?state=" + param + "#" + route);
        const target = state === "loading" ? ".state-view .skeleton"
          : state === "error" ? ".state-view [role=alert]"
          : state === "empty" ? (name === "bookings" ? ".empty-art" : ".state-view .panel a")
          : name === "request" && state === "success" ? ".state-view [role=status] h3"
          : selector;
        await page.locator(target).first().waitFor();
        if (name === "home" && state === "success")
          await page.locator('.favorite[aria-pressed="true"]').first().waitFor();
        await capture(page, width, name + "-" + state);
        if (name === "home" && state === "success") {
          await page.emulateMedia({ reducedMotion: "reduce" });
          await page.locator(".catalog").evaluate((el) => el.scrollIntoView());
          const bar = page.getByRole("group", { name: "Быстрый поиск" });
          await bar.waitFor();
          await capture(page, width, "home-compact");
          await bar.getByRole("button", { name: "Расположение или домик" }).click();
          await page.getByRole("dialog", { name: "Поиск" }).waitFor();
          await capture(page, width, "home-search");
          await page.keyboard.press("Escape");
          await page.emulateMedia({ reducedMotion: "no-preference" });
        }
      }
    }
  }
  if (!process.argv.includes("--kt2-only")) await captureExtraScreens(page);
  console.log("Снимки записаны. Ширина блоков и загрузка изображений проверены.");
} finally {
  await browser.close();
}

async function captureExtraScreens(page) {
  await page.addInitScript(() => {
    localStorage.setItem("hemme:favorites:v1", JSON.stringify(["pine", "forest"]));
  });
  await page.setViewportSize({ width: 393, height: 852 });
  for (const section of ["favorites", "bookings"]) {
    await page.goto(origin + "/?state=empty#" + section);
    await page.locator(".empty-art").waitFor();
    await capture(page, 393, section + "-empty");
  }
  await page.goto(origin + "/");
  await page.locator('.favorite[aria-pressed="true"]').first().waitFor();
  await capture(page, 393, "home-success");
  await page.getByRole("button", { name: "Фильтры" }).click();
  await capture(page, 393, "filters-open");
  await page
    .locator(".filter-groups")
    .evaluate((el) => (el.scrollTop = el.scrollHeight));
  await capture(page, 393, "filters-scroll");
  await mkdir(output + "/journey", { recursive: true });
  // Each stage is a synthetic approved trip. It stays inside this isolated browser.
  const stages = ["before", "arrival", "stay", "checkout", "finished"];
  await page.goto(origin + "/");
  await page.locator('.favorite[aria-pressed="true"]').first().waitFor();
  await page.evaluate((stages) => {
    const bookings = stages.map((stage, i) => ({
      id: stage,
      cabin: "pine",
      start: "2026-12-" + (10 + i * 2),
      end: "2026-12-" + (12 + i * 2),
      adults: 2,
      children: 0,
      comment: "",
      status: "approved",
    }));
    sessionStorage.setItem("hemme:bookings:v1", JSON.stringify(bookings));
    for (const stage of stages)
      sessionStorage.setItem(
        "hemme:stay:v1:" + stage,
        JSON.stringify({ stage, departure_note: "", rating: null, review: "" }),
      );
    sessionStorage.setItem(
      "hemme:stay:v1:stay:chat",
      JSON.stringify([
        {
          id: "sample",
          body: "Добрый день! Где найти полотенца?",
          sender_id: "demo-guest",
          created_at: "2026-12-11T10:00:00Z",
        },
      ]),
    );
    sessionStorage.setItem(
      "hemme:guest:v1",
      JSON.stringify({
        first: "Александра",
        last: "К.",
        food: "",
        breakfast: "",
        room: "",
        demoDocument: true,
      }),
    );
    window.dispatchEvent(new Event("storage"));
  }, stages);
  const extra = [
    ["favorites", "favorites", ".cabin-card"],
    ["shared", "shared/pine,forest", ".cabin-card"],
    ["profile", "profile", "a[href='#personal']"],
    ["personal", "personal", "form.profile-view, .profile-view form"],
    ["document", "document", ".document-card"],
    ["hostview", "hostview", ".profile-view .panel"],
    ["history", "history", ".history-row"],
    ...stages.map((stage) => [
      "trip-" + stage,
      "trip/" + stage + "/overview",
      stage === "finished" ? ".journey.completed .stay-card" : ".stage-bar",
    ]),
    ...["route", "rules", "amenities", "help", "photo:route-gate"].map(
      (view) => [
        view.replace(":", "-"),
        "trip/stay/" + view,
        view.startsWith("photo") ? ".photo-viewport img" : ".journey .panel",
      ],
    ),
    ...[1, 2, 3, 4].map((step) => [
      "check-in-" + step,
      "trip/arrival/arrive:" + step,
      ".journey .panel",
    ]),
    ["chat", "trip/stay/chat", ".chat-lines .bubble"],
    ["checkout-form", "trip/checkout/checkout", "textarea"],
    ["review", "trip/finished/review", ".stars"],
  ];
  for (const width of [375, 768, 1440]) {
    await page.setViewportSize({ width, height: 852 });
    for (const [name, hash, selector] of extra) {
      await page.evaluate(() => {
        location.hash = "bookings";
      });
      await page
        .getByRole("heading", { name: "Бронирования", exact: true })
        .waitFor();
      await page.evaluate((hash) => {
        location.hash = hash;
      }, hash);
      await page.locator(selector).first().waitFor();
      await capture(page, width, "journey/" + name);
    }
  }
}
