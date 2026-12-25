import { hasDatabase } from "@/lib/db";
import { crossOrigin, json, limited, readJson } from "@/lib/http";
import { createLead } from "@/lib/leads";
import { LIMITS } from "@/lib/rate-limit";
import { fieldErrors, leadSchema } from "@/lib/validation";

export async function POST(req: Request) {
  if (crossOrigin(req)) return json({ error: "Request blocked." }, 403);
  const blocked = await limited(req, LIMITS.lead);
  if (blocked) return blocked;
  const parsed = leadSchema.safeParse(await readJson(req));
  if (!parsed.success) {
    return json({ error: "Please check the highlighted fields.", fields: fieldErrors(parsed.error) }, 400);
  }
  if (!hasDatabase()) return json({ error: "Enquiries can't be saved right now. Please call us." }, 503);
  try {
    await createLead(parsed.data);
  } catch (error) {
    console.error("Saving lead failed", error);
    return json({ error: "Something went wrong while saving. Please try again." }, 500);
  }
  return json({ ok: true }, 201);
}
