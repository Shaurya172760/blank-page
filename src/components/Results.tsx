"use client";

import { useState } from "react";
import type { CheckResult } from "@/lib/engine/types";
import { MarkedScript } from "./MarkedScript";

export function Results({ writeup, result, onRetry, onNew }: {
  writeup: string;
  result: CheckResult;
  onRetry: () => void;
  onNew: () => void;
}) {
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const kp = (id: string) => result.keyPoints.find((k) => k.id === id)!;
  const covered = result.points.filter((p) => p.status === "covered");
  const partial = result.points.filter((p) => p.status === "partial");
  const missed = result.points.filter((p) => p.status === "missed");
  const wrong = result.issues.filter((i) => i.type === "wrong");
  const unsupported = result.issues.filter((i) => i.type === "unsupported");

  const focus = (ref: string) => {
    const el = document.getElementById(ref);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    el?.focus();
  };

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <section aria-labelledby="script-h">
        <div className="flex items-end justify-between gap-4 mb-4">
          <div>
            <h2 id="script-h" className="text-2xl font-bold">Your page, marked</h2>
            <p className="text-ink-soft">Checked against your own notes on {result.topic}.</p>
          </div>
          <p className="font-hand text-pen text-5xl leading-none -rotate-6 border-2 border-pen rounded-full px-3 py-1" aria-label={`Score ${result.score} percent`}>
            {result.score}%
          </p>
        </div>
        <MarkedScript text={writeup} result={result} onSelect={focus} />
        <p className="mt-3 text-sm text-ink-soft">
          You recalled {covered.length} of {result.keyPoints.length} key points fully
          {partial.length > 0 && ` and ${partial.length} partly`}.
          {wrong.length > 0 && ` ${wrong.length} ${wrong.length === 1 ? "statement contradicts" : "statements contradict"} your notes.`}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button onClick={onRetry} className="rounded-md bg-ink text-white px-5 py-2.5 font-bold hover:bg-ink-soft">Write it again</button>
          <button onClick={onNew} className="rounded-md border border-ink px-5 py-2.5 font-bold hover:bg-white">New topic</button>
        </div>
      </section>

      <aside className="space-y-8" aria-label="What to fix">
        {wrong.length > 0 && (
          <section>
            <h3 className="text-xl font-bold text-pen">✗ Wrong ({wrong.length})</h3>
            <ul className="mt-3 space-y-3">
              {wrong.map((i) => {
                const n = result.issues.indexOf(i);
                return (
                  <li key={n} id={`issue-${n}`} tabIndex={-1} className="rounded-md border-l-4 border-pen bg-white p-4 shadow-sm">
                    <p className="line-through decoration-pen">“{i.writeupQuote}”</p>
                    <p className="mt-1 font-bold">{i.correction}</p>
                    <p className="mt-1 text-sm text-ink-soft">{i.explanation}</p>
                    {i.notesQuote && <p className="mt-2 text-sm italic text-ink-soft">Your notes: “{i.notesQuote}”</p>}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {missed.length > 0 && (
          <section>
            <h3 className="text-xl font-bold">Missed ({missed.length})</h3>
            <p className="text-sm text-ink-soft">Ideas from your notes that didn’t make it onto the page.</p>
            <ul className="mt-3 space-y-3">
              {missed.map((p) => (
                <li key={p.id} id={`point-${p.id}`} tabIndex={-1} className="rounded-md border border-dashed border-ghost p-4">
                  <p className="font-bold">{kp(p.id).point}</p>
                  <p className="mt-1 text-sm italic text-ink-soft">Your notes: “{kp(p.id).sourceQuote}”</p>
                  {kp(p.id).importance === "core" && <p className="mt-1 text-sm font-bold text-pen">Core idea</p>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {partial.length > 0 && (
          <section>
            <h3 className="text-xl font-bold text-half">½ Half there ({partial.length})</h3>
            <ul className="mt-3 space-y-3">
              {partial.map((p) => (
                <li key={p.id} id={`point-${p.id}`} tabIndex={-1} className="rounded-md border-l-4 border-half bg-white p-4 shadow-sm">
                  <p className="font-bold">{kp(p.id).point}</p>
                  <p className="mt-1 text-sm">{p.comment}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {unsupported.length > 0 && (
          <section>
            <h3 className="text-lg font-bold">Not in your notes ({unsupported.length})</h3>
            <p className="text-sm text-ink-soft">Not marked wrong, but check these with your teacher or textbook.</p>
            <ul className="mt-2 list-disc pl-5 text-sm">
              {unsupported.map((i, n) => <li key={n}>“{i.writeupQuote}”</li>)}
            </ul>
          </section>
        )}

        <section className="rounded-lg bg-white p-5 shadow-sm border border-rule">
          <h3 className="text-xl font-bold">Your study pack</h3>
          <ul className="mt-3 space-y-2 list-disc pl-5">
            {result.studyPack.advice.map((a, n) => <li key={n}>{a}</li>)}
          </ul>
          <h4 className="mt-5 font-bold">Practice questions</h4>
          <ol className="mt-2 space-y-4 list-decimal pl-5">
            {result.studyPack.questions.map((q, n) => (
              <li key={n}>
                <p>{q.question}</p>
                {revealed[n] ? (
                  <div className="mt-1 rounded bg-tick-wash p-3 text-sm">
                    <p className="font-bold">{q.answer}</p>
                    <p className="mt-1 italic text-ink-soft">Your notes: “{q.notesQuote}”</p>
                  </div>
                ) : (
                  <button onClick={() => setRevealed((r) => ({ ...r, [n]: true }))} className="mt-1 text-sm font-bold underline">
                    Show answer
                  </button>
                )}
              </li>
            ))}
          </ol>
          <p className="mt-5 text-sm text-ink-soft">Write this page again in two days. Spacing out recall makes it stick.</p>
        </section>

        {result.droppedIssues > 0 && (
          <p className="text-xs text-ink-soft">
            {result.droppedIssues} possible {result.droppedIssues === 1 ? "issue was" : "issues were"} hidden because the AI couldn’t quote your notes to back {result.droppedIssues === 1 ? "it" : "them"} up.
          </p>
        )}
      </aside>
    </div>
  );
}
