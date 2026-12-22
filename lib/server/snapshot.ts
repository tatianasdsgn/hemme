import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { Snapshot } from "@/lib/cloud";

// Refuse an incomplete calendar rather than showing occupied nights as free.
async function pages<T>(read: (from: number, to: number) =>
  PromiseLike<{ data: T[] | null; error: unknown }>) {
  const all: T[] = [];
  for (let start = 0; start <= 500; start += 100) {
    const { data, error } = await read(start, start + 99);
    if (error || !data || all.length + data.length > 500) throw Error("Incomplete snapshot");
    all.push(...data);
    if (data.length < 100) return all;
  }
  throw Error("Snapshot too large");
}
export async function snapshot(db: SupabaseClient, user: User | null): Promise<Snapshot> {
  const calendar = await pages<{cabin_id: string; check_in: string; check_out: string}>((from,to) =>
    db.rpc("hemme_calendar").order("cabin_id").order("check_in").order("check_out").range(from,to));
  const dates = calendar.map(r => ({ cabin: r.cabin_id, start: r.check_in, end: r.check_out }));
  if (!user) return { dates, records: [], account: null };
  const [profile, properties, bookings] = await Promise.all([
    db.from("profiles").select("role").eq("id", user.id).single(),
    db.from("properties").select("cabins(id)").limit(100),
    pages((from,to) => db.from("bookings")
      .select("id,cabin_id,guest_id,check_in,check_out,adults,children,comment,status,guest_summary")
      .order("created_at").order("id").range(from,to)),
  ]);
  if (profile.error || properties.error) throw Error("Profile unavailable");
  return {
    dates,
    account: {
      id: user.id, contact: user.phone_confirmed_at && user.phone ? "Телефон · •••• " + user.phone.slice(-4) : user.email ?? "",
      admin: profile.data.role === "admin",
      adminCabins: properties.data.flatMap(p => p.cabins.map(c => String(c.id))),
    },
    records: bookings.map(r => ({
      id: r.id, cabin: r.cabin_id, guestId: r.guest_id, guestSummary: r.guest_summary,
      start: r.check_in, end: r.check_out, adults: r.adults, children: r.children,
      comment: r.comment, status: r.status,
    })),
  };
}
