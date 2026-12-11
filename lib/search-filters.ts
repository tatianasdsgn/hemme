// Наборы из вариантов поиска в UI kit. Результаты уточнены по карточке «Соснового берега».
export const searchFilters: { label: string; cabins: string[] }[] = [
  {
    label: "До 8 000 ₽",
    cabins: ["forest"],
  },
  {
    label: "До 9 000 ₽",
    cabins: ["forest", "pine"],
  },
  {
    label: "Домик",
    cabins: ["pine", "forest"],
  },
  {
    label: "А-фрейм",
    cabins: ["rock"],
  },
  {
    label: "От 4,5",
    cabins: ["pine", "forest", "rock"],
  },
  {
    label: "От 4,8",
    cabins: ["rock"],
  },
  {
    label: "Кухня",
    cabins: ["pine", "forest"],
  },
  {
    label: "Баня",
    cabins: ["forest"],
  },
  {
    label: "Wi-Fi",
    cabins: ["forest", "pine"],
  },
  {
    label: "Сапы",
    cabins: ["rock"],
  },
  {
    label: "С питомцем",
    cabins: ["pine", "forest"],
  },
  {
    label: "Самозаезд",
    cabins: ["pine", "rock"],
  },
  {
    label: "По цене",
    cabins: ["forest", "pine", "rock"],
  },
];
