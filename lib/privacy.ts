export const zones = ["terrace", "tub", "bedroom"] as const;
export const fields = [...zones, "yard"] as const;
export type Zone = typeof zones[number];
export type Field = typeof fields[number];
const visibility = ["unknown", "private", "visible", "absent"] as const;
const grounds = ["unknown", "private", "shared"] as const;
export type Privacy = Record<Zone, typeof visibility[number]> & { yard: typeof grounds[number] };
export type PrivacyMap = Partial<Record<string, Privacy>>;
export const emptyPrivacy: Privacy = { terrace: "unknown", tub: "unknown", bedroom: "unknown", yard: "unknown" };

export const zoneNames = { terrace: "Терраса", tub: "Купель", bedroom: "Спальня", yard: "Участок" };
const missing = { terrace: "Нет террасы", tub: "Нет купели", bedroom: "Нет спальни" };
export const fieldChoices = (field: Field) => field === "yard" ? grounds : visibility;
export function choiceText(field: Field, choice: Privacy[Field]) {
  if (field === "yard") return choice === "private" ? "Отдельный" : choice === "shared" ? "Общий" : "Не указано";
  if (choice === "absent") return missing[field];
  return choice === "private" ? "Не видно" : choice === "visible" ? "Видно" : "Не указано";
}

export function validPrivacy(value: unknown): value is Privacy {
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.keys(value).length !== fields.length) return false;
  return fields.every(field => Object.hasOwn(value, field) &&
    fieldChoices(field).some(choice => choice === (value as Record<string, unknown>)[field]));
}
export function matchesPrivacy(value: Privacy | undefined, selected: Field[] = []) {
  return selected.every(field => value?.[field] === "private");
}
export function privacySummary(value?: Privacy) {
  if (!value) return "";
  const hidden = zones.filter(field => value[field] === "private").map(field => zoneNames[field].toLowerCase());
  const text = hidden.length ? new Intl.ListFormat("ru").format(hidden) : "";
  return [
    text && text[0].toUpperCase() + text.slice(1) + (hidden.length === 1 ? " скрыта от соседей" : " скрыты от соседей"),
    value.yard === "private" && "Отдельный участок",
  ].filter(Boolean).join(" · ");
}

export const examplePrivacy: PrivacyMap = {
  pine: { terrace: "private", tub: "visible", bedroom: "private", yard: "shared" },
  forest: { terrace: "unknown", tub: "absent", bedroom: "private", yard: "private" },
  rock: { terrace: "private", tub: "private", bedroom: "visible", yard: "private" },
};
