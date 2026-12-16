"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cloud } from "@/lib/cloud";
import { cabins, datesText, statusLabels, type Booking, type Cabin } from "@/lib/hemme";
import { localAnswer, suggestions, type AssistantResult } from "@/lib/assistant";
import { AccountPanel } from "./account-panel";
import { Icon } from "./cabin-card";

const timeoutMessage = "Я не успела подобрать домик. Попробуй ещё раз.";
const errorMessage = "Не получается подобрать домик. Попробуй чуть позже.";

export function Yola() {
  return (
    <span className="yola" aria-hidden="true">
      <img src="/hemme/yola.png" alt="" width="1254" height="1254" />
    </span>
  );
}

// Служебная пометка иногда попадает и в текст, хотя карточка уже есть под ним.
function guestAnswer(answer: string) {
  return answer.replace(
    /\s*\(id\s*[:=]\s*([a-z0-9_-]+)\)/gi,
    (label, id: string) => cabins.some((c) => c.id === id) ? "" : label,
  ).trim();
}

function AssistantGuide({
  guide, bookings, signedIn,
}: {
  guide: NonNullable<AssistantResult["guide"]>;
  bookings: Booking[];
  signedIn: boolean;
}) {
  if (guide.href === "#bookings" && cloud && !signedIn)
    return <a className="primary" href="#profile">Войти в профиль</a>;
  const section = guide.section;
  const trips = bookings.filter((b) => b.status === "approved");
  return (
    <>
      {guide.href === "#bookings" && !section && bookings.slice().reverse().map((b) => (
        <div className="kit-history-link" key={b.id}>
          <div>{cabins.find((c) => c.id === b.cabin)?.name}
            <small>{datesText(b.start, b.end)}</small>
          </div>
          <span className={"status " + b.status}>{statusLabels[b.status]}</span>
        </div>
      ))}
      {section && trips.map((b) => (
        <a className="kit-history-link" key={b.id} href={"#trip/" + b.id + "/" + section}>
          <div>{cabins.find((c) => c.id === b.cabin)?.name}
            <small>{datesText(b.start, b.end)}</small>
          </div>
          <Icon name="chevron" />
        </a>
      ))}
      <a className="primary" href={guide.href}>{guide.label}</a>
    </>
  );
}

