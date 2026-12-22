import { beforeEach, afterEach, expect, test, vi } from "vitest";
import { POST } from "@/app/api/recommendations/route";
import { checkSelection, nightlyOptions } from "@/lib/recommendation-catalog";

const sharedLimit = vi.hoisted(() => vi.fn());
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    rpc: sharedLimit,
    auth: {
      getUser: async (token: string) => ({ data: { user: { id: token } }, error: null }),
    },
  }),
}));
const request = (query: string, signedIn = false) =>
  new Request("http://localhost/api/recommendations", {
    method: "POST",
    headers: { origin: "http://localhost", "Content-Type": "application/json",
      ...(signedIn ? { cookie: "hemme-dev=test-session" } : {}) },
    body: JSON.stringify({ query }),
  });

test("явный бюджет ограничивает карточки за ночь, даты и общая сумма его не задают", () => {
  const ids = (query: string) => nightlyOptions(query).map((cabin) => cabin.id);
  expect(ids("До 9 000 ₽ за ночь")).toEqual(["pine", "forest"]);
  expect(ids("Уложимся в 8 тысяч за ночь?")).toEqual(["forest"]);
  expect(ids("Есть только 7 500 ₽ за ночь")).toEqual(["forest"]);
  expect(ids("Хочется прямо у воды до 7500 ₽ за ночь")).toEqual([]);
  expect(ids("Либо прямо у воды, либо в лесу до 7500 ₽ за ночь")).toEqual(["forest"]);
  expect(ids("Бюджет до 8,4 тыс. руб. за ночь")).toEqual(["pine", "forest"]);
  expect(ids("До 7 декабря, 9 000 ₽ за всю поездку")).toHaveLength(3);
});

test("цена и удобства проверяются по выбранным карточкам", () => {
  const options = nightlyOptions("До 8000 рублей за ночь");
  const budget = checkSelection("Выбирай «На скалах»", ["rock"], options);
  expect(budget.cabins).toEqual([]);
  expect(budget.answer).not.toContain("На скалах");
  const all = nightlyOptions("Хочу на Вуоксу");
  const result = checkSelection("С террасы видно воду", ["rock"], all);
  expect(result.source).toBe("catalog");
  expect(result.answer).not.toContain("террас");
  expect(result.answer).toContain("прокат сапов");
  expect(checkSelection("У озера своя терраса", ["pine"], all).answer).toBe("У озера своя терраса");
  expect(checkSelection("Откройте домик", ["pine"], all).answer).toContain("Присмотрись");
});
beforeEach(() => {
  sharedLimit.mockReset().mockResolvedValue({ data: true, error: null });
  vi.stubEnv("TOKENHARBOR_API_KEY", "");
  vi.stubEnv("HEMME_LLM_ENDPOINT", "https://model.invalid/chat/completions");
  vi.stubEnv("HEMME_LLM_MODEL", "test-model");
  vi.stubEnv("HEMME_LLM_KEY", "fixture");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.invalid");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "fixture");
  vi.stubGlobal("fetch", vi.fn());
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
test("неполный JSON возвращает 400 до обращения к сервису подбора", async () => {
  const response = await POST(
    new Request("http://localhost/api/recommendations", {
      method: "POST",
      headers: { origin: "http://localhost", "Content-Type": "application/json" },
      body: "{",
    }),
  );
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ message: "Опиши поездку." });
  expect(fetch).not.toHaveBeenCalled();
});
test("пустое описание останавливается до сетевого вызова", async () => {
  expect((await POST(request("  "))).status).toBe(400);
  expect(fetch).not.toHaveBeenCalled();
});
test("без настроек режим недоступен, а настроенный подбор требует входа", async () => {
  expect((await POST(request("С террасой"))).status).toBe(401);
  vi.stubEnv("HEMME_LLM_KEY", "");
  expect((await POST(request("С террасой", true))).status).toBe(503);
  expect(fetch).not.toHaveBeenCalled();
});
test("ответ на тестовой подстановке содержит ссылки только на домики каталога", async () => {
  const response = (ids: string[]) =>
    Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({ answer: "Ответ теста", cabins: ids }),
          },
        },
      ],
    });
  vi.mocked(fetch)
    .mockResolvedValueOnce(response(["pine"]))
    .mockResolvedValueOnce(response(["missing"]));
  expect(await (await POST(request("С террасой", true))).json()).toEqual({
    answer: "Ответ теста",
    cabins: ["pine"],
  });
  expect((await POST(request("С террасой", true))).status).toBe(502);
});

