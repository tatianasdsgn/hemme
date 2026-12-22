import { NextResponse } from "next/server";

export class InvalidInput extends Error {
  constructor(public status = 400) { super("Invalid request"); }
}

export function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

// Check actual bytes even when the sender does not specify Content-Length.
export async function boundedJson(input: Request | Response, max: number) {
  if (Number(input.headers.get("content-length")) > max) throw new InvalidInput(413);
  const reader = input.body?.getReader();
  if (!reader) throw new InvalidInput();
  const bytes = new Uint8Array(max);
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (length + value.length > max) {
      void reader.cancel().catch(() => {});
      throw new InvalidInput(413);
    }
    bytes.set(value, length);
    length += value.length;
  }
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, length)));
}

export async function readForm(request: Request, max = 4096): Promise<Record<string, unknown>> {
  const origin = request.headers.get("origin");
  // Next.js normalizes loopback IPs in request.url. Compare the actual Host, including the port.
  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  const protocol = process.env.VERCEL === "1" ? "https:" : url.protocol;
  if (origin !== protocol + "//" + host ||
      (request.headers.has("sec-fetch-site") && request.headers.get("sec-fetch-site") !== "same-origin"))
    throw new InvalidInput(403);
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json")
    throw new InvalidInput(415);
  const body = await boundedJson(request, max);
  if (!body || Array.isArray(body) || typeof body !== "object") throw new InvalidInput();
  return body;
}
