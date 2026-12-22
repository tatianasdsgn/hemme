import type { Stay, GuestPreferences } from "@/lib/stay";
import type { GuestSummary, Trip } from "@/lib/hemme";

export const uuid = (v: unknown): v is string => typeof v === "string" &&
  /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(v);
export const textField = (v: unknown, max: number): v is string =>
  typeof v === "string" && v.length <= max && !v.includes("\0");

function fields(v: unknown, keys: string[]): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).every(k => keys.includes(k));
}
export function validPreferences(v: unknown): v is Partial<GuestPreferences> {
  if (!fields(v, ["first","last","phone","email","food","breakfast","room","demoDocument"])) return false;
  return Object.entries(v).every(([key, item]) => {
    if (key === "demoDocument") return typeof item === "boolean";
    if (!textField(item, 120)) return false;
    if (!item) return true;
    if (key === "phone") return item.length <= 32 && /^\+?[0-9 ()-]+$/.test(item) &&
      /^\d{7,15}$/.test(item.replace(/\D/g, ""));
    if (key === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item);
    return true;
  });
}
export function validSummary(v: unknown): v is GuestSummary | null {
  return v === null || (fields(v, ["name","food","breakfast","room"]) &&
    Object.values(v).every(item => textField(item,250)));
}
export function validStay(v: unknown): v is Stay {
  return fields(v, ["stage","departure_note","rating","review"]) &&
    typeof v.stage === "string" && ["before","arrival","stay","checkout","finished"].includes(v.stage) &&
    (v.rating === null || (typeof v.rating === "number" && Number.isInteger(v.rating) && v.rating >= 1 && v.rating <= 5)) &&
    textField(v.review,600) && textField(v.departure_note,600);
}
function date(v: unknown): v is string {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v;
}
function count(v: unknown, min: number) {
  return typeof v === "number" && Number.isInteger(v) && v >= min && v <= 2147483647;
}
export function validTrip(v: unknown): v is Trip {
  return fields(v, ["start","end","adults","children"]) &&
    date(v.start) && date(v.end) && v.start < v.end && count(v.adults,1) && count(v.children,0);
}
