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
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  if (!cloud) return null;
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!cloud || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const credentials = { email: email.trim(), password };
      const { data, error } = register
        ? await cloud.auth.signUp(credentials)
        : await cloud.auth.signInWithPassword(credentials);
      if (error) throw error;
      setPassword("");
      if (register && !data.session) {
        setRegister(false);
        setMessage(
          "Если для адреса требуется подтверждение, проверьте почту. После подтверждения войдите в Hemme.",
        );
      } else onLogin?.();
    } catch {
      setMessage(
        register
          ? "Не удалось создать аккаунт. Проверьте почту, пароль и соединение."
          : "Не удалось войти. Проверьте адрес, пароль и соединение.",
      );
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
    <form className="panel form-panel" onSubmit={submit}>
      <h3>{register ? "Регистрация гостя" : "Вход в Hemme"}</h3>
      <label>
        Электронная почта
        <input
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <label>
        Пароль
        <input
          type="password"
          autoComplete={register ? "new-password" : "current-password"}
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {message && <p role="alert">{message}</p>}
      <button className="primary" disabled={busy}>
        {busy ? "Подождите…" : register ? "Зарегистрироваться" : "Войти"}
      </button>
      <button
        type="button"
        className="text-button"
        disabled={busy}
        onClick={() => {
          setRegister(!register);
          setMessage("");
          setPassword("");
        }}
      >
        {register ? "Уже есть аккаунт" : "Создать аккаунт гостя"}
      </button>
    </form>
  );
}
