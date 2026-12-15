"use client";

import { useEffect, useRef, useState } from "react";
import { Split } from "@/components/site/Split";
import type { ClaimAudit, GroundTruth, Verdict } from "@/lib/game/types";
import { Mascot, type Mood } from "./Mascot";
import { StudyPack } from "./StudyPack";
import { downloadIcs, googleCalendarUrl, outcomeFor, saveSession, sessionProgress, timeUntil, type Outcome, type SavedSession } from "@/lib/game/reblurt";
import { ConceptMap } from "./ConceptMap";
import { Disagree } from "./Disagree";
import { GapActions } from "./GapActions";
import { MathText } from "@/components/MathText";

const BADGE: Record<GroundTruth, { label: string; cls: string }> = {
  SUPPORTED: { label: "Supported", cls: "bg-accent-soft text-accent-soft-ink" },
  REAL_ERROR: { label: "Contradicts notes", cls: "!px-0 text-ink underline decoration-2 underline-offset-4" },
  VALID_BLUFF: { label: "Bluff (false)", cls: "bg-ink text-paper" },
  ACCIDENTAL_TRUTH: { label: "Bluff, but true", cls: "bg-paper-3 text-ink" },
  UNVERIFIABLE: { label: "Not in your notes", cls: "text-muted ring-1 ring-rule" },
};

type Stage = "bluff" | "facts" | "grader" | "blind" | "pack";

