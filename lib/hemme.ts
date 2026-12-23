export const cabins = [
  {
    id: "pine",
    name: "Сосновый берег",
    location: "Приозерский район · у озера",
    summary: "Своя терраса и выход к воде",
    price: 8400,
    tiles: ["terrace", "water", "kitchen", "grill"],
    gallery: ["pine", "pine-2", "pine-3"],
  },
  {
    id: "forest",
    name: "Лесная тишина",
    location: "Выборгский район · сосновый лес",
    summary: "Панорамные окна и баня на дровах",
    price: 7200,
    tiles: ["windows", "sauna", "wifi", "kitchen", "parking"],
    gallery: ["forest"],
  },
  {
    id: "rock",
    name: "На скалах",
    location: "Карельский перешеек · берег Вуоксы",
    summary: "Вид на воду и прокат сапов",
    price: 9600,
    tiles: ["water", "sup", "windows"],
    gallery: ["rock"],
  },
];
export type Cabin = (typeof cabins)[number];
export const features: Record<string, string> = {
  terrace: "Терраса",
  water: "У воды",
  kitchen: "Кухня",
  grill: "Мангал",
  sauna: "Баня",
  parking: "Парковка",
  windows: "Панорамные окна",
  sup: "Сапы",
  wifi: "Wi-Fi",
};
export const statusLabels = {
  pending: "Ожидает подтверждения",
  approved: "Подтверждена",
  declined: "Отклонена",
};
export type GuestSummary = Partial<
  Record<"name" | "food" | "breakfast" | "room", string>
>;
export type Booking = {
  guestSummary?: GuestSummary | null;
  guestId?: string;
  id: string;
  cabin: string;
  start: string;
  end: string;
  adults: number;
  children: number;
  comment: string;
  status: keyof typeof statusLabels;
};
export type Trip = Pick<Booking, "start" | "end" | "adults" | "children">;
export const dateKey = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
export function initialTrip(): Trip {
  const start = new Date();
  start.setDate(start.getDate() + 1);
  const end = new Date(start);
  end.setDate(end.getDate() + 2);
  return { start: dateKey(start), end: dateKey(end), adults: 2, children: 1 };
}
export const priceText = (n: number) => n.toLocaleString("ru-RU") + " ₽";
export function tripPrice(cabin: Cabin, trip: Pick<Trip, "start" | "end">) {
  return cabin.price * (Date.parse(trip.end) - Date.parse(trip.start)) / 86400000;
}
export function datesText(start: string, end: string) {
  if (!start || !end || start >= end) return "Выбрать даты";
  const fmt = new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
  });
  return fmt
    .formatRange(new Date(start + "T12:00"), new Date(end + "T12:00"))
    .replace(/\s*[–—]\s*/g, "–");
}
export function guestsText(trip: Trip) {
  const number = (n: number, forms: [string, string, string]) =>
    n +
    " " +
    forms[
      new Intl.PluralRules("ru").select(n) === "one"
        ? 0
        : new Intl.PluralRules("ru").select(n) === "few"
          ? 1
          : 2
    ];
  return (
    number(trip.adults, ["гость", "гостя", "гостей"]) +
    (trip.children
      ? ", " + number(trip.children, ["ребёнок", "ребёнка", "детей"])
      : "")
  );
}
export function occupied(
  bookings: Booking[],
  cabin: string,
  start: string,
  end: string,
) {
  return bookings.some(
    (b) =>
      b.cabin === cabin &&
      b.status === "approved" &&
      b.start < end &&
      start < b.end,
  );
}
export const bookingKey = "hemme:bookings:v1";
export function readBookings(): Booking[] {
  const data: unknown = JSON.parse(sessionStorage.getItem(bookingKey) ?? "[]");
  if (
    !Array.isArray(data) ||
    data.some(
      (b) =>
        !b ||
        !Object.hasOwn(statusLabels, b.status) ||
        !cabins.some((c) => c.id === b.cabin) ||
        !b.start ||
        !b.end ||
        b.start >= b.end,
    )
  )
    throw new Error("Не удалось прочитать заявки в этом браузере.");
  return data;
}
