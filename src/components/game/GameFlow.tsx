"use client";

import { QuitButton } from "./QuitButton";
import { useEffect, useRef, useState } from "react";
import type { PeerCheck, PlayerSubmission, SourceMap, Verdict } from "@/lib/game/types";
import { DEMO_PACKS, friendSubmission, type DemoPack } from "@/lib/game/demo-packs";
import { BAKED } from "@/lib/game/demo-baked";
import { assemble } from "@/lib/game/assemble";
import { Mascot } from "./Mascot";
import { Timer, TIMERS } from "./Timer";
import { ClaimEditor, type DraftClaim } from "./ClaimEditor";
import { checkProblem, PeerCheckPanel } from "./PeerCheckPanel";
import { VerdictReveal } from "./VerdictReveal";
import { NotesLoader } from "./NotesLoader";
import type { Classmate } from "@/lib/game/classmate";
import { gameGuard } from "@/lib/game/guard";
import { MARKING_STEPS, Spinner, WorkingPanel } from "@/components/site/Loading";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { Split } from "@/components/site/Split";
import { FeedbackPoints } from "./FeedbackPoints";
import { Masthead } from "@/components/site/Masthead";

export type FlowMode = "solo" | "demo";
type Step = "setup" | "write" | "check" | "judging" | "verdict";

export async function fetchSourceMap(notes: string): Promise<SourceMap> {
  const r = await fetch("/api/sourcemap", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ notes }) });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || "Couldn't read your notes.");
  return d;
}

