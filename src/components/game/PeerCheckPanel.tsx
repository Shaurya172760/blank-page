"use client";

import type { Claim, Mark, PeerCheck } from "@/lib/game/types";
import { MathText } from "@/components/MathText";

const OPTIONS: { mark: Mark; label: string; cls: string }[] = [
  { mark: "true", label: "True", cls: "tick" },
  { mark: "error", label: "Error", cls: "pen" },
  { mark: "bluff", label: "The bluff", cls: "bluff" },
];

/** Why the feedback can't be sent yet: naming the bluff means saying what's actually true. */
export function checkProblem(check: PeerCheck): string | null {
  const bluff = Object.entries(check.marks).find(([, m]) => m === "bluff");
  if (bluff && (check.reasons?.[bluff[0]] ?? "").trim().length < 5) return "Write what's actually true for the line you think is the bluff.";
  return null;
}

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
      <ol className="ruled">
        {claims.map((c, i) => {
          const mark = check.marks[c.id] ?? "true";
          return (
            <li key={c.id} className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3 py-4">
              <span className="line-no pt-1">{String(i + 1).padStart(2, "0")}</span>
              <div className="min-w-0">
              <p className={`text-lg text-ink ${mark === "error" ? "line-through decoration-2" : ""}`}><MathText text={c.text} /></p>
              {c.sketch && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.sketch} alt={`Sketch by ${partnerName}: ${c.text}`} className="mt-2 w-full max-w-md rounded-input border border-rule bg-white" />
              )}
              <div role="radiogroup" aria-label={`Your verdict on claim ${i + 1}`} className="mt-3 flex flex-wrap gap-2">
                {OPTIONS.filter((o) => bluffLab || o.mark !== "bluff").map((o) => (
                  <button
                    key={o.mark} type="button" role="radio" aria-checked={mark === o.mark} disabled={disabled}
                    onClick={() => setMark(c.id, o.mark)}
                    data-tone={o.cls} className="chip font-semibold"
                  >
                    {o.label}
                  </button>
                ))}
              </div>
              {mark !== "true" && (
                <div className="mt-3">
                  <label className="text-sm text-ink-soft" htmlFor={`why-${c.id}`}>
                    {mark === "bluff" ? "What's actually true? Write the correct version to claim the bluff." : "What's actually true? (optional, earns points if you're right)"}
                  </label>
                  <input
                    id={`why-${c.id}`} disabled={disabled}
                    value={check.reasons?.[c.id] ?? ""}
                    onChange={(e) => setCheck({ ...check, reasons: { ...(check.reasons ?? {}), [c.id]: e.target.value } })}
                    className="field mt-1"
                  />
                </div>
              )}
              </div>
            </li>
          );
        })}
      </ol>
      <div className="sheet mt-8 p-5">
        <label htmlFor="missing" className="font-semibold">What did {partnerName} miss?</label>
        <p className="text-sm text-ink-soft">List up to 3 ideas from the notes that {partnerName} didn’t mention. You score for each one you get right.</p>
        <textarea
          id="missing" rows={2} disabled={disabled}
          value={check.missingNotes}
          onChange={(e) => setCheck({ ...check, missingNotes: e.target.value })}
          placeholder="For example: thrashing, the working set"
          className="field mt-2"
        />
      </div>
    </div>
  );
}
