import { createClient, type Session } from "@supabase/supabase-js";
import type { Booking, Trip, GuestSummary } from "./hemme";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const cloud = url && key ? createClient(url, key) : null;
export type BusyDates = Pick<Booking, "cabin" | "start" | "end">;
export type Account = {
  id: string;
  email: string;
  adminCabins: string[];
  admin: boolean;
};
export type Snapshot = {
  records: Booking[];
  dates: BusyDates[];
  account: Account | null;
};

export async function fetchSnapshot(
  session: Session | null,
): Promise<Snapshot> {
  if (!cloud) throw Error("Общая база не подключена.");
  const calendar = await cloud.rpc("hemme_calendar");
  if (calendar.error) throw Error("Календарь недоступен. Повторите загрузку.");
  const dates: BusyDates[] = (calendar.data ?? []).map(
    (r: { cabin_id: string; check_in: string; check_out: string }) => ({
      cabin: r.cabin_id,
      start: r.check_in,
      end: r.check_out,
    }),
  );
  if (!session) return { dates, records: [], account: null };
  const [profile, properties, bookings] = await Promise.all([
    cloud.from("profiles").select("role").eq("id", session.user.id).single(),
    cloud.from("properties").select("cabins(id)"),
    cloud
      .from("bookings")
      .select(
        "id,cabin_id,guest_id,check_in,check_out,adults,children,comment,status,guest_summary",
      )
      .order("created_at"),
  ]);
  if (profile.error || properties.error || bookings.error)
    throw Error("Не удалось загрузить бронирования. Повторите попытку.");
  return {
    dates,
    account: {
      id: session.user.id,
      email: session.user.email ?? "",
      admin: profile.data.role === "admin",
      adminCabins: properties.data.flatMap((p) =>
        p.cabins.map((c) => String(c.id)),
      ),
    },
    records: bookings.data.map((r) => ({
      id: r.id,
      cabin: r.cabin_id,
      guestId: r.guest_id,
      guestSummary: r.guest_summary,
      start: r.check_in,
      end: r.check_out,
      adults: r.adults,
      children: r.children,
      comment: r.comment,
      status: r.status,
    })),
  };
}

function readable(message: string) {
  if (message.includes("DATES_TAKEN"))
    return "Даты уже заняты. Выберите другой период.";
  if (message.includes("INVALID_TRIP")) return "Проверьте даты и число гостей.";
  if (message.includes("AUTH_REQUIRED"))
    return "Войдите, чтобы отправить заявку.";
  if (message.includes("REQUEST_UNAVAILABLE"))
    return "Заявка недоступна или уже обработана. Обновите список.";
  return "Не удалось сохранить изменение. Проверьте соединение и повторите попытку.";
}
export async function writeBooking(
  action: "save" | "cancel" | "approved" | "declined",
  id: string | null,
  cabin?: string,
  trip?: Trip,
  comment = "",
  guestSummary: GuestSummary | null = null,
) {
  if (!cloud) throw Error("Общая база не подключена.");
  let result;
  if (action === "save" && trip && cabin) {
    result = await cloud.rpc("hemme_save_request", {
      p_guest_summary: guestSummary,
      p_booking: id,
      p_cabin: cabin,
      p_in: trip.start,
      p_out: trip.end,
      p_adults: trip.adults,
      p_children: trip.children,
      p_comment: comment,
    });
  } else if (action === "cancel") {
    result = await cloud.rpc("hemme_cancel", { p_booking: id });
  } else if (action === "approved" || action === "declined") {
    result = await cloud.rpc("hemme_decide", {
      p_booking: id,
      p_status: action,
    });
  } else throw Error("Проверьте данные заявки.");
  if (result.error) throw Error(readable(result.error.message));
}
