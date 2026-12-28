import { PrivacyControl } from "./cabin-privacy";
import { useLayoutEffect, useRef, useState } from "react";
import {
  datesText, occupied, priceText, statusLabels, tripPrice, type Booking, type Cabin,
} from "@/lib/hemme";
import { recordsForNight, upcomingEvents } from "@/lib/owner-calendar";
import { BookingCard } from "./booking-card";
import { CabinCalendar } from "./cabin-calendar";
import { Icon } from "./cabin-card";
import { KitDialog } from "./kit-dialog";
import styles from "./owner-calendar.module.css";

type Props = {
  cabin: Cabin;
  records: Booking[];
  today: string;
  isOccupied: (start: string, end: string) => boolean;
  decide: (id: string, status: "approved" | "declined") => void;
  busy: boolean;
  error?: string;
  example?: boolean;
};

type List = { kind: "requests" | "bookings" } | { kind: "night"; date: string; next: string };
type Panel = List | { kind: "detail"; id: string; from?: List };

const fullDate = new Intl.DateTimeFormat("ru", { day: "numeric", month: "long" });
const agendaDate = new Intl.DateTimeFormat("ru", { weekday: "short", day: "numeric", month: "long" });
const dateLabel = (date: string) => fullDate.format(new Date(date + "T12:00"));
const guestName = (b: Booking) => b.guestSummary?.name?.trim() || "Гость";

function RecordRow({ booking, cabin, conflict, open }: {
  booking: Booking;
  cabin: Cabin;
  conflict: boolean;
  open: () => void;
}) {
  const name = guestName(booking);
  return (
    <button type="button" className={styles.item} onClick={open} aria-haspopup="dialog">
      <span className={styles.avatar} aria-hidden="true">{Array.from(name)[0]}</span>
      <span className={styles.copy}>
        <span className={styles.line}>
          <strong>{name}</strong>
          <small className={styles.badge} data-status={booking.status}>
            {conflict ? "Даты заняты" : booking.status === "pending" ? "Нужен ответ" : statusLabels[booking.status]}
          </small>
        </span>
        <span className={styles.dates}>
          {datesText(booking.start, booking.end)} · {priceText(tripPrice(cabin, booking))}
        </span>
      </span>
      <Icon name="chevron" />
    </button>
  );
}

function OwnerLegend() {
  return (
    <div className={styles.legend}>
      <span><i />Свободно</span>
      <span><i data-pending />Заявка</span>
      <span><i data-booked />Занято</span>
      <p>Заявка не занимает ночи до подтверждения.</p>
    </div>
  );
}

