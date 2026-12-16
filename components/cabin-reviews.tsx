import { useState, useEffect } from "react";
import { getStay } from "@/lib/stay";
import { cloud } from "@/lib/cloud";
import type { Booking } from "@/lib/hemme";
type Review = {
  id: string;
  author: string;
  date: string;
  stars: number;
  text: string;
};
const sample: Review[] = [
  {
    id: "kit-elena",
    author: "Елена",
    date: "2026-12-01",
    stars: 5,
    text: "С террасы видно озеро. Заселились сами, по фото быстро нашли ключницу.",
  },
  {
    id: "kit-mikhail",
    author: "Михаил",
    date: "2026-11-01",
    stars: 4,
    text: "В доме тепло, на кухне есть всё для завтрака. Вечером указатель у поворота заметить сложнее.",
  },
];
export function useCabinReviews(
  cabin: string | undefined,
  records: Booking[],
  user?: string,
  example = false,
) {
  const [state, setState] = useState<{
    cabin?: string;
    user?: string;
    rows: Review[];
    failed: boolean;
  }>({ rows: [], failed: false });
  useEffect(() => {
    let active = true;
    if (!cabin) return;
    const owned = records.filter(
      (b) =>
        b.cabin === cabin &&
        b.status === "approved" &&
        (!cloud || b.guestId === user),
    );
    Promise.all(
      owned.map(async (b) => {
        const s = await getStay(b.id);
        return s.stage === "finished" && s.rating
          ? {
              id: b.id,
              author: b.guestSummary?.name || "Гость Hemme",
              date: b.end,
              stars: s.rating,
              text: s.review,
            }
          : null;
      }),
    )
      .then((data) => {
        if (active)
          setState({
            cabin,
            user,
            rows: data
              .filter((r): r is Review => r !== null)
              .sort((a, b) => b.date.localeCompare(a.date)),
            failed: false,
          });
      })
      .catch(() => {
        if (active) setState({ cabin, user, rows: [], failed: true });
      });
    return () => {
      active = false;
    };
  }, [cabin, records, user]);
  const current = state.cabin === cabin && state.user === user;
  const reviews = [
    ...(current ? state.rows : []),
    ...((example || !cloud) && cabin === "pine" ? sample : []),
  ];
  const mean = reviews.length
    ? reviews.reduce((total, r) => total + r.stars, 0) / reviews.length
    : null;
  const score =
    mean?.toLocaleString("ru", { maximumFractionDigits: 1 }) ?? null;
  return {
    reviews,
    example,
    mean,
    score,
    failed: current && state.failed,
  };
}
export function CabinReviews({
  reviews,
  example,
  score,
  failed,
}: ReturnType<typeof useCabinReviews>) {
  const plural = new Intl.PluralRules("ru").select(reviews.length);
  return (
    <section className="cabin-reviews">
      <h3>{cloud && !example ? "Ваши отзывы" : "Отзывы гостей"}</h3>
      {score && (
        <p>
          <strong>{score} / 5</strong> · по {reviews.length}{" "}
          {plural === "one" ? "отзыву" : "отзывам"}
        </p>
      )}
      {reviews.map((r) => (
        <article className="panel" key={r.id}>
          <div className="row">
            <strong>{r.author}</strong>
            <span>★ {r.stars} / 5</span>
          </div>
          <small>
            {new Date(r.date + "T12:00").toLocaleDateString("ru", {
              month: "long",
              year: "numeric",
            })}
          </small>
          <p>{r.text}</p>
        </article>
      ))}
      {failed ? (
        <p role="alert">Не удалось загрузить отзывы.</p>
      ) : (
        !reviews.length && <p>Отзывов пока нет.</p>
      )}
    </section>
  );
}
