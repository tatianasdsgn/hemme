"use client";
import { useState } from "react";
export function ShareSelection({ ids }: { ids: string[] }) {
  const [open, setOpen] = useState(false),
    [feedback, setFeedback] = useState("");
  const href = open
    ? location.origin + location.pathname + "#shared/" + ids.join(",")
    : "";
  async function copy() {
    try {
      await navigator.clipboard.writeText(href);
      setFeedback("Ссылка скопирована");
    } catch {
      setFeedback("Выделите ссылку и скопируйте её.");
    }
  }
  if (!ids.length) return null;
  return (
    <div className="share-selection">
      <button
        className="secondary"
        onClick={() => {
          setOpen(!open);
          setFeedback("");
        }}
      >
        {open ? "Закрыть" : "Поделиться подборкой"}
      </button>
      {open && (
        <div className="panel form-panel">
          <h3>Поделиться подборкой</h3>
          <p>По ссылке можно посмотреть ваши домики.</p>
          <label>
            Ссылка на подборку
            <input value={href} readOnly onFocus={(e) => e.target.select()} />
          </label>
          <button className="primary" onClick={copy}>
            Скопировать ссылку
          </button>
          {typeof navigator.share === "function" && (
            <button
              className="secondary"
              onClick={() =>
                navigator
                  .share({ title: "Моя подборка Hemme", url: href })
                  .catch(() => {})
              }
            >
              Отправить
            </button>
          )}
          {feedback && <p role="status">{feedback}</p>}
        </div>
      )}
    </div>
  );
}
