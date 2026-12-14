"use client";

import { useState } from "react";
import { Spinner } from "@/components/site/Loading";

/**
 * "Disagree" on a mark. The report is kept (without who sent it) so marking mistakes can be
 * counted and fixed; it doesn't change the score.
 */
const CHIPS: Record<"line" | "concept" | "peer", string[]> = {
  line: ["It's in my notes", "I said it another way", "Too strict"],
  concept: ["I wrote this", "I said it another way", "Not in my course"],
  peer: ["My notes back it up", "They misread my line", "Too strict"],
};

export function Disagree({ kind, topic, text, mark, evidence, label = "Disagree" }: {
  kind: "line" | "concept" | "peer";
  label?: string;
  topic: string;
  text: string;
  mark: string;
  evidence?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [chip, setChip] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  if (state === "sent") return <p className="mt-2 text-sm text-muted" role="status">Thanks. Your report was saved so marking mistakes can be found and fixed. Your score stays as marked.</p>;
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-2 text-sm font-semibold text-muted underline underline-offset-4 hover:text-ink">
        {label}
      </button>
    );
  }
  const send = async () => {
    setState("sending");
    try {
      const r = await fetch("/api/dispute", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, topic, text, mark, evidence: evidence ?? null, reason: [chip, reason.trim()].filter(Boolean).join(": ") || undefined }),
      });
      setState(r.ok ? "sent" : "error");
    } catch { setState("error"); }
  };
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <div role="group" aria-label="Why do you disagree?" className="flex w-full flex-wrap gap-2">
        {CHIPS[kind].map((c) => (
          <button key={c} type="button" aria-pressed={chip === c} onClick={() => setChip(chip === c ? null : c)} className="chip text-sm">{c}</button>
        ))}
      </div>
      <label className="sr-only" htmlFor={`why-${text.slice(0, 20)}`}>Why do you disagree?</label>
      <input id={`why-${text.slice(0, 20)}`} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300}
        placeholder="Anything to add? (optional)" className="field min-w-0 flex-1 py-1.5 text-sm" />
      <button type="button" onClick={send} disabled={state === "sending"} className="btn btn-sm">{state === "sending" ? <><Spinner /> Sending…</> : "Send"}</button>
      <button type="button" onClick={() => setOpen(false)} className="text-sm text-muted underline underline-offset-4 hover:text-ink">Cancel</button>
      {state === "error" && <p role="alert" className="w-full text-sm text-pen">That didn't send. Try again in a moment.</p>}
    </div>
  );
}
