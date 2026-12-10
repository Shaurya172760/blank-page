"use client";

import { useEffect, useState } from "react";
import type { ClaimAudit, GroundTruth, Verdict } from "@/lib/game/types";
import { Mascot, type Mood } from "./Mascot";
import { StudyPack } from "./StudyPack";
import { downloadIcs, googleCalendarUrl, saveSession, type SavedSession } from "@/lib/game/reblurt";

const BADGE: Record<GroundTruth, { label: string; cls: string }> = {
  SUPPORTED: { label: "✓ Supported", cls: "bg-tick-wash text-tick border-tick" },
  REAL_ERROR: { label: "✗ Contradicts notes", cls: "bg-pen-wash text-pen border-pen" },
  VALID_BLUFF: { label: "🎭 Bluff (false)", cls: "bg-bluff-wash text-bluff border-bluff" },
  ACCIDENTAL_TRUTH: { label: "🎭 Bluff, but true!", cls: "bg-half-wash text-half border-half" },
  UNVERIFIABLE: { label: "? Not in your notes", cls: "bg-white text-ink-soft border-ghost" },
};

type Stage = "bluff" | "facts" | "grader" | "blind" | "pack";

export function VerdictReveal({ verdict, me, notes, onPlayAgain, packId }: {
  verdict: Verdict;
  me: number; // index of the viewing player
  notes: string;
  onPlayAgain: () => void;
  packId?: string;
}) {
  const two = verdict.submissions.length === 2;
  const anyBluff = verdict.players.some((p) => p.bluff);
  const stages: Stage[] = [
    ...(anyBluff ? (["bluff"] as Stage[]) : []),
    "facts",
    ...(two ? (["grader"] as Stage[]) : []),
    "blind",
    "pack",
  ];
  const [i, setI] = useState(0);
  const stage = stages[i];
  const you = verdict.players[me];
  const partnerIdx = two ? 1 - me : null;
  const partner = partnerIdx !== null ? verdict.players[partnerIdx] : null;
  const concept = (id: string | null) => verdict.sourceMap.concepts.find((c) => c.id === id);
  const claim = (id: string) => verdict.submissions.flatMap((s) => s.claims).find((c) => c.id === id);

  const [saved, setSaved] = useState<SavedSession | null>(null);
  useEffect(() => {
    setSaved(saveSession({
      topic: verdict.sourceMap.topic, notes, sourceMap: verdict.sourceMap,
      coverage: you.coverage, missedConceptIds: you.missedConceptIds, packId,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------------------------------------------------------------- mascot lines
  let mood: Mood = "coach";
  let line: React.ReactNode = you.coachLine || "Here’s how it went.";
  if (stage === "bluff") {
    const caught = you.checker?.bluffCaught;
    const fooled = you.bluff?.fooledPartner;
    if (caught) { mood = "hyped"; line = <>Bullseye! You spotted {partner?.name}’s bluff.</>; }
    else if (caught === false) { mood = "shocked"; line = <>Fooled! {partner?.name}’s bluff got past you.</>; }
    else if (fooled) { mood = "hyped"; line = <>Your bluff fooled {partner?.name}!</>; }
    else if (you.bluff?.outcome === "ACCIDENTAL_TRUTH") { mood = "shocked"; line = "Accidental genius: your “lie” is actually true."; }
    else { mood = "thinking"; line = "Let’s see who bluffed whom."; }
  } else if (stage === "facts") {
    mood = you.ownErrorIds.length ? "thinking" : "hyped";
    line = you.ownErrorIds.length
      ? <>{you.ownErrorIds.length} of your claims {you.ownErrorIds.length === 1 ? "contradicts" : "contradict"} your notes. Here’s the proof.</>
      : "Everything you wrote that your notes cover checks out.";
  } else if (stage === "grader") {
    const c = you.checker!;
    mood = c.falseAlarms.length ? "shocked" : "hyped";
    line = c.falseAlarms.length
      ? "Careful: you flagged something that was right. That usually means a mix-up of your own."
      : <>You caught {c.realErrorsCaught} of {c.totalRealErrors} real {c.totalRealErrors === 1 ? "mistake" : "mistakes"}.</>;
  } else if (stage === "blind") {
    mood = verdict.sharedBlindSpotIds.length ? "thinking" : "hyped";
    line = verdict.sharedBlindSpotIds.length
      ? two ? "These slipped past both of you." : "These didn’t make it onto your page."
      : "No blind spots. Impressive.";
  }

  const auditRow = (a: ClaimAudit, text: string, isBluff: boolean, sketch?: string, checkerMark?: string) => {
    const b = BADGE[a.groundTruth];
    return (
      <li key={a.claimId} className="rounded-lg border border-rule bg-white p-3 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p>
            <span className={a.groundTruth === "REAL_ERROR" || a.groundTruth === "VALID_BLUFF" ? "line-through decoration-pen decoration-2" : ""}>{text}</span>
            {isBluff && <span className="ml-1 text-sm text-bluff">(their bluff)</span>}
            {sketch && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={sketch} alt={`Sketch: ${text}`} className="mt-2 block w-full max-w-xs rounded border border-rule bg-white" />
            )}
          </p>
          <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-sm font-bold ${b.cls}`}>{b.label}</span>
        </div>
        {a.correction && <p className="mt-1 font-bold">{a.correction}</p>}
        <p className="mt-1 text-sm text-ink-soft">{a.explanation}</p>
        {a.evidenceQuote && (
          <details className="mt-1 text-sm">
            <summary className="cursor-pointer font-bold">Show the line from your notes{a.conceptId ? ` (${a.conceptId}: ${concept(a.conceptId)?.title})` : ""}</summary>
            <p className="mt-1 border-l-4 border-rule pl-3 italic">“{a.evidenceQuote}”</p>
          </details>
        )}
        {checkerMark && <p className="mt-1 text-xs text-ink-soft">Checker said: {checkerMark}</p>}
      </li>
    );
  };

  const MARK_TEXT = { true: "✅ True", error: "❌ Error", bluff: "🎭 The bluff" };

  return (
    <section aria-labelledby="verdict-h" className="mx-auto max-w-4xl">
      <h1 id="verdict-h" className="sr-only">Results</h1>

      {/* scoreboard */}
      <div className={`grid gap-3 ${two ? "sm:grid-cols-2" : ""}`}>
        {verdict.players.map((p, idx) => (
          <div key={idx} className={`rounded-lg border-2 p-4 ${idx === me ? "border-ink bg-white" : "border-rule bg-white"}`}>
            <p className="font-bold">{idx === me && p.name.toLowerCase() !== "you" ? `${p.name} (you)` : p.name}</p>
            <p className="mt-1 flex items-baseline gap-4">
              <span><span className="font-hand text-4xl text-pen">{p.coverage}%</span> <span className="text-sm text-ink-soft">of the notes recalled</span></span>
              {two && <span><span className="text-2xl font-bold">{p.points}</span> <span className="text-sm text-ink-soft">points</span></span>}
            </p>
          </div>
        ))}
      </div>

      {/* stage tabs */}
      <nav aria-label="Results stages" className="mt-6 flex flex-wrap gap-2">
        {stages.map((s, n) => (
          <button key={s} type="button" onClick={() => setI(n)} aria-current={n === i ? "step" : undefined}
            className={`rounded-full border px-3 py-1 text-sm font-bold ${n === i ? "border-ink bg-ink text-white" : "border-rule bg-white"}`}>
            {n + 1}. {{ bluff: "Bluff reveal", facts: "Fact check", grader: "Grading the grader", blind: two ? "Shared blind spots" : "Blind spots", pack: "Study pack" }[s]}
          </button>
        ))}
      </nav>

      <div className="mt-6"><Mascot mood={stage === "pack" ? "coach" : mood} say={stage === "pack" ? (you.coachLine || "Here’s what to practise next.") : line} /></div>

      <div className="mt-4">
        {stage === "bluff" && (
          <div className="grid gap-4 sm:grid-cols-2">
            {verdict.players.map((p, idx) => {
              if (!p.bluff) return null;
              const c = claim(p.bluff.claimId)!;
              const a = verdict.audits[c.id];
              const checker = two ? verdict.checks[1 - idx] : null;
              const mark = checker?.marks[c.id] ?? "true";
              return (
                <div key={idx} className="rounded-lg border-2 border-bluff bg-bluff-wash p-4">
                  <p className="text-sm font-bold text-bluff">🎭 {idx === me ? "Your" : `${p.name}’s`} bluff</p>
                  <p className="mt-1 text-lg">“{c.text}”</p>
                  {p.bluff.outcome === "VALID_BLUFF" && two && (
                    <p className="mt-2 font-bold">{mark === "bluff" ? `Spotted by ${verdict.players[1 - idx].name}.` : mark === "error" ? `${verdict.players[1 - idx].name} knew it was wrong but didn’t call it the bluff.` : `${verdict.players[1 - idx].name} fell for it.`}</p>
                  )}
                  {p.bluff.outcome === "ACCIDENTAL_TRUTH" && (
                    <p className="mt-2 font-bold text-half">Accidental genius: this is actually true according to the notes.</p>
                  )}
                  {p.bluff.outcome === "UNVERIFIABLE" && <p className="mt-2 text-ink-soft">The notes don’t cover this, so it can’t be judged.</p>}
                  {a?.evidenceQuote && <p className="mt-2 border-l-4 border-bluff pl-3 text-sm italic">Your notes: “{a.evidenceQuote}”</p>}
                </div>
              );
            })}
          </div>
        )}

        {stage === "facts" && (
          <div className={`grid gap-6 ${two ? "lg:grid-cols-2" : ""}`}>
            {verdict.submissions.map((s, idx) => (
              <div key={idx}>
                <h2 className="text-xl font-bold">{idx === me ? "Your claims" : `${s.name}’s claims`}</h2>
                <ul className="mt-2 space-y-2">
                  {s.claims.map((c) => auditRow(verdict.audits[c.id], c.text, !!c.isBluff && idx !== me, c.sketch))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {stage === "grader" && (
          <div className="grid gap-4 sm:grid-cols-2">
            {verdict.players.map((p, idx) => {
              const c = p.checker;
              if (!c) return null;
              const partnerName = verdict.players[1 - idx].name;
              return (
                <div key={idx} className="rounded-lg border border-rule bg-white p-4 shadow-sm">
                  <h2 className="font-bold">{idx === me ? "How you checked" : `How ${p.name} checked`} {partnerName === p.name ? "" : idx === me ? partnerName : "you"}</h2>
                  <ul className="mt-2 space-y-1">
                    <li>Real mistakes caught: <b>{c.realErrorsCaught} of {c.totalRealErrors}</b></li>
                    <li>Bluff: <b>{c.bluffCaught === null ? "none to catch" : c.bluffCaught ? "sniped 🎯" : c.bluffMarkedAsError ? "flagged as an error" : "missed"}</b></li>
                    <li>False alarms: <b>{c.falseAlarms.length}</b></li>
                    <li>Missing ideas named correctly: <b>{c.missingFlaggedCorrectly.length}</b></li>
                  </ul>
                  {c.falseAlarms.map((id) => (
                    <p key={id} className="mt-2 rounded bg-half-wash p-2 text-sm">
                      Watch out: “{claim(id)?.text}” was marked {MARK_TEXT[verdict.checks[idx]?.marks[id] ?? "error"]}, but your notes support it.
                    </p>
                  ))}
                  {c.missedErrors.map((id) => (
                    <p key={id} className="mt-2 rounded bg-pen-wash p-2 text-sm">Missed: “{claim(id)?.text}” contradicts the notes.</p>
                  ))}
                </div>
              );
            })}
          </div>
        )}

        {stage === "blind" && (
          <div>
            {verdict.sharedBlindSpotIds.length > 0 && (
              <ul className="space-y-2">
                {verdict.sharedBlindSpotIds.map((id) => {
                  const c = concept(id)!;
                  return (
                    <li key={id} className="rounded-lg border-2 border-dashed border-ghost bg-white p-4">
                      <p className="font-bold">🕳️ {c.id}: {c.title}{c.importance === "core" && <span className="ml-2 text-sm text-pen">core idea</span>}</p>
                      <p className="mt-1">{c.keyFact}</p>
                      <p className="mt-1 text-sm italic text-ink-soft">Your notes: “{c.exactQuote}”</p>
                    </li>
                  );
                })}
              </ul>
            )}
            {two && (
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {verdict.players.map((p, idx) => (
                  <div key={idx}>
                    <h2 className="font-bold">{idx === me ? "Only you missed" : `Only ${p.name} missed`}</h2>
                    <ul className="mt-1 list-disc pl-5 text-sm">
                      {p.missedConceptIds.filter((id) => !verdict.sharedBlindSpotIds.includes(id)).map((id) => <li key={id}>{concept(id)?.title}</li>)}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {stage === "pack" && (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div>
              <h2 className="text-xl font-bold">Your drills</h2>
              <div className="mt-2"><StudyPack drills={you.drills} /></div>
            </div>
            <aside className="rounded-lg border-2 border-ink bg-white p-4">
              <h2 className="text-lg font-bold">Re-blurt in 48 hours</h2>
              <p className="mt-1 text-sm">Recalling again after a gap is what makes it stick. Add a reminder:</p>
              {saved && (
                <div className="mt-3 flex flex-col gap-2">
                  <a href={googleCalendarUrl(saved, window.location.origin)} target="_blank" rel="noreferrer" className="rounded-md border border-ink px-3 py-2 text-center font-bold">Add to Google Calendar</a>
                  <button type="button" onClick={() => downloadIcs(saved, window.location.origin)} className="rounded-md border border-ink px-3 py-2 font-bold">Download calendar file (.ics)</button>
                </div>
              )}
              <p className="mt-3 text-xs text-ink-soft">Saved on this device only. It will show on the home screen when it’s due.</p>
              <button type="button" onClick={onPlayAgain} className="mt-4 w-full rounded-md bg-ink px-4 py-2.5 font-bold text-white">Play again</button>
            </aside>
          </div>
        )}
      </div>

      <div className="mt-8 flex justify-between">
        <button type="button" disabled={i === 0} onClick={() => setI(i - 1)} className="rounded-md border border-ink px-4 py-2 font-bold disabled:opacity-30">Back</button>
        {i < stages.length - 1 && (
          <button type="button" onClick={() => setI(i + 1)} className="rounded-md bg-ink px-5 py-2 font-bold text-white">Next: {{ bluff: "Bluff reveal", facts: "Fact check", grader: "Grading the grader", blind: "Blind spots", pack: "Study pack" }[stages[i + 1]]}</button>
        )}
      </div>
      {verdict.droppedQuotes > 0 && (
        <p className="mt-4 text-xs text-ink-soft">{verdict.droppedQuotes} {verdict.droppedQuotes === 1 ? "judgement was" : "judgements were"} downgraded to “not in your notes” because the AI couldn’t quote your notes to back {verdict.droppedQuotes === 1 ? "it" : "them"} up.</p>
      )}
    </section>
  );
}
