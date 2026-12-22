import { randomBytes } from "node:crypto";
import { normalizedPhone, phoneLogin } from "@/lib/login";
import { InvalidInput, json, readForm } from "@/lib/server/http";
import { challenge, database, sessionToken, setChallenge, setSession } from "@/lib/server/session";
import { passwordAllowed, smsAllowed } from "@/lib/server/login-limit";

const slow = () => json({ message: "Слишком много попыток. Попробуйте позже." }, 429);
const unavailable = () => json({ message: "Не удалось связаться с сервисом входа. Попробуйте позже." }, 503);

export async function POST(request: Request) {
  let form;
  try { form = await readForm(request); }
  catch (error) { return json({}, error instanceof InvalidInput ? error.status : 400); }
  const { action, email, password, code } = form;
  if (action === "logout") {
    const token = sessionToken(request);
    if (token) {
      try { await database().auth.admin.signOut(token, "local"); }
      catch { /* Always clear the browser cookie. Supabase JWTs expire separately. */ }
    }
    return setSession(request, json({ ok: true }));
  }
  try {
    const { auth } = database();
    if (action === "login") {
      if (typeof email !== "string" || email.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(email)
        || typeof password !== "string" || !password || password.length > 512)
        return json({ message: "Проверьте почту и пароль." }, 400);
      if (!passwordAllowed(request, email)) return slow();
      const { data, error } = await auth.signInWithPassword({ email, password });
      if (error?.status === 429) return slow();
      if (error || !data.session) return json({ message: "Не удалось войти. Проверьте почту и пароль." }, 401);
      return setSession(request, json({ ok: true }), data.session);
    }
    if (!phoneLogin || (action !== "send" && action !== "verify")) return json({}, 404);
    const phone = normalizedPhone(form.phone);
    if (!phone) return json({ message: "Проверьте номер телефона и код страны." }, 400);
    if (action === "send") {
      const proof = randomBytes(32).toString("hex");
      if (!await smsAllowed(request, phone, action, proof)) return slow();
      const { error } = await auth.signInWithOtp({ phone, options: { shouldCreateUser: true, channel: "sms" } });
      if (error?.status === 429) return slow();
      if (error && (!error.status || error.status >= 500)) return unavailable();
      // Do not disclose whether a number belongs to a pilot participant.
      return setChallenge(request, json({ ok: true }), proof);
    }
    if (typeof code !== "string" || !/^\d{6}$/.test(code)) return json({ message: "Введите шесть цифр." }, 400);
    const proof = challenge(request);
    if (!proof || !/^[a-f0-9]{64}$/.test(proof))
      return json({ message: "Время входа истекло. Запросите новый код." }, 401);
    if (!await smsAllowed(request, phone, action, proof)) return slow();
    const { data, error } = await auth.verifyOtp({ phone, token: code, type: "sms" });
    if (error?.status === 429) return slow();
    if (error || !data.session || !data.user?.phone_confirmed_at || data.user.phone?.replace(/^\+/, "") !== phone.slice(1))
      return json({ message: "Код не подошёл или истёк. Проверьте его или запросите новый." }, 401);
    if (!await smsAllowed(request, phone, "consume", proof)) {
      await auth.admin.signOut(data.session.access_token, "local");
      return json({ message: "Код уже использован или истёк. Запросите новый." }, 401);
    }
    return setSession(request, json({ ok: true }), data.session);
  } catch { return unavailable(); }
}
