import { inTheme, type Theme } from "./selections";
import { matchesPrivacy, type Field, type Privacy } from "./privacy";

export const filterGroups = [
  {
    id: "price",
    title: "Цена за ночь",
    any: "Любой",
    options: ["До 8 000 ₽", "До 9 000 ₽"],
  },
  { id: "type", title: "Тип жилья", any: "Любой", options: ["Дом", "А-фрейм"] },
  {
    id: "rating",
    title: "Оценка гостей",
    any: "Любая",
    options: ["От 4,5", "От 4,8"],
  },
  {
    id: "amenities",
    title: "Удобства",
    any: "Любое",
    options: ["Кухня", "Баня", "Wi-Fi", "Сапы"],
  },
  {
    id: "conditions",
    title: "Условия проживания",
    any: "Любые",
    options: ["С питомцем", "Самозаезд"],
  },
  {
    id: "sort",
    title: "Сортировка",
    any: "Рекомендуемые",
    options: ["По цене"],
  },
] as const;
export type FilterGroupId = (typeof filterGroups)[number]["id"];
export type SearchFilters = Partial<Record<FilterGroupId, string>> & {
  privacy?: Field[];
  theme?: Theme;
};
const results: Record<string, readonly string[]> = {
  "До 8 000 ₽": ["forest"],
  "До 9 000 ₽": ["forest", "pine"],
  Дом: ["pine", "forest"],
  "А-фрейм": ["rock"],
  "От 4,5": ["pine", "forest", "rock"],
  "От 4,8": ["rock"],
  Кухня: ["pine", "forest"],
  Баня: ["forest"],
  "Wi-Fi": ["pine", "forest"],
  Сапы: ["rock"],
  "С питомцем": ["pine", "forest"],
  Самозаезд: ["pine", "rock"],
};
export function matchesFilters(
  id: string,
  filters: SearchFilters,
  rating: number | null = null,
  privacy?: Privacy,
) {
  if (filters.theme && !inTheme(id, filters.theme, privacy)) return false;
  if (!matchesPrivacy(privacy, filters.privacy)) return false;
  return filterGroups.every((group) => {
    const choice = filters[group.id];
    if (group.id === "rating" && choice && rating !== null)
      return rating >= (choice === "От 4,8" ? 4.8 : 4.5);
    return !choice || group.id === "sort" || results[choice]?.includes(id);
  });
}
