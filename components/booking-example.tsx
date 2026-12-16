import { useState } from "react";
import { cabins, occupied, type Booking } from "@/lib/hemme";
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
