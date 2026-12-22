import { call, cloud } from "./cloud";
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
      ...JSON.parse(sessionStorage.getItem(localKey(id)) ?? "{}"),
    };
  return call<Stay>("stay", { id });
}
export async function putStay(id: string, stay: Stay) {
  if (!cloud) {
    sessionStorage.setItem(localKey(id), JSON.stringify(stay));
    return;
  }
  await call("updateStay", { id, stay });
}
export async function messages(id: string): Promise<ChatLine[]> {
  if (!cloud)
    return JSON.parse(sessionStorage.getItem(localKey(id) + ":chat") ?? "[]");
  return call<ChatLine[]>("messages", { id });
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
    sessionStorage.setItem(localKey(id) + ":chat", JSON.stringify(all));
    return;
  }
  await call("chat", { id, body: text });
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
      ...JSON.parse(sessionStorage.getItem("hemme:guest:v1") ?? "{}"),
    };
  return { ...blankPrefs, ...await call<GuestPreferences>("preferences") };
}
export async function putPrefs(prefs: GuestPreferences, user: string) {
  if (!cloud) {
    sessionStorage.setItem("hemme:guest:v1", JSON.stringify(prefs));
    return;
  }
  await call("savePreferences", { prefs, user });
}
