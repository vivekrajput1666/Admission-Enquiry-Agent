import { isAdminRequest } from "@/lib/auth";
import { json } from "@/lib/http";
import { countLeads, listLeads } from "@/lib/leads";
import { STATUSES, type Status } from "@/lib/validation";

export async function GET(req: Request) {
  if (!isAdminRequest(req)) return json({ error: "Please log in." }, 401);
  const params = new URL(req.url).searchParams;
  const status = params.get("status") as Status | null;
  try {
    const [leads, counts] = await Promise.all([
      listLeads({
        search: params.get("q") ?? undefined,
        status: status && STATUSES.includes(status) ? status : undefined,
      }),
      countLeads(),
    ]);
    return json({ leads, counts });
  } catch (error) {
    console.error("Listing leads failed", error);
    return json({ error: "Could not load leads. Please try again." }, 500);
  }
}
