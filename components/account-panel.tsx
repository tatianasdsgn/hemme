"use client";
import { useEffect, useState, type FormEvent } from "react";
import { authenticate, cloud, type Account } from "@/lib/cloud";
import { normalizedPhone, phoneLogin } from "@/lib/login";

export function AccountPanel({ account, embedded }: { account: Account | null; embedded?: boolean }) {
  const [byPhone, setByPhone] = useState(phoneLogin);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [code, setCode] = useState("");
  const [wait, setWait] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  if (!cloud) return null;

  async function login(e?: FormEvent) {
    e?.preventDefault();
    if (busy) return;
    setMessage("");
    setBusy(true);
    try {
      if (account) await authenticate("logout");
      else if (!byPhone) {
        await authenticate("login", { email: email.trim(), password });
        setPassword("");
      } else if (sentTo && e) {
        await authenticate("verify", { phone: sentTo, code });
        setCode("");
        setPhone("");
        setSentTo("");
      } else {
        const number = normalizedPhone(phone);
        if (!number) return setMessage("Проверьте номер с кодом страны.");
        await authenticate("send", { phone: number });
        setSentTo(number);
        setCode("");
        setWait(60);
      }
    } catch (error) {
      setMessage(error instanceof Error && error.name === "Error" ? error.message :
        "Проверьте соединение и попробуйте ещё раз.");
    } finally {
      setBusy(false);
    }
  }
  const status = message && <p role="alert">{message}</p>;
  if (account) return (
    <div className="grid gap-1 wrap-anywhere">
      <h3>{account.admin ? "Администратор" : "Гость Hemme"}</h3>
      <p>{account.contact}</p>
      <button className="secondary mt-2" disabled={busy} onClick={() => void login()}>Выйти</button>
      {status}
    </div>
  );
  function clear() {
    setSentTo("");
    setCode("");
    setMessage("");
    setPassword("");
  }
  return (
    <form className="panel form-panel" onSubmit={login} aria-busy={busy}>
      {!embedded && <h3>Вход в Hemme</h3>}
      {byPhone ? sentTo ? (
        <>
          <p role="status">Введите код для номера •••• {sentTo.slice(-4)}. На это есть до 3 минут.</p>
          <label>Код из SMS
            <input autoFocus type="text" inputMode="numeric" autoComplete="one-time-code"
              required pattern="[0-9]{6}" maxLength={6} value={code}
              onChange={e => setCode(e.target.value.replace(/\D/g,""))} />
          </label>
        </>
      ) : (
        <>
        <label>Номер телефона
          <input type="tel" autoComplete="tel" required maxLength={32} placeholder="+7"
            value={phone} onChange={e => setPhone(e.target.value)} />
        </label>
        <p className="muted">Если вы здесь впервые, после подтверждения номера у вас появится профиль гостя.</p>
        </>
      ) : (
        <>
          <label>Электронная почта
            <input type="email" autoComplete="username" required maxLength={254}
              value={email} onChange={e => setEmail(e.target.value)} />
          </label>
          <label>Пароль
            <input type="password" autoComplete="current-password" required maxLength={512}
              value={password} onChange={e => setPassword(e.target.value)} />
          </label>
        </>
      )}
      {status}
      <button type="submit" className="primary" disabled={busy}>
        {busy ? "Подождите…" : byPhone && !sentTo ? "Получить код" : "Войти"}
      </button>
      {sentTo && <>
        <button type="button" className="secondary" disabled={busy || wait > 0}
          onClick={() => void login()}>{wait ? "Повтор через " + wait + " с" : "Отправить снова"}</button>
        <button type="button" className="secondary" disabled={busy} onClick={clear}>Изменить номер</button>
      </>}
      {phoneLogin && <button type="button" className="secondary" disabled={busy}
        onClick={() => { clear(); setByPhone(!byPhone); }}>
        {byPhone ? "Войти по почте" : "Войти по телефону"}
      </button>}
    </form>
  );
}
