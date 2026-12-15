"use client";

import { startFocus, takeFocus } from "@/lib/game/focus";
import { useEffect, useRef, useState } from "react";
import { gameGuard } from "@/lib/game/guard";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GameFlow, type FlowMode } from "@/components/game/GameFlow";
import { blocksText, keyText } from "@/lib/notes/text";
import { loadSessions, removeSession, sessionProgress, timeUntil, type SavedSession } from "@/lib/game/reblurt";
import { Spinner } from "@/components/site/Loading";

function Home() {
  const [mode, setMode] = useState<FlowMode | null>(null);
  const [initial, setInitial] = useState<Parameters<typeof GameFlow>[0]["initial"]>();
  const [sessions, setSessions] = useState<SavedSession[]>([]);
  const [opening, setOpening] = useState(false);
  const router = useRouter();

  useEffect(() => {
    // Read from the address bar after load rather than useSearchParams, so the page itself is in
    // the first HTML the server sends instead of appearing only once the scripts have run.
    const params = new URLSearchParams(window.location.search);
    const all = loadSessions();
    setSessions(all);
    const id = params.get("reblurt");
    const s = id && all.find((x) => x.id === id);
    if (s) startReblurt(s);
    if (params.get("focus")) {
      const f = takeFocus();
      if (f) { setInitial({ topic: f.topic, notes: f.notes, sourceMap: f.sourceMap }); setMode("solo"); }
    }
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
  }, []);

  const startReblurt = (s: SavedSession) => {
    setInitial({ topic: s.topic, notes: s.notes, sourceMap: s.sourceMap, packId: s.packId });
    setMode(s.packId ? "solo" : "solo");
  };

  const openSample = async () => {
    setOpening(true);
    try {
      const r = await fetch("/api/notes", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sample: true }) });
      const d = await r.json();
      if (d.id) { router.push(`/notes/${d.id}`); return; }
    } catch {}
    router.push("/notes");
  };

  // The browser's Back button leaves a game the same way "Back" and "Quit" do (asking first if
  // anything would be lost), instead of leaving the site.
  const leaveGame = () => { setMode(null); setInitial(undefined); setSessions(loadSessions()); window.scrollTo(0, 0); };
  const inGame = useRef(false);
  const [askLeave, setAskLeave] = useState(false);
  const stayRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!mode) { inGame.current = false; return; }
    if (!inGame.current) { window.history.pushState({ ...window.history.state, bpGame: true }, ""); inGame.current = true; window.scrollTo(0, 0); }
    const onPop = () => {
      if (gameGuard.dirty) {
        // Stay on the game page and ask in the page itself (browsers may block pop-up dialogs here).
        window.history.pushState({ ...window.history.state, bpGame: true }, "");
        setAskLeave(true);
        return;
      }
      inGame.current = false;
      leaveGame();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [mode]);
  useEffect(() => { if (askLeave) stayRef.current?.focus(); }, [askLeave]);
  const exitGame = () => {
    setAskLeave(false);
    // Take back the history entry the game added, so Back later goes where the visitor expects.
    if (inGame.current && window.history.state?.bpGame) { inGame.current = false; gameGuard.dirty = false; window.history.back(); }
    leaveGame();
  };

  if (mode) {
    return (
      <>
      {askLeave && (
        <div role="alertdialog" aria-labelledby="leave-h" className="sheet measure mb-6 p-4">
          <p id="leave-h" className="font-semibold text-ink">Leave this blurt? What you&apos;ve written won&apos;t be saved.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" ref={stayRef} onClick={() => setAskLeave(false)} className="btn btn-primary btn-sm">Keep writing</button>
            <button type="button" onClick={exitGame} className="btn btn-sm">Leave</button>
          </div>
        </div>
      )}
      <GameFlow
        key={`${mode}-${initial?.topic ?? ""}`}
        mode={mode}
        initial={initial}
        onExit={exitGame}
      />
      </>
    );
  }

  const playDemo = () => { setInitial(undefined); setMode("demo"); };
  const playSolo = () => { setInitial(undefined); setMode("solo"); };

  return (
    <div>
      <section className="grid gap-x-16 gap-y-10 md:min-h-[calc(100svh-5rem)] md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="self-center pt-4 md:py-12">
          <h1 className="max-w-[13ch] text-[length:var(--text-display-s)] leading-[1.02]">Write your notes. Then prove you know them.</h1>
          <p className="mt-5 max-w-[36ch] text-[length:var(--text-lead)]">Notes that get checked as you write, then blurts that test you on them, alone or with a friend.</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <Link href="/notes" className="btn btn-primary btn-lg">Start writing notes</Link>
            <button type="button" onClick={playDemo} className="btn btn-lg">Try a blurt</button>
          </div>
          <p className="mt-3 text-sm text-muted">No sign-up. Your notes save as you type.</p>
        </div>
        <NotesThenBlurt />
      </section>

      <section aria-labelledby="halves-h" className="section-gap">
        <h2 id="halves-h" className="reveal text-[length:var(--text-2xl)]">Two halves of one habit</h2>
        <div className="mt-8 grid gap-x-16 gap-y-10 md:grid-cols-2">
          <div className="reveal border-t border-ink pt-5">
            <h3 className="text-xl">Notes</h3>
            <p className="mt-2">Type, or write by hand with a pen or finger. Each sentence is checked against your textbook or trusted sites. A mistake gets a hint, not the answer, so you fix it yourself.</p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link href="/notes" className="btn btn-primary">Open my notes</Link>
              <button type="button" onClick={openSample} disabled={opening} className="btn">{opening ? <><Spinner /> Opening…</> : "Try a note with two mistakes"}</button>
            </div>
          </div>
          <div className="reveal border-t border-ink pt-5">
            <h3 className="text-xl">Blurt</h3>
            <p className="mt-2">Close your notes and write everything you remember. You get marked against your own notes, and see what you missed.</p>
            <ul className="ruled mt-4">
              <BlurtRow text="Alone, from notes you paste or upload" action={<button type="button" onClick={playSolo} className="btn btn-sm">Start solo</button>} />
              <BlurtRow text="With a ready-made classmate who hid one bluff" action={<button type="button" onClick={playDemo} className="btn btn-sm">Try it now</button>} />
              <BlurtRow text="With a friend, from my notes, theirs or both" action={<Link href="/room" className="btn btn-sm">Open a room</Link>} />
            </ul>
          </div>
        </div>
      </section>

      {sessions.length > 0 && (
        <section aria-labelledby="due-h" className="section-gap">
          <h2 id="due-h" className="text-[length:var(--text-2xl)]">Your topics</h2>
          <p className="measure mt-2 text-sm text-muted">Each idea comes back on its own schedule: tomorrow if you missed it, then 3, 7, 14 and 30 days as you keep getting it. An idea counts as learned after you've recalled it on different days.</p>
          <ul className="ruled mt-6">
            {[...sessions].sort((a, b) => a.dueAt - b.dueAt).map((s) => {
              const due = s.dueAt <= Date.now();
              const pr = sessionProgress(s);
              const hist = s.history ?? [{ at: s.playedAt, coverage: s.coverage }];
              return (
                <li key={s.id} className="grid gap-4 py-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">{s.topic}</p>
                    <p className="text-sm text-muted">
                      {pr.learned} of {pr.total} ideas learned. {pr.due.length ? `${pr.due.length} due now.` : "Nothing due yet."}
                    </p>
                    {hist.length > 0 && (
                      <div className="mt-3 flex items-end gap-1" role="img"
                        aria-label={`Recall over ${hist.length} game${hist.length === 1 ? "" : "s"}: ${hist.map((h) => `${h.coverage}%`).join(", ")}`}>
                        {hist.map((h, i) => (
                          <span key={i} title={`${new Date(h.at).toLocaleDateString()}: ${h.coverage}%`}
                            className={`w-3 rounded-t-[2px] ${i === hist.length - 1 ? "bg-accent" : "bg-rule-ink"}`}
                            style={{ height: `${Math.max(3, Math.round(h.coverage * 0.4))}px` }} />
                        ))}
                        <span className="ml-2 text-xs text-muted">
                          {hist.length > 1 ? `First game ${hist[0].coverage}%, latest ${hist[hist.length - 1].coverage}%` : `${hist[0].coverage}% recalled`}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-pill px-3 py-1 text-xs font-semibold ${due ? "bg-ink text-paper" : "ring-1 ring-rule text-muted"}`}>{timeUntil(s.dueAt)}</span>
                    <button type="button" onClick={() => startReblurt(s)} className="btn btn-primary btn-sm">Re-blurt</button>
                    {pr.due.length > 0 && pr.due.length < pr.total && (
                      <button type="button" onClick={() => startFocus(s.topic, s.notes, s.sourceMap, pr.due)} className="btn btn-sm">Just the {pr.due.length} due</button>
                    )}
                    <button type="button" onClick={() => { removeSession(s.id); setSessions(loadSessions()); }} className="text-sm font-semibold text-muted underline hover:text-ink" aria-label={`Remove ${s.topic}`}>Remove</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* The page closes on the ink band, straight onto the footer. On a phone its three reasons
          sit in a rail that runs off the edge. */}
      <section aria-labelledby="why-h" className="band-strong flush-bottom section-gap py-16 lg:py-24">
        <h2 id="why-h" className="reveal text-[length:var(--text-2xl)]">Why it works</h2>
        <div className="rail mt-8 md:grid md:grid-cols-3 md:gap-x-16" tabIndex={0} role="region" aria-label="Why it works">
          <div className="reveal rule-top border-t pt-4">
            <h3 className="text-lg">Fixing your own mistakes</h3>
            <p className="mt-2">A hint makes you think again. Being handed the answer doesn&apos;t, so the checker holds the answer back until you ask for it.</p>
          </div>
          <div className="reveal rule-top border-t pt-4">
            <h3 className="text-lg">Writing from memory</h3>
            <p className="mt-2">Practising recall produced more learning than making concept maps in a study published in <i>Science</i> (Karpicke &amp; Blunt, 2011).</p>
          </div>
          <div className="reveal rule-top border-t pt-4">
            <h3 className="text-lg">Checks you can trust</h3>
            <p className="mt-2">A note is flagged only when a source contradicts it, and a mark only stands when it quotes your notes. Code checks every quote exists.</p>
          </div>
        </div>
      </section>
    </div>
  );
}

function BlurtRow({ text, action }: { text: string; action: React.ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-4 py-3">
      <p className="min-w-0">{text}</p>
      <div className="shrink-0">{action}</div>
    </li>
  );
}

/** The home's signature: a note being checked as it's written, then the same student's blurt on the same topic being marked. */
function NotesThenBlurt() {
  return (
    <figure className="hero-sheet grid content-center gap-8 md:-mt-[var(--main-top)]">
      <div>
        <p className="mark-in text-sm font-semibold text-muted" style={{ "--i": 0 } as React.CSSProperties}>1. Your notes, checked as you write</p>
        <ol aria-label="Notes being checked" className="ruled mt-2">
          <Line no="01" i={1}><p className="text-lg text-ink">Cellular respiration releases energy from glucose to make ATP.</p></Line>
          <Line no="02" i={2}>
            <p className="text-lg text-ink"><span className="underline decoration-ink decoration-wavy decoration-2 underline-offset-[5px]">Glycolysis happens in the mitochondria</span> and does not need oxygen.</p>
            <p className="from-notes mt-2 text-sm">Hint: check where in the cell this first stage takes place.</p>
          </Line>
        </ol>
      </div>
      <div>
        <p className="mark-in text-sm font-semibold text-muted" style={{ "--i": 3 } as React.CSSProperties}>2. Your blurt, marked against them</p>
        <ol aria-label="A blurt being marked" className="ruled mt-2">
          <Line no="04" i={4}>
            <p className="text-lg text-ink">The Krebs cycle takes place in the mitochondrial matrix.</p>
            <span className="stamp-in mt-2 inline-block rounded-pill bg-accent-soft px-3 py-0.5 text-xs font-semibold text-accent-soft-ink" style={{ "--i": 4 } as React.CSSProperties}>Supported</span>
          </Line>
          <Line no="07" i={5}>
            <p className="text-lg text-ink line-through decoration-2">ATP synthase is powered by sodium ions flowing back into the matrix.</p>
            <span className="stamp-in mt-2 inline-block text-xs font-semibold text-ink underline decoration-2 underline-offset-4" style={{ "--i": 5 } as React.CSSProperties}>Contradicts notes</span>
            <p className="from-notes mt-2 text-sm">Your notes: “Hydrogen ions flow back through ATP synthase, which makes ATP.”</p>
          </Line>
        </ol>
      </div>
      <figcaption className="sr-only">A note on cellular respiration with one sentence flagged, and a blurt on the same topic marked against it.</figcaption>
    </figure>
  );
}

function Line({ no, i, children }: { no: string; i: number; children: React.ReactNode }) {
  return (
    <li className="mark-in grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3 py-3" style={{ "--i": i } as React.CSSProperties}>
      <span className="line-no pt-1">{no}</span>
      <div>{children}</div>
    </li>
  );
}

export default function Page() {
  return <Home />;
}
