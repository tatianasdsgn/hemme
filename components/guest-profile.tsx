"use client";
import { useState, useEffect, type ReactNode } from "react";
import {
  getPrefs,
  putPrefs,
  blankPrefs,
  getStay,
  type GuestPreferences,
  type Stay,
} from "@/lib/stay";
import { cabins, datesText, type Booking } from "@/lib/hemme";
import { cloud } from "@/lib/cloud";
import { Back, MenuLink } from "./trip-journey";
import { CabinPhoto } from "./cabin-photo";
const fields = [
  ["first", "Имя"],
  ["last", "Фамилия"],
  ["phone", "Телефон"],
  ["email", "Электронная почта"],
  ["food", "Пищевые аллергии"],
  ["breakfast", "Пожелания к завтраку"],
  ["room", "Для проживания"],
] as const;
export function GuestProfile({
  view,
  records,
  user,
  children,
  historyFromProfile = false,
  scrollToReviews = false,
}: {
  view: string;
  records: Booking[];
  user: string;
  children: ReactNode;
  historyFromProfile?: boolean;
  scrollToReviews?: boolean;
}) {
  const [prefs, setPrefs] = useState<GuestPreferences>(blankPrefs),
    [error, setError] = useState(""),
    [ready, setReady] = useState(false),
    [finished, setFinished] = useState<{ b: Booking; s: Stay }[]>([]),
    [busy, setBusy] = useState(false);
  const demo = !cloud;
  const editingPersonal = view === "personal" || view === "hostview";
  useEffect(() => {
    let live = true;
    if (cloud && !user) return;
    setReady(false);
    getPrefs()
      .then((p) => {
        if (live) {
          setPrefs(p);
          setReady(true);
        }
      })
      .catch(() => {
        if (live) setError("Не удалось загрузить данные профиля.");
      });
    return () => {
      live = false;
    };
  }, [user, editingPersonal]);
  useEffect(() => {
    let live = true;
    Promise.all(
      records
        .filter(
          (b) => b.status === "approved" && (!cloud || b.guestId === user),
        )
        .map(async (b) => ({ b, s: await getStay(b.id) })),
    )
      .then((rows) => {
        if (live) setFinished(rows.filter((r) => r.s.stage === "finished"));
      })
      .catch(() => {
        if (live) setError("Не удалось загрузить историю.");
      });
    return () => {
      live = false;
    };
  }, [records, user, view]);
  useEffect(() => {
    if (scrollToReviews && ready)
      document.getElementById("profile-reviews")?.scrollIntoView();
  }, [scrollToReviews, ready, finished]);
  async function save(p: GuestPreferences, destination = "profile") {
    if (busy || !ready) return;
    if (p.phone && (!/^\+?[0-9 ()-]+$/.test(p.phone) || !/^\d{7,15}$/.test(p.phone.replace(/\D/g,"")))) {
      setError("Укажите телефон с кодом страны или оставьте поле пустым.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      await putPrefs(p, user);
      setPrefs(p);
      location.hash = destination;
    } catch {
      setError("Не удалось сохранить изменения.");
    } finally {
      setBusy(false);
    }
  }
  const name =
    [prefs.first, prefs.last].filter(Boolean).join(" ") ||
    (demo ? "Александра К." : "Гость Hemme");
  const title: Record<string, string> = {
    profile: "Профиль",
    personal: "Личная информация",
    document: "Документ для заселения",
    "document-add": "Добавить паспорт",
    "document-edit": "Изменить паспорт",
    hostview: "Данные гостя",
    history: "История поездок",
  };
  const history = finished.map(({ b }) => {
    const c = cabins.find((c) => c.id === b.cabin)!;
    return (
      <a
        className="booking-lead history-row"
        key={b.id}
        href={"#trip/" + b.id + "/overview"}
      >
        <CabinPhoto name={c.id} alt="" sizes="72px" />
        <div>
          <h3>{c.name}</h3>
          <small>
            {datesText(b.start, b.end)} {b.end.slice(0, 4)}
          </small>
        </div>
      </a>
    );
  });
  function fieldsBlock(keys: (typeof fields)[number][]) {
    return keys.map(([key, label]) => (
      <label className="kit-field" key={key}>
        <small>{label}</small>
        <input
          disabled={!ready || busy}
          maxLength={key === "phone" ? 32 : 120}
          pattern={key === "email" ? "[^@ ]+@[^@ ]+[.][^@ ]+" : undefined}
          value={prefs[key]}
          onChange={(e) => setPrefs({ ...prefs, [key]: e.target.value })}
          type={key === "email" ? "email" : key === "phone" ? "tel" : "text"}
        />
      </label>
    ));
  }
  return (
    <section className={"inner profile-view profile-" + view}>
      <img src="/hemme/logo-dark.svg" alt="Hemme" />
      {view !== "profile" && view !== "hostview" && (
        <Back
          href={
            view === "hostview"
              ? "#personal"
              : view.startsWith("document-")
                ? "#document"
                : view === "history" && !historyFromProfile
                  ? "#bookings"
                  : "#profile"
          }
        />
      )}
      {view !== "hostview" && <h1>{title[view]}</h1>}
      {error && <p role="alert">{error}</p>}
      {view === "profile" && (
        <>
          {(!cloud || user) && <div className="profile-menu">
            <p className="muted">Данные гостя</p>
            <div className="panel identity">
              <span>
                {name
                  .split(" ")
                  .slice(0, 2)
                  .map((w) => w[0])
                  .join("")}
              </span>
              <div>
                <h3>{name}</h3>
                <small>Гость Hemme</small>
              </div>
            </div>
            {ready && (
              <>
                <MenuLink
                  href="#personal"
                  title="Личная информация"
                  detail="Контакты и предпочтения"
                />
                <MenuLink
                  href="#document"
                  title="Документ для заселения"
                  detail={
                    prefs.demoDocument
                      ? "Учебный пример добавлен"
                      : "Документ ещё не добавлен"
                  }
                />
                <MenuLink
                  href="#history/profile"
                  title="История поездок"
                  detail="Все поездки"
                />
                {history.slice(0, 2)}
                <h3 id="profile-reviews">Мои отзывы</h3>
                {finished.filter((r) => r.s.rating).length ? (
                  finished
                    .filter((r) => r.s.rating)
                    .map(({ b, s }) => (
                      <a
                        className="panel"
                        key={b.id}
                        href={"#details/" + b.cabin}
                      >
                        <h3>
                          {cabins.find((c) => c.id === b.cabin)?.name} · ★{" "}
                          {s.rating} / 5
                        </h3>
                        <p>{s.review}</p>
                      </a>
                    ))
                ) : (
                  <p className="panel">Отзыв можно оставить после выезда.</p>
                )}
              </>
            )}
          </div>}
          {children}
        </>
      )}
      {view === "history" && (
        <>
          <p className="muted">Завершённые бронирования</p>
          {history.length ? (
            history
          ) : (
            <p className="panel">Завершённых поездок пока нет.</p>
          )}
        </>
      )}
      {view === "personal" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save(prefs);
          }}
        >
          <div className="panel profile-fields">
            <p className="muted">Для тестирования используйте вымышленные данные. Контакты в профиле не меняют способ входа.</p>
            {fieldsBlock(fields.slice(0, 4))}
          </div>
          <div className="panel profile-fields">
            <h2>Особые предпочтения</h2>
            <p className="muted">
              Укажите, что хозяину учесть к вашему приезду. Заполнять
              необязательно.
            </p>
            {fieldsBlock(fields.slice(4))}
            <MenuLink href="#hostview" title="Что увидит хозяин" />
          </div>
          <button className="primary wide-action" disabled={busy || !ready}>
            Сохранить
          </button>
          <button type="button" className="secondary wide-action" disabled={busy || !ready}
            onClick={() => {
              if (window.confirm("Очистить профиль и учебный документ? Отправленные заявки сохранятся.")) void save(blankPrefs);
            }}>Очистить профиль</button>
        </form>
      )}
      {view === "hostview" && (
        <div className="panel guest-preview">
          <header className="row">
            <h1>Данные гостя</h1>
            <a
              aria-label="Закрыть"
              className="kit-icon-button"
              href="#personal"
            >
              <img alt="" src="/hemme/close-panel.svg" />
            </a>
          </header>
          <h3>{name}</h3>
          <div className="guest-wishes">
            <h3>Пожелания гостя</h3>
            {fields
              .filter(([k]) => ["food", "breakfast", "room"].includes(k))
              .map(([k, label]) => (
                <p key={k}>
                  {label} · {prefs[k] || "Не указано"}
                </p>
              ))}
          </div>
        </div>
      )}
      {view === "document" && (
        <div className="panel document-card">
          <small className={"status" + (prefs.demoDocument ? " approved" : "")}>
            {prefs.demoDocument ? "Добавлен" : "Не добавлен"}
          </small>
          <h3>{prefs.demoDocument ? "Паспорт" : "Паспорт гостя"}</h3>
          {prefs.demoDocument && <h2>••••　•••• 42</h2>}
          <p className="muted">
            {prefs.demoDocument
              ? "Основной гость · " + name
              : "Добавьте учебный образец документа для заселения."}
          </p>
          <a
            className={prefs.demoDocument ? "secondary" : "primary"}
            href={prefs.demoDocument ? "#document-edit" : "#document-add"}
          >
            {prefs.demoDocument ? "Изменить данные" : "Добавить паспорт"}
          </a>
        </div>
      )}
      {(view === "document-add" || view === "document-edit") && (
        <>
          <p className="muted">
            Для заселения основного гостя · учебный образец
          </p>
          <form
            className="panel profile-fields"
            onSubmit={(e) => {
              e.preventDefault();
              void save({ ...prefs, demoDocument: true }, "document");
            }}
          >
            {[
              ["Фамилия и имя", name],
              ["Дата рождения", "ДД.ММ.ГГГГ"],
              ["Серия и номер", "••••　•••• 42"],
              ["Дата выдачи", "ДД.ММ.ГГГГ"],
              ["Кем выдан", "Учебный образец"],
            ].map(([label, value]) => (
              <label className="kit-field" key={label}>
                <small>{label}</small>
                <input readOnly value={value} />
              </label>
            ))}
            <button className="primary" disabled={!ready || busy}>
              Сохранить документ
            </button>
            {prefs.demoDocument && (
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={() =>
                  save({ ...prefs, demoDocument: false }, "document")
                }
              >
                Удалить образец
              </button>
            )}
          </form>
        </>
      )}
    </section>
  );
}
