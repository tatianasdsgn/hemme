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
}: {
  view: string;
  records: Booking[];
  user: string;
  children: ReactNode;
}) {
  const [prefs, setPrefs] = useState<GuestPreferences>(blankPrefs),
    [error, setError] = useState(""),
    [ready, setReady] = useState(false),
    [finished, setFinished] = useState<{ b: Booking; s: Stay }[]>([]),
    [busy, setBusy] = useState(false);
  const demo = !cloud;
  useEffect(() => {
    let live = true;
    if (cloud && !user) return;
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
  }, [user, view]);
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
  async function save(p: GuestPreferences) {
    if (busy || !ready) return;
    setBusy(true);
    try {
      await putPrefs(p, user);
      setPrefs(p);
      location.hash = "profile";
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
    hostview: "Что увидит хозяин",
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
        <img src={"/hemme/" + c.id + ".png"} alt="" />
        <div>
          <h3>{c.name}</h3>
          <small>{datesText(b.start, b.end)}</small>
        </div>
      </a>
    );
  });
  return (
    <section className="inner profile-view">
      <img src="/hemme/logo-dark.svg" alt="Hemme" />
      {view !== "profile" && (
        <Back href={view === "hostview" ? "#personal" : "#profile"} />
      )}
      <h1>{title[view]}</h1>
      {error && <p role="alert">{error}</p>}
      {view === "profile" && (
        <>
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
                href="#history"
                title="История поездок"
                detail="Все поездки"
              />
              {history.slice(0, 2)}
              <h3>Мои отзывы</h3>
              {finished.filter((r) => r.s.rating).length ? (
                finished
                  .filter((r) => r.s.rating)
                  .map(({ b, s }) => (
                    <div className="panel" key={b.id}>
                      <h3>
                        {cabins.find((c) => c.id === b.cabin)?.name} · ★{" "}
                        {s.rating} / 5
                      </h3>
                      <p>{s.review}</p>
                    </div>
                  ))
              ) : (
                <p className="panel">Отзыв можно оставить после выезда.</p>
              )}
            </>
          )}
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
          className="panel form-panel"
          onSubmit={(e) => {
            e.preventDefault();
            void save(prefs);
          }}
        >
          {fields.map(([key, label], i) => (
            <div key={key}>
              {i === 4 && <h3>Особые предпочтения</h3>}
              <label>
                {label}
                <input
                  maxLength={120}
                  value={prefs[key]}
                  onChange={(e) =>
                    setPrefs({ ...prefs, [key]: e.target.value })
                  }
                  type={
                    key === "email" ? "email" : key === "phone" ? "tel" : "text"
                  }
                />
              </label>
            </div>
          ))}
          <MenuLink href="#hostview" title="Что увидит хозяин" />
          <button className="primary" disabled={busy || !ready}>
            Сохранить
          </button>
        </form>
      )}
      {view === "hostview" && (
        <div className="panel">
          <h3>{name}</h3>
          {fields
            .filter(([k]) => ["food", "breakfast", "room"].includes(k))
            .map(([k, label]) => (
              <p key={k}>
                {label} · {prefs[k] || "Не указано"}
              </p>
            ))}
        </div>
      )}
      {view === "document" && (
        <form
          className="panel form-panel"
          onSubmit={(e) => {
            e.preventDefault();
            void save({ ...prefs, demoDocument: !prefs.demoDocument });
          }}
        >
          <h3>
            {prefs.demoDocument
              ? "Учебный документ"
              : "Добавить учебный документ"}
          </h3>
          <p>
            Для демонстрации используется образец. Реальные паспортные данные
            вводить не требуется.
          </p>
          <label>
            Фамилия и имя
            <input value="Александра К." readOnly />
          </label>
          <label>
            Серия и номер
            <input value="•••• ••••00" readOnly />
          </label>
          <button className="primary" disabled={!ready || busy}>
            {prefs.demoDocument ? "Удалить образец" : "Сохранить образец"}
          </button>
        </form>
      )}
    </section>
  );
}
