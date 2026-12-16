import { cabins, priceText, type Cabin } from "./hemme";

// Фильтруем только явную верхнюю границу за ночь. Общая сумма поездки
// или дата выезда не определяют допустимую цену одной ночи.
export function nightlyOptions(query: string): Cabin[] {
  const text = query.toLowerCase().replace(/\s+/g, " ");
  const limit = text.match(
    /(?:^|[^а-яё])(?:до|не дороже|не больше|улож\S* в|есть только|максимум|бюджет) (\d+(?: \d{3})*)(?:[,.](\d+))? *(тыс[а-яё]*\.?)? *(?:₽|руб[а-яё]*\.?)? *(?:за ночь|в сутки|\/ночь)(?![а-яё])/,
  );
  if (!limit) return cabins;
  const rubles = Number(limit[1].replaceAll(" ", "") + "." + (limit[2] ?? "0"));
  const maxPrice = rubles * (limit[3] ? 1000 : 1);
  return cabins.filter((cabin) => cabin.price <= maxPrice);
}

const amenities: [string, RegExp][] = [
  ["terrace", /террас/i],
  ["sauna", /(?:^|[^а-яё])бан[яеиюь]/i],
  ["kitchen", /кухн/i],
  ["grill", /мангал/i],
  ["sup", /(?:^|[^а-яё])сап(?:[аыуео]|\s|$|[,.!?])/i],
  ["windows", /панорамн\S* ок/i],
  ["parking", /парковк/i],
];

// Если модель перенесла удобство из чужой карточки, показываем
// проверенное описание выбранного домика. Это проверка известных удобств.
export function checkSelection(answer: string, ids: string[], options: Cabin[]) {
  const selected = [...new Set(ids)];
  const matches = options.filter((cabin) => selected.includes(cabin.id));
  const outside = cabins.some((cabin) =>
    !options.includes(cabin) && answer.toLowerCase().includes(cabin.name.toLowerCase()),
  );
  if (matches.length !== selected.length || outside) {
    return {
      answer: "Я не нашла точного совпадения в твоём бюджете. Какое условие можно изменить?",
      cabins: [], source: "catalog",
    };
  }
  const [cabin] = matches;
  if (matches.length === 1 && amenities.some(([key, word]) =>
    word.test(answer) && !cabin.tiles.includes(key),
  )) {
    return {
      answer: `Присмотрись к домику «${cabin.name}». ${cabin.summary}. От ${priceText(cabin.price)} за ночь.`,
      cabins: selected, source: "catalog",
    };
  }
  return { answer, cabins: selected };
}
