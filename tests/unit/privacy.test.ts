import { expect, test, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FilterPanel } from "@/components/filter-panel";
import type { PrivacySource } from "@/components/cabin-privacy";
import type { SupabaseClient } from "@supabase/supabase-js";
import { emptyPrivacy, examplePrivacy, matchesPrivacy, privacySummary, validPrivacy } from "@/lib/privacy";
import { matchesFilters, type SearchFilters } from "@/lib/search-filters";
import { readLists } from "@/lib/selections";
import { snapshot } from "@/lib/server/snapshot";

test("До ответа сервера фильтр не показывает ошибку или отсутствие вариантов", () => {
  const count = vi.fn(() => 0);
  const render = (privacy: PrivacySource) => renderToStaticMarkup(createElement(FilterPanel, {
    value: { privacy: ["terrace"] }, privacy, count, anchor: null,
    apply() {}, close() {},
  }));
  const pending = render("loading");
  expect(pending).toContain("Загружаем условия");
  expect(pending).toContain("Проверяем…");
  expect(pending).not.toContain("Не удалось");
  expect(pending).not.toContain("Нет вариантов");
  expect(render("error")).toContain("Не удалось загрузить условия");
  expect(count).not.toHaveBeenCalled();
  const ready = render({});
  expect(ready).toContain("Владельцы пока не указали");
  expect(ready).toContain("Нет вариантов");
  expect(count).toHaveBeenCalledOnce();
});

test("владелец передаёт ровно четыре условия из допустимого набора", () => {
  for (const item of [emptyPrivacy, ...Object.values(examplePrivacy)]) expect(validPrivacy(item)).toBe(true);
  for (const item of [null, {}, [], { ...emptyPrivacy, yard: "visible" }, { ...emptyPrivacy, tub: "shared" },
    { ...emptyPrivacy, bedroom: "<img>" }, { ...emptyPrivacy, cabin_id: "rock" }])
    expect(validPrivacy(item)).toBe(false);
});

test("все отмеченные зоны должны быть скрыты, отсутствующая купель не подходит", () => {
  expect(matchesPrivacy(undefined, [])).toBe(true);
  for (const value of [undefined, emptyPrivacy, examplePrivacy.pine, examplePrivacy.forest])
    expect(matchesPrivacy(value, ["tub"])).toBe(false);
  expect(matchesPrivacy(examplePrivacy.rock, ["tub", "yard", "terrace"])).toBe(true);
  expect(matchesPrivacy(examplePrivacy.rock, ["tub", "bedroom"])).toBe(false);
  expect(privacySummary(emptyPrivacy)).toBe("");
  expect(privacySummary(examplePrivacy.pine)).toBe("Терраса и спальня скрыты от соседей");
});

test("темы и фильтры проверяются вместе", () => {
  const f: SearchFilters = { theme: "У воды", privacy: ["terrace"], amenities: "Кухня" };
  expect(matchesFilters("pine", f, null, examplePrivacy.pine)).toBe(true);
  expect(matchesFilters("rock", f, null, examplePrivacy.rock)).toBe(false);
  expect(matchesFilters("forest", { theme: "Своим кругом" }, null, examplePrivacy.forest)).toBe(true);
  expect(matchesFilters("forest", { theme: "Своим кругом" })).toBe(false);
});

test("из хранилища читаются только известные избранные домики и корректные подборки", () => {
  expect(readLists([null, { id: "two", name: " Двое ", ids: ["pine", "pine", "forest", "bad"] },
    { id: "two", name: "Дубль" }, { id: "a/b", name: "Ссылка" }], ["pine"]))
    .toEqual([{ id: "two", name: "Двое", ids: ["pine"] }]);
});

test("гостевой снимок содержит только публичные условия, при ошибке таблицы календарь остаётся доступен", async () => {
  const rows = vi.fn().mockResolvedValueOnce({ data: [{ cabin_id: "pine", ...examplePrivacy.pine }] })
    .mockResolvedValueOnce({ data: null, error: "offline" });
  const db = {
    rpc: () => ({ order() { return this; }, range: async () => ({
      data: [{ cabin_id: "pine", check_in: "2027-02-12", check_out: "2027-02-14" }],
    }) }),
    from: (table: string) => {
      expect(table).toBe("cabin_privacy");
      return { select: () => ({ in: rows }) };
    },
  } as unknown as SupabaseClient;
  expect(await snapshot(db, null)).toMatchObject({ privacy: { pine: examplePrivacy.pine }, records: [], account: null });
  expect(await snapshot(db, null)).toMatchObject({ privacy: null, dates: [{ cabin: "pine" }] });
});
