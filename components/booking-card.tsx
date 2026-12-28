import Image from "next/image";
import type { ReactNode } from "react";
import { cabins, datesText, guestsText, statusLabels, type Booking } from "@/lib/hemme";
import { GuestSummaryList } from "./booking-guest";

export function BookingCard({ booking, children }: { booking: Booking; children: ReactNode }) {
  const cabin = cabins.find((c) => c.id === booking.cabin);
  if (!cabin) return null;
  return (
    <article className="booking-block">
      <div className="booking-lead">
        <Image src={"/hemme/" + cabin.id + ".png"} alt="" width={72} height={64} />
        <div>
          <span className={"status " + booking.status} role="status" tabIndex={-1}>
            {statusLabels[booking.status]}
          </span>
          <h3>{cabin.name}</h3>
        </div>
      </div>
      <p>{datesText(booking.start, booking.end)} · {guestsText(booking)}</p>
      {booking.guestSummary && <GuestSummaryList value={booking.guestSummary} />}
      {booking.comment && <p className="note">{booking.comment}</p>}
      {children}
    </article>
  );
}
