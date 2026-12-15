"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { PeerCheck } from "@/lib/game/types";
import type { RoomView } from "@/lib/room/room";
import { clearSeat, loadSeat, saveSeat, type Seat } from "@/lib/room/seat";
import { QuitButton } from "@/components/game/QuitButton";
import { Mascot } from "@/components/game/Mascot";
import { Timer } from "@/components/game/Timer";
import { ClaimEditor, type DraftClaim } from "@/components/game/ClaimEditor";
import { checkProblem, PeerCheckPanel } from "@/components/game/PeerCheckPanel";
import { VerdictReveal } from "@/components/game/VerdictReveal";
import { NotePicker } from "@/components/notes/NotePicker";
import { CourseHint } from "@/components/notes/CourseHint";
import { NotesCompare } from "@/components/notes/NotesCompare";
import { MARKING_STEPS, RoomSkeleton, WaitingPanel, WorkingPanel } from "@/components/site/Loading";
import { Spinner } from "@/components/site/Loading";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { Split } from "@/components/site/Split";
import { FeedbackPoints } from "@/components/game/FeedbackPoints";
import { Masthead } from "@/components/site/Masthead";

export default function RoomGame({ params }: { params: Promise<{ code: string }> }) {
  const { code: raw } = use(params);
  const code = raw.toUpperCase();
  const [seat, setSeat] = useState<Seat | null>(null);
  const [checkedSeat, setCheckedSeat] = useState(false);
  const [view, setView] = useState<RoomView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [peek, setPeek] = useState<{ whose: "host" | "guest" | "both"; host: string; topic?: string; hostBoard?: string | null } | null>(null);
  const [joinNoteId, setJoinNoteId] = useState("");
  const [joinBoard, setJoinBoard] = useState<string | null>(null);
  useEffect(() => {
    fetch(`/api/room/${code}?peek=1`).then((r) => (r.ok ? r.json() : null)).then((d) => d && setPeek(d)).catch(() => {});
  }, [code]);

  const [claims, setClaims] = useState<DraftClaim[]>([]);
  const [bluffKey, setBluffKey] = useState<string | null>(null);
  const [check, setCheck] = useState<PeerCheck>({ marks: {}, reasons: {}, missingNotes: "" });
  const [copied, setCopied] = useState(false);
  const [clockOffset, setClockOffset] = useState(0);
  const [timeUp, setTimeUp] = useState(false);
  const failures = useRef(0);

  useEffect(() => { setSeat(loadSeat(code)); setCheckedSeat(true); }, [code]);

  const refresh = useCallback(async () => {
    if (!seat) return;
    try {
      const r = await fetch(`/api/room/${code}?player=${seat.player}`, { headers: { "x-room-token": seat.token }, cache: "no-store" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setView(d); failures.current = 0; setError(null);
      if (typeof d.serverNow === "number") setClockOffset(d.serverNow - Date.now());
    } catch (e) {
      if (++failures.current >= 3) setError((e as Error).message);
    }
  }, [code, seat]);

  // Poll every 2 seconds until the verdict is in.
  useEffect(() => {
    if (!seat || view?.phase === "verdict" || view?.phase === "left") return;
    refresh();
    const t = setInterval(refresh, 2000);
    return () => clearInterval(t);
  }, [seat, refresh, view?.phase]);

  const act = async (body: object) => {
    if (!seat) return;
    setBusy(true); setError(null);
    try {
      const r = await fetch(`/api/room/${code}`, {
        method: "POST", headers: { "content-type": "application/json", "x-room-token": seat.token },
        body: JSON.stringify({ ...body, player: seat.player, token: seat.token }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setView(d);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  const leave = async () => {
    await act({ action: "leave" });
    clearSeat(code);
    window.location.href = "/room";
  };

  const join = async () => {
    setBusy(true); setError(null);
    try {
      const r = await fetch(`/api/room/${code}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "join", name, noteId: peek && peek.whose !== "host" ? joinNoteId : undefined }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      const noteId = peek && peek.whose !== "host" ? joinNoteId : undefined;
      saveSeat(code, { ...d, noteId }); setSeat({ player: d.player, token: d.token, noteId });
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  if (!checkedSeat) return <RoomSkeleton code={code} />;

  // ---------------------------------------------------------------- not in this room yet: join
  if (!seat) {
    return (
      <>
      <Masthead>
        <Breadcrumbs trail={[{ label: "Play with a friend", href: "/room" }, { label: `Room ${code}` }]} />
        <h1 className="mt-3 text-[length:var(--text-display-s)] leading-none">You’re invited to room {code}</h1>
      </Masthead>
      <Split
        rail={<div className="grid gap-5">
          <Mascot mood="idle" say={peek ? <>{peek.host} set up this game{peek.topic ? <> on <b>{peek.topic}</b></> : null}.</> : <>Join, and the game starts straight away.</>} />
          <div>
            <h2 className="text-sm font-semibold text-ink">What happens next</h2>
            <ol className="ruled mt-2">
              {["You both write what you remember, separately.", "You swap and give each other feedback on every line.", "Every line is marked against the notes, and you see who recalled what."].map((t, n) => (
                <li key={t} className="grid grid-cols-[2rem_minmax(0,1fr)] py-2.5 text-sm text-ink-2"><span className="line-no">{String(n + 1).padStart(2, "0")}</span>{t}</li>
              ))}
            </ol>
          </div>
        </div>}
        railOnPhone="after"
        stickyRail={false}
      >
      <div className="max-w-md">
        <label htmlFor="name" className="block font-semibold">Your name</label>
        <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} placeholder="A first name or nickname" aria-describedby="name-hint" className="field mt-1" />
        <p id="name-hint" className="mt-1 text-sm text-muted">Only the other player sees it. Email addresses, links and phone numbers are taken out.</p>
        {peek && peek.whose !== "host" && (
          <div className="mt-5">
            <p className="mb-2 text-sm">{peek.host} wants {peek.whose === "both" ? "both of your notes, merged" : "your notes"} as the answer key.</p>
            <NotePicker label="Pick your notes" value={joinNoteId} onChange={(id, b) => { setJoinNoteId(id); setJoinBoard(b); }} />
              <CourseHint whose={peek.whose} host={peek.host} hostBoard={peek.hostBoard ?? null} myBoard={joinBoard} />
          </div>
        )}
        {peek && peek.whose === "host" && <CourseHint whose="host" host={peek.host} hostBoard={peek.hostBoard ?? null} myBoard={null} />}
        {error && <p role="alert" className="mt-3 rounded-input border-l-4 border-pen bg-pen-wash p-3">{error}</p>}
        <button type="button" onClick={join} disabled={busy || (!!peek && peek.whose !== "host" && !joinNoteId)} className="btn btn-primary btn-lg mt-5">{busy ? <><Spinner /> {peek?.whose === "both" ? "Merging your notes…" : "Joining…"}</> : "Join the game"}</button>
      </div>
      </Split>
      </>
    );
  }

  if (!view) {
    return (
      <>
        <RoomSkeleton code={code} error={error} />
        {error && <div className="mt-4"><Link href="/room" className="btn no-underline">Back to rooms</Link></div>}
      </>
    );
  }

  const me = view.me - 1;
  const partner = view.players[1 - me];
  const you = view.players[me];
  const written = claims.filter((c) => c.text.trim());
  const hasBluff = claims.some((c) => c.key === bluffKey);
  const canLock = written.length >= 3 && (!view.bluffLab || hasBluff);
  const lockIn = () => act({ action: "submit", claims: written.map((c) => ({ text: c.text, isBluff: c.key === bluffKey, unsure: !!c.unsure, sketch: c.sketch })) });
  const shareUrl = typeof window !== "undefined" ? `${window.location.origin}/room/${code}` : "";
  const status = (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="rounded-pill bg-ink px-3 py-1 font-semibold text-paper">Room {code}</span>
      {view.players.map((p, i) => (
        <span key={i} className="rounded-pill bg-paper-2 px-3 py-1">
          {i === me ? `${p.name} (you)` : p.name}: {!p.joined ? "not here yet" : p.checked ? "marked" : p.submitted ? "locked in" : "writing…"}
        </span>
      ))}
      <span className="rounded-pill bg-tick-wash px-3 py-1 text-tick">{view.conceptCount} concepts hidden</span>
    </div>
  );

  if (view.phase === "verdict" && view.verdict) {
    return (
      <>
        <VerdictReveal verdict={view.verdict} me={me} notes={view.notes ?? ""} myNoteId={seat?.noteId ?? null} onPlayAgain={() => (window.location.href = "/room")} />
        {view.compare && <NotesCompare verdict={view.verdict} compare={view.compare} me={me} notes={view.notes ?? ""} myNoteId={seat?.noteId ?? null} />}
      </>
    );
  }

  if (view.phase === "left") {
    const gone = view.players.find((p, i) => p.left && i !== me) ?? view.players.find((p) => p.left);
    return (
      <section className="measure">
        <Mascot mood="idle" say={<>{gone?.name ?? "Your friend"} left the room, so this game has ended. Nothing was marked.</>} />
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/room" onClick={() => clearSeat(code)} className="btn btn-primary no-underline">Start a new room</Link>
          <Link href="/" onClick={() => clearSeat(code)} className="btn no-underline">Back to home</Link>
        </div>
      </section>
    );
  }

  const leaveButton = (
    <QuitButton label="Leave room" dirty onQuit={leave}
      confirm={view.phase === "waiting" ? "Leave? The room closes, so your friend won't be able to join." : `Leave? ${partner.name} will be told the game has ended, and nothing is marked.`} />
  );

  if (view.phase === "judging") {
    return (
      <WorkingPanel title="Both sets of feedback are in. Checking every line against the notes" typical="It usually takes 10 to 30 seconds."
        facts={[`Both blurts and both sets of feedback`, view.whose === "both" ? "Both sets of notes, merged" : `${view.whose === "host" ? view.players[0].name : view.players[1].name}’s notes`]}
        steps={MARKING_STEPS}>
        <div className="grid gap-4">{status}<div>{leaveButton}</div></div>
      </WorkingPanel>
    );
  }

  const writingNow = view.phase === "writing" && !you.submitted;
  const checkingNow = view.phase === "checking" && !!view.partnerClaims;
  const head = writingNow ? (
    <>
      <h1 className="text-[length:var(--text-3xl)]">{view.topic}</h1>
      <p className="mt-2 text-ink-soft">Write everything you remember. {partner.name} is writing too, separately.</p>
    </>
  ) : checkingNow ? (
    <>
      <h1 className="text-[length:var(--text-3xl)]">Swap and give feedback</h1>
      <p className="mt-2 text-ink-soft">{partner.name} wrote these from memory. Your notes are still hidden.</p>
    </>
  ) : view.phase === "waiting" ? (
    <h1 className="text-[length:var(--text-3xl)]">Your room is open</h1>
  ) : undefined;

  return (
    <section aria-label={`Room ${code}`}>
      <Split
        head={head}
        rail={<div className="grid gap-5">
          {status}
          {writingNow && (
            <div>
              <Timer seconds={view.timer} running startedAt={view.startedAt} clockOffset={clockOffset}
                label="Time left for both of you" onExpire={() => (canLock ? lockIn() : setTimeUp(true))} />
              {timeUp && (
                <p role="alert" className="mt-2 rounded-input border border-pen bg-pen-wash p-2 text-sm">
                  Time’s up. Lock in what you have{view.bluffLab && !hasBluff ? " (tag one claim as your bluff first)" : ""}.
                </p>
              )}
            </div>
          )}
          {writingNow && view.bluffLab && (
            <div className="border-l-2 border-ink pl-4">
              <p className="font-semibold text-ink">Bluffing is on</p>
              <p className="text-sm">Include one plausible lie and tag it. {partner.name} will try to spot it.</p>
            </div>
          )}
          {checkingNow && <Mascot mood="thinking" say={<>Give {partner.name} feedback on each line.{view.bluffLab ? " One of them is a deliberate bluff." : ""}</>} />}
          {checkingNow && <FeedbackPoints bluffLab={view.bluffLab} />}
          <div>{leaveButton}</div>
        </div>}
      >
        {error && <p role="alert" className="mb-4 rounded-input border-l-4 border-pen bg-pen-wash p-3">{error}</p>}

        {view.phase === "waiting" && (
          <div>
            <Mascot mood="idle" say="Send this code to your friend. The game starts as soon as they join." />
            <p className="num mt-6 font-display text-[length:var(--text-display-s)] font-bold leading-none tracking-[0.12em] text-ink">{code}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" onClick={async () => { await navigator.clipboard.writeText(shareUrl); setCopied(true); }}
                className="btn btn-primary">{copied ? "Link copied" : "Copy invite link"}</button>
              <a href={`https://wa.me/?text=${encodeURIComponent(`Join my Blank Page game: ${shareUrl}`)}`} target="_blank" rel="noreferrer" className="btn no-underline">Share on WhatsApp</a>
            </div>
          </div>
        )}

        {writingNow && (
          <div>
            <ClaimEditor claims={claims} setClaims={setClaims} bluffKey={bluffKey} setBluffKey={setBluffKey} bluffLab={view.bluffLab} disabled={busy} />
            <div className="mt-6 text-right">
              <button type="button" disabled={busy || !canLock}
                onClick={lockIn}
                className="btn btn-primary btn-lg">Lock in my write-up</button>
              <p className="mt-1 text-sm text-ink-soft">At least 3 claims{view.bluffLab ? ", with exactly one tagged as your bluff" : ""}.</p>
            </div>
          </div>
        )}

        {view.phase === "writing" && you.submitted && (
          <div>
            <WaitingPanel say={<>Locked in. Waiting for {partner.name} to finish writing.</>}>
              {view.timer > 0 && (
                <Timer seconds={view.timer} running startedAt={view.startedAt} clockOffset={clockOffset} label={`${partner.name}’s time left`} />
              )}
            </WaitingPanel>
          </div>
        )}

        {checkingNow && view.partnerClaims && (
          <div>
            <PeerCheckPanel partnerName={partner.name} claims={view.partnerClaims} check={check} setCheck={setCheck} bluffLab={view.bluffLab} disabled={busy} />
            {checkProblem(check) && <p className="mt-6 text-sm" role="status">{checkProblem(check)}</p>}
            <button type="button" disabled={busy || !!checkProblem(check)} onClick={() => act({ action: "check", check })} className="btn btn-primary btn-lg mt-6 disabled:opacity-50">
              {busy ? <><Spinner /> Sending…</> : "Send my feedback"}
            </button>
          </div>
        )}

        {view.phase === "waiting-check" && <WaitingPanel say={<>Feedback sent. Waiting for {partner.name} to finish theirs.</>} />}

        {view.phase === "error" && (
          <div>
            <Mascot mood="shocked" say={<>The marking hit a snag: {view.error}</>} />
            <button type="button" onClick={() => act({ action: "retry" })} disabled={busy} className="btn btn-primary mt-4">Try marking again</button>
          </div>
        )}
      </Split>
    </section>
  );
}
