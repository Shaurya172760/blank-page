"use client";

import { useState } from "react";
import type { Drill } from "@/lib/game/types";
import { normalize } from "@/lib/engine/verify";

const KIND: Record<Drill["type"], string> = {
  fix: "Fix the flaw",
  cloze: "Fill the gap",
  bluff_why: "Why was it wrong?",
};

function DrillCard({ d, n }: { d: Drill; n: number }) {
  const [answer, setAnswer] = useState("");
  const [shown, setShown] = useState(false);
  const [rating, setRating] = useState<"got" | "notyet" | null>(null);
  const clozeOk = d.type === "cloze" && d.clozeAnswer && normalize(answer) === normalize(d.clozeAnswer);

  return (
    <li className="rounded-lg border border-rule bg-white p-4 shadow-sm">
      <p className="text-sm font-bold text-ink-soft">{n}. {KIND[d.type]}</p>
      {d.type === "fix" && <p className="mt-1">Rewrite your sentence so it matches your notes:</p>}
      <p className={`mt-1 text-lg ${d.type === "fix" ? "line-through decoration-pen" : ""}`}>{d.question}</p>
      <label className="sr-only" htmlFor={`drill-${n}`}>Your answer</label>
      {d.type === "cloze" ? (
        <input id={`drill-${n}`} value={answer} onChange={(e) => setAnswer(e.target.value)}
          placeholder="Type the missing words" className="mt-2 w-full rounded-md border border-rule px-3 py-2" />
      ) : (
        <textarea id={`drill-${n}`} rows={2} value={answer} onChange={(e) => setAnswer(e.target.value)}
          placeholder="Your answer" className="mt-2 w-full rounded-md border border-rule p-2" />
      )}
      {d.type === "cloze" && answer && (
        <p className={`mt-1 text-sm font-bold ${clozeOk ? "text-tick" : "text-ink-soft"}`} role="status">
          {clozeOk ? "✓ Exactly right." : "Not yet. Keep trying or reveal it."}
        </p>
      )}
      {!shown ? (
        <button type="button" onClick={() => setShown(true)} className="mt-2 text-sm font-bold underline underline-offset-4">Show the answer</button>
      ) : (
        <div className="mt-2 rounded-md bg-tick-wash p-3 text-sm">
          <p className="font-bold">{d.answer}</p>
          <p className="mt-1 italic text-ink-soft">Your notes: “{d.sourceQuote}”</p>
          {d.type !== "cloze" && (
            <div className="mt-2 flex gap-2">
              {(["got", "notyet"] as const).map((r) => (
                <button key={r} type="button" aria-pressed={rating === r} onClick={() => setRating(r)}
                  className={`rounded-full border px-3 py-1 font-bold ${rating === r ? "border-ink bg-ink text-white" : "border-ink-soft bg-white"}`}>
                  {r === "got" ? "I had it" : "Not yet"}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <p className="mt-2 text-sm text-ink-soft">{d.advice}</p>
    </li>
  );
}

export function StudyPack({ drills }: { drills: Drill[] }) {
  if (!drills.length) return <p className="text-ink-soft">No drills this time. Nothing to fix!</p>;
  return (
    <ol className="space-y-3">
      {drills.map((d, i) => <DrillCard key={i} d={d} n={i + 1} />)}
    </ol>
  );
}
