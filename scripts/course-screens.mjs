import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
const origin = process.env.HEMME_PREVIEW_URL || "http://127.0.0.1:3100";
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
  await page.screenshot({
    path: "docs/screens/" + name + "-" + width + ".png",
  });
}

try {
  const page = await browser.newPage();
  await mkdir("docs/screens", { recursive: true });
  await page.addInitScript(() => {
    const start = new Date();
    start.setDate(start.getDate() + 1);
    const end = new Date(start);
    end.setDate(end.getDate() + 2);
    const date = (d) => d.toISOString().slice(0, 10);
    localStorage.setItem(
      "hemme:bookings:v1",
      JSON.stringify([
        {
          id: "course-demo",
          cabin: "pine",
          start: date(start),
          end: date(end),
          adults: 2,
          children: 0,
          comment: "Заезд после обеда",
          status: "pending",
        },
      ]),
    );
  });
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
          : ["success"];
      for (const state of states) {
        const showParam =
          state === "success" ? name === "request" : state !== "form";
        await page.goto(
          origin + "/" + (showParam ? "?state=" + state : "") + "#" + hash,
        );
        await page
          .locator(showParam ? ".state-view" : selector)
          .first()
          .waitFor();
        await capture(page, width, name + "-" + state);
      }
    }
  }
  await mkdir("docs/screens/journey", { recursive: true });
  // Each stage is a synthetic approved trip. It stays inside this isolated browser.
  const stages = ["before", "arrival", "stay", "checkout", "finished"];
  await page.goto(origin + "/");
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
    localStorage.setItem("hemme:bookings:v1", JSON.stringify(bookings));
    for (const stage of stages)
      localStorage.setItem(
        "hemme:stay:v1:" + stage,
        JSON.stringify({ stage, departure_note: "", rating: null, review: "" }),
      );
    localStorage.setItem(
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
    localStorage.setItem(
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
    ["document", "document", ".profile-view form"],
    ["hostview", "hostview", ".profile-view .panel"],
    ["history", "history", ".history-row"],
    ...stages.map((stage) => [
      "trip-" + stage,
      "trip/" + stage + "/overview",
      ".journey .panel",
    ]),
    ...["route", "rules", "amenities", "help", "photo:route-gate"].map(
      (view) => [
        view.replace(":", "-"),
        "trip/stay/" + view,
        view.startsWith("photo") ? ".journey .sheet-photo" : ".journey .panel",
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
        .getByRole("heading", { name: "Мои бронирования", exact: true })
        .waitFor();
      await page.evaluate((hash) => {
        location.hash = hash;
      }, hash);
      await page.locator(selector).first().waitFor();
      await capture(page, width, "journey/" + name);
    }
  }
  console.log(
    "Снимки записаны, горизонтальный скролл и отсутствующие изображения не обнаружены.",
  );
} finally {
  await browser.close();
}