function harborRequest() {
  vi.stubEnv("TOKENHARBOR_API_KEY", "server-token");
  return request("  Хочу баню  ", true);
}

test("DeepSeek получает только запрос и каталог через бесплатный маршрут Token Harbor", async () => {
  const r = harborRequest();
  vi.mocked(fetch).mockResolvedValueOnce(
    Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({
              answer: "В Лесной тишине есть баня.",
              cabins: ["forest", "forest"],
            }),
          },
        },
      ],
    }),
  );
  const response = await POST(r);
  expect(await response.json()).toEqual({
    answer: "В Лесной тишине есть баня.",
    cabins: ["forest"],
  });
  expect(fetch).toHaveBeenCalledTimes(1);
  const [url, options] = vi.mocked(fetch).mock.calls[0];
  expect(url).toBe("https://tokenharbor.ai/v1/chat/completions");
  expect(options?.redirect).toBe("error");
  expect(new Headers(options?.headers).get("authorization")).toBe("Bearer server-token");
  expect(JSON.stringify(options)).not.toContain("test-session");
  const body = JSON.parse(String(options?.body));
  expect(body.model).toBe("deepseek-v4.1-flash:free");
  expect(body.response_format.type).toBe("json_object");
  expect(body.messages).toHaveLength(2);
  expect(body.messages[1]).toEqual({ role: "user", content: "Хочу баню" });
  expect(body.messages[0].content).toContain("Лесная тишина");
  expect(body.messages[0].role).toBe("system");
  expect(body.messages[0].content).toContain("Ёла");
  expect(body.messages[0].content).toContain("на ты");
  expect(body.messages[0].content).toContain("Бронь подтверждает администратор");
});

test("при неполной конфигурации токен из запроса не даёт доступа к модели", async () => {
  vi.stubEnv("HEMME_LLM_KEY", "");
  const r = request("Хочу баню", true);
  r.headers.set("x-vercel-oidc-token", "test-token");
  expect((await POST(r)).status).toBe(503);
  expect(fetch).not.toHaveBeenCalled();
});

test("небезопасный адрес для отдельной модели запрещён", async () => {
  vi.stubEnv("HEMME_LLM_ENDPOINT", "http://model.invalid/api");
  expect((await POST(request("Хочу баню", true))).status).toBe(503);
  expect(fetch).not.toHaveBeenCalled();
});

test("таймаут, лимит и сбой модели различаются, детали провайдера скрыты", async () => {
  vi.mocked(fetch)
    .mockRejectedValueOnce(new DOMException("secret", "TimeoutError"))
    .mockResolvedValueOnce(new Response("secret", { status: 429 }))
    .mockResolvedValueOnce(new Response("secret", { status: 502 }));
  for (const status of [504, 429, 502]) {
    const response = await POST(harborRequest());
    expect(response.status).toBe(status);
    expect(await response.text()).not.toContain("secret");
  }
});

test("седьмой запрос за минуту не уходит к модели, у другого гостя свой лимит", async () => {
  vi.useFakeTimers();
  try {
    vi.mocked(fetch).mockImplementation(async () =>
      Response.json({
        choices: [{ message: { content: JSON.stringify({ answer: "Есть баня", cabins: ["forest"] }) } }],
      }),
    );
    const ask = (guest: string) => {
      const r = request("Баня в лесу");
      r.headers.set("cookie", "hemme-dev=" + guest);
      return POST(r);
    };
    for (let i = 0; i < 6; i++)
      expect((await ask("alice")).status).toBe(200);
    expect((await ask("alice")).status).toBe(429);
    expect(fetch).toHaveBeenCalledTimes(6);
    expect((await ask("bob")).status).toBe(200);
    vi.advanceTimersByTime(60000);
    expect((await ask("alice")).status).toBe(200);
  } finally {
    vi.useRealTimers();
  }
});

test("отказ общего счётчика и ошибка базы не расходуют квоту модели", async () => {
  sharedLimit.mockResolvedValueOnce({ data: false, error: null })
    .mockResolvedValueOnce({ data: null, error: { message: "private" } });
  for (const status of [429,503]) {
    const r = request("Терраса");
    r.headers.set("cookie", "hemme-dev=quota-guest");
    const result=await POST(r);
    expect(result.status).toBe(status);
    expect(await result.text()).not.toContain("private");
  }
  expect(fetch).not.toHaveBeenCalled();
});
