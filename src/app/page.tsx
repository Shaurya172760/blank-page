"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { GameFlow, type FlowMode } from "@/components/game/GameFlow";
import { DEMO_PACKS } from "@/lib/game/demo-packs";
import { BAKED } from "@/lib/game/demo-baked";
import { blocksText, keyText } from "@/lib/notes/text";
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
    const noteId = params.get("note");
    if (noteId) {
      fetch(`/api/notes/${encodeURIComponent(noteId)}`).then((r) => r.json()).then((d) => {
        if (!d.note) return;
        const key = keyText(blocksText(d.note.blocks), d.note.openFlags ?? []);
        if (key.text.trim().length < 40) return;
        setInitial({ topic: d.note.title || "My notes", notes: key.text });
        setMode("solo");
      }).catch(() => {});
    }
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
      <section className="grid min-h-[calc(100svh-7rem)] content-center items-center gap-12 pt-4 pb-12 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div>
          <h1 className="max-w-[13ch] text-[length:var(--text-display-s)] leading-[1.02]">Write what you remember. Find out what you missed.</h1>
          <p className="mt-5 max-w-[34ch] text-[length:var(--text-lead)]">Recall it, swap with a friend, get marked against your own notes.</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <button type="button" onClick={playDemo} className="btn btn-primary btn-lg">Try it with a classmate</button>
            <button type="button" onClick={playSolo} className="btn btn-lg">Start solo</button>
          </div>
          <p className="mt-3 text-sm text-muted">No sign-up. A session takes about five minutes.</p>
        </div>
        <MarkedPage />
      </section>

      <section aria-labelledby="modes-h" className="pt-8">
        <h2 id="modes-h" className="text-[length:var(--text-2xl)]">Ways to start</h2>
        <ul className="ruled mt-6">
          <ModeRow title="With a ready-made classmate" text="Pick a study sheet. Sam, Mia or Leo has already written theirs, with one bluff hidden in it." action={<button type="button" onClick={playDemo} className="btn">Try it now</button>} />
          <ModeRow title="Solo, with your notes" text="Paste or upload notes, write from memory, get marked and a short study pack." action={<button type="button" onClick={playSolo} className="btn">Start solo</button>} />
          <ModeRow title="From your own notes" text="Write notes here, typed or by hand. Each sentence is checked against trusted sources, then you blurt from them." action={<Link href="/notes" className="btn">Open my notes</Link>} />
          <ModeRow title="With a friend, in a room" text="Share a 4-letter code, write at the same time, then swap and mark each other." action={<Link href="/room" className="btn">Open a room</Link>} />
        </ul>
      </section>

      {sessions.length > 0 && (
        <section aria-labelledby="due-h" className="mt-16">
          <h2 id="due-h" className="text-[length:var(--text-2xl)]">Due for a re-blurt</h2>
          <ul className="ruled mt-6">
            {sessions.map((s) => {
              const due = s.dueAt <= Date.now();
              return (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">{s.topic}</p>
                    <p className="text-sm text-muted">{s.coverage}% recalled last time</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className={`rounded-pill px-3 py-1 text-xs font-semibold ${due ? "bg-ink text-paper" : "ring-1 ring-rule text-muted"}`}>{timeUntil(s.dueAt)}</span>
                    <button type="button" onClick={() => startReblurt(s)} className="btn btn-primary btn-sm">Re-blurt</button>
                    <button type="button" onClick={() => { removeSession(s.id); setSessions(loadSessions()); }} className="text-sm font-semibold text-muted underline hover:text-ink" aria-label={`Remove ${s.topic}`}>Remove</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section aria-labelledby="why-h" className="mt-20 border-t border-ink pt-10">
        <h2 id="why-h" className="text-[length:var(--text-2xl)]">Why it works</h2>
        <div className="mt-8 grid gap-10 md:grid-cols-3">
          <div className="border-t border-rule pt-4">
            <h3 className="text-lg">Writing from memory</h3>
            <p className="mt-2">Practising recall produced more learning than making concept maps in a study published in <i>Science</i> (Karpicke &amp; Blunt, 2011).</p>
          </div>
          <div className="border-t border-rule pt-4">
            <h3 className="text-lg">Marking a friend</h3>
            <p className="mt-2">Peer assessment lifts results across 54 studies (g = 0.31), and giving feedback can teach you more than receiving it.</p>
          </div>
          <div className="border-t border-rule pt-4">
            <h3 className="text-lg">Marks you can trust</h3>
            <p className="mt-2">Every verdict must quote your own notes. Code checks the quote exists; anything unproven is shown as “not in your notes”.</p>
          </div>
        </div>
      </section>
    </div>
  );
}

function ModeRow({ title, text, action }: { title: string; text: string; action: React.ReactNode }) {
  return (
    <li className="grid items-center gap-3 py-5 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto] sm:gap-8">
      <h3 className="text-lg">{title}</h3>
      <p>{text}</p>
      <div>{action}</div>
    </li>
  );
}

/** The home's signature: a page from a real demo session, marked the way a session marks it. */
function MarkedPage() {
  const pack = DEMO_PACKS[0];
  const claims = pack.sample.claims;
  const quote = BAKED[pack.id]?.raw.audits.find((a) => a.claimId === "P1_S7")?.evidenceQuote;
  return (
    <figure>
      <ol aria-label="A marked page from a demo session" className="ruled">
        <li className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3 py-4">
          <span className="line-no pt-1">04</span>
          <div>
            <p className="text-lg text-ink [text-wrap:pretty]">{claims[3]}</p>
            <span className="mt-2 inline-block rounded-pill bg-accent-soft px-3 py-0.5 text-xs font-semibold text-accent-soft-ink">Supported</span>
          </div>
        </li>
        <li className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3 py-4">
          <span className="line-no pt-1">07</span>
          <div>
            <p className="text-lg text-ink line-through decoration-2">{claims[6]}</p>
            <span className="mt-2 inline-block text-xs font-semibold text-ink underline decoration-2 underline-offset-4">Contradicts notes</span>
            {quote && <p className="from-notes mt-3 text-sm">Your notes: “{quote}”</p>}
          </div>
        </li>
        <li className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3 py-4">
          <span className="line-no pt-1">08</span>
          <div>
            <p className="text-lg text-ink">{claims[pack.sample.bluffIndex]}</p>
            <span className="mt-2 inline-block rounded-pill bg-ink px-3 py-0.5 text-xs font-semibold text-paper">The bluff</span>
          </div>
        </li>
      </ol>
      <figcaption className="mt-3 text-sm text-muted">Three lines from a demo session on virtual memory.</figcaption>
    </figure>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Home />
    </Suspense>
  );
}
