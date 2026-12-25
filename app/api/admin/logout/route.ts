import { sessionCookie } from "@/lib/auth";
import { crossOrigin, json } from "@/lib/http";

export async function POST(req: Request) {
  if (crossOrigin(req)) return json({ error: "Request blocked." }, 403);
  return json({ ok: true }, 200, { "Set-Cookie": sessionCookie("", 0) });
}
