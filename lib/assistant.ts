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
    answer: "Здесь ты можешь проверить статус заявки. Когда бронь подтвердят, открой поездку, чтобы посмотреть детали.",
    href: "#bookings",
    label: "Открыть бронирования",
  },
  arrival: {
    title: "Как заселиться",
    answer: "Когда приедешь, открой подтверждённую поездку и нажми «Начать заселение». Дальше следуй подсказкам хозяина.",
    href: "#bookings",
    label: "Мои бронирования",
    section: "overview",
  },
  chat: {
    title: "Чат с хозяином",
    answer: "Когда бронь подтвердят, открой поездку и выбери «Чат с хозяином».",
    href: "#bookings",
    label: "Мои бронирования",
    section: "chat",
  },
  route: {
    title: "Как добраться",
    answer: "Открой подтверждённую поездку и выбери «Как добраться». Там найдёшь маршрут и ориентиры.",
    href: "#bookings",
    label: "Мои бронирования",
    section: "route",
  },
  favorites: {
    title: "Избранное",
    answer: "В избранном ты найдёшь все домики, которые отмечаешь сердечком.",
    href: "#favorites",
    label: "Открыть избранное",
  },
  profile: {
    title: "Профиль",
    answer: "В профиле ты можешь изменить личные данные и пожелания к поездке.",
    href: "#profile",
    label: "Открыть профиль",
  },
  history: {
    title: "История поездок",
    answer: "Загляни в историю поездок. Там ты найдёшь завершённые бронирования.",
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
      answer: "Что тебе ближе — кофе на террасе у озера или прогулка на сапе по Вуоксе?",
      cabins: cabins.filter((c) => c.tiles.includes("water")).map((c) => c.id),
    };
  }
  if (text === suggestions[1][1].toLowerCase()) {
    return {
      query,
      answer: "Я бы выбрала «Сосновый берег». Там есть спальня на двоих и своя терраса у озера.",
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
