import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "admin_session";
export const SESSION_SECONDS = 60 * 60 * 8;

export const adminConfigured = () =>
  Boolean(process.env.ADMIN_PASSWORD && (process.env.SESSION_SECRET?.length ?? 0) >= 32);

const sha = (v: string) => createHash("sha256").update(v).digest();

export function checkPassword(candidate: string) {
  if (!adminConfigured()) return false;
  return timingSafeEqual(sha(candidate), sha(process.env.ADMIN_PASSWORD!));
}

// The password is part of the signature, so changing it signs everyone out.
const sign = (expires: string) =>
  createHmac("sha256", process.env.SESSION_SECRET!)
    .update(`${expires}.${sha(process.env.ADMIN_PASSWORD!).toString("hex")}`)
    .digest("base64url");

export function createSession(now = Date.now()) {
  const expires = String(Math.floor(now / 1000) + SESSION_SECONDS);
  return `${expires}.${sign(expires)}`;
}

export function verifySession(token: string | undefined, now = Date.now()) {
  if (!token || !adminConfigured()) return false;
  const [expires, signature, extra] = token.split(".");
  if (!expires || !signature || extra !== undefined || !/^\d+$/.test(expires)) return false;
  if (Number(expires) * 1000 <= now) return false;
  return timingSafeEqual(sha(signature), sha(sign(expires)));
}

export function sessionCookie(value: string, maxAge: number) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export function isAdminRequest(req: Request) {
  const cookie = req.headers.get("cookie") ?? "";
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]*)`));
  return verifySession(match?.[1]);
}
