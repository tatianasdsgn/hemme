import type { Booking } from "./hemme";

// The calendar is scoped to one accessible cabin by HemmeApp. A checkout
// belongs in the agenda, but does not occupy the night that follows it.
export function recordsForNight(records: Booking[], day: string) {
  return records.filter(b => b.status !== "declined" && b.start <= day && day < b.end);
}

export function upcomingEvents(records: Booking[], today: string) {
  return records
    .filter(b => b.status === "approved" && b.end >= today)
    .flatMap(booking => [
      { booking, date: booking.start, time: "15:00", title: "Заезд" },
      { booking, date: booking.end, time: "12:00", title: "Выезд" },
    ])
    .filter(event => event.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
    .slice(0, 2);
}
