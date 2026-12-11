"use client";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { cloud, writeBooking } from "@/lib/cloud";
import { ScreenStatus, usePreviewState } from "./screen-status";
import { BookingGuest, GuestSummaryList } from "./booking-guest";
import { GuestProfile } from "./guest-profile";
import { TripJourney } from "./trip-journey";
import { searchFilters } from "@/lib/search-filters";
import { ShareSelection } from "./share-selection";
import { AccountPanel } from "./account-panel";
import { useCloudBookings } from "./use-cloud-bookings";
import { CabinCard, Icon } from "./cabin-card";
import { CabinAssistant } from "./cabin-assistant";
import { CabinCalendar } from "./cabin-calendar";
import { TripFields } from "./trip-fields";
import {
  cabins,
  features,
  dateKey,
  datesText,
  guestsText,
  priceText,
  initialTrip,
  occupied,
  readBookings,
  bookingKey,
  statusLabels,
  type Booking,
  type GuestSummary,
  type Cabin,
  type Trip,
} from "@/lib/hemme";

const tabs = [
  ["home", "explore", "Поиск"],
  ["favorites", "favorites", "Избранное"],
  ["bookings", "bookings", "Мои бронирования"],
  ["profile", "profile", "Профиль"],
];
type Sheet =
  | "dates"
  | "guestData"
  | "adminCalendar"
  | "guests"
  | "filters"
  | "zoom"
  | "photos"
  | "info"
  | "terms"
  | null;

function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section className="sheet">
        <div className="row">
          <h2>{title}</h2>
          <button onClick={close} className="close" aria-label="Закрыть">
            ×
          </button>
        </div>
        {children}
      </section>
    </dialog>
  );
}

