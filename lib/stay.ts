import { cloud } from "./cloud";
export type Stage = "before" | "arrival" | "stay" | "checkout" | "finished";
export type Stay = {
  stage: Stage;
  departure_note: string;
  rating: number | null;
  review: string;
};
export type ChatLine = {
  id: string;
  body: string;
  sender_id: string;
  created_at: string;
};
export const newStay: Stay = {
  stage: "before",
  departure_note: "",
  rating: null,
  review: "",
};
const localKey = (id: string) => "hemme:stay:v1:" + id;
export async function getStay(id: string): Promise<Stay> {
  if (!cloud)
    return {
      ...newStay,
      ...JSON.parse(localStorage.getItem(localKey(id)) ?? "{}"),
    };
  const { data, error } = await cloud
    .from("trip_progress")
    .select("stage,departure_note,rating,review")
    .eq("booking_id", id)
    .maybeSingle();
  if (error) throw Error("Не удалось загрузить поездку.");
  return data ?? newStay;
}
export async function putStay(id: string, stay: Stay) {
  if (!cloud) {
    localStorage.setItem(localKey(id), JSON.stringify(stay));
    return;
  }
  const { error } = await cloud
    .from("trip_progress")
    .upsert({ booking_id: id, ...stay });
  if (error) throw Error("Изменение поездки не сохранилось.");
}
export async function messages(id: string): Promise<ChatLine[]> {
  if (!cloud)
    return JSON.parse(localStorage.getItem(localKey(id) + ":chat") ?? "[]");
  const { data, error } = await cloud
    .from("trip_messages")
    .select("id,body,created_at,sender_id")
    .eq("booking_id", id)
    .order("created_at");
  if (error) throw Error("Не удалось загрузить чат.");
  return data;
}
export async function sendLine(id: string, body: string, author: string) {
  const text = body.trim();
  if (!text || text.length > 1000)
    throw Error("Введите сообщение до 1000 символов.");
  if (!cloud) {
    const all = await messages(id);
    all.push({
      id: crypto.randomUUID(),
      body: text,
      sender_id: author,
      created_at: new Date().toISOString(),
    });
    localStorage.setItem(localKey(id) + ":chat", JSON.stringify(all));
    return;
  }
  const { error } = await cloud
    .from("trip_messages")
    .insert({ booking_id: id, body: text });
  if (error) throw Error("Сообщение не отправлено. Попробуйте ещё раз.");
}
export type GuestPreferences = {
  first: string;
  last: string;
  phone: string;
  email: string;
  food: string;
  breakfast: string;
  room: string;
  demoDocument: boolean;
};
export const blankPrefs: GuestPreferences = {
  first: "",
  last: "",
  phone: "",
  email: "",
  food: "",
  breakfast: "",
  room: "",
  demoDocument: false,
};
export async function getPrefs(): Promise<GuestPreferences> {
  if (!cloud)
    return {
      ...blankPrefs,
      ...JSON.parse(localStorage.getItem("hemme:guest:v1") ?? "{}"),
    };
  const { data, error } = await cloud
    .from("guest_settings")
    .select("preferences")
    .maybeSingle();
  if (error) throw Error("Не удалось загрузить профиль.");
  return { ...blankPrefs, ...data?.preferences };
}
export async function putPrefs(prefs: GuestPreferences, user: string) {
  if (!cloud) {
    localStorage.setItem("hemme:guest:v1", JSON.stringify(prefs));
    return;
  }
  const { error } = await cloud
    .from("guest_settings")
    .upsert({ guest_id: user, preferences: prefs });
  if (error) throw Error("Не удалось сохранить профиль.");
}
