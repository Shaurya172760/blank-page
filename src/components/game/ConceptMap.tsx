"use client";

import { useState } from "react";
import type { Concept, ConceptStatus, PlayerResult } from "@/lib/game/types";
import { Disagree } from "./Disagree";
import { MathText } from "@/components/MathText";
import { Spinner } from "@/components/site/Loading";

const LABEL: Record<ConceptStatus, string> = {
  covered: "Got it",
  partial: "Partly",
  wrong: "Got wrong",
  missed: "Missed",
  unsure: "Not sure",
};

// One cell per concept, in the order of the notes. The accent colour only ever means "got it".
const CELL: Record<ConceptStatus, string> = {
  covered: "bg-accent border-accent",
  partial: "border-accent bg-[linear-gradient(90deg,var(--color-accent)_50%,transparent_50%)]",
  wrong: "cell-wrong border-ink",
  missed: "border-ink",
  unsure: "border-dashed border-ink",
};

type Retry = { attempt: string; state: "idle" | "marking" | "done" | "error"; result?: "right" | "partly" | "wrong" | "blank"; feedback?: string; shown?: boolean };

const RESULT_TEXT = { right: "You remembered it.", partly: "Partly there.", wrong: "Not quite.", blank: "No answer this time." };

/**
 * What the player covered, concept by concept. Gaps show only a cue first: the student has another
 * go before the line from the notes is revealed, because retrieving it beats rereading it.
 */
