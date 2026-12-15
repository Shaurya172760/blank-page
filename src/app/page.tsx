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
import { Mascot } from "@/components/game/Mascot";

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
      {/* Hero: content height, the marked page as a card beside the headline, tops aligned. */}
      <section className="grid items-start gap-x-16 gap-y-12 pt-6 md:pt-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="lg:pt-10">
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

      {sessions.length > 0 && (
        <section aria-labelledby="due-h" className="section-gap">
          <h2 id="due-h" className="text-[length:var(--text-2xl)]">Your topics</h2>
          <p className="measure mt-2 text-sm text-muted">Each idea comes back on its own schedule: tomorrow if you missed it, then 3, 7, 14 and 30 days as you keep getting it. An idea counts as learned after you've recalled it on different days.</p>
          <ul className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[...sessions].sort((a, b) => a.dueAt - b.dueAt).map((s) => {
              const due = s.dueAt <= Date.now();
              const pr = sessionProgress(s);
              const hist = s.history ?? [{ at: s.playedAt, coverage: s.coverage }];
              return (
                <li key={s.id} className="tile flex flex-col gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">{s.topic}</p>
                      <p className="text-sm text-muted">
                        {pr.learned} of {pr.total} ideas learned. {pr.due.length ? `${pr.due.length} due now.` : "Nothing due yet."}
                      </p>
                    </div>
                    <span className={`shrink-0 rounded-pill px-3 py-1 text-xs font-semibold ${due ? "bg-ink text-paper" : "ring-1 ring-rule text-muted"}`}>{timeUntil(s.dueAt)}</span>
                  </div>
                  {hist.length > 0 && (
                    <div className="flex items-end gap-1" role="img"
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
                  <div className="mt-auto flex flex-wrap items-center gap-2">
                    <button type="button" onClick={() => startReblurt(s)} className="btn btn-primary btn-sm">Re-blurt</button>
                    {pr.due.length > 0 && pr.due.length < pr.total && (
                      <button type="button" onClick={() => startFocus(s.topic, s.notes, s.sourceMap, pr.due)} className="btn btn-sm">Just the {pr.due.length} due</button>
                    )}
                    <button type="button" onClick={() => { removeSession(s.id); setSessions(loadSessions()); }} className="ml-auto text-sm font-semibold text-muted underline hover:text-ink" aria-label={`Remove ${s.topic}`}>Remove</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* How it works: the four stages as a numbered notice across the columns. */}
      <section aria-labelledby="how-h" className="section-gap">
        <h2 id="how-h" className="text-[length:var(--text-2xl)]">Two halves of one habit</h2>
        <ol className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          <Step n="01" title="Write your notes">Type, or write by hand with a pen or finger. Each sentence is checked against your textbook or trusted sites.</Step>
          <Step n="02" title="Fix them yourself">A mistake gets a hint, not the answer, so you work out what&apos;s wrong. The answer waits until you ask.</Step>
          <Step n="03" title="Blurt from memory">Close your notes and write everything you remember, alone, with a simulated classmate or with a friend.</Step>
          <Step n="04" title="See what you missed">Every line is marked against your own notes, with the quote that proves it, and each gap comes back on its own schedule.</Step>
        </ol>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link href="/notes" className="btn btn-primary">Open my notes</Link>
          <button type="button" onClick={openSample} disabled={opening} className="btn">{opening ? <><Spinner /> Opening…</> : "Try a note with two mistakes"}</button>
        </div>
      </section>

      {/* Three ways to blurt, as cards with their action inside, next to what it does. */}
      <section aria-labelledby="ways-h" className="section-gap">
        <h2 id="ways-h" className="text-[length:var(--text-2xl)]">Three ways to blurt</h2>
        <ul className="mt-8 grid gap-4 md:grid-cols-3">
          <Way title="Alone" text="From notes you paste or upload, or one of your notes here." action={<button type="button" onClick={playSolo} className="btn btn-sm">Start solo</button>}
            peek={<><span className="line-no">01</span><span className="min-w-0 flex-1 truncate text-ink">Glycolysis splits glucose…</span><span className="chip chip-peek" aria-pressed="false">Not sure</span></>} />
          <Way title="With a simulated classmate" text="A ready-made classmate writes the same topic and hides one bluff for you to find." action={<button type="button" onClick={playDemo} className="btn btn-sm">Try it now</button>}
            peek={<><span className="chip chip-peek" aria-checked="false">True</span><span className="chip chip-peek" aria-checked="false">Error</span><span className="chip chip-peek" aria-checked="true">The bluff</span></>} />
          <Way title="With a friend" text="Share a code, write separately, then swap and mark each other, from my notes, theirs or both." action={<Link href="/room" className="btn btn-sm">Open a room</Link>}
            peek={<><span className="num font-display text-lg font-bold tracking-[0.12em] text-ink">KQXMTA</span><span className="rounded-pill bg-paper-3 px-2.5 py-0.5 text-xs">Asha: locked in</span></>} />
        </ul>
      </section>

      <section aria-labelledby="why-h" className="section-gap">
        <h2 id="why-h" className="text-[length:var(--text-2xl)]">Why it works</h2>
        <div className="rail mt-8 md:grid md:grid-cols-3 md:gap-x-10" tabIndex={0} role="region" aria-label="Why it works">
          <div className="border-t border-rule pt-4">
            <h3 className="text-lg">Fixing your own mistakes</h3>
            <p className="mt-2">A hint makes you think again. Being handed the answer doesn&apos;t, so the checker holds the answer back until you ask for it.</p>
          </div>
          <div className="border-t border-rule pt-4">
            <h3 className="text-lg">Writing from memory</h3>
            <p className="mt-2">Practising recall produced more learning than making concept maps in a study published in <i>Science</i> (Karpicke &amp; Blunt, 2011).</p>
          </div>
          <div className="border-t border-rule pt-4">
            <h3 className="text-lg">Checks you can trust</h3>
            <p className="mt-2">A note is flagged only when a source contradicts it, and a mark only stands when it quotes your notes. Code checks every quote exists.</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="end-h" className="tile section-gap flex flex-wrap items-center justify-between gap-x-16 gap-y-5 p-8 lg:p-10">
        <div>
          <h2 id="end-h" className="text-[length:var(--text-2xl)]">Got a test coming up?</h2>
          <p className="mt-2 text-ink-2">Write the notes once. Then blurt until nothing&apos;s missing.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/notes" className="btn btn-primary btn-lg">Start writing notes</Link>
          <button type="button" onClick={playDemo} className="btn btn-lg">Try a blurt</button>
        </div>
      </section>
    </div>
  );
}

function Step({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <li className="grid grid-cols-[3rem_minmax(0,1fr)] gap-x-3 border-t border-ink pt-4 sm:block">
      <span className="num row-span-2 block font-display text-[length:var(--text-2xl)] font-bold leading-none tracking-[-0.03em] text-ink sm:text-[length:var(--text-3xl)]" aria-hidden>{n}</span>
      <h3 className="text-lg sm:mt-4">{title}</h3>
      <p className="mt-2">{children}</p>
    </li>
  );
}

/** One way to play, with a small piece of the real screen it leads to (decorative, hidden from screen readers). */
function Way({ title, text, action, peek }: { title: string; text: string; action: React.ReactNode; peek: React.ReactNode }) {
  return (
    <li className="tile flex flex-col gap-3">
      <div aria-hidden className="flex min-h-11 items-center gap-2 border-b border-rule pb-3 text-sm">{peek}</div>
      <h3 className="text-lg">{title}</h3>
      <p className="text-ink-2">{text}</p>
      <div className="mt-auto pt-2">{action}</div>
    </li>
  );
}

/** The home's signature: a note being checked as it's written, then the same student's blurt on the same topic being marked. */
function NotesThenBlurt() {
  return (
    <figure className="demo-card relative grid gap-5">
      <div className="absolute -top-9 right-5 sm:right-8" aria-hidden><Mascot mood="idle" size={60} /></div>
      <div>
        <p className="mark-in text-sm font-semibold text-muted" style={{ "--i": 0 } as React.CSSProperties}>1. Your notes, checked as you write</p>
        <ol aria-label="Notes being checked" className="ruled mt-2">
          <Line no="01" i={1}><p className="text-lg text-ink lg:text-[length:var(--text-md)]">Cellular respiration releases energy from glucose to make ATP.</p></Line>
          <Line no="02" i={2}>
            <p className="text-lg text-ink lg:text-[length:var(--text-md)]"><span className="underline decoration-ink decoration-wavy decoration-2 underline-offset-[5px]">Glycolysis happens in the mitochondria</span> and does not need oxygen.</p>
            <p className="from-notes mt-2 text-sm">Hint: check where in the cell this first stage takes place.</p>
          </Line>
        </ol>
      </div>
      <div>
        <p className="mark-in text-sm font-semibold text-muted" style={{ "--i": 3 } as React.CSSProperties}>2. Your blurt, marked against them</p>
        <ol aria-label="A blurt being marked" className="ruled mt-2">
          <Line no="04" i={4}>
            <p className="text-lg text-ink lg:text-[length:var(--text-md)]">The Krebs cycle takes place in the mitochondrial matrix.</p>
            <span className="stamp-in mt-2 inline-block rounded-pill bg-accent-soft px-3 py-0.5 text-xs font-semibold text-accent-soft-ink" style={{ "--i": 4 } as React.CSSProperties}>Supported</span>
          </Line>
          <Line no="07" i={5}>
            <p className="text-lg text-ink line-through decoration-2 lg:text-[length:var(--text-md)]">ATP synthase is powered by sodium ions flowing back into the matrix.</p>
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
    <li className="mark-in grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3 py-2.5" style={{ "--i": i } as React.CSSProperties}>
      <span className="line-no pt-1">{no}</span>
      <div>{children}</div>
    </li>
  );
}

export default function Page() {
  return <Home />;
}
