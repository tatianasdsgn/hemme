"use client";
import { cabins } from "@/lib/hemme";
import { useRef, useState } from "react";

export function ShareSelection({ ids }: { ids: string[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [href, setHref] = useState("");
  const [copied, setCopied] = useState(false);
  const [hint, setHint] = useState("");
  function open() {
    setHref(location.origin + location.pathname + "#shared/" + ids.join(","));
    setCopied(false);
    setHint("");
    dialog.current?.showModal();
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(href);
      setCopied(true);
      setHint("");
      return true;
    } catch {
      setHint("Выделите ссылку и скопируйте её.");
      return false;
    }
  }
  return (
    <div className="share-selection">
      <button className="primary" onClick={open}>
        Поделиться подборкой
      </button>
      <dialog
        ref={dialog}
        className="kit-popup share-popup"
        aria-label={copied ? "Ссылка скопирована" : "Поделиться подборкой"}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        {copied ? (
          <section className="copied-panel">
            <h3 role="status">Ссылка скопирована</h3>
            {hint && <p>{hint}</p>}
            <button
              className="secondary"
              onClick={() => dialog.current?.close()}
            >
              Готово
            </button>
          </section>
        ) : (
          <section>
            <div className="row">
              <h3>Поделиться подборкой</h3>
              <button
                aria-label="Закрыть"
                className="kit-icon-button"
                onClick={() => dialog.current?.close()}
              >
                <img src="/hemme/close-panel.svg" alt="" />
              </button>
            </div>
            <p className="muted">По ссылке видны только эти домики. Название подборки останется у вас.</p>
            <ul aria-label="Что увидит друг">
              {cabins.filter(c => ids.includes(c.id)).map(c => <li key={c.id}>{c.name}</li>)}
            </ul>
            <label className="kit-field">
              Ссылка на подборку
              <input value={href} readOnly onFocus={(e) => e.target.select()} />
            </label>
            <button className="primary" onClick={copy}>
              Скопировать ссылку
            </button>
            <button
              className="secondary"
              onClick={async () => {
                if (typeof navigator.share === "function") {
                  try {
                    await navigator.share({
                      title: "Моя подборка Hemme",
                      url: href,
                    });
                  } catch (err) {
                    if (
                      !(
                        err instanceof DOMException && err.name === "AbortError"
                      )
                    )
                      setHint("Скопируйте ссылку, чтобы отправить подборку.");
                  }
                } else if (await copy()) {
                  setHint(
                    "Отправьте скопированную ссылку в любом мессенджере.",
                  );
                }
              }}
            >
              Отправить
            </button>
            {hint && <p role="status">{hint}</p>}
          </section>
        )}
      </dialog>
    </div>
  );
}
