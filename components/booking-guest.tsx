import { useEffect, useState } from "react";
import { getPrefs } from "@/lib/stay";
import { type GuestSummary } from "@/lib/hemme";

export function GuestSummaryList({ value }: { value: GuestSummary }) {
  const labels = {
    name: "Основной гость",
    food: "Пищевые предпочтения",
    breakfast: "К завтраку",
    room: "Для проживания",
  };
  return (
    <dl className="guest-summary">
      {(Object.keys(labels) as (keyof GuestSummary)[])
        .filter((k) => value[k])
        .map((k) => (
          <div key={k}>
            <dt>{labels[k]}</dt>
            <dd>{value[k]}</dd>
          </div>
        ))}
    </dl>
  );
}

export function BookingGuest({
  confirm,
}: {
  confirm: (value: GuestSummary | null) => void;
}) {
  const [profile, setProfile] = useState<GuestSummary | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    getPrefs()
      .then((p) => {
        if (!active) return;
        setProfile({
          name: [p.first, p.last].filter(Boolean).join(" "),
          food: p.food,
          breakfast: p.breakfast,
          room: p.room,
        });
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, []);
  if (error)
    return (
      <p role="alert">
        Не удалось загрузить профиль. Заявку можно отправить без пожеланий.
      </p>
    );
  if (!profile) return <p role="status">Загружаем данные профиля…</p>;
  if (!Object.values(profile).some(Boolean))
    return (
      <>
        <p>В профиле пока нет имени и пожеланий для хозяина.</p>
        <a href="#personal" className="secondary">
          Заполнить профиль
        </a>
      </>
    );
  return (
    <>
      <p>Эти сведения увидит администратор объекта в вашей заявке.</p>
      <GuestSummaryList value={profile} />
      <button
        type="button"
        className="primary"
        onClick={() => confirm(profile)}
      >
        Добавить данные к заявке
      </button>
    </>
  );
}
