import "server-only";
import { query } from "@/lib/db";
import type { Status } from "@/lib/validation";
import type { Lead, LeadCounts } from "@/lib/types";

const COLUMNS = `id::text AS id, name, phone, course, call_time AS "callTime", source, status, notes,
  to_char(follow_up, 'YYYY-MM-DD') AS "followUp",
  to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS "createdAt"`;

export async function createLead(l: {
  name: string; phone: string; course: string; callTime: string; source: string;
}) {
  await query(
    `INSERT INTO leads (name, phone, course, call_time, source) VALUES ($1, $2, $3, $4, $5)`,
    [l.name, l.phone, l.course, l.callTime, l.source],
  );
}

export async function listLeads(filter: { search?: string; status?: Status; limit?: number } = {}) {
  const params: unknown[] = [];
  const where: string[] = [];
  const search = filter.search?.trim().slice(0, 100);
  if (search) {
    // Escape LIKE wildcards so they are searched for literally.
    params.push(`%${search.replace(/[\\%_]/g, "\\$&")}%`);
    const n = `$${params.length}`;
    where.push(`(name ILIKE ${n} OR phone ILIKE ${n} OR notes ILIKE ${n})`);
  }
  if (filter.status) {
    params.push(filter.status);
    where.push(`status = $${params.length}`);
  }
  params.push(filter.limit ?? 500);
  const rows = await query(
    `SELECT ${COLUMNS} FROM leads ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     ORDER BY created_at DESC, leads.id DESC LIMIT $${params.length}`,
    params,
  );
  return rows as unknown as Lead[];
}

export async function countLeads(): Promise<LeadCounts> {
  const rows = await query(`SELECT status, COUNT(*)::int AS n FROM leads GROUP BY status`);
  const counts: LeadCounts = { total: 0, New: 0, Contacted: 0, Joined: 0, "Not interested": 0 };
  for (const r of rows) {
    counts[r.status as Status] = Number(r.n);
    counts.total += Number(r.n);
  }
  return counts;
}

export async function updateLead(
  id: string,
  changes: { status?: Status; notes?: string; followUp?: string | null },
) {
  const columns = { status: "status", notes: "notes", followUp: "follow_up" } as const;
  const params: unknown[] = [];
  const sets: string[] = [];
  for (const key of Object.keys(columns) as (keyof typeof columns)[]) {
    if (changes[key] === undefined) continue;
    params.push(changes[key]);
    sets.push(`${columns[key]} = $${params.length}`);
  }
  params.push(id);
  const rows = await query(
    `UPDATE leads SET ${sets.join(", ")}, updated_at = now() WHERE id = $${params.length}
     RETURNING ${COLUMNS}`,
    params,
  );
  return (rows[0] as unknown as Lead) ?? null;
}
