"use client";

import { GapActions } from "@/components/game/GapActions";
import { findQuote } from "@/lib/engine/verify";
import type { Verdict } from "@/lib/game/types";
import type { MergeResult } from "@/lib/notes/merge";
import { MathText } from "@/components/MathText";

/**
 * Both sets of notes against both blurts, idea by idea. Framed as gaps to fill, never as a ranking.
 * Everything here is worked out in code from the verdict and the two notes; no extra AI call.
 */
export function NotesCompare({ verdict, compare, me, notes, myNoteId }: {
  verdict: Verdict;
  compare: { names: [string, string]; notesA: string; notesB: string; merge: MergeResult };
  me: number;
  /** The merged notes the game was marked against. */
  notes: string;
  myNoteId?: string | null;
}) {
  const [nameA, nameB] = compare.names;
  const recalled = verdict.players.map((p) => new Set(p.coveredConceptIds));
  const rows = verdict.sourceMap.concepts.map((c) => {
    const inA = findQuote(c.exactQuote, compare.notesA).found;
    const inB = findQuote(c.exactQuote, compare.notesB).found;
    const rA = recalled[0].has(c.id);
    const rB = recalled[1]?.has(c.id) ?? false;
    let note: string;
    if (inA && !inB) note = `${nameA}'s notes had this. ${nameB}, add it in your own words.`;
    else if (inB && !inA) note = `${nameB}'s notes had this. ${nameA}, add it in your own words.`;
    else if (!rA && !rB) note = "You both wrote it down, but neither of you recalled it.";
    else if (!rA) note = `In ${nameA}'s notes, not yet in ${nameA}'s head.`;
    else if (!rB) note = `In ${nameB}'s notes, not yet in ${nameB}'s head.`;
    else note = "Both of you have this.";
    return { c, inA, inB, rA, rB, note };
  });
  // Gaps first: ideas someone is missing come before ideas everyone has.
  rows.sort((x, y) => Number(x.rA && x.rB && x.inA && x.inB) - Number(y.rA && y.rB && y.inA && y.inB));
  const yes = (v: boolean) => (v ? <span className="font-semibold text-ink">Yes</span> : <span className="text-muted">No</span>);
  const { merge } = compare;

  return (
    <section aria-labelledby="cmp-h" className="mx-auto mt-16 max-w-4xl border-t border-ink pt-8">
      <h2 id="cmp-h" className="text-[length:var(--text-2xl)]">Your notes, compared</h2>
      <p className="mt-2 max-w-[60ch]">Each idea in the merged notes: who wrote it down, and who recalled it. Fill the gaps from each other's notes.</p>

      {(() => {
        // Ideas only the other person wrote down: the quickest way to fill your own notes.
        const theirsOnly = rows.filter((r) => (me === 0 ? r.inB && !r.inA : r.inA && !r.inB)).map((r) => r.c.id);
        const other = me === 0 ? nameB : nameA;
        return theirsOnly.length > 0 && (
          <div className="mt-6">
            <p className="font-semibold text-ink">{theirsOnly.length} idea{theirsOnly.length === 1 ? " is" : "s are"} only in {other}'s notes.</p>
            <GapActions map={verdict.sourceMap} notes={notes} ids={theirsOnly} topic={verdict.sourceMap.topic} noteId={myNoteId} addLabel={`Add ${other}'s extra ideas to my notes`} />
          </div>
        );
      })()}

      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-ink">
              <th scope="col" className="py-2 pr-3 font-semibold">Idea</th>
              <th scope="col" className="py-2 pr-3 font-semibold">In {nameA}'s notes</th>
              <th scope="col" className="py-2 pr-3 font-semibold">In {nameB}'s notes</th>
              <th scope="col" className="py-2 pr-3 font-semibold">{nameA} recalled</th>
              <th scope="col" className="py-2 pr-3 font-semibold">{nameB} recalled</th>
              <th scope="col" className="py-2 font-semibold">What it means</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ c, inA, inB, rA, rB, note }) => (
              <tr key={c.id} className="border-b border-rule align-top">
                <th scope="row" className="py-3 pr-3 font-semibold text-ink">{c.title}</th>
                <td className="py-3 pr-3">{yes(inA)}</td>
                <td className="py-3 pr-3">{yes(inB)}</td>
                <td className="py-3 pr-3">{yes(rA)}</td>
                <td className="py-3 pr-3">{yes(rB)}</td>
                <td className="py-3">{note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-muted">{me === 0 ? nameA : nameB}, the ideas at the top are the ones to work on.</p>

      {(merge.dropped.length > 0 || merge.disputed.length > 0) && (
        <div className="mt-10">
          <h3 className="text-xl">Where your notes disagreed</h3>
          {merge.dropped.length > 0 && (
            <ul className="ruled mt-3">
              {merge.dropped.map((d, i) => (
                <li key={i} className="py-3">
                  <span className="line-through decoration-2"><MathText text={d.text} /></span>
                  <p className="mt-1 text-sm text-muted">From {d.who === "a" ? nameA : nameB}'s notes. Left out of marking{d.source ? `: ${d.source} says otherwise` : ""}.</p>
                </li>
              ))}
            </ul>
          )}
          {merge.disputed.length > 0 && (
            <>
              <p className="mt-6 text-sm">The sources couldn't settle these, so neither was marked. Which is right, and why?</p>
              <ul className="ruled mt-3">
                {merge.disputed.map((d, i) => (
                  <li key={i} className="grid gap-4 py-3 sm:grid-cols-2">
                    <div><p className="text-sm text-muted">{nameA}</p><p>{d.a.join(" ")}</p></div>
                    <div><p className="text-sm text-muted">{nameB}</p><p>{d.b.join(" ")}</p></div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      <p className="mt-8 text-sm text-muted">Only in {nameA}'s notes: {merge.onlyA.length} sentence{merge.onlyA.length === 1 ? "" : "s"}. Only in {nameB}'s notes: {merge.onlyB.length}.</p>
    </section>
  );
}
