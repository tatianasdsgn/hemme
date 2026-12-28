import { expect, test, vi, afterEach } from "vitest";
import { normalizedPhone } from "@/lib/login";
import { readForm, boundedJson } from "@/lib/server/http";
import { setSession } from "@/lib/server/session";
import { passwordAllowed } from "@/lib/server/login-limit";
import { validPreferences, validStay, validSummary, validTrip } from "@/lib/server/validation";
import { POST as login } from "@/app/api/auth/route";
import { POST as data } from "@/app/api/data/route";
import { POST as recommend } from "@/app/api/recommendations/route";
import type { Session } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

const origin = "https://app.example.invalid";
const form = (body: object, from = origin, type = "application/json") =>
  new Request(origin + "/api/data", {
    method: "POST", headers: { origin: from, "content-type": type }, body: JSON.stringify(body),
  });

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

test("номер нормализуется до проверки лимита", () => {
  expect(normalizedPhone("8 (900) 000-00-00")).toBe("+79000000000");
  expect(normalizedPhone("+1 202 555 0101")).toBe("+12025550101");
  for (const bad of [null, "700", "++12025550101", "+1234567890123456", "8 семь"]) expect(normalizedPhone(bad)).toBeNull();
});
test("запросы другой страницы и текст вместо JSON отклоняются до входа и записей", async () => {
  for (const handler of [login, data, recommend]) {
    expect((await handler(form({}, "https://other.example.invalid"))).status).toBe(403);
    expect((await handler(form({}, origin, "text/plain"))).status).toBe(415);
  }
});
test("лимит учитывает фактический размер тела и многобайтовый текст", async () => {
  const request = form({ query: "ы".repeat(2500) });
  request.headers.set("content-length","2");
  await expect(readForm(request)).rejects.toMatchObject({ status: 413 });
  await expect(boundedJson(new Response("a".repeat(65537)),65536)).rejects.toMatchObject({status:413});
  expect((await data(form({body: "x".repeat(16385)}))).status).toBe(413);
});
test("при выключенном телефоне нет вызовов провайдера, запросов к лимитам и входа", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL","https://example.invalid");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY","fixture");
  vi.stubGlobal("fetch",vi.fn());
  for (const action of ["send","verify"]) expect((await login(form({action,phone:"+12025550101"}))).status).toBe(404);
  expect(fetch).not.toHaveBeenCalled();
});
test("приватные действия требуют действующей сессии", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL","https://example.invalid");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY","fixture");
  for (const action of ["preferences","messages","approved","save","savePrivacy","cancel","updateStay","chat"])
    expect((await data(form({action,account:"alice"}))).status).toBe(401);
});
test("сессия только в защищённой cookie, ограничена часом и очищается при выходе", async () => {
  const request = form({action:"logout"});
  const response = setSession(request,NextResponse.json({ok:true}),{access_token:"fixture",expires_in:7200} as Session);
  expect(response.cookies.get("__Host-hemme")).toMatchObject({httpOnly:true,secure:true,sameSite:"lax",maxAge:3600,path:"/"});
  expect(await response.text()).not.toContain("fixture");
  const expired=await login(request);
  expect(expired.headers.get("set-cookie")).toContain("Max-Age=0");
  expect(expired.headers.get("cache-control")).toContain("no-store");
});
test("у повторных попыток входа по почте есть предел", () => {
  for(let i=0;i<8;i++) expect(passwordAllowed(form({}),"a@example.invalid")).toBe(true);
  expect(passwordAllowed(form({}),"A@example.invalid")).toBe(false);
  expect(passwordAllowed(form({}),"b@example.invalid")).toBe(true);
});
test("поля профиля, поездки и заявки допускают только заданные типы и значения",()=>{
  expect(validPreferences({first:"Ю".repeat(120),demoDocument:false})).toBe(true);
  for(const bad of [{first:"Ю".repeat(121)},{role:"admin"},{phone:"!"},{email:"bad"},{demoDocument:"no"}]) expect(validPreferences(bad)).toBe(false);
  expect(validSummary({name:"Гость",phone:"1"})).toBe(false);
  expect(validStay({stage:"before",departure_note:"",review:"",rating:6})).toBe(false);
  expect(validStay({stage:"before",departure_note:"",review:"",rating:null,booking_id:"another"})).toBe(false);
  const trip = {start:"2027-03-01",end:"2027-03-05",adults:10,children:8};
  expect(validTrip(trip)).toBe(true);
  for(const bad of [{adults:0},{children:0.5},{start:"2027-02-31"},{end:trip.start},{status:"approved"}]) expect(validTrip({...trip,...bad})).toBe(false);
});
test("Ёла не отправляет явные контактные данные, ссылки и документы провайдеру",async()=>{
  vi.stubGlobal("fetch",vi.fn());
  for(const query of ["Мне +1 202 555 0101","g@example.invalid","Мой паспорт","https://example.invalid"]) {
    expect((await recommend(form({query}))).status).toBe(400);
  }
  expect(fetch).not.toHaveBeenCalled();
});

test("запись приватности передаёт в Supabase сессию владельца и только проверенные поля", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.invalid");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "fixture");
  const writes: Request[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url, init) => {
    const request = new Request(url, init);
    const path = new URL(request.url).pathname;
    if (path === "/auth/v1/user") return Response.json({ id: "owner" });
    if (path !== "/rest/v1/cabin_privacy") throw new Error("Unexpected request");
    writes.push(request);
    return new Response(null, { status: 201 });
  }));
  const privacy = { terrace: "private", tub: "absent", bedroom: "unknown", yard: "shared" };
  async function save(fields: object) {
    const request = form({ account: "owner", cabin: "pine", action: "savePrivacy", privacy, ...fields });
    request.headers.set("cookie", "__Host-hemme=example-session");
    return (await data(request)).status;
  }
  expect(await save({ account: "guest" })).toBe(401);
  expect(await save({ cabin: "invalid" })).toBe(400);
  expect(await save({ privacy: { ...privacy, cabin_id: "rock" } })).toBe(400);
  expect(await save({})).toBe(200);
  expect(writes).toHaveLength(1);
  expect(writes[0].headers.get("authorization")).toBe("Bearer example-session");
  expect(await writes[0].json()).toEqual({ cabin_id: "pine", ...privacy });
});
