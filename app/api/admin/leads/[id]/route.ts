import { isAdminRequest } from "@/lib/auth";
import { crossOrigin, json, readJson } from "@/lib/http";
import { updateLead } from "@/lib/leads";
import { leadUpdateSchema } from "@/lib/validation";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isAdminRequest(req)) return json({ error: "Please log in." }, 401);
  if (crossOrigin(req)) return json({ error: "Request blocked." }, 403);
  const { id } = await params;
  if (!/^[1-9]\d{0,15}$/.test(id)) return json({ error: "Lead not found." }, 404);
  const parsed = leadUpdateSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: parsed.error.issues[0].message }, 400);
  try {
    const lead = await updateLead(id, parsed.data);
    return lead ? json({ lead }) : json({ error: "Lead not found." }, 404);
  } catch (error) {
    console.error("Updating lead failed", error);
    return json({ error: "Could not save. Please try again." }, 500);
  }
}