export function GameFlow({ mode, initial, onExit }: {
  mode: FlowMode;
  initial?: { packId?: string; topic?: string; notes?: string; sourceMap?: SourceMap };
  onExit: () => void;
}) {
  const [step, setStep] = useState<Step>(initial?.notes || initial?.packId ? "write" : "setup");
  const [pack, setPack] = useState<DemoPack | null>(initial?.packId ? DEMO_PACKS.find((p) => p.id === initial.packId) ?? null : null);
  const [topic, setTopic] = useState(initial?.topic ?? pack?.title ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? pack?.notes ?? "");
  const [timer, setTimer] = useState(180);
  const [bluffLab, setBluffLab] = useState(mode === "demo");
  const [sourceMap, setSourceMap] = useState<SourceMap | null>(initial?.sourceMap ?? null);
  const [mapError, setMapError] = useState<string | null>(null);
  const mapPromise = useRef<Promise<SourceMap> | null>(null);

  const [claims, setClaims] = useState<DraftClaim[]>([]);
  const [bluffKey, setBluffKey] = useState<string | null>(null);
  const [usedSample, setUsedSample] = useState(false);
  const [timeUp, setTimeUp] = useState(false);

  const [check, setCheck] = useState<PeerCheck>({ marks: {}, reasons: {}, missingNotes: "" });
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [error, setError] = useState<string | null>(null);

  // A simulated classmate written from the student's own notes (solo mode, opt-in).
  const [withClassmate, setWithClassmate] = useState(false);
  const [classmate, setClassmate] = useState<Classmate | null>(null);
  const [classmateNote, setClassmateNote] = useState<string | null>(null);
  const classmatePromise = useRef<Promise<Classmate | null> | null>(null);

  const friend: PlayerSubmission | null = pack && mode === "demo"
    ? friendSubmission(pack)
    : classmate
      ? { name: classmate.name, claims: classmate.claims.map((text, i) => ({ id: `P2_S${i + 1}`, text, isBluff: i === classmate.bluffIndex })) }
      : null;

  const startClassmate = (t: string, n: string) => {
    setClassmate(null); setClassmateNote(null);
    classmatePromise.current = fetch("/api/classmate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ topic: t, notes: n }) })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "The classmate couldn't be written.");
        setClassmate(d as Classmate);
        return d as Classmate;
      })
      .catch((e) => { setClassmateNote(`${(e as Error).message} This round is solo.`); return null; });
  };

  // Index the notes in the background as soon as they are locked.
  const startIndexing = (n: string, p: DemoPack | null) => {
    setMapError(null);
    const baked = p ? BAKED[p.id]?.sourceMap : undefined;
    if (baked) {
      setSourceMap(baked);
      mapPromise.current = Promise.resolve(baked);
      return;
    }
    mapPromise.current = fetchSourceMap(n);
    mapPromise.current.then(setSourceMap).catch((e) => setMapError((e as Error).message));
  };
  useEffect(() => {
    if (step === "write" && !sourceMap && !mapPromise.current) startIndexing(notes, pack);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const choosePack = (id: string) => {
    const p = DEMO_PACKS.find((x) => x.id === id)!;
    setPack(p); setTopic(p.title); setNotes(p.notes);
  };

  const lockNotes = () => {
    setError(null);
    if (notes.trim().length < 80) { setError("Add at least a paragraph of notes so there is something to check against."); return; }
    if (pack && notes !== pack.notes) setPack(null);
    startIndexing(notes, pack && notes === pack.notes ? pack : null);
    if (mode === "solo" && withClassmate) startClassmate(topic, notes);
    setStep("write");
  };

  const useSample = () => {
    if (!pack) return;
    const cs = pack.sample.claims.map((text, i) => ({ key: `s${i}`, text }));
    setClaims(cs);
    setBluffKey(bluffLab ? cs[pack.sample.bluffIndex].key : null);
    setUsedSample(true);
  };

  const submission = (): PlayerSubmission => ({
    name: "You",
    claims: claims.filter((c) => c.text.trim()).map((c, i) => ({ id: `P1_S${i + 1}`, text: c.text.trim(), isBluff: bluffLab && c.key === bluffKey, ...(c.unsure ? { unsure: true } : {}), ...(c.sketch ? { sketch: c.sketch } : {}) })),
  });

  const enough = claims.filter((c) => c.text.trim()).length >= 3;
  const bluffOk = !bluffLab || (!!bluffKey && claims.some((c) => c.key === bluffKey));
  const canLock = enough && bluffOk;

  const lockIn = async () => {
    if (!canLock) return;
    if (mode === "demo" && friend) { setStep("check"); return; }
    if (mode === "solo" && classmatePromise.current) {
      setStep("judging");
      const c = await classmatePromise.current;
      if (c) { setStep("check"); return; }
    }
    await runVerdict(null);
  };

  const isSampleUnchanged = () => {
    if (!pack || !usedSample) return false;
    const sub = submission();
    return sub.claims.length === pack.sample.claims.length &&
      sub.claims.every((c, i) => c.text === pack.sample.claims[i] && !!c.isBluff === (bluffLab && i === pack.sample.bluffIndex));
  };

  const runVerdict = async (playerCheck: PeerCheck | null) => {
    setStep("judging"); setError(null);
    try {
      const map = sourceMap ?? (await mapPromise.current!);
      const subs = friend ? [submission(), friend] : [submission()];
      const checks = friend ? [playerCheck, null] : [null];
      const baked = pack ? BAKED[pack.id] : undefined;
      let v: Verdict;
      if (baked && isSampleUnchanged() && friend) {
        await new Promise((r) => setTimeout(r, 900)); // let the mascot think
        v = assemble(notes, baked.sourceMap, subs, checks, baked.raw, { simulateFriend: true, localMissing: true });
      } else {
        const r = await fetch("/api/verdict", {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ notes, sourceMap: map, submissions: subs, checks, simulateFriend: !!friend }),
        });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Marking failed.");
        v = d;
      }
      setVerdict(v);
      setStep("verdict");
    } catch (e) {
      setError(`${(e as Error).message} Your answers are still here, so you can try again.`);
      setStep(friend ? "check" : "write");
    }
  };

  const restart = () => {
    setClaims([]); setBluffKey(null); setUsedSample(false); setTimeUp(false);
    setCheck({ marks: {}, reasons: {}, missingNotes: "" }); setVerdict(null); setStep("write");
  };

  // ---------------------------------------------------------------- screens
  // Each step of the game starts at the top of the page, like a new page would.
  useEffect(() => { window.scrollTo(0, 0); }, [step]);

  useEffect(() => {
    gameGuard.dirty = (step === "write" && claims.some((c) => c.text.trim())) || step === "check" || step === "judging";
    return () => { gameGuard.dirty = false; };
  }, [step, claims]);

  if (step === "setup") {
    const roundSteps = mode === "demo"
      ? ["Write everything you remember about the topic. The notes stay hidden.", "Give the simulated classmate feedback, and find their bluff.", "See every line marked against the notes, with the quote that proves it.", "Have another go at each gap before the answer is shown."]
      : ["Add your notes. They're hidden as soon as you start.", "Write everything you remember. Tag a bluff if Bluffing is on.", "Every line is marked against your notes, with the quote that proves it.", "Have another go at each gap, then see it again on its own schedule."];
    return (
      <section aria-labelledby="setup-h">
        <Masthead>
          <Breadcrumbs trail={[{ label: "Blurt", href: "/", onClick: onExit }, { label: mode === "demo" ? "Pick a study sheet" : "Solo blurt" }]} />
          <h1 id="setup-h" className="mt-3 text-[length:var(--text-display-s)] leading-none">{mode === "demo" ? "Pick a study sheet" : "Solo blurt"}</h1>
          <p className="measure mt-4 text-[length:var(--text-lead)]">{mode === "demo" ? "Each sheet comes with a simulated classmate who has written the same topic from memory." : "Use notes from the app, paste them, or upload a PDF, Word or text file."}</p>
        </Masthead>
        <Split
          rail={<>
            <Mascot mood="idle" say={mode === "demo" ? "You’ll play against a simulated classmate." : "Your notes are hidden while you write."} />
            <h2 className="mt-6 text-sm font-semibold text-ink">How a round works</h2>
            <ol className="ruled mt-2">
              {roundSteps.map((t, n) => (
                <li key={t} className="grid grid-cols-[2rem_minmax(0,1fr)] py-2.5 text-sm text-ink-2"><span className="line-no">{String(n + 1).padStart(2, "0")}</span>{t}</li>
              ))}
            </ol>
          </>}
          railOnPhone="after"
        >
          {mode === "demo" ? (
            <ul className="ruled">
              {DEMO_PACKS.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => { choosePack(p.id); startIndexing(p.notes, p); setStep("write"); }}
                    className="row-hover group grid w-full items-baseline gap-1 py-5 text-left focus-visible:outline-2 focus-visible:outline-focus sm:grid-cols-[10rem_minmax(0,1fr)_auto] sm:gap-6 sm:px-2">
                    <span className="text-sm text-muted">{p.subject}</span>
                    <span className="text-lg font-semibold text-ink group-hover:underline">{p.title}</span>
                    <span className="text-sm">with {p.friend.name}, a simulated classmate</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div>
              <NotesLoader topic={topic} setTopic={setTopic} notes={notes} setNotes={(n) => { setNotes(n); }} onPack={choosePack} />
              <label className="mt-6 flex items-start gap-3">
                <input type="checkbox" checked={withClassmate} onChange={(e) => setWithClassmate(e.target.checked)} className="mt-1 size-5 accent-bluff" />
                <span>
                  <span className="font-semibold text-ink">Add a simulated classmate</span>
                  <span className="measure block text-sm text-ink-soft">A computer-written classmate blurts the same notes, with one honest mistake and one bluff built on mistakes students often make. You give them feedback after you write.</span>
                </span>
              </label>
              {error && <p role="alert" className="mt-3 rounded-input border-l-4 border-pen bg-pen-wash p-3">{error}</p>}
              <button type="button" onClick={lockNotes} className="btn btn-primary btn-lg mt-6">Lock my notes and start</button>
            </div>
          )}
        </Split>
      </section>
    );
  }

  if (step === "write") {
    const conceptCount = sourceMap?.concepts.length;
    return (
      <section aria-labelledby="write-h">
        <Split
          head={<>
            <h1 id="write-h" className="text-[length:var(--text-3xl)]">{topic || "Your topic"}</h1>
            <p className="mt-2 text-ink-soft">Write everything you remember. Facts, steps, causes, examples. No peeking.</p>
          </>}
          rail={<div className="grid gap-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-input px-3 py-1 text-sm font-semibold ${sourceMap ? "bg-tick-wash text-tick" : mapError ? "bg-pen-wash text-pen" : "bg-paper-2 text-ink-soft"}`} role="status">
                {sourceMap ? `Notes locked and indexed (${conceptCount} concepts hidden)` : mapError ? `Couldn’t index notes: ${mapError}` : <><Spinner /> Notes locked. Indexing…</>}
              </span>
              {mapError && <button type="button" onClick={() => startIndexing(notes, pack)} className="btn btn-sm">Try again</button>}
            </div>
            {mode === "solo" && withClassmate && (
              <p className="text-sm text-ink-soft" role="status">
                {classmateNote ?? (classmate ? `${classmate.name}, a simulated classmate, is writing too.` : <><Spinner /> Writing your simulated classmate…</>)}
              </p>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Time limit">
                {TIMERS.map((t) => (
                  <button key={t.secs} type="button" aria-pressed={timer === t.secs} onClick={() => setTimer(t.secs)}
                    className="chip">{t.label}</button>
                ))}
              </div>
              <div className="mt-3"><Timer key={timer} seconds={timer} running onExpire={() => setTimeUp(true)} /></div>
              {timeUp && <p className="mt-2 text-sm font-semibold text-pen" role="status">Time’s up! Finish your sentence, tag your bluff and lock in.</p>}
            </div>
            {mode === "solo" && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={bluffLab} onChange={(e) => { setBluffLab(e.target.checked); setBluffKey(null); }} className="size-5 accent-bluff" />
                Bluffing
              </label>
            )}
            {bluffLab && (
              <div className="border-l-2 border-ink pl-4">
                <p className="font-semibold text-ink">Bluffing is on</p>
                <p className="text-sm">Include one plausible lie that sounds completely real, then tag it as your bluff. {friend ? `${friend.name} will try to spot it.` : "The marking checks whether it really is false."}</p>
              </div>
            )}
            <div><QuitButton label="Quit this blurt" dirty={claims.length > 0} onQuit={onExit} confirm="Quit? What you've written so far won't be saved." /></div>
          </div>}
        >
          <ClaimEditor claims={claims} setClaims={(c) => { setClaims(c); setUsedSample(false); }} bluffKey={bluffKey} setBluffKey={setBluffKey} bluffLab={bluffLab} />

          {error && <p role="alert" className="mt-4 rounded-input border-l-4 border-pen bg-pen-wash p-3">{error}</p>}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            {pack ? (
              <button type="button" onClick={useSample} className="text-sm font-semibold text-accent-2 underline underline-offset-4 hover:text-ink">
                Short on time? Use a sample answer
              </button>
            ) : <span />}
            <div className="text-right">
              <button type="button" onClick={lockIn} disabled={!canLock}
                className="btn btn-primary btn-lg">
                Lock in my write-up
              </button>
              {!canLock && (
                <p className="mt-1 text-sm text-ink-soft">
                  {!enough ? "Write at least 3 claims." : "Tag exactly one claim as your bluff."}
                </p>
              )}
            </div>
          </div>
        </Split>
      </section>
    );
  }

  if (step === "check" && friend) {
    return (
      <section aria-labelledby="check-h">
        <Split
          head={<>
            <h1 id="check-h" className="text-[length:var(--text-3xl)]">Swap and give feedback</h1>
            <p className="mt-2 text-ink-soft">{friend.name}, a simulated classmate, wrote these from memory. Your notes are still hidden.</p>
          </>}
          rail={<div className="grid gap-5">
            <Mascot mood="thinking" say={<>One of {friend.name}’s lines is a deliberate bluff. Can you find it, and any honest mistakes?</>} />
            <FeedbackPoints bluffLab />
            <div><QuitButton label="Quit this game" dirty onQuit={onExit} confirm="Quit? Your blurt and your marking won't be saved." /></div>
          </div>}
        >
          <PeerCheckPanel partnerName={friend.name} claims={friend.claims} check={check} setCheck={setCheck} bluffLab />
          {error && <p role="alert" className="mt-4 rounded-input border-l-4 border-pen bg-pen-wash p-3">{error}</p>}
          {checkProblem(check) && <p className="mt-6 text-sm" role="status">{checkProblem(check)}</p>}
          <button type="button" onClick={() => runVerdict(check)} disabled={!!checkProblem(check)} className="btn btn-primary btn-lg mt-6">
            Send my feedback
          </button>
        </Split>
      </section>
    );
  }

  if (step === "judging") {
    return (
      mode === "solo" && withClassmate && !classmate && !classmateNote ? (
        <WorkingPanel key="classmate" title="Your simulated classmate is still writing" typical="It usually takes under 10 seconds."
          facts={[`${claims.filter((c) => c.text.trim()).length} of your lines, locked in`]}>
          <QuitButton label="Stop and go home" dirty={false} onQuit={onExit} confirm="" />
        </WorkingPanel>
      ) : (
        <WorkingPanel key="marking" title="Checking every line against your notes" typical="It usually takes 10 to 30 seconds."
          facts={[
            `${claims.filter((c) => c.text.trim()).length} of your lines`,
            ...(friend ? [`${friend.claims.length} of ${friend.name}’s lines, and your feedback on them`] : []),
            ...(sourceMap ? [`${sourceMap.concepts.length} ideas from your notes`] : []),
          ]}
          steps={MARKING_STEPS}>
          <QuitButton label="Stop and go home" dirty={false} onQuit={onExit} confirm="" />
        </WorkingPanel>
      )
    );
  }

  if (step === "verdict" && verdict) {
    return <VerdictReveal verdict={verdict} me={0} notes={notes} onPlayAgain={restart} onExit={onExit} packId={pack?.id} />;
  }
  return null;
}
