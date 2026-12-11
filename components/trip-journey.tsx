"use client";
import { useEffect, useState } from "react";
import { cabins, datesText, type Booking } from "@/lib/hemme";
import {
  getStay,
  putStay,
  messages,
  sendLine,
  newStay,
  type Stay,
  type ChatLine,
} from "@/lib/stay";
import { cloud } from "@/lib/cloud";
import { Icon } from "./cabin-card";
export function MenuLink({
  href,
  title,
  detail,
}: {
  href: string;
  title: string;
  detail?: string;
}) {
  return (
    <a className="menu-row" href={href}>
      <span>
        {title}
        {detail && <small>{detail}</small>}
      </span>
      <b aria-hidden="true">›</b>
    </a>
  );
}
export function Back({ href }: { href: string }) {
  return (
    <a className="back" href={href} aria-label="Назад">
      <Icon name="back-dark" />
    </a>
  );
}
const facts = {
  rules: [
    ["Заезд и выезд", "Заезд после 15:00. Выезд до 12:00."],
    [
      "Тишина",
      "После 22:00 сделайте музыку тише и перенесите разговоры с террасы в дом.",
    ],
    ["Огонь", "Пользуйтесь мангалом только на площадке рядом с домом."],
  ],
  amenities: [
    ["Wi-Fi", "Название сети и пароль указаны на карточке у входа."],
    ["Кухня", "Посуда в шкафу над мойкой. После готовки выключите плиту."],
    ["Терраса", "Подушки для уличных кресел лежат в сундуке у двери."],
    [
      "Мангал",
      "Решётка на нижней полке. Перед уходом дождитесь, пока угли остынут.",
    ],
  ],
  help: [
    [
      "Не вижу ключницу",
      "Сверьте вход с фотографией на первом шаге. Если ключницы справа от двери нет, напишите хозяину.",
    ],
    [
      "Код не подходит",
      "Проверьте порядок цифр и выровняйте их по метке. Если крышка закрыта, уточните код в чате.",
    ],
    [
      "Дверь не открывается",
      "Сверьте название дома в бронировании. Если ключ не поворачивается, напишите хозяину.",
    ],
  ],
};
const checkin = [
  [
    "Найдите ключницу",
    "Подойдите к входной двери. Справа от неё на деревянной стене закреплена серая ключница.",
    "Ключница найдена",
  ],
  ["Получите код", "Подойдите к ключнице у двери.", "Ключ получен"],
  [
    "Откройте дверь",
    "Возьмите ключ, закройте крышку ключницы и перемешайте цифры. Откройте дверь ключом.",
    "Дверь открыта",
  ],
  [
    "Подтвердите заселение",
    "Вы уже внутри и ключ у вас? Подтвердите заселение, чтобы перейти к этапу отдыха.",
    "Я заселился",
  ],
];
const landmarks = [
  [
    "Поворот с шоссе",
    "У деревянного указателя сверните направо с асфальта на гравийную дорогу.",
    "route-turn",
  ],
  [
    "Въезд и парковка",
    "Проезжайте между деревянными столбами. Парковка будет справа за въездом.",
    "route-gate",
  ],
  [
    "От парковки до дома",
    "От парковки идите по дорожке вдоль озера к дому.",
    "pine",
  ],
];
const titles: Record<string, string> = {
  overview: "Путь гостя",
  route: "Как добраться",
  rules: "Правила дома",
  amenities: "Удобства и инструкции",
  arrive: "Как заселиться",
  help: "Помощь при заселении",
  checkout: "Готовы выселиться?",
  review: "Оставить отзыв",
  chat: "Чат с хозяином",
  photo: "Фото-ориентир",
};
export function TripJourney({
  booking,
  section,
  user,
  admin = false,
}: {
  booking: Booking;
  section: string;
  user: string;
  admin?: boolean;
}) {
  const [stay, setStay] = useState<Stay>(newStay),
    [lines, setLines] = useState<ChatLine[]>([]),
    [text, setText] = useState(""),
    [note, setNote] = useState(""),
    [stars, setStars] = useState(0),
    [review, setReview] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [loaded, setLoaded] = useState(false),
    [reveal, setReveal] = useState(false);
  const [view, stepParam] = section.split(":");
  const step = Math.min(4, Math.max(1, parseInt(stepParam) || 1));
  const home = (admin ? "#owner-trip/" : "#trip/") + booking.id + "/";
  const cabin = cabins.find((c) => c.id === booking.cabin)!;
  const pine = cabin.id === "pine";
  useEffect(() => {
    let current = true;
    setLoaded(false);
    setError("");
    getStay(booking.id)
      .then((s) => {
        if (current) {
          setStay(s);
          setStars(s.rating ?? 0);
          setReview(s.review);
          setNote(s.departure_note);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (current) setError("Не удалось открыть поездку.");
      });
    return () => {
      current = false;
    };
  }, [booking.id]);
  useEffect(() => {
    if (view !== "chat") return;
    let current = true;
    async function refresh() {
      try {
        const value = await messages(booking.id);
        if (current) setLines(value);
      } catch {
        if (current) setError("Не удалось загрузить сообщения.");
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, 6000);
    return () => {
      current = false;
      clearInterval(timer);
    };
  }, [booking.id, view]);
  async function save(changes: Partial<Stay>, next = "overview") {
    if (busy || !loaded) return;
    setBusy(true);
    setError("");
    try {
      const nextStay = { ...stay, ...changes };
      await putStay(booking.id, nextStay);
      setStay(nextStay);
      location.hash = home + next;
    } catch {
      setError("Не удалось сохранить. Попробуйте ещё раз.");
    } finally {
      setBusy(false);
    }
  }
  async function send() {
    if (!text.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      await sendLine(booking.id, text, user);
      setText("");
      setLines(await messages(booking.id));
    } catch {
      setError("Не удалось отправить сообщение.");
    } finally {
      setBusy(false);
    }
  }
  const index = { before: 0, arrival: 1, stay: 2, checkout: 3, finished: 3 }[
    stay.stage
  ];
  const buttons = <MenuLink title="Чат с хозяином" href={home + "chat"} />;
  const status = [
    "Поездка подтверждена",
    "Сегодня заезд",
    "Во время отдыха",
    "Сегодня выезд",
  ];
  const back =
    view === "overview"
      ? admin
        ? "#admin"
        : "#bookings"
      : view === "photo"
        ? stepParam === "key-box"
          ? home + "arrive:1"
          : home + "route"
        : home + "overview";
  return (
    <section className="inner journey">
      <img src="/hemme/logo-dark.svg" alt="Hemme" />
      <Back href={back} />
      <h1>
        {view === "overview" && stay.stage === "finished"
          ? "Поездка завершена"
          : (titles[view] ?? "Поездка")}
      </h1>
      <p className="muted">
        {cabin.name} · {datesText(booking.start, booking.end)}
      </p>
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
      {view === "overview" && loaded && (
        <>
          <div className="panel">
            <div className="row">
              <h3>Путь гостя</h3>
              <small>Этап {index + 1} из 4</small>
            </div>
            <div className="steps">
              {["До поездки", "Заезд", "Отдых", "Выезд"].map((s, i) => (
                <span key={s} className={i <= index ? "done" : ""}>
                  {s}
                </span>
              ))}
            </div>
          </div>
          <div className="stay-card">
            <img alt={cabin.name} src={"/hemme/" + cabin.id + ".png"} />
            <div className="card-copy">
              <small>
                {stay.stage === "finished"
                  ? "Выезд подтверждён"
                  : status[index]}
              </small>
              <h2>{cabin.name}</h2>
              <p>{datesText(booking.start, booking.end)}</p>
              {stay.stage === "before" && (
                <>
                  <a className="primary" href={home + "route"}>
                    Как добраться
                  </a>
                  {!admin && (
                    <button
                      className="secondary"
                      onClick={() => save({ stage: "arrival" }, "arrive:1")}
                    >
                      Начать заселение
                    </button>
                  )}
                </>
              )}
              {stay.stage === "arrival" && (
                <a className="primary" href={home + "arrive:1"}>
                  Как заселиться
                </a>
              )}
              {stay.stage === "stay" && (
                <>
                  <a className="primary" href={home + "amenities"}>
                    Открыть инструкции
                  </a>
                  {!admin && (
                    <button
                      className="secondary"
                      onClick={() => save({ stage: "checkout" }, "checkout")}
                    >
                      Перейти к выезду
                    </button>
                  )}
                </>
              )}
              {stay.stage === "checkout" && !admin && (
                <a className="primary" href={home + "checkout"}>
                  Выселиться
                </a>
              )}
              {stay.stage === "finished" && (
                <>
                  {stay.rating ? (
                    <p>
                      ★ {stay.rating} / 5 · {stay.review}
                    </p>
                  ) : (
                    !admin && (
                      <a className="primary" href={home + "review"}>
                        Оставить отзыв
                      </a>
                    )
                  )}
                </>
              )}
              {buttons}
            </div>
          </div>
          <MenuLink
            href={home + "route"}
            title="Как добраться"
            detail="Маршрут и ориентиры"
          />
          <MenuLink
            href={home + "rules"}
            title="Правила дома"
            detail="Заезд, тишина и выезд"
          />
          <MenuLink href={home + "amenities"} title="Удобства и инструкции" />
          <MenuLink href="#history" title="История поездок" />
        </>
      )}
      {view === "route" && (
        <>
          {pine ? (
            <>
              <div className="panel">
                <h3>Приозерский район</h3>
                <div className="route-map">
                  {["map-base", "map-land", "map-path", "map-area"].map((n) => (
                    <img key={n} alt="" src={"/hemme/" + n + ".svg"} />
                  ))}
                  <span>Район базы</span>
                </div>
              </div>
              <div className="panel">
                <small>Ориентиры по пути</small>
                {landmarks.map(([title, body, img], i) => (
                  <div key={img}>
                    <h3>
                      {i + 1}. {title}
                    </h3>
                    <p>{body}</p>
                    <a
                      href={home + "photo:" + img}
                      aria-label={"Увеличить: " + title}
                    >
                      <img
                        className="guide-photo"
                        src={"/hemme/" + img + ".png"}
                        alt={title}
                      />
                    </a>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="panel">
              {cabin.location}. Уточните маршрут у хозяина.
            </p>
          )}
          <MenuLink title="Инструкция к заезду" href={home + "arrive:1"} />
          {buttons}
        </>
      )}
      {view === "photo" &&
        ["route-turn", "route-gate", "pine", "key-box"].includes(stepParam) && (
          <img
            className="sheet-photo"
            src={"/hemme/" + stepParam + ".png"}
            alt="Фото-ориентир крупным планом"
          />
        )}
      {(view === "rules" || view === "amenities" || view === "help") && (
        <>
          <div className="panel">
            {(pine || view === "help"
              ? facts[view]
              : [[cabin.name, "Уточните условия у хозяина в чате."]]
            ).map(([t, b]) => (
              <div key={t}>
                <h3>{t}</h3>
                <p>{b}</p>
              </div>
            ))}
          </div>
          {buttons}
          {view === "help" && (
            <MenuLink title="Вернуться к шагу" href={home + "arrive:" + step} />
          )}
        </>
      )}
      {view === "arrive" && (
        <div className="panel">
          <small>Шаг {step} из 4</small>
          <h2>{checkin[step - 1][0]}</h2>
          <p>
            {pine
              ? checkin[step - 1][1]
              : "Согласуйте порядок заселения с хозяином."}
          </p>
          {step === 1 && pine && (
            <a href={home + "photo:key-box"}>
              <img
                className="guide-photo"
                alt="Ключница у входа"
                src="/hemme/key-box.png"
              />
            </a>
          )}
          {step === 2 && (
            <>
              {cloud ? (
                <a href={home + "chat"} className="secondary">
                  Уточнить код у хозяина
                </a>
              ) : (
                <button
                  className="secondary"
                  onClick={() => setReveal(!reveal)}
                >
                  {reveal ? "0 0 0 0 · учебный пример" : "Показать учебный код"}
                </button>
              )}
            </>
          )}
          {!admin && (
            <button
              className="primary"
              disabled={busy || !loaded || stay.stage === "finished"}
              onClick={() => {
                if (step < 4) location.hash = home + "arrive:" + (step + 1);
                else void save({ stage: "stay" });
              }}
            >
              {checkin[step - 1][2]}
            </button>
          )}
          <MenuLink href={home + "help:" + step} title="Нужна помощь" />
        </div>
      )}
      {view === "checkout" && !admin && (
        <div className="panel form-panel">
          <h3>Проверьте дом</h3>
          <p>Заберите вещи, выключите плиту и свет. Закройте окна и дверь.</p>
          <h3>Верните ключ</h3>
          <p>Оставьте ключ в боксе у входа и закройте крышку.</p>
          <label>
            Комментарий хозяину · необязательно
            <textarea
              value={note}
              maxLength={600}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <button
            className="primary"
            disabled={busy || !loaded || stay.stage !== "checkout"}
            onClick={() => save({ stage: "finished", departure_note: note })}
          >
            Подтвердить выезд
          </button>
        </div>
      )}
      {view === "review" && !admin && (
        <div className="panel form-panel">
          <h3>Как прошла поездка?</h3>
          <div className="stars">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                aria-label={n + " из 5"}
                aria-pressed={n === stars}
                onClick={() => setStars(n)}
                className={n <= stars ? "on" : ""}
              >
                ★
              </button>
            ))}
          </div>
          <small>{stars} из 5</small>
          <label>
            Ваш отзыв
            <textarea
              value={review}
              maxLength={600}
              onChange={(e) => setReview(e.target.value)}
            />
          </label>
          <button
            className="primary"
            disabled={
              busy || stay.stage !== "finished" || !stars || !review.trim()
            }
            onClick={() => save({ rating: stars, review: review.trim() })}
          >
            Опубликовать отзыв
          </button>
        </div>
      )}
      {view === "chat" && (
        <>
          <div className="chat-lines">
            {lines.map((l) => (
              <div
                key={l.id}
                className={"bubble " + (l.sender_id === user ? "mine" : "")}
              >
                <p>{l.body}</p>
                <small>
                  {new Date(l.created_at).toLocaleTimeString("ru", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </small>
              </div>
            ))}
            {!lines.length && <p>Здесь можно уточнить детали поездки.</p>}
          </div>
          <MenuLink title="Как добраться" href={home + "route"} />
          <form
            className="panel"
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <label>
              Сообщение
              <textarea
                placeholder="Написать сообщение…"
                value={text}
                maxLength={1000}
                onChange={(e) => setText(e.target.value)}
              />
            </label>
            <button className="primary" disabled={!text.trim() || busy}>
              Отправить
            </button>
          </form>
        </>
      )}
    </section>
  );
}
