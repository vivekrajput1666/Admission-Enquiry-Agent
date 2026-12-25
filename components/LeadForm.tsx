"use client";
import { useId, useRef, useState } from "react";
import { courseOptions, institute } from "@/lib/institute";
import { useHydrated } from "@/lib/use-hydrated";

type Errors = Record<string, string>;

export function LeadForm({ source = "form", onDone }: { source?: "form" | "chat"; onDone?: () => void }) {
  const id = useId();
  const hydrated = useHydrated();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setState("sending");
    setErrors({});
    setMessage("");
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.get("name"),
          phone: data.get("phone"),
          course: data.get("course"),
          callTime: data.get("callTime"),
          consent: data.get("consent") === "on",
          source,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok) {
        setState("sent");
        onDone?.();
        return;
      }
      setErrors(body.fields ?? {});
      setMessage(body.error ?? "Something went wrong. Please try again.");
      setState("idle");
      const first = Object.keys(body.fields ?? {})[0];
      if (first) (formRef.current?.elements.namedItem(first) as HTMLElement | null)?.focus();
    } catch {
      setMessage("Could not reach the server. Check your connection and try again.");
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <div role="status" className="rounded-2xl border border-emerald-300 bg-emerald-50 p-5 text-success">
        <p className="text-lg font-bold">Thank you, your enquiry is in.</p>
        <p className="mt-1 text-sm">The admissions team will call you at your preferred time.</p>
        {source === "form" && (
          <button type="button" className="btn btn-outline mt-4" onClick={() => setState("idle")}>
            Send another enquiry
          </button>
        )}
      </div>
    );
  }

  const field = (name: string) => ({
    id: `${id}-${name}`,
    name,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${id}-${name}-error` : undefined,
  });
  const error = (name: string) =>
    errors[name] && (
      <p id={`${id}-${name}-error`} className="error-text">
        {errors[name]}
      </p>
    );

  return (
    <form ref={formRef} method="post" onSubmit={submit} noValidate className="grid gap-4 text-ink">
      <div>
        <label className="label" htmlFor={`${id}-name`}>Name</label>
        <input {...field("name")} className="input" autoComplete="name" maxLength={80} required />
        {error("name")}
      </div>
      <div>
        <label className="label" htmlFor={`${id}-phone`}>Phone number</label>
        <input {...field("phone")} className="input" type="tel" inputMode="tel" autoComplete="tel" maxLength={30} required />
        {error("phone")}
      </div>
      <div>
        <label className="label" htmlFor={`${id}-course`}>Course interest</label>
        <select {...field("course")} className="input" defaultValue="" required>
          <option value="" disabled>Choose a course</option>
          {courseOptions.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
        {error("course")}
      </div>
      <div>
        <label className="label" htmlFor={`${id}-callTime`}>Preferred call time</label>
        <select {...field("callTime")} className="input" defaultValue="" required>
          <option value="" disabled>Choose a time</option>
          {institute.callTimes.map((t) => <option key={t}>{t}</option>)}
        </select>
        {error("callTime")}
      </div>
      <div>
        <label className="flex items-start gap-3 text-sm">
          <input {...field("consent")} type="checkbox" className="mt-0.5 size-5 shrink-0 accent-brand" required />
          <span>I agree that {institute.shortName} may contact me by phone about admissions.</span>
        </label>
        {error("consent")}
      </div>
      {message && <p role="alert" className="error-text">{message}</p>}
      <button type="submit" className="btn btn-primary" disabled={!hydrated || state === "sending"}>
        {state === "sending" ? "Sending…" : "Send enquiry"}
      </button>
    </form>
  );
}
