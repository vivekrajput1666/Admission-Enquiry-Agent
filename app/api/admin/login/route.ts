import { adminConfigured, checkPassword, createSession, sessionCookie, SESSION_SECONDS } from "@/lib/auth";
import { crossOrigin, json, limited, readJson } from "@/lib/http";
import { LIMITS } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validation";

export async function POST(req: Request) {
  if (crossOrigin(req)) return json({ error: "Request blocked." }, 403);
  const blocked = await limited(req, LIMITS.login);
  if (blocked) return blocked;
  if (!adminConfigured()) return json({ error: "Admin login is not set up on this server." }, 503);
  const parsed = loginSchema.safeParse(await readJson(req));
  if (!parsed.success || !checkPassword(parsed.data.password)) {
    return json({ error: "Wrong password." }, 401);
  }
  return json({ ok: true }, 200, { "Set-Cookie": sessionCookie(createSession(), SESSION_SECONDS) });
}
