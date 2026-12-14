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
