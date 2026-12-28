import { cabins } from "./hemme";
import type { PrivacyMap } from "./privacy";

export type Selection = { id: string; name: string; ids: string[] };
export const sampleLists: Selection[] = [
  { id: "couple", name: "Вдвоём", ids: ["forest"] },
  { id: "lake", name: "У воды", ids: ["pine", "forest"] },
];
export function validIds(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter(id => cabins.some(c => c.id === id)))] : [];
}
export function readLists(value: unknown, favorites: string[]): Selection[] {
  if (!Array.isArray(value)) return [];
  const result: Selection[] = [];
  for (const list of value) {
    if (typeof list?.id !== "string" || !/^[a-z0-9-]{1,60}$/.test(list.id) ||
      typeof list.name !== "string" || !list.name.trim() || result.some(item => item.id === list.id)) continue;
    result.push({ id: list.id, name: list.name.trim().slice(0, 48), ids: validIds(list.ids).filter(id => favorites.includes(id)) });
  }
  return result;
}

export function toggleId(ids: string[], id: string) {
  return ids.includes(id) ? ids.filter(other => other !== id) : [...ids, id];
}
export function cabinCount(count: number) {
  return count + (count === 1 ? " домик" : count === 0 ? " домиков" : " домика");
}
export const themes = ["У воды", "Своим кругом"] as const;
export type Theme = typeof themes[number] | "С питомцем";
export function inTheme(id: string, theme: Theme, privacy: PrivacyMap[string]) {
  if (theme === "С питомцем") return id === "pine" || id === "forest";
  return theme === "У воды" ? cabins.some(c => c.id === id && c.tiles.includes("water")) : privacy?.yard === "private";
}
