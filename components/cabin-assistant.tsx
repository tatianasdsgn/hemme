"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { cloud } from "@/lib/cloud";
import { cabins } from "@/lib/hemme";

const timeoutMessage = "Подбор занял слишком много времени. Попробуйте ещё раз.";
const errorMessage = "Подбор временно недоступен. Попробуйте позже.";

// Служебная пометка иногда попадает и в текст, хотя ссылка уже есть под ним.
function guestAnswer(answer: string) {
  return answer.replace(
    /\s*\(id\s*[:=]\s*([a-z0-9_-]+)\)/gi,
    (label, id: string) => cabins.some((c) => c.id === id) ? "" : label,
  ).trim();
}

export function CabinAssistant({ signedIn }: { signedIn: boolean }) {
  const disclosure = useRef<HTMLDetailsElement>(null);
  const responseBlock = useRef<HTMLDivElement>(null);
  const [preview, setPreview] = useState("");
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [result, setResult] = useState<{
    answer: string;
    cabins: string[];
  } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const mode = new URL(location.href).searchParams.get("llm");
    const panel = disclosure.current;
    if (!panel || !mode || !["open", "loading", "error", "timeout"].includes(mode))
      return;
    panel.open = true;
    if (mode !== "open") {
      setPreview(mode);
      setQuery("Хочу домик у воды с террасой");
      if (mode === "error") setMessage(errorMessage);
      if (mode === "timeout") setMessage(timeoutMessage);
    }
    const frame = requestAnimationFrame(() => panel.scrollIntoView({ block: "center" }));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (result) responseBlock.current?.scrollIntoView({ block: "center" });
  }, [result]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (preview || busy) return;
    setResult(null);
    setNeedsLogin(false);
    if (!query.trim()) {
      setMessage("Опишите, как вы хотите отдохнуть.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const session = cloud
        ? (await cloud.auth.getSession()).data.session
        : null;
      const headers = new Headers({ "Content-Type": "application/json" });
      if (session)
        headers.set("Authorization", "Bearer " + session.access_token);
      const response = await fetch("/api/recommendations", {
        method: "POST",
        headers,
        signal: AbortSignal.timeout(22000),
        body: JSON.stringify({ query: query.trim() }),
      });
      const data = await response.json();
      if (response.ok) setResult(data);
      else {
        setNeedsLogin(response.status === 401);
        setMessage(data.message || errorMessage);
      }
    } catch (cause) {
      setMessage(
        cause instanceof Error && cause.name === "TimeoutError"
          ? timeoutMessage
          : "Не удалось связаться с Hemme. Попробуйте позже.",
      );
    } finally {
      setBusy(false);
    }
  }

  const loading = busy || preview === "loading";
  return (
    <details ref={disclosure} className="assistant-disclosure">
      <summary>Подобрать домик по описанию</summary>
      <form onSubmit={submit} className="panel form-panel">
        <h3>Подбор по описанию</h3>
        <label>
          Как вы хотите отдохнуть?
          <textarea
            value={query}
            maxLength={500}
            readOnly={busy || !!preview}
            placeholder="Хочу домик у воды с террасой"
            onChange={(e) => {
              setQuery(e.target.value);
              setResult(null);
              setMessage("");
              setNeedsLogin(false);
            }}
          />
        </label>
        <p>
          Запрос получит DeepSeek через Token Harbor. Сервис может сохранить
          текст и ответ для обучения моделей. Не указывайте личные данные.{" "}
          <a href="https://tokenharbor.ai/privacy" target="_blank" rel="noopener noreferrer">
            Условия сервиса
          </a>
        </p>
        {!preview && ((cloud && !signedIn) || needsLogin) ? (
          <a href="/?llm=open#profile" className="primary">Войти для подбора</a>
        ) : (
          <button className="primary" disabled={loading || !!preview}>
            {loading ? "Подбираем…" : "Подобрать с ИИ"}
          </button>
        )}
        {message && <p role="status">{message}</p>}
        {preview && <a className="menu-row" href="/?llm=open">Открыть подбор</a>}
        {result && (
          <div ref={responseBlock} aria-live="polite">
            <p>{guestAnswer(result.answer)}</p>
            {result.cabins.map((id) => {
              const cabin = cabins.find((c) => c.id === id);
              return cabin && (
                <a key={id} className="menu-row" href={"#home/" + id}>
                  {cabin.name} ›
                </a>
              );
            })}
          </div>
        )}
      </form>
    </details>
  );
}
