import type { PrivacyMap } from "./privacy";
import type { Trip, GuestSummary, Booking } from "./hemme";

export const cloud = !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
export type BusyDates = Pick<Booking, "cabin" | "start" | "end">;
export type Account = { id: string; contact: string; adminCabins: string[]; admin: boolean };
export type Snapshot = {
  records: Booking[];
  dates: BusyDates[];
  account: Account | null;
  expires?: number;
  privacy?: PrivacyMap | null;
};

// A stale tab cannot submit its form on behalf of a newly signed-in account.
let identity: string | null = null;
export function rememberAccount(account: Account | null) {
  identity = account?.id ?? null;
}
export async function call<T>(action: string, fields: object = {}, endpoint = "data"): Promise<T> {
  const response = await fetch("/api/" + endpoint, {
    method: "POST", credentials: "same-origin", cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...fields, action, account: identity }),
    signal: AbortSignal.timeout(20000),
  });
  const value = await response.json();
  if (!response.ok) {
    if (endpoint === "data" && response.status === 401) window.dispatchEvent(new Event("hemme-session"));
    throw Error(value.message || "Проверьте данные и повторите попытку.");
  }
  return value;
}
export async function authenticate(action: "login" | "logout" | "send" | "verify", fields: object = {}) {
  await call(action, fields, "auth");
  if (action === "send") return;
  window.dispatchEvent(new Event("hemme-session"));
  if ("BroadcastChannel" in window) {
    const channel = new BroadcastChannel("hemme-session");
    channel.postMessage("changed");
    channel.close();
  }
}
export function writeBooking(
  action: "save" | "cancel" | "approved" | "declined",
  id: string | null,
  cabin?: string,
  trip?: Trip,
  comment = "",
  guestSummary: GuestSummary | null = null,
) {
  return call<void>(action, action === "save" ? { id, cabin, trip, comment, guestSummary } : { id });
}
