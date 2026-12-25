import { z } from "zod";
import { courseOptions, institute } from "@/lib/institute";

export { STATUSES, type Status } from "@/lib/statuses";
import { STATUSES } from "@/lib/statuses";

/** Accepts Indian mobiles (with optional +91 or 0) and other +<country> numbers. Returns null if invalid. */
export function normalisePhone(input: string): string | null {
  const s = input.replace(/[\s\-().]/g, "");
  const indian = s.match(/^(?:\+91|91|0)?([6-9]\d{9})$/);
  if (indian) return `+91${indian[1]}`;
  if (/^\+(?!91)[1-9]\d{7,14}$/.test(s)) return s;
  return null;
}

// Control characters (other than tab and newline) are never valid input.
const CONTROL = /[\u0000-\u0008\u000B-\u001F\u007F]/;

export const leadSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Enter your name (at least 2 characters).")
    .max(80, "Name is too long.")
    .refine((v) => !CONTROL.test(v) && !/[\t\n]/.test(v), "Name has invalid characters."),
  phone: z
    .string()
    .max(30, "Enter a valid phone number.")
    .transform((v, ctx) => {
      const phone = normalisePhone(v);
      if (!phone) {
        ctx.addIssue({ code: "custom", message: "Enter a valid 10-digit mobile number." });
        return z.NEVER;
      }
      return phone;
    }),
  course: z.enum(courseOptions.map((c) => c.value) as [string, ...string[]], {
    error: "Choose a course.",
  }),
  callTime: z.enum(institute.callTimes as [string, ...string[]], {
    error: "Choose a preferred call time.",
  }),
  consent: z.literal(true, { error: "Tick the box so we can contact you." }),
  source: z.enum(["form", "chat"]).default("form"),
});

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the date format YYYY-MM-DD.")
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
  }, "That date does not exist.");

export const leadUpdateSchema = z
  .object({
    status: z.enum(STATUSES),
    notes: z
      .string()
      .max(2000, "Notes can be at most 2000 characters.")
      .refine((v) => !CONTROL.test(v.replace(/\r/g, "")), "Notes have invalid characters."),
    followUp: z.union([isoDate, z.null()]),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Nothing to update.");

export const chatSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(1500),
      }),
    )
    .min(1)
    .max(20)
    .refine((m) => m[m.length - 1]?.role === "user", "The last message must be from the visitor.")
    .refine(
      (m) => m.every((x) => x.role !== "user" || x.content.length <= 500),
      "Please keep your question under 500 characters.",
    ),
});

export const loginSchema = z.object({ password: z.string().min(1, "Enter the password.").max(200) });

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[String(issue.path[0] ?? "form")] ??= issue.message;
  return out;
}
