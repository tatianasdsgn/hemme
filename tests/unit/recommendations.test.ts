import { beforeEach, afterEach, expect, test, vi } from "vitest";
import { POST } from "@/app/api/recommendations/route";

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: {
      getUser: async () => ({ data: { user: { id: "demo" } }, error: null }),
    },
  }),
}));
const request = (query: string, signedIn = false) =>
  new Request("http://localhost/api/recommendations", {
    method: "POST",
    headers: signedIn ? { Authorization: "Bearer test-session" } : {},
    body: JSON.stringify({ query }),
  });
beforeEach(() => {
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
      headers: { "Content-Type": "application/json" },
      body: "{",
    }),
  );
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ message: "Введите описание поездки." });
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

function onVercel() {
  vi.stubEnv("HEMME_LLM_KEY", "");
  vi.stubEnv("HEMME_LLM_MODEL", "");
  vi.stubEnv("HEMME_LLM_ENDPOINT", "");
  vi.stubEnv("VERCEL", "1");
  const r = request("  Хочу баню  ", true);
  r.headers.set("x-vercel-oidc-token", "server-token");
  return r;
}

test("Vercel отправляет Mistral только описание и каталог, гостевой токен остаётся в Hemme", async () => {
  const r = onVercel();
  vi.mocked(fetch).mockResolvedValueOnce(
    Response.json({
      choices: [{ message: { content: JSON.stringify({
        answer: "В Лесной тишине есть баня.", cabins: ["forest", "forest"],
      }) } }],
    }),
  );
  const response = await POST(r);
  expect(await response.json()).toEqual({
    answer: "В Лесной тишине есть баня.", cabins: ["forest"],
  });
  expect(fetch).toHaveBeenCalledTimes(1);
  const [url, options] = vi.mocked(fetch).mock.calls[0];
  expect(url).toBe("https://ai-gateway.vercel.sh/v1/chat/completions");
  expect(options?.redirect).toBe("error");
  expect(new Headers(options?.headers).get("authorization")).toBe("Bearer server-token");
  expect(JSON.stringify(options)).not.toContain("test-session");
  const body = JSON.parse(String(options?.body));
  expect(body.model).toBe("mistral/mistral-small");
  expect(body.messages).toHaveLength(2);
  expect(body.messages[1]).toEqual({ role: "user", content: "Хочу баню" });
  expect(body.messages[0].content).toContain("Лесная тишина");
});

test("при неполных настройках своего API токен Vercel никуда не уходит", async () => {
  const r = onVercel();
  vi.stubEnv("HEMME_LLM_ENDPOINT", "https://model.invalid/v1");
  vi.stubEnv("HEMME_LLM_MODEL", "another");
  expect((await POST(r)).status).toBe(503);
  expect(fetch).not.toHaveBeenCalled();
});

test("вне Vercel заголовок клиента не включает доступ к шлюзу", async () => {
  const r = onVercel();
  vi.stubEnv("VERCEL", "");
  vi.stubEnv("VERCEL_OIDC_TOKEN", "");
  expect((await POST(r)).status).toBe(503);
  expect(fetch).not.toHaveBeenCalled();
});

test("таймаут, лимит и сбой модели различаются, детали провайдера скрыты", async () => {
  vi.mocked(fetch)
    .mockRejectedValueOnce(new DOMException("secret", "TimeoutError"))
    .mockResolvedValueOnce(new Response("secret", { status: 429 }))
    .mockResolvedValueOnce(new Response("secret", { status: 502 }));
  for (const status of [504, 429, 502]) {
    const response = await POST(onVercel());
    expect(response.status).toBe(status);
    expect(await response.text()).not.toContain("secret");
  }
});
