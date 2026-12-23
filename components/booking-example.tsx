import { useState } from "react";
import { cabins, occupied, type Booking } from "@/lib/hemme";
import { BookingCard } from "./booking-card";
import { OwnerCalendar } from "./owner-calendar";
import { AdminRequests } from "./admin-requests";
import { CabinCalendar } from "./cabin-calendar";
import { GuestBookings } from "./guest-bookings";
import { KitDialog } from "./kit-dialog";

// Один и тот же пример для ссылок из README и снимков. Только в памяти вкладки.
export const exampleTrip = { start: "2027-02-12", end: "2027-02-14", adults: 2, children: 1 };
export const exampleBooking: Booking = {
  ...exampleTrip, id: "example", cabin: "pine", comment: "Приедем после обеда", status: "pending",
};

export function BookingExample({ screen, initial }: {
  screen: "bookings" | "admin";
  initial: Booking;
}) {
  const [record, setRecord] = useState(initial);
  const [cabin, setCabin] = useState(initial.cabin);
  const [calendar, setCalendar] = useState(false);
  if (screen === "bookings") return <GuestBookings records={[record]} />;
  const isOccupied = (start: string, end: string) => occupied([record], cabin, start, end);
  return (
    <>
      <AdminRequests
        cabins={cabins}
        today="2027-02-11"
        cabin={cabin}
        selectCabin={setCabin}
        records={record.cabin === cabin ? [record] : []}
        isOccupied={isOccupied}
        openCalendar={() => setCalendar(true)}
        calendarOpen={calendar}
        busy={false}
        decide={(_, status) => setRecord({ ...record, status })}
        exampleMonth={initial.start}
      />
      {calendar && (
        <KitDialog title="Занятость домика" close={() => setCalendar(false)}>
          <CabinCalendar isOccupied={isOccupied} initialDate={initial.start} />
        </KitDialog>
      )}
    </>
  );
}

// Separate from the single-request coursework links. No session, API or storage.
const ownerExamples: Booking[] = [
  { ...exampleBooking, id: "checkout", start: "2027-02-09", end: "2027-02-11",
    status: "approved", guestSummary: { name: "Мария" }, comment: "" },
  { ...exampleBooking, id: "first", guestSummary: { name: "Ирина" },
    comment: "Будем около семи вечера. Можно подготовить детскую кроватку?" },
  { ...exampleBooking, id: "second", start: "2027-02-16", end: "2027-02-19",
    guestSummary: { name: "Антон" }, children: 0, comment: "" },
  { ...exampleBooking, id: "third", start: "2027-02-13", end: "2027-02-15",
    guestSummary: { name: "Ольга" }, children: 0, comment: "Можно приехать после 18:00?" },
];

export function OwnerExample({ screen, guest, today }: {
  screen: "admin" | "bookings";
  guest?: string;
  today: string;
}) {
  const [records, setRecords] = useState(ownerExamples);
  const cabin = cabins.find(c => c.id === exampleBooking.cabin)!;
  if (screen === "bookings") {
    const booking = records.find(b => b.id === guest) ?? records[0];
    return (
      <section className="inner booking-list">
        <h1>Бронирования</h1>
        <BookingCard booking={booking}>
          <p className="muted">Пример заявки. Данные не сохраняются.</p>
          <a className="primary" href="#admin/single">Как видит администратор</a>
        </BookingCard>
      </section>
    );
  }
  return (
    <OwnerCalendar
      cabin={cabin}
      records={records}
      today={today}
      isOccupied={(a, b) => occupied(records, cabin.id, a, b)}
      busy={false}
      example
      decide={(id, status) => setRecords(all => all.map(b =>
        b.id === id && b.status === "pending" &&
        (status === "declined" || !occupied(all, b.cabin, b.start, b.end))
          ? { ...b, status } : b
      ))}
    />
  );
}
