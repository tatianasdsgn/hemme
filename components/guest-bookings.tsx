import type { Booking } from "@/lib/hemme";
import { BookingCard } from "./booking-card";
import { EmptyCollection } from "./empty-collection";

type GuestActions = {
  edit: (booking: Booking) => void;
  cancel: (booking: Booking) => void;
  busy: boolean;
};

export function GuestBookings({ records, actions }: {
  records: Booking[];
  actions?: GuestActions;
}) {
  if (!records.length) return <EmptyCollection bookings preview={!actions} />;
  return (
    <section className="inner booking-list">
      <div className="collection-brand booking-list-brand">
        <img src="/hemme/logo-dark.svg" width="65" height="16" alt="Hemme" />
      </div>
      <h1>Бронирования</h1>
      <div className="records">
        {records.slice().reverse().map((b) => (
          <BookingCard key={b.id} booking={b}>
            {!actions ? (
              <>
                <p className="muted">Пример заявки. Данные не сохраняются.</p>
                <a href="#admin" className="primary">Как видит администратор</a>
              </>
            ) : b.status === "approved" ? (
              <a className="primary" href={"#trip/" + b.id + "/overview"}>Открыть поездку</a>
            ) : b.status === "pending" && (
              <div className="actions">
                <button className="secondary" onClick={() => actions.edit(b)}>Изменить</button>
                <button className="secondary" disabled={actions.busy} onClick={() => actions.cancel(b)}>
                  Отменить заявку
                </button>
              </div>
            )}
          </BookingCard>
        ))}
      </div>
    </section>
  );
}
