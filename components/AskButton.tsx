"use client";
import { OPEN_CHAT } from "@/lib/events";

export function AskButton({ className = "btn btn-primary", children = "Ask admissions" }: { className?: string; children?: React.ReactNode }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(OPEN_CHAT))}>
      {children}
    </button>
  );
}