export function VerdictReveal({ verdict, me, notes, onPlayAgain, onExit, packId, myNoteId }: {
  verdict: Verdict;
  me: number; // index of the viewing player
  notes: string;
  onPlayAgain: () => void;
  /** Leaves the results; shown on every stage, not just the last. */
  onExit?: () => void;
  packId?: string;
  /** The note this player brought into a room, for "Add to my notes". */
  myNoteId?: string | null;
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
  // Moving to the next stage from the bottom of a long one brings its tabs back into view.
  const stagesNav = useRef<HTMLElement>(null);
  const firstStage = useRef(true);
  useEffect(() => {
    if (firstStage.current) { firstStage.current = false; return; }
    const nav = stagesNav.current;
    if (nav && nav.getBoundingClientRect().top < 0) nav.scrollIntoView({ block: "start" });
    // On a phone the tabs are one scrolling row: bring the current one into view, sideways only.
    const tab = nav?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (nav && tab && nav.scrollWidth > nav.clientWidth) {
      const left = tab.getBoundingClientRect().left - nav.getBoundingClientRect().left + nav.scrollLeft - parseFloat(getComputedStyle(nav).paddingLeft || "0");
      nav.scrollTo({ left, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  }, [i]);
  const stage = stages[i];
  const you = verdict.players[me];
  const partnerIdx = two ? 1 - me : null;
  const partner = partnerIdx !== null ? verdict.players[partnerIdx] : null;
  const concept = (id: string | null) => verdict.sourceMap.concepts.find((c) => c.id === id);
  const claim = (id: string) => verdict.submissions.flatMap((s) => s.claims).find((c) => c.id === id);

  const [saved, setSaved] = useState<SavedSession | null>(null);
  useEffect(() => {
    // Each concept of mine moves box by how it went; the other course's concepts aren't scheduled.
    const outcomes: Record<string, Outcome> = {};
    for (const c of verdict.sourceMap.concepts) {
      if (c.owner !== undefined && c.owner !== me) continue;
      outcomes[c.id] = outcomeFor(you.conceptStatus?.[c.id] ?? (you.coveredConceptIds.includes(c.id) ? "covered" : "missed"));
    }
    setSaved(saveSession({
      topic: verdict.sourceMap.topic, notes, sourceMap: verdict.sourceMap,
      coverage: you.coverage, missedConceptIds: you.missedConceptIds, packId,
    }, outcomes));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------------------------------------------------------------- mascot lines
  let mood: Mood = "coach";
  let line: React.ReactNode = you.coachLine || "Here’s how it went.";
  if (stage === "bluff") {
    const caught = you.checker?.bluffCaught;
    const fooled = you.bluff?.fooledPartner;
    if (caught) { mood = "hyped"; line = <>You spotted {partner?.name}’s bluff.</>; }
    else if (caught === false) { mood = "shocked"; line = <>Fooled! {partner?.name}’s bluff got past you.</>; }
    else if (fooled) { mood = "hyped"; line = <>Your bluff fooled {partner?.name}!</>; }
    else if (you.bluff?.outcome === "ACCIDENTAL_TRUTH") { mood = "shocked"; line = "Your “lie” is actually true."; }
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
      : c.totalRealErrors === 0 ? <>There were no honest mistakes to catch this time.</> : <>You caught {c.realErrorsCaught} of {c.totalRealErrors} real {c.totalRealErrors === 1 ? "mistake" : "mistakes"}.</>;
  } else if (stage === "blind") {
    const gaps = you.missedConceptIds.length + (you.partialConceptIds?.length ?? 0);
    mood = gaps ? "thinking" : "hyped";
    line = gaps ? "Here's every idea in your notes. Have another go at the gaps before you look." : "You covered every idea in your notes.";
  }

  // Wrong lines you were sure of come first: confident mistakes are the ones most worth fixing.
  const rank = (c: { id: string; unsure?: boolean }) => {
    const t = verdict.audits[c.id]?.groundTruth;
    if (t === "REAL_ERROR") return c.unsure ? 1 : 0;
    if (t === "UNVERIFIABLE") return 2;
    return t === "SUPPORTED" ? 4 : 3;
  };

  const auditRow = (a: ClaimAudit, text: string, isBluff: boolean, sketch?: string, checkerMark?: string, unsure?: boolean, mine = false) => {
    const b = BADGE[a.groundTruth];
    return (
      <li key={a.claimId} className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3 py-4">
        <span className="line-no pt-0.5">{a.claimId.split("_S")[1]?.padStart(2, "0")}</span>
        <div className="min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p className="text-ink">
            <span className={a.groundTruth === "REAL_ERROR" || a.groundTruth === "VALID_BLUFF" ? "line-through decoration-2" : ""}><MathText text={text} /></span>
            {isBluff && <span className="ml-1 text-sm text-bluff">(their bluff)</span>}
            {sketch && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={sketch} alt={`Sketch: ${text}`} className="mt-2 block w-full max-w-xs rounded border border-rule bg-white" />
            )}
          </p>
          <span className={`shrink-0 rounded-pill px-3 py-0.5 text-xs font-semibold ${b.cls}`}>{b.label}</span>
        </div>
        {a.correction && <p className="mt-2 font-semibold text-ink"><MathText text={a.correction} /></p>}
        {a.groundTruth !== "SUPPORTED" && <p className="mt-1 text-sm text-muted">{a.explanation}</p>}
        {a.evidenceQuote && (a.groundTruth === "SUPPORTED" ? (
          <details className="mt-1 text-sm">
            <summary className="cursor-pointer text-sm text-muted hover:text-ink">Show the line from your notes{a.conceptId ? ` (${a.conceptId}: ${concept(a.conceptId)?.title})` : ""}</summary>
            <p className="from-notes mt-2">“<MathText text={a.evidenceQuote} />”</p>
          </details>
        ) : (
          <p className="from-notes mt-3 text-sm">Your notes{a.conceptId ? `, ${a.conceptId}` : ""}: “<MathText text={a.evidenceQuote} />”</p>
        ))}
        {checkerMark && <p className="mt-1 text-xs text-muted">Checker said: {checkerMark}</p>}
        {/* Only when they used the "Not sure" tag at all: otherwise we can't know they were sure. */}
        {mine && a.groundTruth === "REAL_ERROR" && unsure === false && <p className="mt-2 text-sm font-semibold text-ink">You were sure of this one, so it's worth extra attention.</p>}
        {mine && a.groundTruth === "REAL_ERROR" && unsure && <p className="mt-2 text-sm text-muted">You tagged this as a guess.</p>}
        {mine && (a.groundTruth === "REAL_ERROR" || a.groundTruth === "UNVERIFIABLE") && (
          <Disagree kind="line" topic={verdict.sourceMap.topic} text={text} mark={b.label} evidence={a.evidenceQuote} />
        )}
        </div>
      </li>
    );
  };

  const MARK_TEXT = { true: "True", error: "Error", bluff: "The bluff" };

  return (
    <section aria-labelledby="verdict-h">
      {/* The score band runs the width of the window, straight under the header. */}
      <div className="band flush-top py-6 lg:py-10">
        <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-4">
          <h1 id="verdict-h" className="text-[length:var(--text-2xl)]">Results{verdict.sourceMap.topic ? <span className="block text-base font-normal text-ink-soft">{verdict.sourceMap.topic}</span> : null}</h1>
          {onExit && (
            <button type="button" onClick={onExit} className="text-sm font-semibold text-muted underline underline-offset-4 hover:text-ink">Back to home</button>
          )}
        </div>
        <div className={`mt-5 grid gap-x-16 gap-y-6 ${two ? "sm:grid-cols-2" : ""}`}>
          {verdict.players.map((p, idx) => (
            <div key={idx}>
              {two && <p className="font-semibold">{idx === me && p.name.toLowerCase() !== "you" ? `${p.name} (you)` : p.name}</p>}
              <p className={`mt-1 grid gap-x-6 gap-y-3 ${two ? "grid-cols-3" : "grid-cols-3 sm:flex sm:gap-x-12"}`}>
                <span className="flex flex-col"><span className="num font-display text-[length:var(--text-3xl)] font-bold leading-none tracking-[-0.03em] text-ink lg:text-[length:var(--text-display-s)]">{p.coverage}%</span> <span className="mt-1 text-sm text-muted">of the notes recalled</span></span>
                {p.accuracy && p.accuracy.judged > 0 && <span className="flex flex-col"><span className="num font-display text-[length:var(--text-3xl)] font-bold leading-none tracking-[-0.03em] text-ink lg:text-[length:var(--text-display-s)]">{p.accuracy.right}/{p.accuracy.judged}</span> <span className="mt-1 text-sm text-muted">lines right</span></span>}
                {two && <span className="flex flex-col"><span className="num font-display text-[length:var(--text-3xl)] font-bold leading-none tracking-[-0.03em] text-ink lg:text-[length:var(--text-display-s)]">{p.points}</span> <span className="mt-1 text-sm text-muted">points</span></span>}
              </p>
            </div>
          ))}
        </div>
      </div>

      <Split
        className="mt-6 sm:mt-8"
        head={
      <nav ref={stagesNav} aria-label="Results stages" className="tabs-rail flex flex-wrap gap-x-6 gap-y-2 border-b border-rule">
        {stages.map((s, n) => (
          <button key={s} type="button" onClick={() => setI(n)} aria-current={n === i ? "step" : undefined}
            aria-pressed={n === i} className="-mb-px border-b-2 border-transparent py-2 text-sm font-semibold text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-focus aria-pressed:border-ink aria-pressed:text-ink">
            {n + 1}. {{ bluff: "Bluff reveal", facts: "Fact check", grader: "Your feedback", blind: "What you covered", pack: "Study pack" }[s]}
          </button>
        ))}
      </nav>}
        rail={<div className="grid gap-6">
          <Mascot mood={stage === "pack" ? "coach" : mood} say={stage === "pack" ? (you.coachLine || "Here’s what to practise next.") : line} />
          {stage === "pack" && (
            <aside className="sheet p-5">
              <h2 className="text-lg font-semibold">{saved ? `Re-blurt ${timeUntil(saved.dueAt).toLowerCase()}` : "Re-blurt later"}</h2>
              <p className="mt-1 text-sm">
                Each idea gets its own gap: missed ones come back tomorrow, ones you got come back later each time you get them (1, 3, 7, 14 then 30 days).
                {saved && ` ${sessionProgress(saved, saved.dueAt).due.length} ideas will be due then.`} Add a reminder:
              </p>
              {saved && (
                <div className="mt-3 flex flex-col gap-2">
                  <a href={googleCalendarUrl(saved, window.location.origin)} target="_blank" rel="noreferrer" className="btn btn-sm no-underline">Add to Google Calendar</a>
                  <button type="button" onClick={() => downloadIcs(saved, window.location.origin)} className="btn btn-sm">Download calendar file (.ics)</button>
                </div>
              )}
              <p className="mt-3 text-xs text-ink-soft">Saved on this device only. It will show on the home screen when it’s due.</p>
              <button type="button" onClick={onPlayAgain} className="btn btn-primary mt-4 w-full">Play again</button>
            </aside>
          )}
        </div>}
        railOnPhone={stage === "pack" ? "after" : "before"}
      >
      {/* Each stage fades in as it opens. */}
      <div key={stage} className="enter">
        {stage === "bluff" && (
          <div className="grid gap-4 sm:grid-cols-2">
            {verdict.players.map((p, idx) => {
              if (!p.bluff) return null;
              const c = claim(p.bluff.claimId)!;
              const a = verdict.audits[c.id];
              const checker = two ? verdict.checks[1 - idx] : null;
              const mark = checker?.marks[c.id] ?? "true";
              return (
                <div key={idx} className="border-t border-ink pt-4">
                  <span className="inline-block rounded-pill bg-ink px-3 py-0.5 text-xs font-semibold text-paper">{idx === me ? "Your" : `${p.name}’s`} bluff</span>
                  <p className={`mt-2 text-lg text-ink ${p.bluff.outcome === "VALID_BLUFF" ? "line-through decoration-2" : ""}`}><MathText text={c.text} /></p>
                  {p.bluff.outcome === "VALID_BLUFF" && two && (
                    <p className="mt-2 font-semibold">{mark === "bluff" ? `Spotted by ${verdict.players[1 - idx].name}.` : mark === "error" ? `${verdict.players[1 - idx].name} knew it was wrong but didn’t call it the bluff.` : `${verdict.players[1 - idx].name} fell for it.`}</p>
                  )}
                  {p.bluff.outcome === "ACCIDENTAL_TRUTH" && (
                    <p className="mt-2 font-semibold text-half">This one is actually true according to the notes.</p>
                  )}
                  {p.bluff.outcome === "UNVERIFIABLE" && <p className="mt-2 text-ink-soft">The notes don’t cover this, so it can’t be judged.</p>}
                  {a?.evidenceQuote && <p className="from-notes mt-3 text-sm">Your notes: “<MathText text={a.evidenceQuote} />”</p>}
                </div>
              );
            })}
          </div>
        )}

        {stage === "facts" && (
          <div className="grid gap-10">
            {verdict.submissions.map((s, idx) => (
              <div key={idx}>
                <h2 className="text-xl font-semibold">{idx === me ? "Your claims" : `${s.name}’s claims`}</h2>
                <ul className="ruled mt-3">
                  {[...s.claims].sort((x, y) => rank(x) - rank(y)).map((c) => auditRow(verdict.audits[c.id], c.text, !!c.isBluff && idx !== me, c.sketch, undefined, idx === me && s.claims.some((k) => k.unsure) ? !!c.unsure : undefined, idx === me))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {stage === "grader" && (
          <div className="grid gap-10 sm:grid-cols-2">
            {verdict.players.map((p, idx) => {
              const c = p.checker;
              if (!c) return null;
              const partnerName = verdict.players[1 - idx].name;
              return (
                <div key={idx}>
                  <h2 className="text-xl">{idx === me ? "How you checked" : `How ${p.name} checked`} {partnerName === p.name ? "" : idx === me ? partnerName : "you"}</h2>
                  <dl className="ruled mt-3">
                    {([
                      ["Feedback accuracy", c.auditScore === null || c.auditScore === undefined ? "nothing to catch" : `${c.auditScore}%`],
                      ["Real mistakes caught", c.totalRealErrors === 0 ? "none to catch" : `${c.realErrorsCaught} of ${c.totalRealErrors}`],
                      ["Bluff", c.bluffCaught === null ? "none to catch" : c.bluffCaught ? "caught" : c.bluffMarkedAsError ? "flagged as an error" : "missed"],
                      ["False alarms", String(c.falseAlarms.length)],
                      ["Missing ideas named correctly", String(c.missingFlaggedCorrectly.length)],
                      ["Corrections that were right", String(c.fixesRight?.length ?? 0)],
                    ] as const).map(([k, v]) => (
                      <div key={k} className="flex items-baseline justify-between gap-4 py-2.5">
                        <dt>{k}</dt><dd className="font-semibold text-ink">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  {c.falseAlarms.map((id) => (
                    <p key={id} className="from-notes mt-3 text-sm">
                      Watch out: “{claim(id)?.text}” was marked {MARK_TEXT[verdict.checks[idx]?.marks[id] ?? "error"]}, but your notes support it.
                    </p>
                  ))}
                  {c.missedErrors.map((id) => (
                    <p key={id} className="mt-3 border-l-2 border-ink pl-3 text-sm">Missed: “{claim(id)?.text}” contradicts the notes.</p>
                  ))}
                  {idx !== me && (() => {
                    // The partner's read of my lines: every line they flagged, their reason, what the
                    // marking found, and a way to disagree with a reason.
                    const chk = verdict.checks[idx];
                    const flagged = verdict.submissions[me].claims.filter((k) => chk && (chk.marks[k.id] === "error" || chk.marks[k.id] === "bluff"));
                    if (!chk || flagged.length === 0) return null;
                    const isWrong = (g?: GroundTruth) => g === "REAL_ERROR" || g === "VALID_BLUFF";
                    return (
                      <div className="mt-6">
                        <h3 className="font-semibold">{p.name}’s read of your lines</h3>
                        <ul className="ruled mt-2">
                          {flagged.map((k) => {
                            const g = verdict.audits[k.id]?.groundTruth;
                            return (
                              <li key={k.id} className="py-3 text-sm">
                                <p className="text-ink">“<MathText text={k.text} />”</p>
                                <p className="mt-1">{p.name} marked it {MARK_TEXT[chk.marks[k.id]].toLowerCase()}{chk.reasons?.[k.id] ? `: “${chk.reasons[k.id]}”` : "."}</p>
                                <p className="mt-1 text-ink-soft">{isWrong(g) ? "The marking agrees: your notes say otherwise." : "The marking found your notes support this line."}</p>
                                <Disagree kind="peer" label={`Disagree with ${p.name}`} topic={verdict.sourceMap.topic} text={k.text} mark={`${MARK_TEXT[chk.marks[k.id]]}${chk.reasons?.[k.id] ? ` (${chk.reasons[k.id]})` : ""}`} evidence={verdict.audits[k.id]?.evidenceQuote ?? null} />
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    );
                  })()}
                </div>
              );
            })}
          </div>
        )}

        {stage === "blind" && (
          <div>
            <ConceptMap concepts={verdict.sourceMap.concepts} result={you} topic={verdict.sourceMap.topic} owners={me} />
            {!verdict.conceptsChecked && <p className="mt-4 text-sm text-muted">These were marked from your lines alone, without the second check on each idea.</p>}
            {(() => {
              const gapIds = [...you.missedConceptIds, ...(you.partialConceptIds ?? [])];
              return gapIds.length > 0 && !two && (
                <div className="mt-8 border-t border-rule pt-4">
                  <p className="text-sm">Come back to these after a break, or practise just them now.</p>
                  <GapActions map={verdict.sourceMap} notes={notes} ids={gapIds} topic={verdict.sourceMap.topic} />
                </div>
              );
            })()}
            {two && <h2 className="mt-10 text-xl">Between the two of you</h2>}
            {verdict.sourceMap.concepts.some((c) => c.owner !== undefined) && (
              <p className="mb-4 text-sm text-muted">You're on different courses, so an idea that's only in the other person's notes never counts as a miss.</p>
            )}
            {two && partner && (() => {
              // Ideas the partner got that I didn't, with the line they wrote: learn it from them.
              const mineSt = you.conceptStatus ?? {};
              const theirSt = partner.conceptStatus ?? {};
              const newToYou = verdict.sourceMap.concepts.filter((c) =>
                (c.owner === undefined || c.owner === me) &&
                (theirSt[c.id] ?? (partner.coveredConceptIds.includes(c.id) ? "covered" : "missed")) === "covered" &&
                ["missed", "wrong", "partial"].includes(mineSt[c.id] ?? (you.missedConceptIds.includes(c.id) ? "missed" : "covered")));
              const theirLine = (id: string) => verdict.submissions[partnerIdx!].claims.find((k) => verdict.audits[k.id]?.groundTruth === "SUPPORTED" && verdict.audits[k.id]?.conceptId === id)?.text;
              return (
                <>
                  {newToYou.length > 0 && (
                    <div className="mt-4">
                      <h3 className="font-semibold">New to you: {partner.name} remembered these</h3>
                      <ul className="ruled mt-2">
                        {newToYou.map((c) => (
                          <li key={c.id} className="py-3">
                            <p className="font-semibold text-ink">{c.title}</p>
                            {theirLine(c.id) && <p className="mt-1 text-sm">{partner.name} wrote: “{theirLine(c.id)}”</p>}
                          </li>
                        ))}
                      </ul>
                      <GapActions map={verdict.sourceMap} notes={notes} ids={newToYou.map((c) => c.id)} topic={verdict.sourceMap.topic} noteId={myNoteId} addLabel="Add to my notes" />
                    </div>
                  )}
                  {verdict.sharedBlindSpotIds.length > 0 && (
                    <div className="mt-8">
                      <h3 className="font-semibold">Both of you missed</h3>
                      <ul className="mt-1 list-disc pl-5 text-sm">{verdict.sharedBlindSpotIds.map((id) => <li key={id}>{concept(id)?.title}</li>)}</ul>
                      <GapActions map={verdict.sourceMap} notes={notes} ids={verdict.sharedBlindSpotIds} topic={verdict.sourceMap.topic} />
                    </div>
                  )}
                </>
              );
            })()}
            {two && (
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {verdict.players.map((p, idx) => (
                  <div key={idx}>
                    <h2 className="font-semibold">{idx === me ? "Only you missed" : `Only ${p.name} missed`}</h2>
                    <ul className="mt-1 list-disc pl-5 text-sm">
                      {p.missedConceptIds.filter((id) => !verdict.sharedBlindSpotIds.includes(id)).map((id) => <li key={id}>{concept(id)?.title}</li>)}
                    </ul>
                    {(p.bonusConceptIds?.length ?? 0) > 0 && (
                      <p className="mt-2 text-sm text-muted">
                        Bonus from {verdict.players[1 - idx]?.name}'s course: {p.bonusConceptIds!.map((id) => concept(id)?.title).filter(Boolean).join(", ")}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {stage === "pack" && (
          <div>
            <h2 className="text-xl font-semibold">Your drills</h2>
            <div className="mt-2"><StudyPack drills={you.drills} /></div>
          </div>
        )}
      </div>

      <div className="mt-10 flex flex-wrap justify-between gap-3 border-t border-rule pt-6">
        <button type="button" disabled={i === 0} onClick={() => setI(i - 1)} className="btn">Back</button>
        {i < stages.length - 1 && (
          <button type="button" onClick={() => setI(i + 1)} className="btn btn-primary">Next: {{ bluff: "Bluff reveal", facts: "Fact check", grader: "Your feedback", blind: "What you covered", pack: "Study pack" }[stages[i + 1]]}</button>
        )}
      </div>
      {verdict.droppedQuotes > 0 && (
        <p className="mt-4 text-xs text-ink-soft">{verdict.droppedQuotes} {verdict.droppedQuotes === 1 ? "judgement was" : "judgements were"} downgraded to “not in your notes” because the AI couldn’t quote your notes to back {verdict.droppedQuotes === 1 ? "it" : "them"} up.</p>
      )}
      </Split>
    </section>
  );
}
