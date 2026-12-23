import { useState, type ReactNode } from "react";
import { dateKey, type Trip } from "@/lib/hemme";

type Selection = {
  today: string;
  trip: Trip;
  change: (next: Trip) => void;
};

const monthLabel = new Intl.DateTimeFormat("ru", {
  month: "long",
  year: "numeric",
});
const dayLabel = new Intl.DateTimeFormat("ru", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

export function CabinCalendar({
  isOccupied,
  initialDate,
  selection,
  overview,
}: {
  isOccupied: (start: string, end: string) => boolean;
  initialDate?: string;
  selection?: Selection;
  overview?: {
    today: string;
    renderNight: (date: Date, current: string, next: string, occupied: boolean, label: string) => ReactNode;
    legend: ReactNode;
  };
}) {
  const today = selection?.today ?? overview?.today ?? dateKey(new Date());
  const initial = selection?.trip.start || initialDate || today;
  const [month, setMonth] = useState(
    () => new Date(initial.slice(0, 7) + "-01T12:00"),
  );
  const choosingEnd = !!selection?.trip.start && !selection.trip.end;
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const days = new Date(year, monthIndex + 1, 0, 12).getDate();
  const offset = (month.getDay() + 6) % 7;
  function move(delta: number) {
    setMonth(new Date(year, monthIndex + delta, 1, 12));
  }
  return (
    <section className="month-calendar" aria-label="Календарь доступности">
      <div className="row">
        <h3 aria-live="polite">{monthLabel.format(month)}</h3>
        <div className="calendar-controls">
          {overview && dateKey(month).slice(0, 7) !== today.slice(0, 7) && (
            <button type="button" onClick={() => setMonth(new Date(today.slice(0, 7) + "-01T12:00"))}>
              Сегодня
            </button>
          )}
          <button
            type="button"
            aria-label="Предыдущий месяц"
            disabled={
              !!selection && dateKey(month).slice(0, 7) <= today.slice(0, 7)
            }
            onClick={() => move(-1)}
          >
            ‹
          </button>
          <button
            type="button"
            aria-label="Следующий месяц"
            onClick={() => move(1)}
          >
            ›
          </button>
        </div>
      </div>
      <div className="calendar-grid">
        {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((d) => (
          <small key={d}>{d}</small>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <span key={"gap" + i} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const date = new Date(year, monthIndex, i + 1, 12);
          const current = dateKey(date);
          const next = dateKey(new Date(year, monthIndex, i + 2, 12));
          const blocked = isOccupied(current, next);
          const text = dayLabel.format(date);
          const label = text + (blocked ? ", ночь занята" : ", ночь свободна");
          if (overview) return overview.renderNight(date, current, next, blocked, label);
          const selected =
            selection?.trip.start === current ||
            selection?.trip.end === current;
          const inRange =
            !!selection &&
            selection.trip.start < current &&
            current < selection.trip.end;
          const className = [
            "calendar-day",
            blocked && "booked-night",
            selected && "endpoint",
            inRange && "in-stay",
          ]
            .filter(Boolean)
            .join(" ");
          if (!selection)
            return (
              <span
                key={current}
                className={className}
                aria-label={label}
                title={label}
              >
                {i + 1}
              </span>
            );
          const invalid = choosingEnd
            ? current <= selection.trip.start ||
              isOccupied(selection.trip.start, current)
            : blocked;
          return (
            <button
              type="button"
              key={current}
              className={className}
              aria-label={label}
              aria-pressed={selected}
              disabled={current < today || invalid}
              onClick={() =>
                selection.change(
                  choosingEnd
                    ? { ...selection.trip, end: current }
                    : { ...selection.trip, start: current, end: "" },
                )
              }
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      {overview ? overview.legend : (
        <small className="calendar-legend">Штриховкой отмечены занятые ночи.</small>
      )}
      {selection && (
        <div className="calendar-selection">
          <p aria-live="polite">
            {choosingEnd
              ? "Выберите день выезда"
              : selection.trip.end
                ? "Выберите новый заезд, чтобы изменить даты"
                : "Выберите день заезда"}
          </p>
          {choosingEnd && (
            <button
              type="button"
              className="text-button"
              onClick={() =>
                selection.change({ ...selection.trip, start: "", end: "" })
              }
            >
              Выбрать другой заезд
            </button>
          )}
        </div>
      )}
    </section>
  );
}