export function CabinAssistant({
  mode, result, onResult, bookings, signedIn, card,
}: {
  mode?: string;
  result: AssistantResult | null;
  onResult: (next: AssistantResult) => void;
  bookings: Booking[];
  signedIn: boolean;
  card: (cabin: Cabin) => ReactNode;
}) {
  const preview = mode === "loading" || mode === "error" || mode === "timeout";
  const [query, setQuery] = useState(result?.query ?? (preview ? "Хочу домик у воды с террасой" : ""));
  const [message, setMessage] = useState(
    mode === "error" ? errorMessage : mode === "timeout" ? timeoutMessage : "",
  );
  const [needsLogin, setNeedsLogin] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const loading = busy || mode === "loading";
  const showLogin = !!cloud && needsLogin && !signedIn;
  const current = query === result?.query ? result : null;
  const welcome = !result && !preview && !loading && !showLogin;
  const matches = current?.cabins
    .map((id) => cabins.find((c) => c.id === id))
    .filter((c) => c !== undefined) ?? [];
  const heading = current?.guide?.title ?? [
    "Не нашла подходящий домик", "Нашла один домик", "Нашла два домика", "Нашла три домика",
  ][matches.length];

  useEffect(() => () => pending.current?.abort(), []);

  async function search(value: string) {
    if (preview || pending.current) return;
    const text = value.trim();
    setNeedsLogin(false);
    setMessage("");
    if (!text) {
      setMessage("Расскажи, как хочешь отдохнуть.");
      return;
    }
    setQuery(text);
    const local = localAnswer(text);
    if (local) {
      onResult(local);
      return;
    }

    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    try {
      const session = cloud ? (await cloud.auth.getSession()).data.session : null;
      if (controller.signal.aborted) return;
      if (cloud && !session) {
        setNeedsLogin(true);
        return;
      }
      const headers = new Headers({ "Content-Type": "application/json" });
      if (session) headers.set("Authorization", "Bearer " + session.access_token);
      const response = await fetch("/api/recommendations", {
        method: "POST",
        headers,
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(22000)]),
        body: JSON.stringify({ query: text }),
      });
      const data = await response.json();
      if (controller.signal.aborted) return;
      if (response.ok)
        onResult({ query: text, answer: guestAnswer(data.answer), cabins: data.cabins });
      else {
        setNeedsLogin(response.status === 401);
        setMessage(data.message || errorMessage);
      }
    } catch (cause) {
      if (!controller.signal.aborted)
        setMessage(cause instanceof Error && cause.name === "TimeoutError"
          ? timeoutMessage : "Не удалось связаться с Hemme. Проверь соединение и попробуй ещё раз.");
    } finally {
      pending.current = null;
      setBusy(false);
    }
  }

  return (
    <section className="assistant" aria-label="Ёла" aria-busy={loading}>
      <header className="assistant-header">
        <a className="round" href={result ? "#assistant" : "#home"}
          aria-label={result ? "Назад к подсказкам" : "Назад на главную"}>
          <Icon name="back-dark" />
        </a>
        <h1>ИИ-помощник</h1>
      </header>
      {welcome && (
        <div className="assistant-intro">
          <Yola />
          <h2>Привет, я Ёла!</h2>
          <p>Помогу выбрать домик, найти бронь<br />и узнать, как заселиться</p>
        </div>
      )}
      <form className="assistant-search field pill" role="search" onSubmit={(event) => {
        event.preventDefault();
        if (!current) {
          event.currentTarget.querySelector("input")?.blur();
          void search(query);
        }
      }}>
        <Icon name="search" />
        <input
          type="text" enterKeyHint="search" aria-label="Что хочешь найти?"
          placeholder="Что хочешь найти?" maxLength={500} value={query}
          readOnly={loading || preview}
          onChange={(event) => {
            setQuery(event.target.value);
            setMessage("");
            setNeedsLogin(false);
          }}
        />
        {current ? (
          <a className="close" href="#assistant" aria-label="Очистить поиск">
            <Icon name="close-panel" />
          </a>
        ) : (
          <button className="primary" type="submit" aria-label="Подобрать с ИИ"
            disabled={loading || preview}>
            <Icon name="send-message" />
          </button>
        )}
      </form>
      {(loading || message) && (
        <p role="status" className="assistant-status">{loading ? "Ищу домик…" : message}</p>
      )}
      {showLogin && (
        <>
          <p className="assistant-status">Войди и повтори поиск. Твой запрос останется в строке.</p>
          <AccountPanel account={null} />
        </>
      )}
      {needsLogin && signedIn && message && (
        <a className="menu-row" href="#profile">Открыть профиль</a>
      )}
      {preview && <a className="menu-row" href="#assistant">Открыть подбор</a>}
      {welcome && (
        <section className="assistant-prompts">
          <h3>Можно спросить</h3>
          <div>
            {suggestions.map(([icon, label]) => (
              <button key={icon} onClick={() => void search(label)}>
                <span className={"tile " + icon}><Icon name={icon} /></span>
                {label}
                <Icon name="chevron" />
              </button>
            ))}
          </div>
        </section>
      )}
      {current && (
        <>
          <div className="assistant-reply" aria-live="polite">
            <Yola />
            <div><h3>{heading}</h3><p>{current.answer}</p></div>
          </div>
          <div className="card-grid">
            {matches.map(card)}
            {current.guide && <AssistantGuide guide={current.guide} bookings={bookings} signedIn={signedIn} />}
            {!matches.length && !current.guide && (
              <a className="primary" href="#assistant">Уточнить пожелания</a>
            )}
          </div>
        </>
      )}
      {!current && !preview && (
        <p className="assistant-privacy">
          Не указывай личные данные.{" "}
          <a href="https://tokenharbor.ai/privacy" target="_blank" rel="noopener noreferrer">Token Harbor</a>{" "}
          может сохранить запрос и ответ для обучения ИИ.
        </p>
      )}
    </section>
  );
}
