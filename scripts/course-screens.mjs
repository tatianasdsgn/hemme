import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
const origin = process.env.HEMME_PREVIEW_URL || "http://127.0.0.1:3100";
const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
});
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
        await page.evaluate(async () => {
          await document.fonts.ready;
          await Promise.all(
            [...document.images].map((i) => i.decode().catch(() => {})),
          );
        });
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth),
          width,
        );
        assert.equal(
          await page.evaluate(
            () => [...document.images].filter((i) => !i.naturalWidth).length,
          ),
          0,
        );
        await page.screenshot({
          path: "docs/screens/" + name + "-" + state + "-" + width + ".png",
        });
      }
    }
  }
  console.log(
    "Снимки записаны, горизонтальный скролл и отсутствующие изображения не обнаружены.",
  );
} finally {
  await browser.close();
}
