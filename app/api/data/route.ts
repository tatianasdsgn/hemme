import { validPrivacy } from "@/lib/privacy";
import { cabins } from "@/lib/hemme";
import { newStay } from "@/lib/stay";
import { json, readForm, InvalidInput } from "@/lib/server/http";
import { database, sessionToken } from "@/lib/server/session";
import { snapshot } from "@/lib/server/snapshot";
import { uuid, textField, validPreferences, validSummary, validStay, validTrip } from "@/lib/server/validation";

function saved(error: { message: string } | null) {
  if (!error) return json({ ok: true });
  if (error.message.includes("DATES_TAKEN"))
    return json({ message: "Даты уже заняты. Выберите другой период." },409);
  if (error.message.includes("INVALID_TRIP"))
    return json({ message: "Проверьте даты и число гостей." },400);
  return json({ message: "Изменение недоступно. Обновите страницу и проверьте данные." },409);
}
export async function POST(request: Request) {
  let form;
  try { form = await readForm(request, 16384); }
  catch (error) { return json({}, error instanceof InvalidInput ? error.status : 400); }
  const { action, id, prefs, stay, body, trip, cabin, comment, guestSummary } = form;
  const invalid = () => json({ message: "Проверьте заполненные поля." },400);
  const unavailable = () => json({ message: "Не удалось загрузить данные. Повторите попытку." },503);
  try {
    const token = sessionToken(request);
    const db = database(token);
    const auth = token ? await db.auth.getUser(token) : null;
    if (auth?.error && (!auth.error.status || auth.error.status >= 500 || auth.error.status === 429)) return unavailable();
    const user = auth?.data.user ?? null;
    if (action === "snapshot") {
      const result = await snapshot(user ? db : database(), user);
      // getUser has validated this token. The timestamp only schedules a UI reset.
      if (token && user) {
        const payload = JSON.parse(Buffer.from(token.split(".")[1],"base64url").toString());
        result.expires = payload.exp * 1000;
      }
      return json(result);
    }
    if (!user || form.account !== user.id)
      return json({ message: "Аккаунт изменился. Войдите в профиль ещё раз." },401);

    if (action === "savePrivacy") {
      if (!cabins.some(c => c.id === cabin) || !validPrivacy(form.privacy)) return invalid();
      const { error } = await db.from("cabin_privacy").upsert({ cabin_id: cabin, ...form.privacy });
      return saved(error);
    }
    if (action === "preferences") {
      const { data, error } = await db.from("guest_settings").select("preferences").eq("guest_id",user.id).maybeSingle();
      if (error) return unavailable();
      return json(data?.preferences ?? {});
    }
    if (action === "savePreferences") {
      if (form.user !== user.id || !validPreferences(prefs)) return invalid();
      return saved((await db.from("guest_settings").upsert({ guest_id: user.id, preferences: prefs })).error);
    }
    if (action === "save") {
      if ((id !== null && !uuid(id)) || !validTrip(trip) || !cabins.some(c => c.id === cabin)
        || !textField(comment,600) || !validSummary(guestSummary)) return invalid();
      return saved((await db.rpc("hemme_save_request", {
        p_guest_summary: guestSummary, p_booking: id, p_cabin: cabin, p_in: trip.start, p_out: trip.end,
        p_adults: trip.adults, p_children: trip.children, p_comment: comment,
      })).error);
    }
    if (!uuid(id)) return invalid();
    switch (action) {
      case "cancel":
        return saved((await db.rpc("hemme_cancel", { p_booking: id })).error);
      case "approved":
      case "declined":
        return saved((await db.rpc("hemme_decide", { p_booking: id, p_status: action })).error);
      case "stay": {
        const { data, error } = await db.from("trip_progress").select("stage,departure_note,rating,review")
          .eq("booking_id",id).maybeSingle();
        return error ? unavailable() : json(data ?? newStay);
      }
      case "updateStay":
        if (!validStay(stay)) return invalid();
        return saved((await db.from("trip_progress").upsert({ booking_id: id, ...stay })).error);
      case "messages": {
        const { data, error } = await db.from("trip_messages").select("id,body,created_at,sender_id")
          .eq("booking_id",id).order("created_at",{ ascending: false }).order("id",{ ascending: false }).limit(100);
        return error ? unavailable() : json(data.reverse());
      }
      case "chat":
        if (!textField(body,1000) || !body.trim()) return invalid();
        return saved((await db.from("trip_messages").insert({ booking_id: id, body: body.trim() })).error);
      default:
        return invalid();
    }
  } catch { return unavailable(); }
}
