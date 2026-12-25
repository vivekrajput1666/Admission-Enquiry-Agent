import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "@/lib/csv";
import { chatSchema, leadSchema, leadUpdateSchema, normalisePhone } from "@/lib/validation";
import { institute } from "@/lib/institute";

const lead = { name: "Asha", phone: "98765 43210", course: "full-stack", callTime: institute.callTimes[0], consent: true };

describe("lead validation", () => {
  it("accepts a good lead and normalises the phone", () => {
    expect(leadSchema.parse(lead).phone).toBe("+919876543210");
  });

  it.each([
    ["short name", { name: "A" }],
    ["control characters", { name: "A\u0000sha" }],
    ["bad phone", { phone: "12345" }],
    ["unknown course", { course: "astrology" }],
    ["unknown call time", { callTime: "midnight" }],
    ["no consent", { consent: false }],
    ["consent as text", { consent: "true" }],
  ])("rejects %s", (_, change) => {
    expect(leadSchema.safeParse({ ...lead, ...change }).success).toBe(false);
  });

  it.each([["+91-9876543210"], ["09876543210"], ["919876543210"], ["+447911123456"]])("accepts %s", (p) => {
    expect(normalisePhone(p)).not.toBeNull();
  });

  it.each([["5876543210"], ["+91 12345 67890"], ["98765abcde"], [""]])("rejects %j", (p) => {
    expect(normalisePhone(p)).toBeNull();
  });
});

describe("update and chat validation", () => {
  it("accepts partial updates", () => {
    expect(leadUpdateSchema.safeParse({ status: "Joined" }).success).toBe(true);
    expect(leadUpdateSchema.safeParse({ followUp: null }).success).toBe(true);
  });
  it.each([[{}], [{ status: "Deleted" }], [{ followUp: "2026-02-30" }], [{ followUp: "tomorrow" }], [{ name: "x" }], [{ notes: "a".repeat(2001) }]])(
    "rejects %j",
    (v) => expect(leadUpdateSchema.safeParse(v).success).toBe(false),
  );
  it("limits chat input", () => {
    const user = (content: string) => ({ role: "user", content });
    expect(chatSchema.safeParse({ messages: [user("hi")] }).success).toBe(true);
    expect(chatSchema.safeParse({ messages: [] }).success).toBe(false);
    expect(chatSchema.safeParse({ messages: [user("a".repeat(501))] }).success).toBe(false);
    expect(chatSchema.safeParse({ messages: Array(21).fill(user("hi")) }).success).toBe(false);
    expect(chatSchema.safeParse({ messages: [{ role: "system", content: "x" }] }).success).toBe(false);
  });
});

describe("CSV", () => {
  it.each([['=HYPERLINK("x")'], ["+1+1"], ["-2+3"], ["@SUM(A1)"], ["  =1+1"], ["\tfoo"], ["＝1+1"]])("neutralises %j", (v) => {
    expect(csvCell(v).startsWith(`"'`)).toBe(true);
  });
  it("quotes correctly and adds a BOM", () => {
    expect(csvCell('say "hi", ok')).toBe('"say ""hi"", ok"');
    expect(toCsv(["a"], [["नमस्ते"]])).toBe('\uFEFF"a"\r\n"नमस्ते"\r\n');
  });
});
