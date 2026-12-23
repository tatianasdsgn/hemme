import { expect, it } from "vitest";
import { cabins, tripPrice, type Booking } from "@/lib/hemme";
import { recordsForNight, upcomingEvents } from "@/lib/owner-calendar";

const stay: Booking = {
  id: "a", cabin: "pine", start: "2027-01-30", end: "2027-02-01",
  status: "approved", adults: 1, children: 0, comment: "",
};
const next: Booking = { ...stay, id: "b", start: stay.end, end: "2027-02-03" };
const waiting: Booking = { ...next, id: "c", status: "pending" };
const refused: Booking = { ...next, id: "d", status: "declined" };

it("shows all requests on a night but no declined stays or departing guests", () => {
  const records = [stay, next, waiting, refused];
  expect(recordsForNight(records, "2027-01-31")).toEqual([stay]);
  expect(recordsForNight(records, stay.end)).toEqual([next, waiting]);
  expect(recordsForNight(records, next.end)).toEqual([]);
  expect(tripPrice(cabins[0], stay)).toBe(16800);
});

it("orders confirmed departures before arrivals on the same day and skips past events", () => {
  const records = [waiting, next, refused, stay];
  expect(upcomingEvents(records, stay.end).map(e => [e.time, e.booking.id]))
    .toEqual([["12:00", "a"], ["15:00", "b"]]);
  expect(upcomingEvents(records, "2027-02-02").map(e => e.date)).toEqual([next.end]);
  expect(upcomingEvents(records, "2027-02-04")).toEqual([]);
  expect(upcomingEvents([waiting, refused], "2027-02-01")).toEqual([]);
});