export function ConceptMap({ concepts, result, topic, owners }: {
  concepts: Concept[];
  result: PlayerResult;
  topic: string;
  /** Index of this player, to skip concepts only in the other player's course notes. */
  owners: number;
}) {
  const status = result.conceptStatus ?? Object.fromEntries(concepts.map((c) => [c.id, result.coveredConceptIds.includes(c.id) ? "covered" : "missed"])) as Record<string, ConceptStatus>;
  const mine = concepts.filter((c) => c.owner === undefined || c.owner === owners);
  const [retry, setRetry] = useState<Record<string, Retry>>({});
  const set = (id: string, r: Partial<Retry>) => setRetry((x) => ({ ...x, [id]: { ...(x[id] ?? { attempt: "", state: "idle" }), ...r } }));

  const mark = async (c: Concept) => {
    const r = retry[c.id];
    set(c.id, { state: "marking" });
    try {
      const res = await fetch("/api/retry", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ concept: { title: c.title, keyFact: c.keyFact, exactQuote: c.exactQuote }, attempt: r?.attempt ?? "" }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      set(c.id, { state: "done", result: d.result, feedback: d.feedback, shown: true });
    } catch {
      set(c.id, { state: "error", shown: true });
    }
  };

  const gaps = mine.filter((c) => ["partial", "missed", "unsure"].includes(status[c.id]));
  const wrong = mine.filter((c) => status[c.id] === "wrong");
  const got = mine.filter((c) => status[c.id] === "covered");
  const tried = Object.values(retry).filter((r) => r.state === "done");
  const remembered = tried.filter((r) => r.result === "right").length;

  return (
    <div>
      <figure>
        <div className="flex flex-wrap gap-1.5" role="img"
          aria-label={`Concept map: ${(["covered", "partial", "wrong", "missed", "unsure"] as ConceptStatus[]).map((s) => `${mine.filter((c) => status[c.id] === s).length} ${LABEL[s].toLowerCase()}`).join(", ")}`}>
          {mine.map((c) => (
            <span key={c.id} title={`${c.title}: ${LABEL[status[c.id]]}`} className={`size-7 rounded-[4px] border-2 ${CELL[status[c.id]]} ${c.importance === "core" ? "" : "scale-75"}`} />
          ))}
        </div>
        <figcaption className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
          {(["covered", "partial", "wrong", "missed", "unsure"] as ConceptStatus[]).map((s) => (
            <span key={s} className="inline-flex items-center gap-1.5">
              <span aria-hidden className={`inline-block size-3.5 rounded-[3px] border-2 ${CELL[s]}`} /> {LABEL[s]} {mine.filter((c) => status[c.id] === s).length}
            </span>
          ))}
          <span>Small squares are details; big ones are core ideas.</span>
        </figcaption>
      </figure>

      {gaps.length > 0 && (
        <section className="mt-8" aria-labelledby="gaps-h">
          <h2 id="gaps-h" className="text-xl">Have another go before you look</h2>
          <p className="mt-1 text-sm text-muted">Write one line for each cue. Trying to remember it, even if you can't, makes the answer stick better than just reading it.</p>
          {tried.length > 0 && <p className="mt-2 font-semibold" role="status">You remembered {remembered} of {tried.length} after a cue.</p>}
          <ul className="ruled mt-4">
            {gaps.map((c) => {
              const r = retry[c.id];
              const st = status[c.id];
              return (
                <li key={c.id} className="py-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-semibold text-ink">{c.title}{c.importance === "core" && <span className="ml-2 text-sm font-normal text-muted">core idea</span>}</p>
                    <span className="text-sm text-muted">{LABEL[st]}</span>
                  </div>
                  {st === "partial" && result.partialMissing?.[c.id] && <p className="mt-1 text-sm">You wrote part of this. What's missing: {result.partialMissing[c.id]}</p>}
                  {st === "unsure" && <p className="mt-1 text-sm text-muted">The two checks disagreed about whether you wrote this, so it doesn't count either way. Make sure you know it.</p>}
                  {!r?.shown && (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <label htmlFor={`retry-${c.id}`} className="sr-only">Your answer for {c.title}</label>
                      <input id={`retry-${c.id}`} value={r?.attempt ?? ""} onChange={(e) => set(c.id, { attempt: e.target.value })} maxLength={400}
                        onKeyDown={(e) => { if (e.key === "Enter" && (r?.attempt ?? "").trim()) mark(c); }}
                        placeholder="What do you remember about this?" className="field min-w-0 flex-1" />
                      <button type="button" onClick={() => mark(c)} disabled={!r?.attempt?.trim() || r?.state === "marking"} className="btn btn-primary btn-sm">
                        {r?.state === "marking" ? <><Spinner /> Checking…</> : "Check"}
                      </button>
                      <button type="button" onClick={() => set(c.id, { shown: true })} className="text-sm text-muted underline underline-offset-4 hover:text-ink">Just show me</button>
                    </div>
                  )}
                  {r?.shown && (
                    <div className="mt-3">
                      {r.state === "done" && r.result && <p className="font-semibold" role="status">{RESULT_TEXT[r.result]} {r.feedback}</p>}
                      {r.state === "error" && <p className="text-sm text-muted">Couldn't check that answer just now. Compare it with your notes yourself:</p>}
                      {r.attempt && <p className="mt-1 text-sm">You wrote: “{r.attempt}”</p>}
                      <p className="from-notes mt-2 text-sm">Your notes: “<MathText text={c.exactQuote} />”</p>
                    </div>
                  )}
                  {(st === "missed" || st === "partial") && <Disagree kind="concept" topic={topic} text={c.title} mark={LABEL[st]} evidence={c.keyFact} />}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {wrong.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl">Got wrong</h2>
          <p className="mt-1 text-sm text-muted">The corrections are under "Fact check".</p>
          <ul className="mt-2 list-disc pl-5">{wrong.map((c) => <li key={c.id}>{c.title}</li>)}</ul>
        </section>
      )}

      {got.length > 0 && (
        <details className="mt-8">
          <summary className="cursor-pointer font-semibold">Got it ({got.length})</summary>
          <ul className="mt-2 list-disc pl-5">{got.map((c) => <li key={c.id}>{c.title}</li>)}</ul>
        </details>
      )}
    </div>
  );
}
