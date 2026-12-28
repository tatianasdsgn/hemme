import { PrivacyControl } from "./cabin-privacy";
import type { Booking, Cabin } from "@/lib/hemme";
import { BookingCard } from "./booking-card";
import { OwnerCalendar } from "./owner-calendar";
import { CabinCalendar } from "./cabin-calendar";

type Props = {
  cabins: Cabin[];
  cabin: string;
  selectCabin: (id: string) => void;
  records: Booking[];
  isOccupied: (start: string, end: string) => boolean;
  openCalendar: React.MouseEventHandler<HTMLButtonElement>;
  calendarOpen: boolean;
  busy: boolean;
  decide: (id: string, status: "approved" | "declined") => void;
  exampleMonth?: string;
  today: string;
  error?: string;
};

export function AdminRequests({
  cabins, cabin, selectCabin, records, isOccupied, openCalendar, calendarOpen,
  busy, decide, exampleMonth, today, error,
}: Props) {
  if (cabins.length === 1 && cabins[0].id === cabin) {
    return (
      <OwnerCalendar
        key={cabin}
        cabin={cabins[0]}
        records={records}
        today={today}
        isOccupied={isOccupied}
        busy={busy}
        decide={decide}
        error={error}
      />
    );
  }
  return (
    <section className="inner admin-layout">
      <h1>Заявки гостей</h1>
      <aside className="availability">
        <label className="object-select">
          Объект администратора
          <select value={cabin} onChange={(e) => selectCabin(e.target.value)}>
            {cabins.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        {cabin && (
          <>
            <PrivacyControl key={cabin} cabin={cabin}/>
            {!calendarOpen && (
              <div className="inline-calendar">
                <CabinCalendar isOccupied={isOccupied} initialDate={exampleMonth} />
              </div>
            )}
            <button type="button" className="secondary" onClick={openCalendar}>
              Календарь домика
            </button>
          </>
        )}
      </aside>
      <div className="records">
        {records.length ? records.slice().reverse().map((b) => {
          const clash = isOccupied(b.start, b.end);
          return (
            <BookingCard key={b.id} booking={b}>
              {exampleMonth && (
                <p className="muted">Пример заявки. Решение видно только в этой вкладке.</p>
              )}
              {b.status === "pending" && (
                <>
                  <p>{clash ? "Даты заняты" : "Даты свободны"}</p>
                  <div className="actions">
                    <button className="primary" disabled={busy || clash}
                      onClick={() => decide(b.id, "approved")}>Подтвердить</button>
                    <button className="secondary" disabled={busy}
                      onClick={() => decide(b.id, "declined")}>Отклонить</button>
                  </div>
                </>
              )}
              {exampleMonth ? (
                <a className="text-button" href="#bookings">Как видит гость</a>
              ) : b.status === "approved" && (
                <a className="primary" href={"#owner-trip/" + b.id + "/chat"}>
                  Открыть чат с гостем
                </a>
              )}
            </BookingCard>
          );
        }) : (
          <div className="panel">
            <h3>Заявок пока нет</h3>
            <p>Здесь появятся заявки гостей этого объекта. Можно выбрать другой домик или обновить список.</p>
            <button className="primary" onClick={() => location.reload()}>Обновить список</button>
          </div>
        )}
      </div>
    </section>
  );
}
