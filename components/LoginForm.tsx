"use client";
import { useState } from "react";
import { useHydrated } from "@/lib/use-hydrated";

export function LoginForm() {
  const hydrated = useHydrated();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = new FormData(e.currentTarget).get("password");
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload so the new cookie is used
      if (res.ok) return window.location.assign("/admin");
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Login failed. Please try again.");
    } catch {
      setError("Could not reach the server. Check your connection.");
    }
    setBusy(false);
  }

  return (
    <form method="post" onSubmit={submit} className="grid gap-4">
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input id="password" name="password" type="password" className="input" autoComplete="current-password" required aria-invalid={error ? true : undefined} />
      </div>
      {error && <p role="alert" className="error-text">{error}</p>}
      <button type="submit" className="btn btn-primary" disabled={!hydrated || busy}>{busy ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}
