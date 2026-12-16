"use client";
import { useState, type FormEvent } from "react";
import { cloud, type Account } from "@/lib/cloud";
export function AccountPanel({
  account,
  onLogin,
}: {
  account: Account | null;
  onLogin?: () => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  if (!cloud) return null;
  async function login(e: FormEvent) {
    e.preventDefault();
    if (!cloud || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const { error } = await cloud.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw error;
      setPassword("");
      onLogin?.();
    } catch {
      setMessage("Не удалось войти. Проверьте адрес, пароль и соединение.");
    } finally {
      setBusy(false);
    }
  }
  if (account)
    return (
      <div className="grid gap-1 wrap-anywhere">
        <h3>{account.admin ? "Администратор" : "Гость Hemme"}</h3>
        <p>{account.email}</p>
        <button
          className="secondary mt-2"
          onClick={async () => {
            const { error } = await cloud!.auth.signOut();
            if (error) setMessage("Не удалось выйти. Повторите попытку.");
          }}
        >
          Выйти
        </button>
        {message && <p role="alert">{message}</p>}
      </div>
    );
  return (
    <form className="panel form-panel" onSubmit={login}>
      <h3>Вход в Hemme</h3>
      <label>
        Электронная почта
        <input
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <label>
        Пароль
        <input
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {message && <p role="alert">{message}</p>}
      <button className="primary" disabled={busy}>
        {busy ? "Входим…" : "Войти"}
      </button>
    </form>
  );
}