export function OwnerCalendar({
  cabin, records, today, isOccupied: calendarBusy, busy, decide, error, example,
}: Props) {
  const [panel, setPanel] = useState<Panel | null>(null);
  const [decisionId, setDecisionId] = useState<string | null>(null);
  // The shared availability endpoint omits past stays. Owners can still
  // inspect their history when they page back to an earlier month.
  const isOccupied = (start: string, end: string) =>
    calendarBusy(start, end) || occupied(records, cabin.id, start, end);
  function submit(id: string, status: "approved" | "declined") {
    setDecisionId(id);
    decide(id, status);
  }
  // The snapshot and local store both supply records in order of arrival.
  const pending = records.filter(b => b.status === "pending");
  const events = upcomingEvents(records, today);
  // Resolve IDs against the latest snapshot, including changes made by another user.
  const detail = panel?.kind === "detail" ? records.find(b => b.id === panel.id) : undefined;
  const clash = detail?.status === "pending" && isOccupied(detail.start, detail.end);
  const list = panel?.kind === "requests" ? pending
    : panel?.kind === "night" ? recordsForNight(records, panel.date)
    : panel?.kind === "bookings" ? records.slice().reverse() : [];
  const title = panel?.kind === "requests" ? "Все заявки"
    : panel?.kind === "bookings" ? "Брони и заявки"
    : panel?.kind === "night" ? dateLabel(panel.date)
    : detail?.status === "approved" ? "Бронь" : "Заявка";

  const home = useRef<HTMLElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  useLayoutEffect(() => {
    const root = home.current;
    if (!root) return;
    if (!panel && opener.current) {
      const fallback = root.querySelector<HTMLElement>("h1");
      const next = root.querySelector<HTMLElement>('section[aria-label="Заявки"] button');
      (opener.current.isConnected ? opener.current : next ?? fallback)?.focus();
      opener.current = null;
    } else if (panel && decisionId && (detail?.status !== "pending" || error)) {
      root.querySelector<HTMLElement>('dialog [role="alert"], dialog [role="status"]')?.focus();
    } else if (panel) {
      root.querySelector<HTMLElement>("dialog .filter-heading button")?.focus();
    }
  }, [panel, decisionId, detail?.status, error]);

  function row(booking: Booking, from?: List) {
    return <RecordRow key={booking.id} booking={booking} cabin={cabin}
      conflict={booking.status === "pending" && isOccupied(booking.start, booking.end)}
      open={() => setPanel({ kind: "detail", id: booking.id, from })} />;
  }

  function night(date: Date, current: string, next: string, booked: boolean, label: string) {
    const matches = recordsForNight(records, current);
    const requested = matches.some(b => b.status === "pending");
    const stay = matches.find(b => b.status === "approved");
    const day = date.getDay();
    const number = date.getDate();
    const open = () => setPanel(matches.length === 1
      ? { kind: "detail", id: matches[0].id }
      : { kind: "night", date: current, next });
    return (
      <button key={current} type="button" className={styles.night} onClick={open}
        aria-label={label + (requested ? ", есть заявка" : "")} aria-haspopup="dialog"
        aria-current={current === today ? "date" : undefined}
        disabled={!booked && !requested && current < today}>
        <span data-booked={booked || undefined} data-pending={requested || undefined}
          data-left={stay && day !== 1 && number > 1 && stay.start < current || undefined}
          data-right={stay && day !== 0 && next.slice(-2) !== "01" && next < stay.end || undefined}>
          {number}
        </span>
      </button>
    );
  }

  return (
    <section ref={home} className={styles.home} onClickCapture={event => {
      if (!panel) opener.current = (event.target as Element).closest<HTMLButtonElement>('button[aria-haspopup="dialog"]');
    }}>
      <header>
        <div className={styles.brand}>
          <img src="/hemme/logo-dark.svg" width="65" height="16" alt="Hemme" />
          <small>{example && "Пример · "}{cabin.name}</small>
          <PrivacyControl cabin={cabin.id}/>
        </div>
        <div className="row">
          <h1 tabIndex={-1}>Календарь</h1>
          <button type="button" className="secondary" aria-haspopup="dialog"
            onClick={() => setPanel({ kind: "bookings" })}>
            <Icon name="bookings" />Брони
          </button>
        </div>
      </header>
      {pending.length > 0 && (
        <section className={styles.queue} aria-label="Заявки">
          <h2>Заявки</h2>
          {pending.slice(0, 2).map(b => row(b))}
          {pending.length > 2 && (
            <button type="button" className={styles.all} aria-haspopup="dialog"
              onClick={() => setPanel({ kind: "requests" })}>
              Показать все <span>({pending.length})</span>
            </button>
          )}
        </section>
      )}
      <section className={styles.agenda} aria-label="Ближайшие дела">
        <div className="row">
          <h2>Ближайшие дела</h2>
          <small>{agendaDate.format(new Date(today + "T12:00"))}</small>
        </div>
        {events.length ? (
          <div className={styles.events}>
            {events.map(event => (
              <button key={event.booking.id + event.title} type="button" className={styles.item}
                aria-haspopup="dialog" onClick={() => setPanel({ kind: "detail", id: event.booking.id })}>
                <strong>{event.time}</strong>
                <span className={styles.copy}>
                  <strong>{event.title} · {guestName(event.booking)}</strong>
                  <small>{event.date === today ? "Сегодня" : dateLabel(event.date)} · {event.title === "Заезд"
                    ? "Подготовить дом" : "Осмотреть дом"}</small>
                </span>
                <Icon name="chevron" />
              </button>
            ))}
          </div>
        ) : <p className="muted">Пока нет заездов и выездов</p>}
      </section>
      <div className={styles.month}>
        <CabinCalendar isOccupied={isOccupied}
          overview={{ today, renderNight: night, legend: <OwnerLegend /> }} />
      </div>
      {panel && (
        <KitDialog title={title} variant={styles.sheet} close={() => { setDecisionId(null); setPanel(null); }}>
          {panel.kind === "detail" ? (
            <>
              {panel.from && <button type="button" className={styles.back}
                onClick={() => setPanel(panel.from ?? null)}>К списку</button>}
              {detail ? (
                <>
                  <BookingCard booking={detail}>
                    <strong>Итого {priceText(tripPrice(cabin, detail))}</strong>
                    {detail.status === "pending" && (
                      <>
                        <p>{clash ? "Даты заняты. Подтвердить заявку нельзя." : "Даты свободны в Hemme"}</p>
                        {decisionId === detail.id && error && <p role="alert" tabIndex={-1}>{error}</p>}
                      </>
                    )}
                    {example ? (
                      <a className="text-button" href={"#bookings/single/" + detail.id}>Как видит гость</a>
                    ) : detail.status === "approved" && (
                      <a className="primary" href={"#owner-trip/" + detail.id + "/chat"}>Открыть чат с гостем</a>
                    )}
                  </BookingCard>
                  {detail.status === "pending" && (
                    <div className={styles.decisions} aria-busy={busy}>
                      <button type="button" className="primary" disabled={busy || clash}
                        onClick={() => submit(detail.id, "approved")}>
                        Подтвердить за {priceText(tripPrice(cabin, detail))}
                      </button>
                      <button type="button" className="secondary" disabled={busy}
                        onClick={() => submit(detail.id, "declined")}>Отклонить</button>
                    </div>
                  )}
                </>
              ) : <p role="status" tabIndex={-1}>Заявка больше недоступна. Вернитесь к календарю.</p>}
            </>
          ) : (
            <>
              {panel.kind === "night" && (
                <p>{isOccupied(panel.date, panel.next)
                  ? "Ночь занята" : "Ночь свободна"} · {dateLabel(panel.date)} — {dateLabel(panel.next)}</p>
              )}
              {list.length > 0 ? (
                <div className={styles.list}>{list.map(b => row(b, panel))}</div>
              ) : panel.kind !== "night" && <p>Заявок пока нет. Здесь появятся запросы гостей.</p>}
            </>
          )}
          {example && <small className="muted">Это пример. Решения видны только в этой вкладке.</small>}
        </KitDialog>
      )}
    </section>
  );
}
