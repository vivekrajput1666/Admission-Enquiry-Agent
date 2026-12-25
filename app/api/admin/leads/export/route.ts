import { isAdminRequest } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { json } from "@/lib/http";
import { courseLabel } from "@/lib/institute";
import { listLeads } from "@/lib/leads";

export async function GET(req: Request) {
  if (!isAdminRequest(req)) return json({ error: "Please log in." }, 401);
  try {
    const leads = await listLeads({ limit: 10_000 });
    const csv = toCsv(
      ["Created (UTC)", "Name", "Phone", "Course", "Preferred call time", "Source", "Status", "Follow-up date", "Notes"],
      leads.map((l) => [l.createdAt, l.name, l.phone, courseLabel(l.course), l.callTime, l.source, l.status, l.followUp, l.notes]),
    );
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="leads-${new Date().toISOString().slice(0, 10)}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Export failed", error);
    return json({ error: "Could not export. Please try again." }, 500);
  }
}
