import { expect, test } from "vitest";
import { occupied, type Booking } from "@/lib/hemme";

test("занимают даты только подтверждённые заявки этого домика, день выезда свободен", () => {
  const booking: Booking = {
    id: "1",
    cabin: "pine",
    status: "approved",
    start: "2026-12-12",
    end: "2026-12-14",
    adults: 2,
    children: 0,
    comment: "",
  };
  expect(occupied([booking], "pine", "2026-12-13", "2026-12-15")).toBe(true);
  expect(occupied([booking], "pine", "2026-12-14", "2026-12-15")).toBe(false);
  expect(occupied([booking], "forest", "2026-12-12", "2026-12-14")).toBe(false);
  expect(
    occupied(
      [{ ...booking, status: "pending" }],
      "pine",
      "2026-12-12",
      "2026-12-14",
    ),
  ).toBe(false);
});
