import { createHmac, randomBytes } from "node:crypto";
import { isIP } from "node:net";
import { createClient } from "@supabase/supabase-js";

// Extra per-process brake for the existing password form, in addition to Auth.
const logins = new Map<string, number[]>();
const salt = randomBytes(32);
function sourceOf(request: Request) {
  const ip = process.env.VERCEL === "1" ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() : "";
  return ip && isIP(ip) ? ip : "shared";
}
export function passwordAllowed(request: Request, email: string) {
  const now = Date.now();
  const cutoff = now - 600000;
  for (const [key, times] of logins) {
    if (times[times.length-1] > cutoff) break;
    logins.delete(key);
  }
  const take = (value: string, max: number) => {
    const key = createHmac("sha256", salt).update(value).digest("hex");
    const recent = (logins.get(key) ?? []).filter(t => t > cutoff);
    if (recent.length >= max || logins.size >= 10000) return false;
    logins.delete(key);
    logins.set(key, [...recent, now]);
    return true;
  };
  return take("ip:" + sourceOf(request), 30) && take("email:" + email.toLowerCase(), 8);
}

// This client can only be used here, never to load guest data or authenticate a user.
export async function smsAllowed(request: Request, phone: string, operation: "send" | "verify" | "consume", proof: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.HEMME_SMS_QUOTA_KEY;
  if (!url || !key || key.length < 32) throw Error("SMS quota unavailable");
  const digest = (value: string) => createHmac("sha256", key).update(value).digest("hex");
  const quota = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (url, init) => fetch(url, {
      ...init, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
    }) },
  });
  const { data, error } = await quota.rpc("hemme_take_sms", {
    operation, proof: digest("challenge:" + proof), recipient: digest("phone:" + phone), source: digest("ip:" + sourceOf(request)),
  });
  if (error || typeof data !== "boolean") throw Error("SMS quota unavailable");
  return data;
}
