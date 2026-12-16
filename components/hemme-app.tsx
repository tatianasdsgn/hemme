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
import { useCabinReviews, CabinReviews } from "./cabin-reviews";
import { CabinGallery } from "./cabin-gallery";
import { KitDialog } from "./kit-dialog";
import { GuestPicker } from "./guest-picker";
import { FilterPanel } from "./filter-panel";
import { EmptyCollection } from "./empty-collection";
import { matchesFilters, type SearchFilters } from "@/lib/search-filters";
import { ShareSelection } from "./share-selection";
import { AccountPanel } from "./account-panel";
import { useCloudBookings } from "./use-cloud-bookings";
import { CabinCard, Icon } from "./cabin-card";
import { CabinAssistant, Yola } from "./cabin-assistant";
import type { AssistantResult } from "@/lib/assistant";
import { CabinCalendar } from "./cabin-calendar";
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
  | "location"
  | "dates"
  | "guestData"
  | "adminCalendar"
  | "guests"
  | "filters"
  | "photos"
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
  const [filter, setFilter] = useState<SearchFilters>({});
  const searchAnchor = useRef<HTMLElement | null>(null);
  const filterButton = useRef<HTMLButtonElement>(null);
  const [searched, setSearched] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [selection, setSelection] = useState<AssistantResult | null>(null);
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
  const expanded = screen === "details";
  const cabinReviews = useCabinReviews(
    screen === "home" || expanded ? (cabin?.id ?? "pine") : undefined,
    records,
    live.account?.id,
  );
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
  const fromAssistant = tripSection === "assistant";
  const originSuffix = fromAssistant || collection ? "/" + tripSection : "";
  const active =
    screen === "trip" || screen === "owner-trip"
      ? "bookings"
      : screen === "shared"
        ? "favorites"
        : (screen === "home" || expanded || screen === "request") && collection
          ? "favorites"
          : screen === "profile"
            ? "profile"
            : screen === "history" && id !== "profile"
              ? "bookings"
              : [
                    "personal",
                    "document",
                    "document-add",
                    "document-edit",
                    "hostview",
                    "history",
                  ].includes(screen)
                ? "profile"
                : screen === "request" || id
                  ? "home"
                  : screen === "admin"
                    ? "profile"
                    : screen;
  const validDates =
    !!trip.start && trip.start >= dateKey(new Date()) && trip.end > trip.start;
  useEffect(() => setSelection(null), [live.account?.id]);
  useEffect(() => {
    setTrip(initialTrip());
    function navigate() {
      const mode = new URL(location.href).searchParams.get("llm");
      const initial =
        mode === "open"
          ? "assistant"
          : mode && ["loading", "error", "timeout"].includes(mode)
            ? "assistant/" + mode
            : "home";
      const destination = location.hash.slice(1) || initial;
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
          localStorage.getItem("hemme:favorites:v1") ?? "[]",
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
  function openSheet(s: Sheet, anchor: HTMLElement | null = null) {
    searchAnchor.current = anchor;
    setDraft(trip);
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
    const origin =
      screen === "assistant" || screen === "favorites"
        ? "/" + screen
        : screen === "shared"
          ? "/shared:" + (id ?? "")
          : "";
    return (
      <CabinCard
        key={c.id}
        cabin={c}
        detailHref={"#home/" + c.id + origin}
        favorite={favorites.includes(c.id)}
        toggle={screen === "shared" ? undefined : () => toggle(c)}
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
      matchesFilters(
        c.id,
        filter,
        !cloud && c.id === "pine" ? cabinReviews.mean : null,
      ) &&
      (!searched ||
        (!isBusy(c.id, trip.start, trip.end) &&
          ("Ленинградская область " + c.name + " " + c.location)
            .toLocaleLowerCase("ru")
            .includes(search.toLocaleLowerCase("ru")))),
  );
  if (filter.sort === "По цене" || !!filter.price)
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
  const collectionEmpty =
    (screen === "favorites" && (!favorites.length || preview === "empty")) ||
    (screen === "bookings" && (!visibleRecords.length || preview === "empty"));
  const singleTrip =
    screen === "bookings" &&
    visibleRecords.length === 1 &&
    visibleRecords[0].status === "approved"
      ? visibleRecords[0]
      : null;
  const showStatus =
    (formScreen
      ? preview === "success" || preview === "error"
      : ["loading", "empty", "error"].includes(preview) &&
        !(preview === "empty" && collectionEmpty)) ||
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
  if ((formScreen || expanded || (screen === "home" && id)) && !cabin)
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
              <div className="row search-tools">
                <a className="pill assistant-entry" href="#assistant">
                  <Yola />
                  ИИ-помощник
                </a>
                <button
                  type="button"
                  className="filter-button"
                  ref={filterButton}
                  aria-haspopup="dialog"
                  aria-expanded={sheet === "filters"}
                  onClick={() => openSheet("filters")}
                >
                  <Icon name="filters" />
                  Фильтры
                  {Object.keys(filter).length
                    ? " · " + Object.keys(filter).length
                    : ""}
                </button>
              </div>
              <label className="pill field">
                <Icon name="search" />
                <input
                  aria-label="Расположение или домик"
                  aria-haspopup="dialog"
                  aria-expanded={sheet === "location"}
                  onClick={(e) =>
                    openSheet("location", e.currentTarget.closest("label"))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      openSheet("location", e.currentTarget.closest("label"));
                    }
                  }}
                  placeholder="Ленинградская область"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <div className="search-row">
                <button
                  type="button"
                  className="pill field"
                  onClick={(e) => openSheet("dates", e.currentTarget)}
                >
                  <Icon name="calendar" />
                  <span>{datesText(trip.start, trip.end)}</span>
                </button>
                <button
                  type="button"
                  className="pill field"
                  onClick={(e) => openSheet("guests", e.currentTarget)}
                >
                  <Icon name="guests" />
                  <span className={trip.children ? "with-children" : undefined}>
                    {guestsText(trip)}
                  </span>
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
                    setFilter({});
                    setSearched(false);
                  }}
                >
                  Сбросить поиск
                </button>
              </div>
            )}
          </section>
        </>
      )}
      {screen === "assistant" && (
        <CabinAssistant
          key={route}
          mode={id}
          result={id === "results" ? selection : null}
          onResult={(next) => {
            setSelection(next);
            location.hash = "assistant/results";
            window.scrollTo(0, 0);
          }}
          bookings={visibleRecords}
          signedIn={!!live.account}
          card={card}
        />
      )}
      {(screen === "home" || expanded) && cabin && (
        <>
          <section className={"gallery" + (expanded ? " compact-gallery" : "")}>
            <img
              className="gallery-photo"
              src={"/hemme/" + cabin.gallery[photo] + ".png"}
              alt={cabin.name}
            />
            <div className="gallery-tools">
              <a
                className="round"
                href={
                  expanded
                    ? "#home/" + cabin.id + originSuffix
                    : fromAssistant
                      ? "#assistant/results"
                      : (collection ?? "#home")
                }
                aria-label={
                  expanded
                    ? "Назад к домику"
                    : fromAssistant
                      ? "Назад к подбору Ёлы"
                      : collection
                        ? "Назад к подборке"
                        : "Назад к поиску"
                }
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
          <section className={"detail" + (expanded ? " expanded-detail" : "")}>
            <div className="handle" />
            <div className="row">
              <h1>{cabin.name}</h1>
              {cabinReviews.score && (
                <small
                  aria-label={
                    (cloud ? "Ваша оценка " : "Оценка ") + cabinReviews.score
                  }
                >
                  ★ {cabinReviews.score}
                </small>
              )}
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
            {expanded && (
              <section className="about-house">
                {id === "pine" && (
                  <p>До 2 гостей · Заезд с 15:00 · Выезд до 12:00</p>
                )}
                <button
                  className="secondary wide-action"
                  onClick={() => openSheet("terms")}
                >
                  Подробнее
                </button>
                <h3>{id === "pine" ? "Дом у озера" : cabin.name}</h3>
                <p>
                  {id === "pine"
                    ? "Деревянный дом на двоих с одной спальней и кухней. Панорамные окна выходят на озеро. С террасы можно спуститься прямо к воде."
                    : cabin.summary}
                </p>
              </section>
            )}
            <div className="row">
              <h3>Удобства</h3>
              {!expanded && (
                <a
                  className="text-button"
                  href={"#details/" + cabin.id + originSuffix}
                >
                  Подробнее о доме
                </a>
              )}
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
            {expanded && (
              <>
                <section className="about-house">
                  <h3>Расположение</h3>
                  <p>
                    {id === "pine"
                      ? "Приозерский район, около 120 км от Санкт-Петербурга. На карте отмечен примерный район базы."
                      : cabin.location}
                  </p>
                  {id === "pine" && (
                    <a
                      className="secondary wide-action"
                      href="https://www.google.com/maps/@?api=1&map_action=map&center=60.69%2C30.05&zoom=12"
                      rel="noreferrer"
                      target="_blank"
                    >
                      Открыть карту
                    </a>
                  )}
                </section>
                <CabinReviews {...cabinReviews} />
              </>
            )}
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
              className="kit-field"
              onClick={() => openSheet("dates")}
            >
              <small>Заезд и выезд</small>
              <span>{datesText(trip.start, trip.end)}</span>
            </button>
            <button
              type="button"
              className="kit-field"
              onClick={() => openSheet("guests")}
            >
              <small>Гости</small>
              <span>{guestsText(trip)}</span>
            </button>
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
      {collectionEmpty && (
        <EmptyCollection bookings={screen === "bookings"} preview={!!preview} />
      )}
      {!collectionEmpty && (screen === "favorites" || screen === "shared") && (
        <section className="kit-collection">
          <div className="collection-brand">
            <img
              src="/hemme/logo-dark.svg"
              width="65"
              height="16"
              alt="Hemme"
            />
          </div>
          <h1>{screen === "shared" ? "Места для отдыха" : "Избранное"}</h1>
          {screen === "shared" && (
            <p className="muted collection-caption">
              Подборка гостя ·{" "}
              {
                cabins.filter((c) => (id ?? "").split(",").includes(c.id))
                  .length
              }{" "}
              {cabins.filter((c) => (id ?? "").split(",").includes(c.id))
                .length === 1
                ? "вариант"
                : "варианта"}
            </p>
          )}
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
        </section>
      )}
      {!collectionEmpty && singleTrip && (
        <TripJourney
          key={singleTrip.id}
          booking={singleTrip}
          user={live.account?.id ?? "demo-guest"}
          section="overview"
        />
      )}
      {!collectionEmpty &&
        !singleTrip &&
        (screen === "bookings" || screen === "admin") && (
          <section className="inner">
            {screen === "bookings" && (
              <div className="collection-brand booking-list-brand">
                <img
                  src="/hemme/logo-dark.svg"
                  width="65"
                  height="16"
                  alt="Hemme"
                />
              </div>
            )}
            <h1>{screen === "admin" ? "Заявки гостей" : "Бронирования"}</h1>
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
      {[
        "profile",
        "personal",
        "document",
        "document-add",
        "document-edit",
        "hostview",
        "history",
      ].includes(screen) && (
        <GuestProfile
          key={live.account?.id ?? "demo"}
          view={screen}
          scrollToReviews={screen === "profile" && id === "reviews"}
          historyFromProfile={id === "profile"}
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
      {screen !== "assistant" &&
        screen !== "shared" &&
        screen !== "hostview" &&
        !(
          (screen === "trip" || screen === "owner-trip") &&
          (tripSection?.startsWith("photo") || tripSection === "review")
        ) && (
          <nav aria-label="Нижнее меню">
            {tabs.map(([path, icon, label]) => (
              <a
                key={path}
                className={active === path ? "selected" : ""}
                href={(preview ? "./#" : "#") + path}
                aria-label={label}
                aria-current={active === path ? "page" : undefined}
              >
                <Icon name={icon} />
              </a>
            ))}
          </nav>
        )}
      {sheet === "filters" && (
        <FilterPanel
          value={filter}
          anchor={filterButton.current}
          close={() => setSheet(null)}
          apply={(next) => {
            setFilter(next);
            setSheet(null);
            runSearch();
          }}
        />
      )}
      {sheet === "location" && (
        <KitDialog
          title="Расположение"
          close={() => setSheet(null)}
          anchor={searchAnchor.current}
        >
          <div className="place-choices">
            {[
              ["Ленинградская область", "Все варианты в регионе"],
              ["Приозерский район", "Озёра и террасы"],
              ["Выборгский район", "Сосновый лес"],
              ["Карельский перешеек", "Берег Вуоксы"],
            ].map(([place, caption]) => (
              <button
                key={place}
                type="button"
                className="kit-history-link"
                onClick={() => {
                  setQuery(place);
                  setSearch(place);
                  setSearched(true);
                  setSheet(null);
                }}
              >
                <span>
                  {place}
                  <small>{caption}</small>
                </span>
                <Icon name="chevron" />
              </button>
            ))}
          </div>
        </KitDialog>
      )}
      {sheet === "guests" && (
        <GuestPicker
          trip={trip}
          anchor={searchAnchor.current}
          close={() => setSheet(null)}
          apply={(counts) => {
            setTrip((previous) => ({ ...previous, ...counts }));
            setSheet(null);
          }}
        />
      )}
      {sheet === "dates" && (
        <KitDialog
          title={formScreen ? "Даты бронирования" : "Даты поездки"}
          close={() => setSheet(null)}
          anchor={searchAnchor.current}
          variant="kit-calendar"
        >
          {!formScreen && (
            <p className="range-caption">
              <span>Заезд</span>
              {draft.start.slice(-2) || "—"}
              <span>Выезд</span>
              {draft.end.slice(-2) || "—"}
            </p>
          )}
          <CabinCalendar
            isOccupied={(a, b) =>
              !!(formScreen && cabin && isBusy(cabin.id, a, b))
            }
            selection={{ trip: draft, change: setDraft }}
          />
          <button
            type="button"
            className="primary"
            disabled={
              !draft.start ||
              draft.start < dateKey(new Date()) ||
              draft.end <= draft.start ||
              !!(
                formScreen &&
                cabin &&
                isBusy(cabin.id, draft.start, draft.end)
              )
            }
            onClick={() => {
              setTrip(draft);
              setSheet(null);
            }}
          >
            {formScreen
              ? "Выбрать " + datesText(draft.start, draft.end)
              : "Применить даты"}
          </button>
        </KitDialog>
      )}
      {sheet === "photos" && cabin && (
        <CabinGallery
          cabin={cabin}
          index={photo}
          select={setPhoto}
          close={() => setSheet(null)}
        />
      )}
      {sheet &&
        sheet !== "photos" &&
        sheet !== "filters" &&
        sheet !== "dates" &&
        sheet !== "location" &&
        sheet !== "guests" && (
          <Dialog
            title={
              {
                adminCalendar: "Занятость домика",
                guestData: "Данные гостя",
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
            {sheet === "terms" && (
              <div className="house-terms">
                {cabin?.id === "pine" && (
                  <>
                    <h3>Для гостей</h3>
                    <p>Можно приехать с питомцем.</p>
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
                  Уточните условия оплаты и отмены у собственника до
                  подтверждения бронирования.
                </p>
                <h3>Подтверждение заявки</h3>
                <p>
                  Отправьте заявку с датами поездки. Администратор проверит
                  доступность домика и подтвердит бронирование.
                </p>
                <button
                  className="secondary wide-action"
                  onClick={() => setSheet(null)}
                >
                  Закрыть
                </button>
              </div>
            )}
          </Dialog>
        )}
    </main>
  );
}
