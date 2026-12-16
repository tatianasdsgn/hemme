import { cabins } from "./hemme";

export const suggestions = [
  ["water", "Хочу домик у воды"],
  ["guests", "Подбери домик для двоих"],
  ["bookings", "Где посмотреть мои бронирования?"],
  ["keypad", "Как проходит заселение?"],
  ["profile", "Как связаться с хозяином?"],
] as const;

type Guide = {
  title: string;
  answer: string;
  href: string;
  label: string;
  section?: "overview" | "chat" | "route";
};

const guides = {
  bookings: {
    title: "Мои бронирования",
    answer: "Здесь можно проверить статус заявки и открыть подтверждённую поездку.",
    href: "#bookings",
    label: "Открыть бронирования",
  },
  arrival: {
    title: "Как заселиться",
    answer: "После подтверждения брони откройте поездку. Когда приедете, нажмите «Начать заселение» и следуйте инструкциям хозяина.",
    href: "#bookings",
    label: "Мои бронирования",
    section: "overview",
  },
  chat: {
    title: "Чат с хозяином",
    answer: "После подтверждения брони откройте поездку и выберите «Чат с хозяином».",
    href: "#bookings",
    label: "Мои бронирования",
    section: "chat",
  },
  route: {
    title: "Как добраться",
    answer: "Маршрут и ориентиры есть в разделе «Как добраться» в подтверждённой поездке.",
    href: "#bookings",
    label: "Мои бронирования",
    section: "route",
  },
  favorites: {
    title: "Избранное",
    answer: "Здесь собраны домики, которые вы отметили сердечком.",
    href: "#favorites",
    label: "Открыть избранное",
  },
  profile: {
    title: "Профиль",
    answer: "Здесь можно изменить личные данные и пожелания к поездке.",
    href: "#profile",
    label: "Открыть профиль",
  },
  history: {
    title: "История поездок",
    answer: "Здесь можно посмотреть завершённые бронирования.",
    href: "#history",
    label: "Перейти к истории",
  },
} satisfies Record<string, Guide>;

export type AssistantResult = {
  query: string;
  answer: string;
  cabins: string[];
  guide?: Guide;
};

// Ответы о разделах приложения остаются на устройстве. Данные поездок не нужны для поиска.
export function localAnswer(query: string): AssistantResult | null {
  const text = query.toLowerCase().replace(/[.?!]+$/, "").replace(/\s+/g, " ");
  if (text === suggestions[0][1].toLowerCase()) {
    return {
      query,
      answer: "У озера есть терраса, а на Вуоксе можно взять сап напрокат.",
      cabins: cabins.filter((c) => c.tiles.includes("water")).map((c) => c.id),
    };
  }
  if (text === suggestions[1][1].toLowerCase()) {
    return {
      query,
      answer: "В «Сосновом береге» есть спальня на двоих и своя терраса у озера.",
      cabins: ["pine"],
    };
  }
  const guide = (data: Guide) =>
    ({ query, answer: data.answer, cabins: [], guide: data });
  if (/избранн|сохран[её]нные домики/.test(text)) return guide(guides.favorites);
  if (/истори.*(поезд|брони)|прошлые поездки/.test(text)) return guide(guides.history);
  if (/профил|личные данные/.test(text)) return guide(guides.profile);
  if (/как добраться|маршрут|как доехать/.test(text)) return guide(guides.route);
  if (/чат с|^чат$|связаться|написать хозя|контакт.*хозя|телефон хозя/.test(text))
    return guide(guides.chat);
  if (/как .*засел|где .*ключ|код .*двер|^заселение$|как .*получить ключ/.test(text))
    return guide(guides.arrival);
  if (/мо[яюией].*(брон|заяв|поезд)|статус|где .*(брон|заяв)|подтвердили|^бронирования$/.test(text))
    return guide(guides.bookings);
  return null;
}
