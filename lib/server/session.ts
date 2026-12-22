import { createClient, type Session } from "@supabase/supabase-js";
import { NextRequest, type NextResponse } from "next/server";

export function database(access?: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw Error("Supabase unavailable");
  const endpoint = new URL(url);
  if (endpoint.protocol !== "https:" && !["localhost","127.0.0.1"].includes(endpoint.hostname))
    throw Error("HTTPS required");
  return createClient(url, key, {
    auth: { persistSession: false, detectSessionInUrl: false, autoRefreshToken: false },
    global: {
      headers: access ? { Authorization: "Bearer " + access } : {},
      fetch: (url, init) => fetch(url, {
        ...init, signal: AbortSignal.timeout(10000), cache: "no-store", redirect: "error",
      }),
    },
  });
}

function secure(request: Request) {
  return process.env.NODE_ENV === "production" || new URL(request.url).protocol === "https:";
}
export function challenge(request: Request) {
  return new NextRequest(request.url, { headers: request.headers }).cookies.get(name(request) + "-otp")?.value;
}
export function setChallenge(request: Request, response: NextResponse, value = "") {
  response.cookies.set(name(request) + "-otp", value, {
    httpOnly: true, secure: secure(request), sameSite: "strict", path: "/", maxAge: value ? 180 : 0,
  });
  return response;
}
function name(request: Request) {
  return secure(request) ? "__Host-hemme" : "hemme-dev";
}

export function sessionToken(request: Request) {
  const cookies = new NextRequest(request.url, { headers: request.headers }).cookies;
  return cookies.get(name(request))?.value;
}

export function setSession(request: Request, response: NextResponse, session?: Session) {
  // A short session only. The refresh token never leaves the server.
  response.cookies.set(name(request), session?.access_token ?? "", {
    httpOnly: true, secure: secure(request), sameSite: "lax", path: "/",
    maxAge: session ? Math.min(3600, session.expires_in) : 0,
  });
  return setChallenge(request, response);
}
