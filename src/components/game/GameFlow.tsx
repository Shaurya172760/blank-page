"use client";

import { useEffect, useRef, useState } from "react";
import type { PeerCheck, PlayerSubmission, SourceMap, Verdict } from "@/lib/game/types";
import { DEMO_PACKS, friendSubmission, type DemoPack } from "@/lib/game/demo-packs";
import { BAKED } from "@/lib/game/demo-baked";
import { assemble } from "@/lib/game/assemble";
import { usePrefs } from "@/lib/game/prefs";
import { Mascot } from "./Mascot";
import { Timer } from "./Timer";
import { ClaimEditor, type DraftClaim } from "./ClaimEditor";
import { PeerCheckPanel } from "./PeerCheckPanel";
import { VerdictReveal } from "./VerdictReveal";
import { NotesLoader } from "./NotesLoader";

export type FlowMode = "solo" | "demo";
type Step = "setup" | "write" | "check" | "judging" | "verdict";

const TIMERS = [
  { label: "90 s", secs: 90 },
  { label: "3 min", secs: 180 },
  { label: "5 min", secs: 300 },
  { label: "10 min", secs: 600 },
];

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
  const { prefs } = usePrefs();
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

  const friend = pack && mode === "demo" ? friendSubmission(pack) : null;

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
    claims: claims.filter((c) => c.text.trim()).map((c, i) => ({ id: `P1_S${i + 1}`, text: c.text.trim(), isBluff: bluffLab && c.key === bluffKey, ...(c.sketch ? { sketch: c.sketch } : {}) })),
  });

  const enough = claims.filter((c) => c.text.trim()).length >= 3;
  const bluffOk = !bluffLab || (!!bluffKey && claims.some((c) => c.key === bluffKey));
  const canLock = enough && bluffOk;

  const lockIn = async () => {
    if (!canLock) return;
    if (mode === "demo" && friend) { setStep("check"); return; }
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
  if (step === "setup") {
    return (
      <section className="mx-auto max-w-3xl" aria-labelledby="setup-h">
        <Mascot mood="idle" say={mode === "demo" ? "Pick a study sheet. You’ll play against a classmate I’ve prepared." : "Add your notes. I’ll hide them while you write."} />
        <h1 id="setup-h" className="mt-6 text-3xl font-bold">{mode === "demo" ? "Play against a classmate" : "Solo blurt"}</h1>
        {mode === "demo" ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {DEMO_PACKS.map((p) => (
              <button key={p.id} type="button" onClick={() => { choosePack(p.id); startIndexing(p.notes, p); setStep("write"); }}
                className="rounded-lg border-2 border-ink bg-white p-4 text-left shadow-[3px_3px_0_var(--color-ink)] hover:-translate-y-0.5">
                <p className="text-sm text-ink-soft">{p.subject}</p>
                <p className="mt-1 text-lg font-bold">{p.title}</p>
                <p className="mt-2 text-sm">vs. {p.friend.name}</p>
              </button>
            ))}
          </div>
        ) : (
          <div className="mt-4">
            <NotesLoader topic={topic} setTopic={setTopic} notes={notes} setNotes={(n) => { setNotes(n); }} onPack={choosePack} />
            {error && <p role="alert" className="mt-3 rounded-md border-l-4 border-pen bg-pen-wash p-3">{error}</p>}
            <button type="button" onClick={lockNotes} className="mt-5 rounded-md bg-ink px-6 py-3 text-lg font-bold text-white">Lock my notes and start</button>
          </div>
        )}
        <button type="button" onClick={onExit} className="mt-6 text-sm underline">Back to home</button>
      </section>
    );
  }

  if (step === "write") {
    const conceptCount = sourceMap?.concepts.length;
    return (
      <section className="mx-auto max-w-3xl" aria-labelledby="write-h">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full border px-3 py-1 text-sm font-bold ${sourceMap ? "border-tick text-tick" : mapError ? "border-pen text-pen" : "border-ink-soft text-ink-soft"}`} role="status">
            {sourceMap ? `🔒 Notes locked and indexed (${conceptCount} concepts hidden)` : mapError ? `Couldn’t index notes: ${mapError}` : "🔒 Notes locked. Indexing…"}
          </span>
          {mapError && <button type="button" onClick={() => startIndexing(notes, pack)} className="text-sm font-bold underline">Try again</button>}
        </div>
        <h1 id="write-h" className="mt-4 text-3xl font-bold">{topic || "Your topic"}</h1>
        <p className="text-ink-soft">Write everything you remember. Facts, steps, causes, examples. No peeking.</p>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {!prefs.untimed && TIMERS.map((t) => (
            <button key={t.secs} type="button" aria-pressed={timer === t.secs} onClick={() => setTimer(t.secs)}
              className={`rounded-full border px-3 py-1 text-sm ${timer === t.secs ? "border-ink bg-ink text-white" : "border-rule bg-white"}`}>{t.label}</button>
          ))}
          {mode === "solo" && (
            <label className="ml-auto flex items-center gap-2 text-sm">
              <input type="checkbox" checked={bluffLab} onChange={(e) => { setBluffLab(e.target.checked); setBluffKey(null); }} className="size-4 accent-bluff" />
              Bluff Lab
            </label>
          )}
        </div>
        <div className="mt-3"><Timer key={timer} seconds={timer} untimed={prefs.untimed} running onExpire={() => setTimeUp(true)} /></div>
        {timeUp && <p className="mt-2 text-sm font-bold text-pen" role="status">Time’s up! Finish your sentence, tag your bluff and lock in.</p>}

        {bluffLab && (
          <div className="mt-4 rounded-lg border-2 border-bluff bg-bluff-wash p-3">
            <p className="font-bold text-bluff">🎭 Bluff Lab is on</p>
            <p className="text-sm">Include one plausible lie that sounds completely real, then tag it as your bluff. {mode === "demo" ? `${friend?.name} will try to spot it.` : "I’ll check whether it really is false."}</p>
          </div>
        )}

        <div className="mt-4">
          <ClaimEditor claims={claims} setClaims={(c) => { setClaims(c); setUsedSample(false); }} bluffKey={bluffKey} setBluffKey={setBluffKey} bluffLab={bluffLab} />
        </div>

        {error && <p role="alert" className="mt-4 rounded-md border-l-4 border-pen bg-pen-wash p-3">{error}</p>}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          {pack ? (
            <button type="button" onClick={useSample} className="text-sm font-bold underline underline-offset-4">
              Short on time? Use a sample answer
            </button>
          ) : <span />}
          <div className="text-right">
            <button type="button" onClick={lockIn} disabled={!canLock}
              className="rounded-md bg-pen px-6 py-3 text-lg font-bold text-white disabled:opacity-40">
              Lock in my write-up
            </button>
            {!canLock && (
              <p className="mt-1 text-sm text-ink-soft">
                {!enough ? "Write at least 3 claims." : "Tag exactly one claim as your bluff."}
              </p>
            )}
          </div>
        </div>
      </section>
    );
  }

  if (step === "check" && friend) {
    return (
      <section className="mx-auto max-w-3xl" aria-labelledby="check-h">
        <Mascot mood="thinking" say={<>Your turn to mark {friend.name}. One of these is a deliberate bluff. Can you find it, and any honest mistakes?</>} />
        <h1 id="check-h" className="mt-6 text-3xl font-bold">Swap and check</h1>
        <p className="text-ink-soft">{friend.name} wrote these from memory. Your notes are still hidden.</p>
        <div className="mt-4">
          <PeerCheckPanel partnerName={friend.name} claims={friend.claims} check={check} setCheck={setCheck} bluffLab={bluffLab} />
        </div>
        {error && <p role="alert" className="mt-4 rounded-md border-l-4 border-pen bg-pen-wash p-3">{error}</p>}
        <button type="button" onClick={() => runVerdict(check)} className="mt-6 rounded-md bg-pen px-6 py-3 text-lg font-bold text-white">
          Submit my marking
        </button>
      </section>
    );
  }

  if (step === "judging") {
    return (
      <section className="mx-auto flex max-w-xl flex-col items-center py-16" aria-live="polite">
        <Mascot mood="thinking" size={120} say="Checking every claim against your notes…" />
        <p className="mt-6 text-sm text-ink-soft">Every verdict has to quote your notes, so this takes a few seconds.</p>
      </section>
    );
  }

  if (step === "verdict" && verdict) {
    return <VerdictReveal verdict={verdict} me={0} notes={notes} onPlayAgain={restart} packId={pack?.id} />;
  }
  return null;
}
