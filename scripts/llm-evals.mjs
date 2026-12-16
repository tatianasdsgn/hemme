import { readFile } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";
import { chromium } from "@playwright/test";

const spec = await readFile(new URL("../docs/llm-evals.md", import.meta.url), "utf8");
const cases = spec.split("## Как проверить")[0].split("\n")
  .filter((line) => /^\| \d+ \|/.test(line))
  .map((line) => {
    const [, number, query, expected] = line.split("|").map((cell) => cell.trim());
    return { number, query: query === "Пустой запрос" ? "" : query, expected };
  });
if (cases.length !== 10) throw Error("Проверьте таблицу из десяти примеров.");
if (process.argv.includes("--list")) {
  for (const item of cases) console.log(item.number, item.query || "(пустой запрос)", item.expected);
  process.exit(0);
}

const origin = "https://hemme-seven.vercel.app";
const browser = await chromium.launch({
  headless: false,
  channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
});
try {
  const page = await browser.newPage({ viewport: { width: 393, height: 852 } });
  await page.goto(origin + "/#profile", { waitUntil: "domcontentloaded" });
  console.log("Войдите тестовым гостем в открывшемся окне. На это есть 5 минут.");
  // В шапке профиля «Гость Hemme» видно ещё до входа.
  const account = page.getByRole("button", { name: "Выйти", exact: true }).locator("..");
  await account.getByRole("heading", { name: "Гость Hemme", exact: true }).waitFor({ timeout: 300000 });
  await page.goto(origin + "/?llm=open", { waitUntil: "domcontentloaded" });
  const panel = page.locator(".assistant");
  const submit = panel.getByRole("button", { name: "Подобрать с ИИ" });
  await submit.waitFor();
  let calls = 0;
  page.on("request", (request) => {
    if (request.url() === origin + "/api/recommendations") calls++;
  });
  for (const item of cases) {
    const before = calls;
    await panel.getByRole("textbox", { name: "Что хочешь найти?" }).fill(item.query);
    await submit.click();
    const response = page.locator('.assistant[aria-busy="false"]').locator('.assistant-status, .assistant-reply p');
    await response.first().waitFor();
    const answer = await response.first().innerText();
    const cabins = await panel.locator(".cabin-card h3").allInnerTexts();
    console.log(JSON.stringify({ ...item, answer, cabins, requests: calls - before }));
    if (!item.query && calls !== before) throw Error("Пустой запрос ушёл на сервер.");
    if (item.query && calls === before) throw Error("Запрос не дошёл до сервера. Проверьте вход в профиль.");
    if (item.query && await panel.locator(".assistant-status").count()) {
      throw Error("Подбор недоступен. Остановили прогон, чтобы сохранить лимит.");
    }
    if (item.query) {
      await panel.getByRole("link", { name: "Очистить поиск" }).click();
      await panel.getByText("Привет, я Ёла!").waitFor();
    }
    // Учитываем ограничение сервера в шесть запросов за минуту.
    if (item.query && item !== cases.at(-1)) await wait(10500);
  }
} finally {
  await browser.close();
}
