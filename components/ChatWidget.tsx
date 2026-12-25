"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { LeadForm } from "@/components/LeadForm";
import { OPEN_CHAT } from "@/lib/events";
import { institute } from "@/lib/institute";

type Message = { role: "user" | "assistant"; content: string; offer?: boolean };

const QUICK = ["What courses do you offer?", "Fees kitni hai?", "Course duration?", "Batch timings?", "Placement support?"];

const GREETING: Message = {
  role: "assistant",
  content: "Hi! Ask me about courses, fees, duration, batch timings or placement support. English, हिंदी or Hinglish all work.",
};

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"chat" | "form">("chat");
  const [messages, setMessages] = useState<Message[]>([GREETING]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const offered = useRef(false);
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const [sent, setSent] = useState(false);

  const openChat = useCallback(() => {
    returnFocus.current = document.activeElement as HTMLElement | null;
    setOpen(true);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    // Wait for the launcher button to be back on screen before focusing it.
    requestAnimationFrame(() => {
      const target = returnFocus.current?.isConnected ? returnFocus.current : document.getElementById("chat-launcher");
      target?.focus();
    });
  }, []);

  useEffect(() => {
    window.addEventListener(OPEN_CHAT, openChat);
    return () => window.removeEventListener(OPEN_CHAT, openChat);
  }, [openChat]);

  useEffect(() => {
    if (!open) return;
    const phone = window.matchMedia("(max-width: 639px)").matches;
    // On phones, don't pop the keyboard up before the visitor has seen the chat.
    if (phone) panel.current?.focus();
    else input.current?.focus();
    if (phone) document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [messages, busy, error, view, open]);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") return close();
    if (e.key !== "Tab" || !window.matchMedia("(max-width: 639px)").matches) return;
    // Full screen on phones, so keep keyboard focus inside the chat.
    const items = panel.current!.querySelectorAll<HTMLElement>("button:not(:disabled), input, select, a[href]");
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
      e.preventDefault();
      last?.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first?.focus();
    }
  }

  async function request(history: Message[]) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history.slice(1).slice(-19).map((m) => ({ role: m.role, content: m.content.slice(0, 1500) })),
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "Something went wrong. Please try again.");
      const offer = body.offerLead && !offered.current && !sent;
      if (offer) offered.current = true;
      setMessages([...history, { role: "assistant", content: body.reply, offer }]);
    } catch (e) {
      setError(e instanceof Error && e.name !== "TypeError" ? e.message : "Could not reach the server. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  function send(text: string) {
    const content = text.trim();
    if (!content || busy) return;
    // A question that failed is replaced by the new one.
    const base = error ? messages.slice(0, -1) : messages;
    const history: Message[] = [...base, { role: "user", content }];
    setMessages(history);
    setDraft("");
    request(history);
  }

  if (!open) {
    return (
      <button id="chat-launcher" type="button" onClick={openChat} className="btn btn-primary fixed right-4 bottom-4 z-40 rounded-full shadow-xl">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 5h16v11H9l-5 4z" strokeLinejoin="round" />
        </svg>
        Chat with us
      </button>
    );
  }

  return (
    <div
      ref={panel}
      role="dialog"
      aria-label="Admissions chat"
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className="fixed inset-0 z-50 flex h-dvh flex-col bg-white sm:inset-auto sm:right-4 sm:bottom-4 sm:h-[min(40rem,calc(100dvh-2rem))] sm:w-96 sm:rounded-2xl sm:border sm:border-line sm:shadow-2xl"
    >
      <div className="on-dark flex items-center gap-2 bg-brand px-4 py-3 text-white sm:rounded-t-2xl">
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">Ask admissions</p>
          <p className="truncate text-xs text-indigo-100">Automated assistant · {institute.shortName}</p>
        </div>
        <button type="button" className="btn min-h-10 border border-white/40 px-3 hover:bg-white/10" onClick={() => setView(view === "chat" ? "form" : "chat")}>
          {view === "chat" ? "Enquiry form" : "Back to chat"}
        </button>
        <button type="button" className="btn size-10 min-h-10 px-0 text-2xl hover:bg-white/10" onClick={close} aria-label="Close chat">×</button>
      </div>

      {view === "form" ? (
        <div className="flex-1 overflow-y-auto p-4">
          <LeadForm source="chat" onDone={() => setSent(true)} />
        </div>
      ) : (
        <>
          <div ref={log} role="log" aria-live="polite" className="flex-1 space-y-3 overflow-y-auto bg-surface p-4">
            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : ""}>
                <div>
                  <p
                    data-role={m.role}
                    className={`w-fit max-w-[18rem] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm ${m.role === "user" ? "rounded-br-sm bg-brand text-white" : "rounded-bl-sm border border-line bg-white"}`}
                  >
                    <span className="sr-only">{m.role === "user" ? "You: " : "Assistant: "}</span>
                    {m.content}
                  </p>
                  {m.offer && !sent && (
                    <button type="button" className="btn btn-accent mt-2" onClick={() => setView("form")}>
                      Request a call back
                    </button>
                  )}
                </div>
              </div>
            ))}
            {busy && <p role="status" className="w-fit rounded-2xl border border-line bg-white px-3.5 py-2.5 text-sm text-muted">Typing…</p>}
            {error && (
              <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-danger">
                <p>{error}</p>
                <button type="button" className="mt-1 min-h-9 cursor-pointer font-bold underline" onClick={() => request(messages)}>Try again</button>
              </div>
            )}
          </div>
          <div className="border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="mb-2 flex flex-wrap gap-2" aria-label="Quick questions" role="group">
              {QUICK.map((q) => (
                <button key={q} type="button" disabled={busy} onClick={() => send(q)} className="min-h-9 cursor-pointer rounded-full border border-line px-3 text-xs font-semibold text-brand hover:bg-brand-soft disabled:opacity-60">
                  {q}
                </button>
              ))}
            </div>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send(draft); }}>
              <label htmlFor="chat-input" className="sr-only">Your question</label>
              <input id="chat-input" ref={input} className="input" placeholder="Type your question" value={draft} maxLength={500} autoComplete="off" onChange={(e) => setDraft(e.target.value)} />
              <button type="submit" className="btn btn-primary" disabled={busy || !draft.trim()}>Send</button>
            </form>
            <p className="mt-2 text-xs text-muted">Messages may be processed by an AI service. Don’t type personal details here; use the enquiry form.</p>
          </div>
        </>
      )}
    </div>
  );
}
