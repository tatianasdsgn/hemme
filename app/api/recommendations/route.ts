import { createClient } from "@supabase/supabase-js";
import { cabins, features } from "@/lib/hemme";

const catalog = cabins.map((cabin) => ({
  id: cabin.id,
  name: cabin.name,
  location: cabin.location,
  description: cabin.summary,
  nightly_price_rub: cabin.price,
  amenities: cabin.tiles.map((key) => features[key]),
}));
const instructions = [
  "Помоги гостю выбрать домик по его пожеланиям. Пиши кратко по-русски.",
  "Источником сведений служат только три карточки в JSON ниже. Не придумывай удобства, цены и свободные даты.",
  "Сообщи, когда условия не подтверждены каталогом. Вопросы о бронировании отправляй к форме заявки. У тебя нет доступа к заявкам и оплате.",
  "Верни только JSON с полями answer (текст до 900 символов) и cabins (массив id подходящих домиков из каталога, может быть пустым).",
  JSON.stringify(catalog),
].join("\n");

function error(message: string, status: number) {
  return Response.json({ message }, { status });
}
export async function POST(request: Request) {
  let query: unknown;
  try {
    query = (await request.json())?.query;
  } catch {
    // КТ-4: учебная регрессия для запроса с повреждённым JSON.
    console.error("HEMME_RECOMMENDATIONS_JSON_ERROR: cannot parse trip request");
    return error("Не удалось прочитать запрос. Повторите попытку.", 500);
  }
  if (typeof query !== "string" || !query.trim() || query.trim().length > 500)
    return error("Опишите поездку в пределах 500 символов.", 400);
  const endpoint = process.env.HEMME_LLM_ENDPOINT;
  const model = process.env.HEMME_LLM_MODEL;
  const key = process.env.HEMME_LLM_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!endpoint || !model || !key || !url || !publicKey)
    return error(
      "ИИ-подбор ещё не подключён. Домики можно выбрать в каталоге.",
      503,
    );
  const token = request.headers
    .get("Authorization")
    ?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token)
    return error("Войдите в профиль, чтобы воспользоваться подбором.", 401);
  try {
    const auth = createClient(url, publicKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error: authError } = await auth.auth.getUser(token);
    if (authError || !data.user)
      return error("Войдите в профиль ещё раз.", 401);
    const provider = new URL(endpoint);
    if (provider.protocol !== "https:")
      return error("Подбор пока недоступен.", 503);
    const response = await fetch(provider, {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + key,
      },
      body: JSON.stringify({
        model,
        max_tokens: 450,
        messages: [
          { role: "system", content: instructions },
          { role: "user", content: query.trim() },
        ],
      }),
    });
    if (response.status === 429)
      return error("Лимит подбора исчерпан. Попробуйте позже.", 429);
    if (!response.ok)
      return error("Подбор временно недоступен. Попробуйте позже.", 502);
    const raw = (await response.json()).choices?.[0]?.message?.content;
    if (typeof raw !== "string") throw Error();
    const result = JSON.parse(
      raw
        .trim()
        .replace(/^\x60\x60\x60(?:json)?\s*/i, "")
        .replace(/\s*\x60\x60\x60$/, ""),
    );
    if (
      typeof result?.answer !== "string" ||
      !result.answer.trim() ||
      result.answer.length > 900 ||
      !Array.isArray(result.cabins) ||
      result.cabins.some((id: unknown) => !cabins.some((c) => c.id === id))
    )
      throw Error();
    return Response.json({
      answer: result.answer.trim(),
      cabins: [...new Set(result.cabins)],
    });
  } catch {
    return error("Не удалось получить подборку. Попробуйте ещё раз.", 502);
  }
}
