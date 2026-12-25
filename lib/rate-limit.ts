import "server-only";
import { createHash } from "node:crypto";
import { hasDatabase, query } from "@/lib/db";

export type Limit = { name: string; max: number; windowSec: number };

export const LIMITS = {
  chat: { name: "chat", max: 20, windowSec: 60 },
  // Every chat call may cost money, so there is also a per-day cap per visitor.
  chatDay: { name: "chat-day", max: 200, windowSec: 86_400 },
  lead: { name: "lead", max: 5, windowSec: 600 },
  login: { name: "login", max: 5, windowSec: 900 },
} satisfies Record<string, Limit>;

const memory = new Map<string, { count: number; resetAt: number }>();

export function resetMemoryLimits() {
  memory.clear();
}

function memoryHit(key: string, windowSec: number) {
  const now = Date.now();
  if (memory.size > 5000) for (const [k, v] of memory) if (v.resetAt <= now) memory.delete(k);
  const entry = memory.get(key);
  if (!entry || entry.resetAt <= now) {
    memory.set(key, { count: 1, resetAt: now + windowSec * 1000 });
    return { count: 1, retryAfter: windowSec };
  }
  entry.count += 1;
  return { count: entry.count, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
}

async function databaseHit(key: string, windowSec: number) {
  const rows = await query(
    `INSERT INTO rate_limits (key, count, reset_at)
     VALUES ($1, 1, now() + make_interval(secs => $2))
     ON CONFLICT (key) DO UPDATE SET
       count = CASE WHEN rate_limits.reset_at <= now() THEN 1 ELSE rate_limits.count + 1 END,
       reset_at = CASE WHEN rate_limits.reset_at <= now() THEN EXCLUDED.reset_at ELSE rate_limits.reset_at END
     RETURNING count, CEIL(EXTRACT(EPOCH FROM (reset_at - now())))::int AS retry_after`,
    [key, windowSec],
  );
  return { count: Number(rows[0].count), retryAfter: Number(rows[0].retry_after) };
}

export function clientIp(req: Request): string {
  // Vercel sets these itself, so visitors cannot spoof them there.
  return (
    req.headers.get("x-real-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

export async function rateLimit(req: Request, limit: Limit) {
  const ip = createHash("sha256").update(clientIp(req)).digest("hex").slice(0, 32);
  const key = `${limit.name}:${ip}`;
  let hit: { count: number; retryAfter: number };
  try {
    hit = hasDatabase()
      ? await databaseHit(key, limit.windowSec)
      : memoryHit(key, limit.windowSec);
  } catch (error) {
    console.error("Rate limit store failed, using memory", error);
    hit = memoryHit(key, limit.windowSec);
  }
  return { ok: hit.count <= limit.max, retryAfter: Math.max(1, hit.retryAfter) };
}
