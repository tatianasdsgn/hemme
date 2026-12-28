"use client";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEventHandler,
  type ReactNode,
} from "react";
import { CabinPhoto } from "./cabin-photo";
import { cloud, writeBooking } from "@/lib/cloud";
import { ScreenStatus, usePreviewState } from "./screen-status";
import { BookingGuest, GuestSummaryList } from "./booking-guest";
import { GuestProfile } from "./guest-profile";
import { TripJourney } from "./trip-journey";
import { useCabinReviews, CabinReviews } from "./cabin-reviews";
import { CabinGallery, usePhotoSwipe } from "./cabin-gallery";
import { KitDialog } from "./kit-dialog";
import { GuestPicker } from "./guest-picker";
import { PrivacyContext, GuestPrivacy, usePrivacy } from "./cabin-privacy";
import { FilterPanel } from "./filter-panel";
import { BookingExample, OwnerExample, exampleBooking, exampleTrip } from "./booking-example";
import { AdminRequests } from "./admin-requests";
import { GuestBookings } from "./guest-bookings";
import { EmptyCollection } from "./empty-collection";
import { matchesFilters, type SearchFilters } from "@/lib/search-filters";
import { Favorites, Themes, useFavorites } from "./selections";
import { AccountPanel } from "./account-panel";
import { useCloudBookings } from "./use-cloud-bookings";
import { CabinCard, Icon } from "./cabin-card";
import { CabinAssistant } from "./cabin-assistant";
import { CatalogSearch } from "./catalog-search";
import type { AssistantResult } from "@/lib/assistant";
import { CabinCalendar } from "./cabin-calendar";
import {
  cabins,
  features,
  dateKey,
  datesText,
  guestsText,
  priceText,
  tripPrice,
  initialTrip,
  occupied,
  readBookings,
  bookingKey,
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
  | "login"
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
  const searchAnchor = useRef<HTMLButtonElement | null>(null);
  const [searched, setSearched] = useState(false);
  const [selection, setSelection] = useState<AssistantResult | null>(null);
  const [localRecords, setRecords] = useState<Booking[]>([]);
  const preview = usePreviewState();
  const [sample, setSample] = useState(exampleBooking);
  // До чтения адреса не подключаем аккаунт к демонстрации.
  const live = useCloudBookings(preview === "");
  const privacy = usePrivacy(preview, live);
  const guestPrivacy = privacy.unavailable ? (live.loading ? "loading" : "error") : privacy.values;
  const store = useFavorites(preview, live.account?.id, route);
  const { favorites, toggle } = store;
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
  // Новая заявка и правка уже отправленной хранят отдельные черновики.
  const [comments, setComments] = useState<Record<string, string>>({});
  const previousAccount = useRef<string | undefined>(undefined);
  const [message, setMessage] = useState("");
  const [photo, setPhoto] = useState(0);
  const [busy, setBusy] = useState(false);
  const resultRef = useRef<HTMLElement>(null);
  const lastResult = useRef<{ href: string; top: number } | null>(null);
  const [screen, id, tripSection] = route.split("/");
  const cabin = cabins.find((c) => c.id === id);
  const currentList = screen === "favorites" ? store.lists.find(l => l.id === id) : undefined;
  const swipe = usePhotoSwipe(cabin?.gallery.length ?? 0, photo, setPhoto);
  const expanded = screen === "details";
  const draftKey = editId ? "edit:" + editId : "new:" + id;
  const comment = comments[draftKey] ?? "";
  function setComment(text: string) {
    setComments(previous => ({ ...previous, [draftKey]: text }));
  }
  function clearComment() {
    setComments(previous => {
      const next = { ...previous };
      delete next[draftKey];
      return next;
    });
  }
  const needsLogin = !preview && cloud && !live.account;
  const cabinReviews = useCabinReviews(
    screen === "home" || expanded ? (cabin?.id ?? "pine") : undefined,
    records,
    live.account?.id,
    !!preview,
  );
  const collection =
    tripSection?.startsWith("favorites:") && store.lists.some(l => l.id === tripSection.slice(10))
      ? "#favorites/" + tripSection.slice(10)
      : tripSection === "favorites"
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
      : screen === "shared" || screen === "favorites"
        ? "favorites"
        : (screen === "home" || expanded || screen === "request") && collection
          ? "favorites"
          : screen === "profile" || screen === "admin"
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
                : screen === "request" || (id && screen !== "bookings")
                  ? "home"
                  : screen;
  const today = preview ? "2027-02-11" : dateKey(new Date());
  const validDates = !!trip.start && trip.start >= today && trip.end > trip.start;
  useEffect(() => {
    setSelection(null);
    setSheet(null);
    setGuestSummary(null);
    // A guest may have typed before signing in. Never carry a signed-in draft over.
    if (previousAccount.current) setComments({});
    previousAccount.current = live.account?.id;
    setEditId(null);
  }, [live.account?.id]);
  useEffect(() => {
    if (preview === null) return;
    setTrip(preview ? exampleTrip : initialTrip());
    function navigate(event?: HashChangeEvent) {
      if (event && event.newURL !== location.href) return;
      const mode = new URL(location.href).searchParams.get("llm");
      const initial =
        mode === "open"
          ? "assistant"
          : mode && ["loading", "error", "timeout"].includes(mode)
            ? "assistant/" + mode
            : "home";
      const destination = location.hash.slice(1) || initial;
      if (preview && !["home", "details", "request", "bookings", "admin", "favorites"].includes(destination.split("/")[0])) {
        location.replace("./#" + destination);
        return;
      }
      const from = event ? new URL(event.oldURL).hash : "";
      if (destination === "home") {
        if (!from || !/^#(home|details|request)\//.test(from)) lastResult.current = null;
        // Back can arrive before React has even unmounted the catalog.
        if (lastResult.current && resultRef.current) {
          restoreResult();
          return;
        }
      }
      setRoute(destination);
      // Просмотр того же домика из формы не должен начинать новую заявку.
      const [nextScreen, nextCabin] = destination.split("/");
      const sameCabin = nextCabin && nextCabin === from.split("/")[1] &&
        ["home", "details", "request"].includes(nextScreen);
      const fromBookings = from === "#bookings" && nextScreen === "request";
      if (!sameCabin && !fromBookings) {
        setEditId(null);
        setGuestSummary(null);
      }
      setMessage("");
      setPhoto(0);
      setSheet(null);
      // Гость может прокрутить каталог, пока загружается JavaScript.
      // Сбрасываем позицию только при переходе на другой экран.
      if (event) window.scrollTo(0, 0);
    }
    function sync() {
      try {
        if (!cloud) setRecords(readBookings());
      } catch {
        setMessage("Не удалось загрузить сохранённые данные браузера.");
      }
    }
    navigate();
    window.addEventListener("hashchange", navigate);
    if (preview) {
      return () => window.removeEventListener("hashchange", navigate);
    }
    sync();
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("hashchange", navigate);
      window.removeEventListener("storage", sync);
    };
  }, [preview]);
  function restoreResult() {
    const saved = lastResult.current;
    if (!saved || !resultRef.current) return;
    const link = Array.from(resultRef.current.querySelectorAll<HTMLAnchorElement>(".card-link"))
      .find(el => el.hash === saved.href);
    if (!link) return;
    window.scrollTo(0, window.scrollY + link.getBoundingClientRect().top - saved.top);
    link.focus({ preventScroll: true });
  }
  useLayoutEffect(() => {
    if (route === "home") restoreResult();
  }, [route]);

  // Browsers may leave keyboard focus behind fixed UI when the element is
  // technically inside the viewport. Recheck after native focus scrolling.
  useEffect(() => {
    if (!["home", "details", "request"].includes(screen) || !cabin) return;
    let frame = 0;
    function revealFocus() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const field = document.activeElement;
        if (!(field instanceof HTMLElement) || !field.matches(":focus-visible") ||
            !field.closest(".detail, .request-layout") ||
            field.closest("dialog, .booking-bar, .request-action")) return;
        const action = document.querySelector(".booking-bar, .request-action");
        if (!action) return;
        const viewport = window.visualViewport;
        const top = (viewport?.offsetTop ?? 0) + 12;
        const bottom = Math.min(top + (viewport?.height ?? innerHeight) - 24,
          action.getBoundingClientRect().top - 16);
        const rect = field.getBoundingClientRect();
        if (rect.bottom <= bottom && rect.top >= top) return;
        const delta = rect.height > bottom - top
          ? (rect.top + rect.bottom - top - bottom) / 2
          : rect.top < top ? rect.top - top : rect.bottom - bottom;
        window.scrollBy(0, delta);
      });
    }
    document.addEventListener("focusin", revealFocus);
    window.visualViewport?.addEventListener("resize", revealFocus);
    return () => {
      document.removeEventListener("focusin", revealFocus);
      window.visualViewport?.removeEventListener("resize", revealFocus);
      cancelAnimationFrame(frame);
    };
  }, [screen, cabin]);

  function openSheet(s: Sheet, anchor: HTMLButtonElement | null = null) {
    searchAnchor.current = anchor;
    setDraft(trip);
    setMessage("");
    setSheet(s);
  }
  function sheetButton(s: Sheet): MouseEventHandler<HTMLButtonElement> {
    return event => {
      // WebKit не всегда фокусирует нажатую кнопку до открытия модального окна.
      event.currentTarget.focus({ preventScroll: true });
      openSheet(s);
    };
  }
  function runSearch(text = query, reveal = true) {
    lastResult.current = null;
    setQuery(text);
    setSearch(text.trim());
    setSearched(true);
    if (reveal) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      resultRef.current?.scrollIntoView({ behavior: reduce ? "instant" : "smooth" });
    }
  }
  function card(c: Cabin) {
    const origin =
      screen === "assistant" || screen === "favorites"
        ? "/" + screen + (currentList ? ":" + currentList.id : "")
        : screen === "shared"
          ? "/shared:" + (id ?? "")
          : "";
    return (
      <CabinCard
        key={c.id}
        cabin={c}
        privacy={privacy.values[c.id]}
        detailHref={"#home/" + c.id + origin}
        favorite={favorites.includes(c.id)}
        hasLists={!!store.lists.length}
        toggle={screen === "shared" ? undefined : () => toggle(c)}
      />
    );
  }
  async function updateRecords(
    edit: (all: Booking[]) => Booking[],
    after?: () => void,
    remote?: () => Promise<void>,
  ) {
    if (busy || preview) return;
    setBusy(true);
    setMessage("");
    const save = () => {
      const next = edit(readBookings());
      sessionStorage.setItem(bookingKey, JSON.stringify(next));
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
    if (!cabin || busy || !validDates || unavailable) return;
    if (needsLogin) {
      (e.nativeEvent as SubmitEvent).submitter?.focus({ preventScroll: true });
      openSheet("login");
      return;
    }
    if (preview) {
      setSample({ ...exampleBooking, ...trip, cabin: cabin.id, comment: comment.trim() });
      clearComment();
      location.hash = "request/" + cabin.id;
      return;
    }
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
        clearComment();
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
  const results = (filters: SearchFilters, applySearch: boolean, text: string) => cabins.filter(
    (c) =>
      matchesFilters(
        c.id,
        filters,
        !cloud && c.id === "pine" ? cabinReviews.mean : null,
        privacy.values[c.id],
      ) &&
      (!applySearch ||
        (!isBusy(c.id, trip.start, trip.end) &&
          ("Ленинградская область " + c.name + " " + c.location)
            .toLocaleLowerCase("ru")
            .includes(text.toLocaleLowerCase("ru")))),
  );
  const found = results(filter, searched, search);
  if (filter.sort === "По цене" || !!filter.price)
    found.sort((a, b) => a.price - b.price);
  const hasTopics = !!filter.theme || !!filter.privacy?.length;
  const topics = <Themes key="themes" filter={filter} values={privacy.values} change={next => {
    setFilter(next);
    lastResult.current = null;
    if (next.theme && !filter.theme) {
      resultRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    }
  }}/>;
  const unavailable = !!cabin && isBusy(cabin.id, trip.start, trip.end);
  function editBooking(b: Booking) {
    setTrip({ start: b.start, end: b.end, adults: b.adults, children: b.children });
    setEditId(b.id);
    setGuestSummary(b.guestSummary ?? null);
    const key = "edit:" + b.id;
    setComments(previous => ({ ...previous, [key]: previous[key] ?? b.comment }));
    location.hash = "request/" + b.cabin;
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
  const formScreen = screen === "request";
  const collectionEmpty =
    (screen === "favorites" && ((!favorites.length && !store.lists.length) || preview === "empty")) ||
    (screen === "bookings" && (!visibleRecords.length || preview === "empty"));
  const singleTrip =
    screen === "bookings" &&
    visibleRecords.length === 1 &&
    visibleRecords[0].status === "approved"
      ? visibleRecords[0]
      : null;
  const showStatus =
    (formScreen
      ? (preview === "success" && tripSection !== "form") || preview === "error"
      : ["loading", "empty", "error"].includes(preview ?? "") &&
        !(preview === "empty" && collectionEmpty)) ||
    (!preview && !!cloud && live.loading && ["admin", "bookings"].includes(screen));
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
  const showTabs =
    screen !== "assistant" &&
    screen !== "shared" &&
    screen !== "hostview" &&
    !(
      (screen === "trip" || screen === "owner-trip") &&
      (tripSection?.startsWith("photo") || tripSection === "review")
    );
  const navigation = showTabs && (
    <nav aria-label="Основное меню">
      <a
        className="desktop-brand"
        href={preview && preview !== "success" ? "./#home" : "#home"}
        aria-label="Hemme — на главную"
      >
        <img src="/hemme/logo-dark.svg" alt="Hemme" />
      </a>
      {tabs.map(([path, icon, label]) => (
        <a
          key={path}
          className={active === path ? "selected" : ""}
          href={(preview && !(preview === "success" && ["home", "bookings", "favorites"].includes(path)) ? "./#" : "#") + path}
          aria-label={label}
          aria-current={active === path ? "page" : undefined}
          title={label}
        >
          <Icon name={icon} />
          <span>{label}</span>
        </a>
      ))}
    </nav>
  );
  if ((formScreen || expanded || (screen === "home" && id)) && !cabin)
    return (
      <main className="app-shell status-screen">
        {navigation}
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
  if (preview === "success" && (screen === "bookings" || screen === "admin"))
    return (
      <main className="app-shell">
        {navigation}
        <PrivacyContext.Provider value={privacy}>
          {id === "single" ? (
            <OwnerExample screen={screen} guest={tripSection} today={today} />
          ) : <BookingExample screen={screen} initial={sample} />}
        </PrivacyContext.Provider>
      </main>
    );
  if (showStatus)
    return (
      <main className="app-shell status-screen">
        {navigation}
        <ScreenStatus
          state={preview || "loading"}
          form={formScreen}
          title={title}
          back={screen === "admin" ? "./?state=success#admin" : "./#home"}
          emptyMessage={screen === "admin" ? {
            title: "Заявок пока нет",
            text: "Здесь появятся запросы гостей на выбранный домик.",
            action: "Показать пример заявки",
          } : cabin ? {
            title: "Домик недоступен",
            text: "Выберите другой домик в каталоге.",
            action: "К домикам",
          } : undefined}
        />
      </main>
    );
  return (
    <main className="app-shell">
      {navigation}
      {listing && (
        <>
          <CatalogSearch
            trip={trip}
            query={query}
            setQuery={setQuery}
            onSearch={runSearch}
            filterCount={Object.keys(filter).length + Math.max(0, (filter.privacy?.length ?? 0) - 1)}
            sheet={sheet}
            openSheet={openSheet}
          />
          <section
            ref={resultRef}
            className="catalog"
            onClickCapture={event => {
              const link = (event.target as Element).closest<HTMLAnchorElement>("a.card-link");
              if (link && !event.metaKey && !event.ctrlKey && !event.shiftKey)
                lastResult.current = { href: link.hash, top: link.getBoundingClientRect().top };
            }}
          >
            {hasTopics && topics}
            <h1>
              {searched && found.length === 1 ? "1 домик" : "Где остановиться"}
            </h1>
            {guestPrivacy === "error" && !!filter.privacy?.length && (
              <p role="alert">Не удалось загрузить условия приватности. Попробуйте обновить страницу.</p>
            )}
            <div className="card-grid">
              {found.length > 0 && card(found[0])}
              {!searched && !hasTopics && topics}
              {found.slice(1).map(card)}
            </div>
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
          key={route + (live.account?.id ?? "")}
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
        <div className="cabin-layout">
          <section className={"gallery" + (expanded ? " compact-gallery" : "")} {...swipe}>
            <CabinPhoto
              className="gallery-photo"
              sizes="(max-width: 699px) 100vw, (max-width: 1280px) 54vw, 680px"
              loading="eager"
              name={cabin.gallery[photo]}
              alt={cabin.name + ", фото " + (photo + 1)}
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
              <button className="secondary" onClick={sheetButton("photos")}>
                Все фото
              </button>
            </div>
            {cabin.gallery.length > 1 && <div className="dots">
              {cabin.gallery.map((p, i) => (
                <button
                  key={p}
                  aria-label={"Фото " + (i + 1)}
                  aria-pressed={i === photo}
                  onClick={() => setPhoto(i)}
                />
              ))}
            </div>}
          </section>
          <section className={"detail" + (expanded ? " expanded-detail" : "")}>
            <div className="handle" />
            <div className="row">
              <h1>{cabin.name}</h1>
              {cabinReviews.score && (
                <small
                  aria-label={
                    (cloud && !preview ? "Ваша оценка " : "Оценка ") + cabinReviews.score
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
            {guestPrivacy === "loading" ? <p role="status">Загружаем условия приватности…</p> :
              guestPrivacy === "error" ? <p>Условия приватности пока недоступны.</p> :
              <GuestPrivacy value={guestPrivacy[cabin.id]}/>}
            <h3>Условия бронирования</h3>
            {id === "pine" ? (
              <div className="conditions">
                <button onClick={sheetButton("terms")}>
                  <Icon name="pet" />
                  Можно с питомцем
                </button>
                <button onClick={sheetButton("terms")}>
                  <Icon name="keypad" />
                  Бесконтактное заселение
                </button>
              </div>
            ) : (
              <button className="secondary" onClick={sheetButton("terms")}>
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
                  onClick={sheetButton("terms")}
                >
                  Подробнее
                </button>
                <h3>{id === "pine" ? "Дом у озера" : cabin.name}</h3>
                <p>
                  {id === "pine"
                    ? "Деревянный дом на двоих " +
                      (privacy.values.pine?.bedroom === "absent" ? "с кухней." : "с одной спальней и кухней.") +
                      " Панорамные окна выходят на озеро." +
                      (privacy.values.pine?.terrace === "absent" ? "" : " С террасы можно спуститься прямо к воде.")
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
              ).filter(t => t !== "terrace" || privacy.values[cabin.id]?.terrace !== "absent").map((t) => (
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
                href={"#request/" + cabin.id + (preview ? "/form" : originSuffix)}
              >
                Забронировать
              </a>
            </div>
          </section>
        </div>
      )}
      {formScreen && cabin && (
        <section className="inner request-layout">
          <img src="/hemme/logo-dark.svg" alt="Hemme" />
          <a
            className="back"
            href={"#home/" + cabin.id + originSuffix}
            aria-label="Назад к домику"
          >
            <Icon name="back-dark" />
          </a>
          <h1>Оформление брони</h1>
          <CabinCard cabin={cabin} privacy={privacy.values[cabin.id]} detailHref={"#home/" + cabin.id + originSuffix} showAmenities />
          <form onSubmit={submit} className="panel form-panel" aria-busy={busy}>
            <h3>Ваша поездка</h3>
            {preview && <p className="muted">Учебный пример. Заявка останется только в этой вкладке.</p>}
            <button
              type="button"
              className="kit-field"
              onClick={sheetButton("dates")}
            >
              <small>Заезд и выезд</small>
              <span>{datesText(trip.start, trip.end)}</span>
            </button>
            <button
              type="button"
              className="kit-field"
              onClick={sheetButton("guests")}
            >
              <small>Гости</small>
              <span>{guestsText(trip)}</span>
            </button>
            {!preview && (!cloud || live.account) && (
              <div className="booking-guest">
                <h3>Данные гостя</h3>
                {guestSummary && <GuestSummaryList value={guestSummary} />}
                <button
                  type="button"
                  className="secondary"
                  onClick={sheetButton("guestData")}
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
            <div className="request-action">
              {unavailable ? (
                <p role="alert">Этот домик уже занят. Выберите другие даты.</p>
              ) : !validDates ? (
                <p>Выберите будущую поездку с выездом после заезда.</p>
              ) : (
                <p>Итого <strong>{priceText(tripPrice(cabin, trip))}</strong></p>
              )}
              <button
                className="primary"
                disabled={busy || !validDates || unavailable ||
                  (!preview && cloud && (live.loading || !!live.error))}
              >
                {busy ? "Сохраняем…" : needsLogin ? "Войти и продолжить" :
                  preview ? "Отправить пример заявки" : editId ? "Сохранить изменения" : "Отправить заявку"}
              </button>
            </div>
          </form>
        </section>
      )}
      {collectionEmpty && !(screen === "bookings" && needsLogin && live.error) && (
        <EmptyCollection
          create={screen === "favorites" && !preview ? () => store.edit() : undefined}
          bookings={screen === "bookings"}
          preview={!!preview}
          login={screen === "bookings" && needsLogin ? sheetButton("login") : undefined}
        />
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
          {screen === "favorites" ? <Favorites store={store} current={currentList} card={card}/> : <>
            <h1>Места для отдыха</h1>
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
            <div className="card-grid">
              {cabins.filter(c => (id ?? "").split(",").includes(c.id)).map(card)}
            </div>
          </>}
        </section>
      )}
      {!collectionEmpty && singleTrip && (
        <TripJourney
          key={(live.account?.id ?? "demo") + singleTrip.id}
          booking={singleTrip}
          user={live.account?.id ?? "demo-guest"}
          section="overview"
        />
      )}
      {!collectionEmpty && !singleTrip && screen === "bookings" && (
        <GuestBookings records={visibleRecords} actions={{ edit: editBooking, cancel, busy }} />
      )}
      {screen === "admin" && (canAdmin ? (
        <PrivacyContext.Provider value={privacy}>
          <AdminRequests
            key={live.account?.id}
            cabins={ownedCabins}
            today={today}
            error={message}
            cabin={adminCabin}
            selectCabin={setAdminCabin}
            records={visibleRecords}
            isOccupied={(start, end) => isBusy(adminCabin, start, end)}
            openCalendar={sheetButton("adminCalendar")}
            calendarOpen={sheet === "adminCalendar"}
            busy={busy}
            decide={decide}
          />
        </PrivacyContext.Provider>
      ) : (
        <section className="inner booking-list">
          <h1>Заявки гостей</h1>
          <div className="records">
            <p>Войдите под учётной записью администратора объекта.</p>
            <a className="primary" href="#profile">Перейти в профиль</a>
          </div>
        </section>
      ))}
      {(screen === "trip" || screen === "owner-trip") &&
        (activeBooking ? (
          <TripJourney
            key={(live.account?.id ?? "demo") + activeBooking.id + screen}
            booking={activeBooking}
            section={tripSection || "overview"}
            admin={screen === "owner-trip"}
            returnToCalendar={screen === "owner-trip" && ownedCabins.length === 1}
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
          view={cloud && !live.account ? "profile" : screen}
          scrollToReviews={screen === "profile" && id === "reviews"}
          historyFromProfile={id === "profile"}
          records={records}
          user={live.account?.id ?? (cloud ? "" : "demo-guest")}
        >
          <div className={cloud && !live.account ? undefined : "panel"}>
            {cloud ? (
              <AccountPanel account={live.account} />
            ) : (
              <>
                <h3>Демонстрационный режим</h3>
                <p>
                  Заявки и профиль сохраняются до закрытия вкладки. Избранное остаётся в браузере.
                  Используйте вымышленные данные.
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
      {store.modal}
      {store.error && <p role="alert" className="notice">{store.error}</p>}
      {message && !sheet && (
        <p role="alert" className="notice">
          {message}
        </p>
      )}
      {sheet === "login" && needsLogin && (
        <KitDialog title="Вход в Hemme" close={() => setSheet(null)} variant="login-dialog">
          <AccountPanel account={null} embedded />
        </KitDialog>
      )}
      {sheet === "filters" && (
        <FilterPanel
          value={filter}
          privacy={guestPrivacy}
          count={draft => results(draft, true, query.trim()).length}
          anchor={searchAnchor.current}
          close={() => setSheet(null)}
          apply={(next) => {
            setFilter(next);
            setSheet(null);
            runSearch();
          }}
        />
      )}
      {sheet === "guests" && (
        <GuestPicker
          trip={trip}
          anchor={searchAnchor.current}
          close={() => setSheet(null)}
          apply={(counts) => {
            setTrip((previous) => ({ ...previous, ...counts }));
            if (searchAnchor.current?.hasAttribute("data-quick")) runSearch();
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
          <div className="calendar-scroll">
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
              selection={{ trip: draft, change: setDraft, today }}
            />
          </div>
          <button
            type="button"
            className="primary"
            disabled={
              !draft.start ||
              draft.start < today ||
              draft.end <= draft.start ||
              !!(
                formScreen &&
                cabin &&
                isBusy(cabin.id, draft.start, draft.end)
              )
            }
            onClick={() => {
              setTrip(draft);
              if (searchAnchor.current?.hasAttribute("data-quick")) runSearch();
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
        sheet !== "login" &&
        sheet !== "photos" &&
        sheet !== "filters" &&
        sheet !== "dates" &&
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
