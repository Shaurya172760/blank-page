"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { GameFlow, type FlowMode } from "@/components/game/GameFlow";
import { Mascot } from "@/components/game/Mascot";
import { loadSessions, removeSession, timeUntil, type SavedSession } from "@/lib/game/reblurt";

function Home() {
  const params = useSearchParams();
  const [mode, setMode] = useState<FlowMode | null>(null);
  const [initial, setInitial] = useState<Parameters<typeof GameFlow>[0]["initial"]>();
  const [sessions, setSessions] = useState<SavedSession[]>([]);

  useEffect(() => {
    const all = loadSessions();
    setSessions(all);
    const id = params.get("reblurt");
    const s = id && all.find((x) => x.id === id);
    if (s) startReblurt(s);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startReblurt = (s: SavedSession) => {
    setInitial({ topic: s.topic, notes: s.notes, sourceMap: s.sourceMap, packId: s.packId });
    setMode(s.packId ? "solo" : "solo");
  };

  if (mode) {
    return (
      <GameFlow
        key={`${mode}-${initial?.topic ?? ""}`}
        mode={mode}
        initial={initial}
        onExit={() => { setMode(null); setInitial(undefined); setSessions(loadSessions()); }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-5xl">
      <section className="grid items-center gap-8 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div>
          <h1 className="text-4xl font-bold leading-tight sm:text-5xl">Write what you remember. Find out what you missed.</h1>
          <p className="mt-4 max-w-xl text-lg text-ink-soft">
            Hide your notes, write everything you can recall, then swap pages with a friend and mark each other, bluffs and all.
            The AI checks both against your own notes and quotes them as proof.
          </p>
        </div>
        <Mascot mood="hyped" size={110} say={<>Hi, I’m Page. Recalling beats rereading, but only if someone checks. That’s my job.</>} />
      </section>

      <section aria-label="Choose how to play" className="mt-10 grid gap-4 md:grid-cols-3">
        <button type="button" onClick={() => { setInitial(undefined); setMode("demo"); }}
          className="rounded-xl border-2 border-ink bg-ink p-5 text-left text-white shadow-[4px_4px_0_var(--color-pen)] hover:-translate-y-0.5">
          <p className="text-sm font-bold opacity-80">Try it now, no sign-up</p>
          <p className="mt-1 text-2xl font-bold">Play vs. a classmate</p>
          <p className="mt-2 opacity-90">A ready-made friend with a hidden bluff. Pick a study sheet and go.</p>
        </button>
        <button type="button" onClick={() => { setInitial(undefined); setMode("solo"); }}
          className="rounded-xl border-2 border-ink bg-white p-5 text-left shadow-[4px_4px_0_var(--color-ink)] hover:-translate-y-0.5">
          <p className="text-sm font-bold text-ink-soft">Your notes, just you</p>
          <p className="mt-1 text-2xl font-bold">Solo blurt</p>
          <p className="mt-2 text-ink-soft">Paste or upload notes, write from memory, get marked and a study pack.</p>
        </button>
        <Link href="/room"
          className="rounded-xl border-2 border-ink bg-white p-5 text-left shadow-[4px_4px_0_var(--color-ink)] hover:-translate-y-0.5">
          <p className="text-sm font-bold text-ink-soft">With a real friend</p>
          <p className="mt-1 text-2xl font-bold">2-player room</p>
          <p className="mt-2 text-ink-soft">Share a 4-letter code, write separately, then swap and mark each other.</p>
        </Link>
      </section>

      {sessions.length > 0 && (
        <section aria-labelledby="due-h" className="mt-10">
          <h2 id="due-h" className="text-xl font-bold">Due for a re-blurt</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {sessions.map((s) => {
              const due = s.dueAt <= Date.now();
              return (
                <li key={s.id} className={`flex items-center justify-between gap-3 rounded-lg border-2 bg-white p-4 ${due ? "border-pen" : "border-rule"}`}>
                  <div>
                    <p className="font-bold">{s.topic}</p>
                    <p className="text-sm text-ink-soft"><span className={`font-bold ${due ? "text-pen" : ""}`}>{timeUntil(s.dueAt)}</span> · last time {s.coverage}% recalled</p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button type="button" onClick={() => startReblurt(s)} className="rounded-md bg-ink px-3 py-1.5 text-sm font-bold text-white">Re-blurt</button>
                    <button type="button" onClick={() => { removeSession(s.id); setSessions(loadSessions()); }} className="text-sm text-ink-soft underline" aria-label={`Remove ${s.topic}`}>Remove</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="mt-12 grid gap-6 border-t border-rule pt-8 text-sm text-ink-soft sm:grid-cols-3">
        <p><b className="text-ink">Why write from memory?</b> Practising recall produced more learning than making concept maps in a study published in <i>Science</i> (Karpicke &amp; Blunt, 2011).</p>
        <p><b className="text-ink">Why mark a friend?</b> Peer assessment lifts results across 54 studies (g = 0.31), and giving feedback can teach you more than receiving it.</p>
        <p><b className="text-ink">Why trust the marks?</b> Every verdict must quote your own notes. Code checks the quote exists; anything unproven is shown as “not in your notes”.</p>
      </section>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Home />
    </Suspense>
  );
}
