import "server-only";
import { rateLimit, type Limit } from "@/lib/rate-limit";

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

export async function limited(req: Request, ...limits: Limit[]) {
  for (const limit of limits) {
    const result = await rateLimit(req, limit);
    if (!result.ok) {
      const minutes = Math.ceil(result.retryAfter / 60);
      return json(
        { error: `Too many requests. Please try again in about ${minutes} minute${minutes > 1 ? "s" : ""}.` },
        429,
        { "Retry-After": String(result.retryAfter) },
      );
    }
  }
  return null;
}

/** Blocks cross-site form posts: a browser always sends Origin on these requests. */
export function crossOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}

export async function readJson(req: Request): Promise<unknown> {
  if (!req.headers.get("content-type")?.includes("application/json")) return undefined;
  const text = await req.text();
  if (text.length > 40_000) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
