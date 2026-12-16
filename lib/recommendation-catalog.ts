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
  // При жёстком требовании к берегу лесной домик не годится даже в бюджете.
  const waterfront = /(?:прямо|обязательно|только) у воды(?![а-яё])/.test(text)
    && !/(?:^|\s)(?:не|или|либо)\s/.test(text);
  return cabins.filter((cabin) =>
    cabin.price <= maxPrice && (!waterfront || cabin.tiles.includes("water")),
  );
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
  const excluded = cabins.filter((cabin) => !options.some((item) => item.id === cabin.id));
  const outside = excluded.some((cabin) => answer.toLowerCase().includes(cabin.name.toLowerCase()));
  const formal = /(?:^|[^а-яё])(?:вы|ваш[аиуе]?|вам|вас|уточните|посмотрите|откройте|выберите|проверьте|расскажите|попробуйте|отправьте)(?![а-яё])/i.test(answer);
  if (matches.length !== selected.length || outside || (formal && !options.length)) {
    return {
      answer: "Я не нашла точного совпадения в твоём бюджете. Какое условие можно изменить?",
      cabins: [], source: "catalog",
    };
  }
  const [cabin] = matches;
  const unsupported = cabin && amenities.some(([key, word]) =>
    word.test(answer) && !cabin.tiles.includes(key),
  );
  if (matches.length === 1 && (formal || unsupported)) {
    return {
      answer: `Присмотрись к домику «${cabin.name}». ${cabin.summary}. От ${priceText(cabin.price)} за ночь.`,
      cabins: selected, source: "catalog",
    };
  }
  return { answer, cabins: selected };
}
