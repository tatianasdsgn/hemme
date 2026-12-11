"use client";
import { useState, type FormEvent } from "react";
import { cloud } from "@/lib/cloud";
import { cabins } from "@/lib/hemme";

export function CabinAssistant() {
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<{
    answer: string;
    cabins: string[];
  } | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || !query.trim()) return;
    setBusy(true);
    setResult(null);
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
        body: JSON.stringify({ query: query.trim() }),
      });
      const data = await response.json();
      if (response.ok) setResult(data);
      else setMessage(data.message || "Не удалось подобрать домик.");
    } catch {
      setMessage("Не удалось связаться с Hemme. Попробуйте позже.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="panel form-panel">
      <h3>Подбор по описанию</h3>
      <label>
        Как вы хотите отдохнуть?
        <textarea
          value={query}
          maxLength={500}
          required
          placeholder="Хочу домик у воды с террасой"
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <button className="primary" disabled={busy || !query.trim()}>
        {busy ? "Подбираем…" : "Подобрать с ИИ"}
      </button>
      {message && <p role="status">{message}</p>}
      {result && (
        <div aria-live="polite">
          <p>{result.answer}</p>
          {cabins
            .filter((c) => result.cabins.includes(c.id))
            .map((c) => (
              <a key={c.id} className="menu-row" href={"#home/" + c.id}>
                {c.name} ›
              </a>
            ))}
        </div>
      )}
    </form>
  );
}
