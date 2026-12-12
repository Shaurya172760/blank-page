"use client";

import { useState } from "react";

/**
 * "Disagree" on a mark. The report is kept (without who sent it) so marking mistakes can be
 * counted and fixed; it doesn't change the score.
 */
export function Disagree({ kind, topic, text, mark, evidence }: {
  kind: "line" | "concept";
  topic: string;
  text: string;
  mark: string;
  evidence?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  if (state === "sent") return <p className="mt-2 text-sm text-muted" role="status">Thanks. Your report was saved so marking mistakes can be found and fixed. Your score stays as marked.</p>;
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-2 text-sm font-semibold text-muted underline underline-offset-4 hover:text-ink">
        Disagree
      </button>
    );
  }
  const send = async () => {
    setState("sending");
    try {
      const r = await fetch("/api/dispute", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, topic, text, mark, evidence: evidence ?? null, reason: reason.trim() || undefined }),
      });
      setState(r.ok ? "sent" : "error");
    } catch { setState("error"); }
  };
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor={`why-${text.slice(0, 20)}`}>Why do you disagree?</label>
      <input id={`why-${text.slice(0, 20)}`} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300}
        placeholder="Why? (optional)" className="field min-w-0 flex-1 py-1.5 text-sm" />
      <button type="button" onClick={send} disabled={state === "sending"} className="btn btn-sm">{state === "sending" ? "Sending…" : "Send"}</button>
      <button type="button" onClick={() => setOpen(false)} className="text-sm text-muted underline underline-offset-4 hover:text-ink">Cancel</button>
      {state === "error" && <p role="alert" className="w-full text-sm text-pen">That didn't send. Try again in a moment.</p>}
    </div>
  );
}
