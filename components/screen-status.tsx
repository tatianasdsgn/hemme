"use client";
import { useState, useEffect } from "react";
export type ScreenState = "loading" | "empty" | "error" | "success" | "";
export function usePreviewState() {
  const [state, setState] = useState<ScreenState | null>(null);
  useEffect(() => {
    function read() {
      const value = new URL(location.href).searchParams.get("state");
      setState(
        value === "loading" ||
          value === "empty" ||
          value === "error" ||
          value === "success"
          ? value
          : "",
      );
    }
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);
  return state;
}
export function ScreenStatus({
  state,
  form = false,
  emptyMessage,
  title,
  back,
}: {
  state: ScreenState;
  form?: boolean;
  emptyMessage?: { title: string; text: string; action: string };
  title: string;
  back: string;
}) {
  const retry = () => {
    const url = new URL(location.href);
    url.searchParams.set("state", "success");
    if (form) url.hash += "/form";
    location.assign(url.href);
  };
  return (
    <section className="inner state-view">
      <img src="/hemme/logo-dark.svg" alt="Hemme" />
      <h1>{title}</h1>
      {state === "loading" ? (
        <div className="panel" role="status">
          <p>Загружаем…</p>
          <div className="skeleton" />
          <div className="skeleton short" />
        </div>
      ) : state === "empty" ? (
        <div className="panel">
          <h3>{emptyMessage?.title ?? "Пока нет результатов"}</h3>
          <p>{emptyMessage?.text ?? "Попробуйте другой домик или измените параметры поиска."}</p>
          <a className="primary" href={back}>
            {emptyMessage?.action ?? "К поиску"}
          </a>
        </div>
      ) : state === "error" ? (
        <div className="panel" role="alert">
          <h3>
            {form
              ? "Не удалось отправить заявку"
              : "Не удалось загрузить данные"}
          </h3>
          <p>Проверьте соединение и попробуйте снова.</p>
          <button className="primary" onClick={retry}>
            Повторить
          </button>
        </div>
      ) : (
        <div className="panel" role="status">
          <h3>Заявка отправлена</h3>
          <p>Статус · Ожидает подтверждения</p>
          <p className="muted">Учебный пример. Бронь не создаётся.</p>
          <a className="primary" href="#bookings">
            Мои бронирования
          </a>
        </div>
      )}
    </section>
  );
}
