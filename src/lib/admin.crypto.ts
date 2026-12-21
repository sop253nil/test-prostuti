/** Web Crypto helpers for the admin sign-in (they run on Node, Vercel and Workers alike). */
const encoder = new TextEncoder();

const toB64u = (bytes: Uint8Array) => {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const fromB64u = (text: string): Uint8Array<ArrayBuffer> => {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(text.length / 4) * 4, "=");
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
};

async function hmac(secret: string | Uint8Array<ArrayBuffer>, data: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", typeof secret === "string" ? encoder.encode(secret) : secret, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(data)));
}

/** Compares two strings without leaking where they differ (both are hashed to the same length first). */
export async function safeEqual(a: string, b: string): Promise<boolean> {
  const key = crypto.getRandomValues(new Uint8Array(32));
  const [x, y] = await Promise.all([hmac(key, a), hmac(key, b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i += 1) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

/** A signed, expiring session token: `payload.signature`. */
export async function signSession(secret: string, username: string, ttlMs: number, now = Date.now()): Promise<string> {
  const payload = toB64u(encoder.encode(JSON.stringify({ u: username, exp: now + ttlMs })));
  return `${payload}.${toB64u(await hmac(secret, payload))}`;
}

export async function readSession(secret: string, token: string | undefined, now = Date.now()): Promise<{ username: string } | null> {
  if (!token) return null;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) return null;
  try {
    if (!(await safeEqual(toB64u(await hmac(secret, payload)), signature))) return null;
    const data = JSON.parse(new TextDecoder().decode(fromB64u(payload))) as { u?: unknown; exp?: unknown };
    return typeof data.u === "string" && typeof data.exp === "number" && data.exp > now ? { username: data.u } : null;
  } catch {
    return null;
  }
}

const ITERATIONS = 100_000;
async function derive(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256));
}

/** `pbkdf2$<iterations>$<salt>$<hash>` — safe to keep in an environment variable. */
export async function hashPassword(password: string, salt: Uint8Array<ArrayBuffer> = crypto.getRandomValues(new Uint8Array(16)), iterations = ITERATIONS): Promise<string> {
  return `pbkdf2$${iterations}$${toB64u(salt)}$${toB64u(await derive(password, salt, iterations))}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, iterations, salt, hash] = stored.split("$");
  const rounds = Number(iterations);
  if (scheme !== "pbkdf2" || !salt || !hash || !Number.isInteger(rounds) || rounds < 10_000 || rounds > 1_000_000) return false;
  return safeEqual(toB64u(await derive(password, fromB64u(salt), rounds)), hash);
}
