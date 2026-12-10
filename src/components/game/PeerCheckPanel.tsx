"use client";

import type { Claim, Mark, PeerCheck } from "@/lib/game/types";

const OPTIONS: { mark: Mark; label: string; cls: string }[] = [
  { mark: "true", label: "✅ True", cls: "border-tick bg-tick text-white" },
  { mark: "error", label: "❌ Error", cls: "border-pen bg-pen text-white" },
  { mark: "bluff", label: "🎭 The bluff!", cls: "border-bluff bg-bluff text-white" },
];

/** Audit a partner's claim cards: true, a genuine error, or their deliberate bluff (only one). */
export function PeerCheckPanel({ partnerName, claims, check, setCheck, bluffLab, disabled }: {
  partnerName: string;
  claims: Claim[];
  check: PeerCheck;
  setCheck: (c: PeerCheck) => void;
  bluffLab: boolean;
  disabled?: boolean;
}) {
  const setMark = (id: string, mark: Mark) => {
    const marks = { ...check.marks };
    if (mark === "bluff") for (const k of Object.keys(marks)) if (marks[k] === "bluff") marks[k] = "true";
    marks[id] = mark;
    setCheck({ ...check, marks });
  };

  return (
    <div>
      <ol className="space-y-3">
        {claims.map((c, i) => {
          const mark = check.marks[c.id] ?? "true";
          return (
            <li key={c.id} className="rounded-lg border border-rule bg-white p-4 shadow-sm">
              <p className="text-lg"><span className="mr-2 font-bold text-ink-soft">{i + 1}</span>{c.text}</p>
              {c.sketch && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.sketch} alt={`Sketch by ${partnerName}: ${c.text}`} className="mt-2 w-full max-w-md rounded-md border border-rule bg-white" />
              )}
              <div role="radiogroup" aria-label={`Your verdict on claim ${i + 1}`} className="mt-3 flex flex-wrap gap-2">
                {OPTIONS.filter((o) => bluffLab || o.mark !== "bluff").map((o) => (
                  <button
                    key={o.mark} type="button" role="radio" aria-checked={mark === o.mark} disabled={disabled}
                    onClick={() => setMark(c.id, o.mark)}
                    className={`rounded-full border px-3 py-1 text-sm font-bold ${mark === o.mark ? o.cls : "border-rule bg-white text-ink"}`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
              {mark !== "true" && (
                <div className="mt-3">
                  <label className="text-sm text-ink-soft" htmlFor={`why-${c.id}`}>Why is this wrong? (optional, earns credit if you’re right)</label>
                  <input
                    id={`why-${c.id}`} disabled={disabled}
                    value={check.reasons?.[c.id] ?? ""}
                    onChange={(e) => setCheck({ ...check, reasons: { ...(check.reasons ?? {}), [c.id]: e.target.value } })}
                    className="mt-1 w-full rounded-md border border-rule px-3 py-1.5"
                  />
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <div className="mt-5 rounded-lg border-2 border-dashed border-ink-soft bg-white p-4">
        <label htmlFor="missing" className="font-bold">What did {partnerName} miss?</label>
        <p className="text-sm text-ink-soft">List up to 3 ideas from the notes that {partnerName} didn’t mention. You score for each one you get right.</p>
        <textarea
          id="missing" rows={2} disabled={disabled}
          value={check.missingNotes}
          onChange={(e) => setCheck({ ...check, missingNotes: e.target.value })}
          placeholder="For example: thrashing, the working set"
          className="mt-2 w-full rounded-md border border-rule p-2"
        />
      </div>
    </div>
  );
}
