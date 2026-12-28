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
import { CabinPhoto } from "./cabin-photo";
export function MenuLink({
  href,
  title,
  detail,
  icon,
}: {
  href: string;
  title: string;
  detail?: string;
  icon?: string;
}) {
  return (
    <a className="menu-row" href={href}>
      {icon && (
        <span className="guide-icon">
          <Icon name={icon} />
        </span>
      )}
      <span>
        {title}
        {detail && <small>{detail}</small>}
      </span>
      <img src="/hemme/chevron.svg" width="24" height="24" alt="" />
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
  [
    "Получите код",
    "Код открывает ключницу у двери. Подойдите к ней и нажмите кнопку, чтобы увидеть четыре цифры.",
    "Ключ у меня",
  ],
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
  arrived: "Заселение завершено",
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
  returnToCalendar = false,
}: {
  booking: Booking;
  section: string;
  user: string;
  admin?: boolean;
  returnToCalendar?: boolean;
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
  const chatTitle = admin ? "Чат с гостем" : "Чат с хозяином";
  const buttons = (
    <a className="journey-chat-link" href={home + "chat"}>
      {chatTitle}
    </a>
  );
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
  const nights = Math.round(
    (Date.parse(booking.end) - Date.parse(booking.start)) / 86400000,
  );
  const nightLabel = new Intl.PluralRules("ru").select(nights);
  const tripLine =
    datesText(booking.start, booking.end) +
    "  ·  " +
    nights +
    " " +
    (nightLabel === "one" ? "ночь" : nightLabel === "few" ? "ночи" : "ночей");
  const contact = admin
    ? booking.guestSummary?.name || "Гость"
    : !cloud && pine
      ? "Алексей"
      : "Хозяин";
  if (
    (view === "photo" || view === "photo-zoom") &&
    ["route-turn", "route-gate", "pine", "key-box"].includes(stepParam)
  ) {
    const description =
      landmarks.find((l) => l[2] === stepParam)?.[0] ?? "Ключница у входа";
    const zoomed = view === "photo-zoom";
    return (
      <section className={"photo-screen" + (zoomed ? " zoomed" : "")}>
        <header>
          <h3>{description}</h3>
          <a
            href={home + (stepParam === "key-box" ? "arrive:1" : "route")}
            aria-label="Закрыть фото"
          >
            <Icon name="close-panel" />
          </a>
        </header>
        <div
          className="photo-viewport"
          ref={(el) => {
            if (el && zoomed)
              el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
          }}
        >
          <CabinPhoto
            name={stepParam}
            sizes={zoomed ? "max(100vw, 178vh)" : "100vw"}
            loading="eager"
            alt="Фото-ориентир крупным планом"
          />
        </div>
        <footer>
          {zoomed && <small>Перемещайте фото пальцем</small>}
          <a
            className="secondary"
            href={home + (zoomed ? "photo:" : "photo-zoom:") + stepParam}
          >
            {zoomed ? "Весь кадр" : "Увеличить"}
          </a>
        </footer>
      </section>
    );
  }
  return (
    <section
      className={
        "inner journey journey-" +
        view +
        (stay.stage === "finished" ? " completed" : "")
      }
    >
      <img src="/hemme/logo-dark.svg" alt="Hemme" />
      {view === "chat" ? (
        <div className="chat-contact">
          <Back href={returnToCalendar ? "#admin" : back} />
          <span>{contact[0]}</span>
          <div>
            <h3>{contact}</h3>
            <p>
              {admin ? "Гость" : "Хозяин"} · {cabin.name}
            </p>
          </div>
        </div>
      ) : (
        <>
          {(view !== "overview" || admin) && <Back href={back} />}
          <h1>
            {view === "overview"
              ? stay.stage === "finished"
                ? "Поездка завершена"
                : "Бронирования"
              : (titles[view] ?? "Поездка")}
          </h1>
          {(view !== "overview" || stay.stage === "finished") && (
            <p className="muted">
              {view === "overview"
                ? new Intl.DateTimeFormat("ru", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  }).format(new Date(booking.end + "T12:00"))
                : cabin.name +
                  (view === "review"
                    ? " · " +
                      datesText(booking.start, booking.end) +
                      " " +
                      booking.end.slice(0, 4)
                    : "")}
            </p>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
      {view === "overview" && loaded && (
        <>
          {stay.stage !== "finished" && (
            <div className="panel stage-bar">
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
          )}
          <div className="stay-card">
            <CabinPhoto alt={cabin.name} name={cabin.id} sizes="(max-width: 699px) 100vw, 680px" />
            <div className="card-copy">
              <small>
                {stay.stage === "finished"
                  ? stay.rating
                    ? "Отзыв опубликован"
                    : "Выезд подтверждён"
                  : status[index]}
              </small>
              <h2>
                {stay.rating ? (
                  <a href={"#details/" + cabin.id}>{cabin.name} ›</a>
                ) : (
                  cabin.name
                )}
              </h2>
              <p className="muted">{tripLine}</p>
              {stay.stage === "before" && (
                <>
                  <a className="primary" href={home + "route"}>
                    Как добраться
                  </a>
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
                    <a className="primary" href="#profile/reviews">
                      Мои отзывы
                    </a>
                  ) : (
                    !admin && (
                      <a className="primary" href={home + "review"}>
                        Оставить отзыв
                      </a>
                    )
                  )}
                </>
              )}
              {stay.stage === "finished" ? (
                <div className="trip-footer-actions">
                  <a className="secondary" href="#history">
                    История поездок
                  </a>
                  {buttons}
                </div>
              ) : (
                buttons
              )}
            </div>
          </div>
          {stay.stage !== "finished" && (
            <>
              <MenuLink
                href={home + "route"}
                title="Как добраться"
                icon="explore"
                detail="Маршрут и ориентиры"
              />
              <MenuLink
                href={home + "rules"}
                title="Правила дома"
                icon="bookings"
                detail="Заезд, тишина и выезд"
              />
              <MenuLink
                icon="kitchen"
                href={home + "amenities"}
                title="Удобства и инструкции"
                detail={pine ? "Wi-Fi, кухня, терраса и мангал" : undefined}
              />
            </>
          )}
          {stay.stage !== "finished" && (
            <MenuLink
              href="#history"
              title="История поездок"
              detail="Завершённые бронирования"
            />
          )}
          {stay.stage === "before" && !admin && (
            <button
              className="secondary journey-advance"
              onClick={() => save({ stage: "arrival" }, "arrive:1")}
            >
              Начать заселение
            </button>
          )}
          {stay.stage === "stay" && !admin && (
            <button
              className="secondary journey-advance"
              onClick={() => save({ stage: "checkout" }, "checkout")}
            >
              Перейти к выезду
            </button>
          )}
        </>
      )}
      {view === "route" && (
        <>
          {pine ? (
            <>
              <div className="panel">
                <h3>Приозерский район</h3>
                <a
                  className="route-map"
                  href="https://www.google.com/maps/@?api=1&map_action=map&center=60.69%2C30.05&zoom=12"
                  aria-label="Открыть район базы в Google Maps"
                  rel="noreferrer"
                  target="_blank"
                >
                  {["map-base", "map-land", "map-path", "map-area"].map((n) => (
                    <img
                      key={n}
                      className={n}
                      alt=""
                      src={"/hemme/" + n + ".svg"}
                    />
                  ))}
                  <span>Район базы</span>
                  <small className="map-source">Google Maps</small>
                </a>
              </div>
              <div className="panel">
                <small>Ориентиры по пути</small>
                {landmarks.map(([title, body, img], i) => (
                  <div key={img}>
                    <h3>
                      <span className="guide-icon">
                        <Icon name={["explore", "parking", "bookings"][i]} />
                      </span>
                      {i + 1}. {title}
                    </h3>
                    <p>{body}</p>
                    <a
                      href={home + "photo:" + img}
                      aria-label={"Увеличить: " + title}
                    >
                      <CabinPhoto
                        className="guide-photo"
                        name={img}
                        sizes="(max-width: 699px) 100vw, 680px"
                        alt={title}
                      />
                      <small className="photo-expand">На весь экран</small>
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
          {view === "help" ? (
            <a className="primary wide-action" href={home + "chat"}>
              Написать хозяину
            </a>
          ) : (
            buttons
          )}
          {view === "help" && (
            <MenuLink title="Вернуться к шагу" href={home + "arrive:" + step} />
          )}
        </>
      )}
      {view === "arrive" && (
        <>
          <div className="check-progress">
            <div className="row">
              <small>Шаг {step} из 4</small>
              {pine && <small>Заезд с 15:00</small>}
            </div>
            <div>
              {[1, 2, 3, 4].map((n) => (
                <span key={n} className={n <= step ? "done" : ""} />
              ))}
            </div>
          </div>
          <div className="panel check-panel">
            <h3>
              <span className="guide-icon">
                <Icon name={step === 4 ? "bookings" : "keypad"} />
              </span>
              {step === 2 && reveal
                ? "Введите код на ключнице"
                : checkin[step - 1][0]}
            </h3>
            <p>
              {!pine
                ? "Согласуйте порядок заселения с хозяином."
                : step === 2 && reveal
                  ? "Выставьте цифры слева направо по метке и откройте крышку. В демонстрации используется учебный код."
                  : checkin[step - 1][1]}
            </p>
            {step === 1 && pine && (
              <a className="guide-link" href={home + "photo:key-box"}>
                <CabinPhoto
                  className="guide-photo"
                  alt="Ключница у входа"
                  name="key-box"
                  sizes="(max-width: 699px) 100vw, 680px"
                />
                <small className="photo-expand">На весь экран</small>
              </a>
            )}
            {step === 2 && (
              <>
                <div
                  className="code-cells"
                  aria-label={reveal ? "Учебный код 0000" : "Код скрыт"}
                >
                  {[1, 2, 3, 4].map((n) => (
                    <span aria-hidden="true" key={n}>
                      {reveal ? "0" : "•"}
                    </span>
                  ))}
                </div>
                {cloud ? (
                  <a href={home + "chat"} className="secondary">
                    Уточнить код у хозяина
                  </a>
                ) : (
                  <button
                    className={reveal ? "secondary" : "primary"}
                    onClick={() => setReveal(!reveal)}
                  >
                    {reveal ? "Скрыть код" : "Показать код"}
                  </button>
                )}
              </>
            )}
            {!admin && (step !== 2 || reveal || cloud) && (
              <button
                className="primary"
                disabled={busy || !loaded || stay.stage === "finished"}
                onClick={() => {
                  setReveal(false);
                  if (step < 4) location.hash = home + "arrive:" + (step + 1);
                  else void save({ stage: "stay" }, "arrived");
                }}
              >
                {checkin[step - 1][2]}
              </button>
            )}
          </div>
          <a className="secondary wide-action" href={home + "help:" + step}>
            {step === 2 && reveal ? "Код не подошёл" : "Нужна помощь"}
          </a>
        </>
      )}
      {view === "arrived" && loaded && stay.stage === "stay" && (
        <>
          <div className="panel check-panel">
            <h3>Вы заселились</h3>
            <p>
              Приятного отдыха! Памятки и чат с хозяином доступны в
              бронировании.
            </p>
            <a className="primary" href={home + "overview"}>
              К поездке
            </a>
          </div>
          {buttons}
        </>
      )}
      {view === "checkout" && !admin && (
        <div className="panel form-panel">
          <h3>
            <span className="guide-icon">
              <Icon name="bookings" />
            </span>
            Проверьте дом
          </h3>
          <p>Заберите вещи, выключите плиту и свет. Закройте окна и дверь.</p>
          <h3>
            <span className="guide-icon">
              <Icon name="keypad" />
            </span>
            Верните ключ
          </h3>
          <p>Оставьте ключ в боксе у входа и закройте крышку.</p>
          <label className="kit-field">
            <small>Комментарий хозяину · необязательно</small>
            <textarea
              placeholder="Оставить комментарий…"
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
          <a className="secondary" href={home + "overview"}>
            Вернуться к поездке
          </a>
        </div>
      )}
      {view === "review" && !admin && (
        <>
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
                  <Icon
                    name={n <= stars ? "review-star-on" : "review-star-off"}
                  />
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
          </div>
          <button
            className="primary"
            disabled={
              busy || stay.stage !== "finished" || !stars || !review.trim()
            }
            onClick={() => save({ rating: stars, review: review.trim() })}
          >
            Опубликовать отзыв
          </button>
        </>
      )}
      {view === "chat" && (
        <>
          <div className="chat-lines">
            {lines.map((l, i) => (
              <div key={l.id} className="chat-item">
                {(i === 0 ||
                  new Date(lines[i - 1].created_at).toDateString() !==
                    new Date(l.created_at).toDateString()) && (
                  <small className="chat-date">
                    {new Date(l.created_at).toLocaleDateString("ru", {
                      day: "numeric",
                      month: "long",
                    })}
                  </small>
                )}
                <div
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
              </div>
            ))}
            {!lines.length && <p>Здесь можно уточнить детали поездки.</p>}
          </div>
          <MenuLink
            title="Как добраться"
            detail="Открыть памятку"
            href={home + "route"}
          />
          <form
            className="chat-compose"
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <label>
              <span className="sr-only">Сообщение</span>
              <textarea
                rows={1}
                placeholder={admin ? "Написать гостю…" : "Написать хозяину…"}
                value={text}
                maxLength={1000}
                onChange={(e) => setText(e.target.value)}
              />
            </label>
            <button
              className="primary"
              disabled={!text.trim() || busy}
              aria-label="Отправить"
            >
              <Icon name="send-message" />
            </button>
          </form>
        </>
      )}
    </section>
  );
}
