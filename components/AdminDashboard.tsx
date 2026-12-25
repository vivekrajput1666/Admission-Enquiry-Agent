"use client";
import { useCallback, useEffect, useState } from "react";
import { courseLabel } from "@/lib/institute";
import type { Lead, LeadCounts } from "@/lib/types";
import { STATUSES, type Status } from "@/lib/statuses";

const toLogin = () => window.location.assign("/admin/login") // eslint-disable-line @next/next/no-location-assign-relative-destination -- a full reload clears admin data from memory;

export function AdminDashboard() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [counts, setCounts] = useState<LeadCounts | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<Status | "">("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ q: search, status });
        const res = await fetch(`/api/admin/leads?${params}`, { signal: controller.signal });
        if (res.status === 401) return toLogin();
        const body = await res.json();
        if (!res.ok) throw new Error(body.error);
        setLeads(body.leads);
        setCounts(body.counts);
      } catch (e) {
        if (controller.signal.aborted) return;
        setError(e instanceof Error && e.message ? e.message : "Could not load leads.");
      }
      setLoading(false);
    }, search ? 300 : 0);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [search, status, version]);

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    toLogin();
  }

  const filters: [Status | "", string, number | undefined][] = [
    ["", "All leads", counts?.total],
    ...STATUSES.map((s) => [s, s, counts?.[s]] as [Status, string, number | undefined]),
  ];

  return (
    <div className="min-h-dvh bg-surface pb-12">
      <header className="border-b border-line bg-white">
        <div className="wrap flex min-h-16 flex-wrap items-center justify-between gap-2 py-2">
          <h1 className="text-lg font-extrabold">Admissions leads</h1>
          <div className="flex gap-2">
            <a className="btn btn-outline" href="/api/admin/leads/export" download>Export CSV</a>
            <button type="button" className="btn btn-outline" onClick={logout}>Log out</button>
          </div>
        </div>
      </header>

      <main className="wrap">
        <div role="group" aria-label="Filter by status" className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {filters.map(([value, label, count]) => (
            <button key={label} type="button" aria-pressed={status === value} onClick={() => setStatus(value)}
              className="card cursor-pointer p-4 text-left hover:border-brand aria-pressed:border-brand aria-pressed:bg-brand-soft">
              <span className="block text-2xl font-extrabold">{count ?? "–"}</span>
              <span className="text-sm text-muted">{label}</span>
            </button>
          ))}
        </div>

        <div className="mt-6">
          <label className="label" htmlFor="search">Search by name, phone or notes</label>
          <input id="search" type="search" className="input" value={search} maxLength={100} onChange={(e) => setSearch(e.target.value)} />
        </div>

        <p role="status" className="mt-4 min-h-5 text-sm text-muted">
          {loading ? "Loading leads…" : error ? "" : `Showing ${leads.length} lead${leads.length === 1 ? "" : "s"}`}
        </p>

        {error ? (
          <div role="alert" className="card mt-2 border-red-300 text-danger">
            <p>{error}</p>
            <button type="button" className="btn btn-outline mt-3" onClick={reload}>Try again</button>
          </div>
        ) : !loading && leads.length === 0 ? (
          <div className="card mt-2 text-center text-muted">
            {search || status ? "No leads match this search or filter." : "No leads yet. New enquiries will show up here."}
          </div>
        ) : (
          <ul className="mt-2 grid gap-4 lg:grid-cols-2">
            {leads.map((lead) => <LeadCard key={lead.id} lead={lead} onSaved={reload} />)}
          </ul>
        )}
      </main>
    </div>
  );
}

function LeadCard({ lead, onSaved }: { lead: Lead; onSaved: () => void }) {
  const [status, setStatus] = useState(lead.status);
  const [notes, setNotes] = useState(lead.notes);
  const [followUp, setFollowUp] = useState(lead.followUp ?? "");
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const dirty = status !== lead.status || notes !== lead.notes || followUp !== (lead.followUp ?? "");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setResult(null);
    try {
      const res = await fetch(`/api/admin/leads/${lead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, notes, followUp: followUp || null }),
      });
      if (res.status === 401) return toLogin();
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      // Keep the card in step with what was stored, then refresh the counts.
      Object.assign(lead, body.lead);
      setResult({ ok: true, text: "Saved." });
      onSaved();
    } catch (err) {
      setResult({ ok: false, text: err instanceof Error && err.message ? err.message : "Could not save." });
    }
    setSaving(false);
  }

  const id = `lead-${lead.id}`;
  return (
    <li className="card min-w-0" data-testid="lead">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="min-w-0 text-lg font-bold break-all">{lead.name}</h2>
        <a className="font-semibold text-brand underline" href={`tel:${lead.phone}`}>{lead.phone}</a>
      </div>
      <p className="mt-1 text-sm">{courseLabel(lead.course)} · {lead.callTime}</p>
      <p className="text-xs text-muted">
        Received {new Date(lead.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })} via {lead.source}
      </p>
      <form onSubmit={save} className="mt-4 grid gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor={`${id}-status`}>Status</label>
            <select id={`${id}-status`} className="input" value={status} onChange={(e) => setStatus(e.target.value as Status)}>
              {STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor={`${id}-follow`}>Follow-up date</label>
            <input id={`${id}-follow`} type="date" className="input" value={followUp} onChange={(e) => setFollowUp(e.target.value)} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor={`${id}-notes`}>Notes</label>
          <textarea id={`${id}-notes`} className="input" rows={3} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn btn-primary" disabled={saving || !dirty}>{saving ? "Saving…" : "Save"}</button>
          {result && <p role={result.ok ? "status" : "alert"} className={result.ok ? "text-sm font-semibold text-success" : "error-text"}>{result.text}</p>}
        </div>
      </form>
    </li>
  );
}
