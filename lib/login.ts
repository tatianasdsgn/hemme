export const phoneLogin = process.env.NEXT_PUBLIC_HEMME_PHONE_LOGIN === "enabled";

// Принимаем международный формат и знакомые формы записи российских номеров.
export function normalizedPhone(value: unknown) {
  if (typeof value !== "string" || value.length > 32) return null;
  let digits = value.trim().replace(/[ ()-]/g, "");
  if (/^8\d{10}$/.test(digits)) digits = "+7" + digits.slice(1);
  if (/^7\d{10}$/.test(digits)) digits = "+" + digits;
  if (/^\d{10}$/.test(digits)) digits = "+7" + digits;
  if (digits.startsWith("+7") && digits.length !== 12) return null;
  return /^\+[1-9]\d{7,14}$/.test(digits) ? digits : null;
}
