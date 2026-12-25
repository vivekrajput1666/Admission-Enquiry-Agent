import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as chat } from "@/app/api/chat/route";
import { POST as createLead } from "@/app/api/leads/route";
import { POST as login } from "@/app/api/admin/login/route";
import { POST as logout } from "@/app/api/admin/logout/route";
import { GET as list } from "@/app/api/admin/leads/route";
import { PATCH } from "@/app/api/admin/leads/[id]/route";
import { GET as exportCsv } from "@/app/api/admin/leads/export/route";
import { createSession, SESSION_COOKIE, verifySession } from "@/lib/auth";
import { setQueryForTests } from "@/lib/db";
import { institute } from "@/lib/institute";
import { resetMemoryLimits } from "@/lib/rate-limit";

// A real Postgres running inside the test process.
const db = new PGlite();

beforeAll(async () => {
  await db.exec(await readFile("db/schema.sql", "utf8"));
  setQueryForTests(async (text, params) => (await db.query(text, params)).rows as Record<string, unknown>[]);
  vi.stubEnv("ADMIN_PASSWORD", "test-password-123");
  vi.stubEnv("SESSION_SECRET", "s".repeat(40));
  vi.stubEnv("LLM_API_KEY", "");
});
afterAll(async () => {
  setQueryForTests(null);
  await db.close();
});
beforeEach(async () => {
  await db.exec("TRUNCATE leads RESTART IDENTITY; TRUNCATE rate_limits;");
  resetMemoryLimits();
});

const req = (path: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}) =>
  new Request(`http://localhost${path}`, {
    method: init.method ?? "GET",
    headers: { "content-type": "application/json", host: "localhost", "x-real-ip": "1.1.1.1", ...init.headers },
    body: init.body === undefined ? undefined : typeof init.body === "string" ? init.body : JSON.stringify(init.body),
  });
const admin = () => ({ cookie: `${SESSION_COOKIE}=${createSession()}` });
const lead = { name: "Asha", phone: "9876543210", course: "full-stack", callTime: institute.callTimes[0], consent: true };
const post = (body: unknown, headers?: Record<string, string>) => createLead(req("/api/leads", { method: "POST", body, headers }));
const patch = (id: string, body: unknown, headers = admin()) =>
  PATCH(req(`/api/admin/leads/${id}`, { method: "PATCH", body, headers }), { params: Promise.resolve({ id }) });
const listed = async (query = "") => (await list(req(`/api/admin/leads${query}`, { headers: admin() }))).json();

describe("lead API", () => {
  it("saves a lead", async () => {
    expect((await post(lead)).status).toBe(201);
    const { leads, counts } = await listed();
    expect(leads[0]).toMatchObject({ name: "Asha", phone: "+919876543210", status: "New", source: "form" });
    expect(counts).toMatchObject({ total: 1, New: 1 });
  });

  it("returns field errors and saves nothing", async () => {
    const res = await post({ ...lead, phone: "1", consent: false });
    expect(res.status).toBe(400);
    expect(Object.keys((await res.json()).fields)).toEqual(["phone", "consent"]);
    expect((await listed()).counts.total).toBe(0);
  });

  it("rejects bad JSON, wrong content type and other sites", async () => {
    expect((await post("{oops")).status).toBe(400);
    expect((await post(lead, { "content-type": "text/plain" })).status).toBe(400);
    expect((await post(lead, { origin: "https://evil.example" })).status).toBe(403);
  });

  it("stores SQL-looking input as plain text", async () => {
    const name = "Robert'); DROP TABLE leads;--";
    expect((await post({ ...lead, name })).status).toBe(201);
    expect((await listed()).leads[0].name).toBe(name);
  });

  it("is rate limited per visitor", async () => {
    for (let i = 0; i < 5; i++) expect((await post(lead)).status).toBe(201);
    const blocked = await post(lead);
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await post(lead, { "x-real-ip": "2.2.2.2" })).status).toBe(201);
  });
});

describe("chat API", () => {
  const ask = () => chat(req("/api/chat", { method: "POST", body: { messages: [{ role: "user", content: "fees?" }] } }));
  it("answers and is rate limited", async () => {
    const first = await ask();
    expect(first.status).toBe(200);
    expect((await first.json()).reply).toContain("₹45,000");
    for (let i = 0; i < 19; i++) await ask();
    expect((await ask()).status).toBe(429);
  });
  it("rejects bad input", async () => {
    expect((await chat(req("/api/chat", { method: "POST", body: { messages: "x" } }))).status).toBe(400);
  });
});

describe("admin protection", () => {
  const forged: Record<string, string>[] = [
    {},
    { cookie: `${SESSION_COOKIE}=` },
    { cookie: `${SESSION_COOKIE}=9999999999.forged` },
  ];

  it.each(forged)("blocks every admin route for %j", async (headers) => {
    await post(lead);
    expect((await list(req("/api/admin/leads", { headers }))).status).toBe(401);
    expect((await exportCsv(req("/api/admin/leads/export", { headers }))).status).toBe(401);
    expect((await patch("1", { status: "Joined" }, headers as ReturnType<typeof admin>)).status).toBe(401);
  });

  it("expires sessions and ends them when the password changes", () => {
    const token = createSession();
    expect(verifySession(token)).toBe(true);
    expect(verifySession(token, Date.now() + 9 * 3600_000)).toBe(false);
    vi.stubEnv("ADMIN_PASSWORD", "changed-password");
    expect(verifySession(token)).toBe(false);
    vi.stubEnv("ADMIN_PASSWORD", "test-password-123");
  });

  it("logs in with a secure cookie, and logs out", async () => {
    const res = await login(req("/api/admin/login", { method: "POST", body: { password: "test-password-123" } }));
    expect(res.status).toBe(200);
    const cookie = res.headers.get("set-cookie")!;
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    const out = await logout(req("/api/admin/logout", { method: "POST" }));
    expect(out.headers.get("set-cookie")).toContain("Max-Age=0");
  });

  it("limits password guesses, even a later correct one", async () => {
    const attempt = (password: string) => login(req("/api/admin/login", { method: "POST", body: { password } }));
    for (let i = 0; i < 5; i++) expect((await attempt("nope")).status).toBe(401);
    expect((await attempt("test-password-123")).status).toBe(429);
  });
});

describe("admin actions", () => {
  it("updates status, notes and follow-up date", async () => {
    await post(lead);
    const res = await patch("1", { status: "Contacted", notes: "Called", followUp: "2027-01-05" });
    expect((await res.json()).lead).toMatchObject({ status: "Contacted", notes: "Called", followUp: "2027-01-05" });
    expect((await (await patch("1", { followUp: null })).json()).lead.followUp).toBeNull();
    expect((await patch("999", { status: "Joined" })).status).toBe(404);
    expect((await patch("1 OR 1=1", { status: "Joined" })).status).toBe(404);
  });

  it("searches and filters, treating wildcards literally", async () => {
    await post(lead);
    await post({ ...lead, name: "Ravi", phone: "9123456780" });
    expect((await listed("?q=rav")).leads).toHaveLength(1);
    expect((await listed("?q=91234")).leads).toHaveLength(1);
    expect((await listed("?q=%25")).leads).toHaveLength(0);
    expect((await listed("?status=Joined")).leads).toHaveLength(0);
  });

  it("exports CSV with formulas neutralised", async () => {
    await post({ ...lead, name: "=cmd|' /C calc'!A0" });
    const res = await exportCsv(req("/api/admin/leads/export", { headers: admin() }));
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(await res.text()).toContain(`"'=cmd|' /C calc'!A0"`);
  });
});
