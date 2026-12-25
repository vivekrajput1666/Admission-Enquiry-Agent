import { answerChat } from "@/lib/agent";
import { crossOrigin, json, limited, readJson } from "@/lib/http";
import { LIMITS } from "@/lib/rate-limit";
import { chatSchema } from "@/lib/validation";

export async function POST(req: Request) {
  if (crossOrigin(req)) return json({ error: "Request blocked." }, 403);
  const blocked = await limited(req, LIMITS.chat, LIMITS.chatDay);
  if (blocked) return blocked;
  const parsed = chatSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: parsed.error.issues[0].message }, 400);
  return json(await answerChat(parsed.data.messages));
}
