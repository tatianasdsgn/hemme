import { beforeEach, expect, test, vi } from "vitest";
import { POST } from "@/app/api/auth/route";
import { normalizedPhone } from "@/lib/login";

const f = vi.hoisted(() => ({
  send: vi.fn(), verify: vi.fn(), quota: vi.fn(), revoke: vi.fn(),
}));
vi.mock("@/lib/login",async (load) => ({
  ...await load<typeof import("@/lib/login")>(), phoneLogin: true,
}));
vi.mock("@/lib/server/login-limit", () => ({ smsAllowed:f.quota }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: { signInWithOtp:f.send, verifyOtp:f.verify, admin:{ signOut:f.revoke } },
  }),
}));

const origin = "https://hemme.example.invalid";
const phone = "+12025550101";
function attempt(action: string, code?: string, cookie = "") {
  return POST(new Request(origin + "/api/auth",{
    method: "POST", headers: { origin, cookie, "Content-Type":"application/json" },
    body: JSON.stringify({ action, phone, code }),
  }));
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL","https://example.invalid");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY","fixture");
  f.quota.mockResolvedValue(true);
  f.send.mockResolvedValue({ error: null });
  f.verify.mockResolvedValue({ data:{
    session: { access_token:"test-access", refresh_token:"test-refresh", expires_in:600 },
    user: { phone:phone.slice(1), phone_confirmed_at:"2026-12-22" },
  }, error:null });
});
async function send() {
  const res=await attempt("send");
  const cookie=res.cookies.get("__Host-hemme-otp");
  expect(cookie).toMatchObject({httpOnly:true,secure:true,maxAge:180,sameSite:"strict"});
  expect(res.cookies.has("__Host-hemme")).toBe(false);
  expect(f.send).toHaveBeenCalledWith({phone:normalizedPhone(phone), options:{shouldCreateUser:true,channel:"sms"}});
  return cookie!.name+"="+cookie!.value;
}
test("сбой лимитера и превышение квоты блокируют SMS",async()=>{
  f.quota.mockRejectedValueOnce(Error("private")).mockResolvedValueOnce(false);
  expect((await attempt("send")).status).toBe(503);
  expect((await attempt("send")).status).toBe(429);
  expect(f.send).not.toHaveBeenCalled();
});
test("без подтверждения браузера и шести цифр проверка кода не запускается",async()=>{
  expect((await attempt("verify","000000")).status).toBe(401);
  expect((await attempt("verify","1",await send())).status).toBe(400);
  expect(f.verify).not.toHaveBeenCalled();
});
test("принимаем только подтверждённый номер, не раскрываем данные Supabase",async()=>{
  const cookie=await send();
  f.verify.mockResolvedValueOnce({data:{session:{},user:{phone:"other"}},error:null});
  expect((await attempt("verify","000000",cookie)).status).toBe(401);
  const res=await attempt("verify","000000",cookie);
  expect(res.cookies.get("__Host-hemme-otp")?.maxAge).toBe(0);
  expect(res.cookies.has("__Host-hemme")).toBe(true);
  expect(await res.json()).toEqual({ok:true});
  expect(res.headers.get("set-cookie")).not.toContain("test-refresh");
});
test("только одна из двух успешных проверок получает сессию",async()=>{
  const cookie=await send();
  f.quota.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
  const res=await attempt("verify","000000",cookie);
  expect(res.status).toBe(401);
  expect(res.cookies.has("__Host-hemme")).toBe(false);
  expect(f.revoke).toHaveBeenCalledWith("test-access","local");
});
