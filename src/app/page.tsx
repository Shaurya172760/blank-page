"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { GameFlow, type FlowMode } from "@/components/game/GameFlow";
import { Mascot } from "@/components/game/Mascot";
import { DEMO_PACKS } from "@/lib/game/demo-packs";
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

  const playDemo = () => { setInitial(undefined); setMode("demo"); };
  const playSolo = () => { setInitial(undefined); setMode("solo"); };

  return (
    <div className="mx-auto max-w-5xl">
      <section className="grid items-center gap-10 pt-6 pb-10 md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <div>
          <h1 className="max-w-[14ch] text-[length:var(--text-display-s)] leading-[1.04]">Write what you remember. Find out what you missed.</h1>
          <p className="lead mt-5 text-ink-2">Recall it, swap with a friend, get marked against your own notes.</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
            <button type="button" onClick={playDemo} className="btn btn-primary btn-lg">Play vs. a classmate</button>
            <button type="button" onClick={playSolo} className="btn btn-lg">Start solo</button>
          </div>
          <p className="mt-3 text-sm text-muted">No sign-up. A round takes about five minutes.</p>
        </div>
        <ClaimStack />
      </section>

      <section aria-labelledby="modes-h" className="pt-6">
        <h2 id="modes-h" className="text-[length:var(--text-2xl)]">Pick how to play</h2>
        <div className="mt-6 grid gap-6 md:grid-cols-3">
          <button type="button" onClick={playDemo} className="sheet sheet-stock group flex flex-col items-start p-6 text-left transition-[translate] duration-[var(--dur-short)] ease-[var(--ease-snap)] hover:-translate-y-1 active:translate-y-0">
            <span className="rounded-pill bg-accent px-3 py-1 text-sm font-semibold text-accent-ink">Try it now, no sign-up</span>
            <span className="mt-4 font-display text-2xl font-semibold tracking-[-0.02em]">Play vs. a classmate</span>
            <span className="mt-2 text-ink-2">A ready-made friend with a hidden bluff. Pick a study sheet and go.</span>
            <span className="mt-auto pt-5 font-semibold text-accent-2 group-hover:underline">Play now</span>
          </button>
          <button type="button" onClick={playSolo} className="sheet sheet-stock group flex flex-col items-start p-6 text-left transition-[translate] duration-[var(--dur-short)] ease-[var(--ease-snap)] hover:-translate-y-1 active:translate-y-0">
            <span className="text-sm text-muted">Your notes, just you</span>
            <span className="mt-4 font-display text-2xl font-semibold tracking-[-0.02em]">Solo blurt</span>
            <span className="mt-2 text-ink-2">Paste or upload notes, write from memory, get marked and a study pack.</span>
            <span className="mt-auto pt-5 font-semibold text-accent-2 group-hover:underline">Start solo</span>
          </button>
          <Link href="/room" className="sheet sheet-stock group flex flex-col items-start p-6 text-left no-underline transition-[translate] duration-[var(--dur-short)] ease-[var(--ease-snap)] hover:-translate-y-1 active:translate-y-0">
            <span className="text-sm text-muted">With a real friend</span>
            <span className="mt-4 font-display text-2xl font-semibold tracking-[-0.02em]">2-player room</span>
            <span className="mt-2 text-ink-2">Share a 4-letter code, write separately, then swap and mark each other.</span>
            <span className="mt-auto pt-5 font-semibold text-accent-2 group-hover:underline">Open a room</span>
          </Link>
        </div>
      </section>

      {sessions.length > 0 && (
        <section aria-labelledby="due-h" className="mt-16">
          <h2 id="due-h" className="text-[length:var(--text-2xl)]">Due for a re-blurt</h2>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2">
            {sessions.map((s) => {
              const due = s.dueAt <= Date.now();
              return (
                <li key={s.id} className={`sheet flex items-center justify-between gap-3 p-5 ${due ? "outline-2 outline-pen" : ""}`}>
                  <div className="min-w-0">
                    <p className="font-semibold">{s.topic}</p>
                    <p className="text-sm text-muted"><span className={`font-semibold ${due ? "text-pen" : ""}`}>{timeUntil(s.dueAt)}</span>, last time {s.coverage}% recalled</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <button type="button" onClick={() => startReblurt(s)} className="btn btn-primary btn-sm">Re-blurt</button>
                    <button type="button" onClick={() => { removeSession(s.id); setSessions(loadSessions()); }} className="text-sm text-muted underline hover:text-ink" aria-label={`Remove ${s.topic}`}>Remove</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section aria-labelledby="why-h" className="mt-20 rounded-card bg-paper-2 p-8 md:p-10">
        <h2 id="why-h" className="text-[length:var(--text-2xl)]">Why it works</h2>
        <div className="mt-6 grid gap-8 md:grid-cols-3">
          <div>
            <h3 className="text-lg">Writing from memory</h3>
            <p className="mt-2 text-ink-2">Practising recall produced more learning than making concept maps in a study published in <i>Science</i> (Karpicke &amp; Blunt, 2011).</p>
          </div>
          <div>
            <h3 className="text-lg">Marking a friend</h3>
            <p className="mt-2 text-ink-2">Peer assessment lifts results across 54 studies (g = 0.31), and giving feedback can teach you more than receiving it.</p>
          </div>
          <div>
            <h3 className="text-lg">Marks you can trust</h3>
            <p className="mt-2 text-ink-2">Every verdict must quote your own notes. Code checks the quote exists; anything unproven is shown as “not in your notes”.</p>
          </div>
        </div>
      </section>
    </div>
  );
}

/** The home's signature: three real claims from the virtual memory demo, marked the way a round marks them. */
function ClaimStack() {
  const pack = DEMO_PACKS[0];
  const claims = pack.sample.claims;
  const cards = [
    { text: claims[3], label: "Supported", tone: "bg-tick-wash text-tick", tilt: "-rotate-1" },
    { text: claims[6], label: "Contradicts notes", tone: "bg-pen-wash text-pen", tilt: "rotate-[1.5deg] md:translate-x-6" },
    { text: claims[pack.sample.bluffIndex], label: "The bluff", tone: "bg-bluff text-white", tilt: "-rotate-[1deg] md:-translate-x-2" },
  ];
  return (
    <div className="relative">
      <ol aria-label="Three claims from a round, marked" className="space-y-4">
        {cards.map((c, i) => (
          <li key={i} className={`sheet card-in p-5 ${c.tilt}`} style={{ animationDelay: `${i * 90}ms` }}>
            <span className={`inline-block rounded-pill px-3 py-0.5 text-sm font-semibold ${c.tone}`}>{c.label}</span>
            <p className="mt-2 text-lg leading-snug">{c.text}</p>
          </li>
        ))}
      </ol>
      <div className="mt-6">
        <Mascot mood="hyped" size={72} say={<>Hi, I’m Page. Recalling beats rereading, but only if someone checks. That’s my job.</>} />
      </div>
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