export default function HemmeApp() {
  const [route, setRoute] = useState("home");
  const [trip, setTrip] = useState<Trip>({
    start: "2026-12-12",
    end: "2026-12-14",
    adults: 2,
    children: 1,
  });
  const [draft, setDraft] = useState(trip);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [draftFilter, setDraftFilter] = useState("");
  const [searched, setSearched] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(["pine", "forest"]);
  const [localRecords, setRecords] = useState<Booking[]>([]);
  const live = useCloudBookings();
  const records = cloud ? live.records : localRecords;
  const ownedCabins = cloud
    ? cabins.filter((c) => live.account?.adminCabins.includes(c.id))
    : cabins;
  const [chosenAdminCabin, setAdminCabin] = useState("pine");
  const adminCabin =
    ownedCabins.find((c) => c.id === chosenAdminCabin)?.id ??
    ownedCabins[0]?.id ??
    "";
  const canAdmin = !cloud || !!live.account?.admin;
  const [editId, setEditId] = useState<string | null>(null);
  const [guestSummary, setGuestSummary] = useState<GuestSummary | null>(null);
  const [comment, setComment] = useState("");
  const [message, setMessage] = useState("");
  const [photo, setPhoto] = useState(0);
  const [busy, setBusy] = useState(false);
  const resultRef = useRef<HTMLElement>(null);
  const [screen, id, tripSection] = route.split("/");
  const cabin = cabins.find((c) => c.id === id);
  const collection =
    tripSection === "favorites"
      ? "#favorites"
      : tripSection?.startsWith("shared:")
        ? "#shared/" +
          tripSection
            .slice(7)
            .split(",")
            .filter((item) => cabins.some((c) => c.id === item))
            .join(",")
        : null;
  const originSuffix = collection && tripSection ? "/" + tripSection : "";
  const active =
    screen === "trip" || screen === "owner-trip"
      ? "bookings"
      : screen === "shared"
        ? "favorites"
        : (screen === "home" || screen === "request") && collection
          ? "favorites"
          : ["personal", "document", "hostview", "history"].includes(screen)
            ? "profile"
            : screen === "request" || id
              ? "home"
              : screen === "admin"
                ? "profile"
                : screen;
  const validDates =
    !!trip.start && trip.start >= dateKey(new Date()) && trip.end > trip.start;
  useEffect(() => {
    setTrip(initialTrip());
    function navigate() {
      const destination = location.hash.slice(1) || "home";
      setRoute(destination);
      if (!destination.startsWith("request/")) {
        setEditId(null);
        setGuestSummary(null);
        setComment("");
      }
      setMessage("");
      setPhoto(0);
      setSheet(null);
      window.scrollTo(0, 0);
    }
    function sync() {
      try {
        if (!cloud) setRecords(readBookings());
        const value = JSON.parse(
          localStorage.getItem("hemme:favorites:v1") ?? '["pine","forest"]',
        );
        if (Array.isArray(value)) setFavorites(value);
      } catch {
        setMessage("Не удалось загрузить сохранённые данные браузера.");
      }
    }
    navigate();
    sync();
    window.addEventListener("hashchange", navigate);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("hashchange", navigate);
      window.removeEventListener("storage", sync);
    };
  }, []);
  function toggle(c: Cabin) {
    const next = favorites.includes(c.id)
      ? favorites.filter((id) => id !== c.id)
      : [...favorites, c.id];
    try {
      localStorage.setItem("hemme:favorites:v1", JSON.stringify(next));
      setFavorites(next);
    } catch {
      setMessage("Не удалось сохранить избранное в браузере.");
    }
  }
  function openSheet(s: Sheet) {
    setDraft(trip);
    setDraftFilter(filter);
    setMessage("");
    setSheet(s);
  }
  function runSearch(e?: FormEvent) {
    e?.preventDefault();
    setSearch(query.trim());
    setSearched(true);
    resultRef.current?.scrollIntoView({ behavior: "smooth" });
  }
  function card(c: Cabin) {
    return (
      <CabinCard
        key={c.id}
        cabin={c}
        detailHref={
          "#home/" +
          c.id +
          (screen === "favorites"
            ? "/favorites"
            : screen === "shared"
              ? "/shared:" + (id ?? "")
              : "")
        }
        favorite={favorites.includes(c.id)}
        toggle={() => toggle(c)}
      />
    );
  }
  async function updateRecords(
    edit: (all: Booking[]) => Booking[],
    after?: () => void,
    remote?: () => Promise<void>,
  ) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    const save = () => {
      const next = edit(readBookings());
      localStorage.setItem(bookingKey, JSON.stringify(next));
      setRecords(next);
    };
    try {
      if (cloud) {
        if (!live.account || !remote)
          throw new Error("Войдите в профиль и повторите действие.");
        await remote();
        await live.refresh();
      } else if (navigator.locks)
        await navigator.locks.request(bookingKey, save);
      else save();
      after?.();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Не удалось сохранить заявку.",
      );
    } finally {
      setBusy(false);
    }
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!cabin) return;
    void updateRecords(
      (all) => {
        if (!validDates || occupied(all, cabin.id, trip.start, trip.end))
          throw new Error(
            "Выберите свободные даты. Выезд должен быть позже заезда.",
          );
        if (editId) {
          const existing = all.find(
            (b) =>
              b.id === editId && b.cabin === cabin.id && b.status === "pending",
          );
          if (!existing) throw new Error("Эта заявка уже обработана.");
          return all.map((b) =>
            b.id === editId
              ? { ...b, ...trip, guestSummary, comment: comment.trim() }
              : b,
          );
        }
        return [
          ...all,
          {
            ...trip,
            id: crypto.randomUUID(),
            cabin: cabin.id,
            guestSummary,
            comment: comment.trim(),
            status: "pending",
          },
        ];
      },
      () => {
        setEditId(null);
        setComment("");
        location.hash = "bookings";
      },
      () => writeBooking("save", editId, cabin.id, trip, comment, guestSummary),
    );
  }
  function decide(id: string, status: "approved" | "declined") {
    void updateRecords(
      (all) => {
        const b = all.find(
          (item) => item.id === id && item.cabin === adminCabin,
        );
        if (!b || b.status !== "pending")
          throw new Error("Заявка уже обработана. Обновите страницу.");
        if (status === "approved" && occupied(all, b.cabin, b.start, b.end))
          throw new Error("Эти даты уже заняты другой бронью.");
        return all.map((item) => (item.id === id ? { ...item, status } : item));
      },
      undefined,
      () => writeBooking(status, id),
    );
  }
  function isBusy(cabinId: string, start: string, end: string) {
    return cloud
      ? live.dates.some(
          (b) => b.cabin === cabinId && b.start < end && start < b.end,
        )
      : occupied(localRecords, cabinId, start, end);
  }
  function cancel(b: Booking) {
    if (!window.confirm("Отменить эту заявку?")) return;
    void updateRecords(
      (all) => {
        if (!all.some((item) => item.id === b.id && item.status === "pending"))
          throw new Error("Заявка уже обработана.");
        return all.filter((item) => item.id !== b.id);
      },
      undefined,
      () => writeBooking("cancel", b.id),
    );
  }
  const found = cabins.filter(
    (c) =>
      (!filter ||
        searchFilters.find((f) => f.label === filter)?.cabins.includes(c.id)) &&
      (!searched ||
        (!isBusy(c.id, trip.start, trip.end) &&
          ("Ленинградская область " + c.name + " " + c.location)
            .toLocaleLowerCase("ru")
            .includes(search.toLocaleLowerCase("ru")))),
  );
  if (filter === "По цене" || filter.startsWith("До "))
    found.sort((a, b) => a.price - b.price);
  const unavailable = !!cabin && isBusy(cabin.id, trip.start, trip.end);
  function renderRecord(b: Booking, admin: boolean) {
    const c = cabins.find((c) => c.id === b.cabin)!;
    const clash = isBusy(b.cabin, b.start, b.end);
    return (
      <article className="booking-block" key={b.id}>
        <div className="booking-lead">
          <img src={"/hemme/" + c.id + ".png"} alt="" />
          <div>
            <span className={"status " + b.status}>
              {statusLabels[b.status]}
            </span>
            <h3>{c.name}</h3>
          </div>
        </div>
        <p>
          {datesText(b.start, b.end)} · {guestsText(b)}
        </p>
        {b.guestSummary && <GuestSummaryList value={b.guestSummary} />}
        {b.comment && <p className="note">{b.comment}</p>}
        {b.status === "approved" && (
          <a
            className="primary"
            href={
              "#" +
              (admin ? "owner-trip" : "trip") +
              "/" +
              b.id +
              "/" +
              (admin ? "chat" : "overview")
            }
          >
            {admin ? "Открыть чат с гостем" : "Открыть поездку"}
          </a>
        )}
        {!admin && b.status === "pending" && (
          <div className="actions">
            <button
              className="secondary"
              onClick={() => {
                setTrip({
                  start: b.start,
                  end: b.end,
                  adults: b.adults,
                  children: b.children,
                });
                setEditId(b.id);
                setGuestSummary(b.guestSummary ?? null);
                setComment(b.comment);
                location.hash = "request/" + c.id;
              }}
            >
              Изменить
            </button>
            <button
              className="secondary"
              disabled={busy}
              onClick={() => cancel(b)}
            >
              Отменить заявку
            </button>
          </div>
        )}
        {admin && b.status === "pending" && (
          <>
            <p>{clash ? "Даты заняты" : "Даты свободны"}</p>
            <div className="actions">
              <button
                className="primary"
                disabled={busy || clash}
                onClick={() => decide(b.id, "approved")}
              >
                Подтвердить
              </button>
              <button
                className="secondary"
                disabled={busy}
                onClick={() => decide(b.id, "declined")}
              >
                Отклонить
              </button>
            </div>
          </>
        )}
      </article>
    );
  }
  const visibleRecords = records.filter((b) =>
    screen === "admin"
      ? canAdmin && b.cabin === adminCabin
      : !cloud || b.guestId === live.account?.id,
  );
  const activeBooking = records.find(
    (b) =>
      b.id === id &&
      b.status === "approved" &&
      (!cloud ||
        (screen === "owner-trip"
          ? live.account?.adminCabins.includes(b.cabin)
          : b.guestId === live.account?.id)),
  );
  const listing = screen === "home" && !id;
  const preview = usePreviewState();
  const formScreen = screen === "request";
  const showStatus =
    (formScreen
      ? preview === "success" || preview === "error"
      : ["loading", "empty", "error"].includes(preview)) ||
    (!!cloud && live.loading && ["admin", "bookings"].includes(screen));
  const title =
    (
      {
        home: cabin?.name ?? "Где остановиться",
        request: "Оформление брони",
        bookings: "Мои бронирования",
        admin: "Заявки гостей",
        favorites: "Избранное",
        profile: "Профиль",
      } as Record<string, string>
    )[screen] ?? "Поездка";
  if ((formScreen || (screen === "home" && id)) && !cabin)
    return (
      <main className="app-shell">
        <section className="inner state-view">
          <h1>Домик не найден</h1>
          <p>
            По этой ссылке больше нельзя открыть домик. Выберите другой в
            каталоге.
          </p>
          <a className="primary" href="#home">
            Вернуться в каталог
          </a>
        </section>
      </main>
    );
  if (showStatus)
    return (
      <main className="app-shell">
        <ScreenStatus
          state={preview || "loading"}
          form={formScreen}
          title={title}
          back="./#home"
        />
      </main>
    );
  return (
    <main className="app-shell">
      {listing && (
        <>
          <header className="hero">
            <div className="hero-picture" />
            <img className="logo" alt="Hemme" src="/hemme/logo-light.svg" />
            <form className="search-form" onSubmit={runSearch}>
              <button
                type="button"
                className="filter-button"
                onClick={() => openSheet("filters")}
              >
                <Icon name="filters" />
                Фильтры{filter ? " · 1" : ""}
              </button>
              <label className="pill field">
                <Icon name="search" />
                <input
                  aria-label="Расположение или домик"
                  list="hemme-districts"
                  placeholder="Ленинградская область"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <datalist id="hemme-districts">
                {[
                  "Приозерский район",
                  "Выборгский район",
                  "Карельский перешеек",
                ].map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
              <div className="search-row">
                <button
                  type="button"
                  className="pill field"
                  onClick={() => openSheet("dates")}
                >
                  <Icon name="calendar" />
                  <span>{datesText(trip.start, trip.end)}</span>
                </button>
                <button
                  type="button"
                  className="pill field"
                  onClick={() => openSheet("guests")}
                >
                  <Icon name="guests" />
                  <span>{guestsText(trip)}</span>
                </button>
              </div>
              <button className="primary find">Найти</button>
            </form>
          </header>
          <section ref={resultRef} className="catalog">
            <h1>
              {searched && found.length === 1 ? "1 домик" : "Где остановиться"}
            </h1>
            <div className="card-grid">{found.map(card)}</div>
            {!found.length && (
              <div className="panel">
                <h3>Домиков не найдено</h3>
                <p>Измените даты или параметры поиска.</p>
                <button
                  className="secondary"
                  onClick={() => {
                    setQuery("");
                    setSearch("");
                    setFilter("");
                    setSearched(false);
                  }}
                >
                  Сбросить поиск
                </button>
              </div>
            )}
            <details className="assistant-disclosure">
              <summary>Подобрать домик по описанию</summary>
              <CabinAssistant />
            </details>
          </section>
        </>
      )}
      {screen === "home" && cabin && (
        <>
          <section className="gallery">
            <img
              className="gallery-photo"
              src={"/hemme/" + cabin.gallery[photo] + ".png"}
              alt={cabin.name}
            />
            <div className="gallery-tools">
              <a
                className="round"
                href={collection ?? "#home"}
                aria-label={collection ? "Назад к подборке" : "Назад к поиску"}
              >
                <Icon name="back" />
              </a>
              <button
                className="round"
                onClick={() => toggle(cabin)}
                aria-label="Избранное"
                aria-pressed={favorites.includes(cabin.id)}
              >
                <Icon
                  name={
                    favorites.includes(cabin.id) ? "heart-olive" : "heart-dark"
                  }
                />
              </button>
              <button className="secondary" onClick={() => openSheet("photos")}>
                Все фото
              </button>
            </div>
            <div className="dots">
              {cabin.gallery.map((p, i) => (
                <button
                  key={p}
                  aria-label={"Фото " + (i + 1)}
                  aria-pressed={i === photo}
                  onClick={() => setPhoto(i)}
                />
              ))}
            </div>
          </section>
          <section className="detail">
            <div className="handle" />
            <div className="row">
              <h1>{cabin.name}</h1>
              {id === "pine" && <small>★ 4,5</small>}
            </div>
            <p className="muted">
              {id === "pine"
                ? "Приозерский район · ~120 км от Петербурга"
                : cabin.location}
            </p>
            <h3>Условия бронирования</h3>
            {id === "pine" ? (
              <div className="conditions">
                <button onClick={() => openSheet("terms")}>
                  <Icon name="pet" />
                  Можно с питомцем
                </button>
                <button onClick={() => openSheet("terms")}>
                  <Icon name="keypad" />
                  Бесконтактное заселение
                </button>
              </div>
            ) : (
              <button className="secondary" onClick={() => openSheet("terms")}>
                Посмотреть условия
              </button>
            )}
            <div className="row">
              <h3>Удобства</h3>
              <button className="text-button" onClick={() => openSheet("info")}>
                Подробнее о доме
              </button>
            </div>
            <div className="amenities">
              {(id === "pine"
                ? ["wifi", "parking", "terrace", "kitchen", "grill", "windows"]
                : cabin.tiles
              ).map((t) => (
                <div key={t}>
                  <span className={"tile " + t}>
                    <Icon name={t} />
                  </span>
                  {features[t]}
                </div>
              ))}
            </div>
            <div className="booking-bar">
              <div>
                <h2>от {priceText(cabin.price)}</h2>
                <small>за ночь</small>
              </div>
              <a
                className="primary"
                onClick={() => {
                  setEditId(null);
                  setComment("");
                }}
                href={"#request/" + cabin.id + originSuffix}
              >
                Забронировать
              </a>
            </div>
          </section>
        </>
      )}
      {formScreen && cabin && (
        <section className="inner">
          <img src="/hemme/logo-dark.svg" alt="Hemme" />
          <a
            className="back"
            href={"#home/" + cabin.id + originSuffix}
            aria-label="Назад к домику"
          >
            <Icon name="back-dark" />
          </a>
          <h1>Оформление брони</h1>
          <CabinCard cabin={cabin} />
          {cloud && !live.account && <AccountPanel account={live.account} />}
          <form onSubmit={submit} className="panel form-panel">
            <h3>Ваша поездка</h3>
            <button
              type="button"
              className="secondary"
              onClick={() => openSheet("dates")}
            >
              <Icon name="calendar" /> Календарь домика
            </button>
            <TripFields trip={trip} change={setTrip} />
            {(!cloud || live.account) && (
              <div className="booking-guest">
                <h3>Данные гостя</h3>
                {guestSummary && <GuestSummaryList value={guestSummary} />}
                <button
                  type="button"
                  className="secondary"
                  onClick={() => openSheet("guestData")}
                >
                  {guestSummary
                    ? "Обновить из профиля"
                    : "Добавить данные из профиля"}
                </button>
                {guestSummary && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setGuestSummary(null)}
                  >
                    Убрать из заявки
                  </button>
                )}
              </div>
            )}
            <label>
              Комментарий к заявке
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                maxLength={600}
                placeholder="Что важно знать администратору?"
              />
            </label>
            {validDates && (
              <p>
                Итого{" "}
                <strong>
                  {priceText(
                    (cabin.price *
                      (Date.parse(trip.end) - Date.parse(trip.start))) /
                      86400000,
                  )}
                </strong>
              </p>
            )}
            {unavailable && (
              <p role="alert">Этот домик уже занят. Выберите другие даты.</p>
            )}
            {!validDates && (
              <p>Выберите будущую поездку с выездом после заезда.</p>
            )}
            <button
              className="primary"
              disabled={
                busy ||
                !validDates ||
                unavailable ||
                (!!cloud && (!live.account || !!live.error))
              }
            >
              {editId ? "Сохранить изменения" : "Отправить заявку"}
            </button>
          </form>
        </section>
      )}
      {(screen === "favorites" || screen === "shared") && (
        <section className="inner">
          <h1>{screen === "shared" ? "Подборка по ссылке" : "Избранное"}</h1>
          {screen === "favorites" && <ShareSelection ids={favorites} />}
          <div className="card-grid">
            {cabins
              .filter((c) =>
                (screen === "shared"
                  ? (id ?? "").split(",")
                  : favorites
                ).includes(c.id),
              )
              .map(card)}
          </div>
          {screen === "favorites" && !favorites.length && (
            <p>Сохраните понравившийся домик, нажав на сердце в каталоге.</p>
          )}
        </section>
      )}
      {(screen === "bookings" || screen === "admin") && (
        <section className="inner">
          <h1>{screen === "admin" ? "Заявки гостей" : "Мои бронирования"}</h1>
          {screen === "admin" && canAdmin && (
            <label className="object-select">
              Объект администратора
              <select
                value={adminCabin}
                onChange={(e) => setAdminCabin(e.target.value)}
              >
                {ownedCabins.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {screen === "admin" && canAdmin && adminCabin && (
            <button
              type="button"
              className="secondary"
              onClick={() => openSheet("adminCalendar")}
            >
              Календарь домика
            </button>
          )}
          {screen === "admin" && !canAdmin ? (
            <p>Войдите под учётной записью администратора объекта.</p>
          ) : visibleRecords.length ? (
            visibleRecords
              .slice()
              .reverse()
              .map((b) => renderRecord(b, screen === "admin"))
          ) : (
            <div className="panel">
              <h3>Заявок пока нет</h3>
              <p>
                {screen === "admin"
                  ? "Здесь появятся заявки гостей этого объекта."
                  : "Выберите домик и отправьте первую заявку."}
              </p>
              <a className="primary" href="#home">
                К домикам
              </a>
            </div>
          )}
        </section>
      )}
      {(screen === "trip" || screen === "owner-trip") &&
        (activeBooking ? (
          <TripJourney
            key={(live.account?.id ?? "demo") + activeBooking.id + screen}
            booking={activeBooking}
            section={tripSection || "overview"}
            admin={screen === "owner-trip"}
            user={
              live.account?.id ??
              (screen === "owner-trip" ? "demo-admin" : "demo-guest")
            }
          />
        ) : (
          <section className="inner">
            <h1>Поездка недоступна</h1>
            <a href="#bookings">К бронированиям</a>
          </section>
        ))}
      {["profile", "personal", "document", "hostview", "history"].includes(
        screen,
      ) && (
        <GuestProfile
          key={live.account?.id ?? "demo"}
          view={screen}
          records={records}
          user={live.account?.id ?? (cloud ? "" : "demo-guest")}
        >
          <div className="panel">
            {cloud ? (
              <AccountPanel account={live.account} />
            ) : (
              <>
                <h3>Демонстрационный режим</h3>
                <p>
                  Заявки и избранное сохраняются в этом браузере. Здесь можно
                  проверить сценарий администратора.
                </p>
              </>
            )}
            {canAdmin && (
              <a className="primary" href="#admin">
                Открыть админку
              </a>
            )}
          </div>
        </GuestProfile>
      )}
      {cloud && live.error && (
        <div role="alert" className="notice">
          {live.error}{" "}
          <button onClick={() => void live.refresh()}>Повторить</button>
        </div>
      )}
      {message && !sheet && (
        <p role="alert" className="notice">
          {message}
        </p>
      )}
      <nav aria-label="Нижнее меню">
        {tabs.map(([path, icon, label]) => (
          <a
            key={path}
            className={active === path ? "selected" : ""}
            href={"#" + path}
            aria-label={label}
            aria-current={active === path ? "page" : undefined}
          >
            <Icon name={icon} />
          </a>
        ))}
      </nav>
      {sheet && (
        <Dialog
          title={
            {
              dates: formScreen ? "Даты бронирования" : "Заезд и выезд",
              adminCalendar: "Занятость домика",
              guestData: "Данные гостя",
              guests: "Гости",
              filters: "Фильтры",
              photos: "Все фото",
              zoom: "Фотография домика",
              info: "Подробнее о доме",
              terms: "Условия бронирования",
            }[sheet]
          }
          close={() => setSheet(null)}
        >
          {sheet === "guestData" && (
            <BookingGuest
              confirm={(value) => {
                setGuestSummary(value);
                setSheet(null);
              }}
            />
          )}
          {sheet === "adminCalendar" && (
            <CabinCalendar isOccupied={(a, b) => isBusy(adminCabin, a, b)} />
          )}
          {(sheet === "dates" || sheet === "guests") && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (
                  !draft.start ||
                  draft.start < dateKey(new Date()) ||
                  draft.end <= draft.start
                ) {
                  setMessage("Выезд должен быть позже заезда.");
                  return;
                }
                if (
                  formScreen &&
                  cabin &&
                  isBusy(cabin.id, draft.start, draft.end)
                ) {
                  setMessage("На эти даты домик занят.");
                  return;
                }
                setTrip(draft);
                setSheet(null);
                setMessage("");
              }}
            >
              {sheet === "dates" && (
                <CabinCalendar
                  isOccupied={(a, b) =>
                    !!(formScreen && cabin && isBusy(cabin.id, a, b))
                  }
                  selection={{ trip: draft, change: setDraft }}
                />
              )}
              <TripFields trip={draft} change={setDraft} section={sheet} />
              {message && <p role="alert">{message}</p>}
              <button
                className="primary"
                disabled={
                  sheet === "dates" &&
                  (!draft.start ||
                    draft.end <= draft.start ||
                    !!(
                      formScreen &&
                      cabin &&
                      isBusy(cabin.id, draft.start, draft.end)
                    ))
                }
              >
                Применить
              </button>
            </form>
          )}
          {sheet === "filters" && (
            <>
              <label>
                Удобства
                <select
                  value={draftFilter}
                  onChange={(e) => setDraftFilter(e.target.value)}
                >
                  <option value="">Все домики</option>
                  {searchFilters.map((f) => (
                    <option key={f.label} value={f.label}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="primary"
                onClick={() => {
                  setFilter(draftFilter);
                  setSheet(null);
                  runSearch();
                }}
              >
                Показать домики
              </button>
            </>
          )}
          {sheet === "photos" &&
            cabin &&
            cabin.gallery.map((p, index) => (
              <button
                type="button"
                key={p}
                aria-label={"Увеличить фото " + (index + 1)}
                onClick={() => {
                  setPhoto(index);
                  setSheet("zoom");
                }}
              >
                <img
                  className="sheet-photo"
                  src={"/hemme/" + p + ".png"}
                  alt={cabin.name + ", фото " + (index + 1)}
                />
              </button>
            ))}
          {sheet === "zoom" && cabin && (
            <>
              <img
                className="sheet-photo"
                src={"/hemme/" + cabin.gallery[photo] + ".png"}
                alt={cabin.name + ", фото " + (photo + 1)}
              />
              <div className="row">
                <button
                  className="secondary"
                  disabled={photo === 0}
                  onClick={() => setPhoto(photo - 1)}
                >
                  Назад
                </button>
                <span aria-live="polite">
                  {photo + 1} / {cabin.gallery.length}
                </span>
                <button
                  className="secondary"
                  disabled={photo === cabin.gallery.length - 1}
                  onClick={() => setPhoto(photo + 1)}
                >
                  Далее
                </button>
              </div>
              <button
                className="text-button"
                onClick={() => setSheet("photos")}
              >
                Все фото
              </button>
            </>
          )}
          {sheet === "info" && cabin && (
            <>
              <h3>{cabin.name}</h3>
              <p>{cabin.location}</p>
              <p>{cabin.summary}</p>
            </>
          )}
          {sheet === "terms" && (
            <div className="house-terms">
              {cabin?.id === "pine" && (
                <>
                  <h3>Заезд и выезд</h3>
                  <p>
                    Бесконтактное заселение с 15:00. В день отъезда освободите
                    домик до 12:00.
                  </p>
                  <h3>Во время отдыха</h3>
                  <p>
                    После 22:00 сделайте музыку тише. Пользуйтесь мангалом на
                    площадке рядом с домиком.
                  </p>
                </>
              )}
              <h3>Оплата и отмена</h3>
              <p>
                Уточните условия оплаты и отмены у собственника до подтверждения
                бронирования.
              </p>
              <h3>Подтверждение заявки</h3>
              <p>
                Отправьте заявку с датами поездки. Администратор проверит
                доступность домика и подтвердит бронирование.
              </p>
            </div>
          )}
        </Dialog>
      )}
    </main>
  );
}
