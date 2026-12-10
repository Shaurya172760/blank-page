"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { PeerCheck } from "@/lib/game/types";
import type { RoomView } from "@/lib/room/room";
import { loadSeat, saveSeat, type Seat } from "@/lib/room/seat";
import { usePrefs } from "@/lib/game/prefs";
import { Mascot } from "@/components/game/Mascot";
import { Timer } from "@/components/game/Timer";
import { ClaimEditor, type DraftClaim } from "@/components/game/ClaimEditor";
import { PeerCheckPanel } from "@/components/game/PeerCheckPanel";
import { VerdictReveal } from "@/components/game/VerdictReveal";

export default function RoomGame({ params }: { params: Promise<{ code: string }> }) {
  const { code: raw } = use(params);
  const code = raw.toUpperCase();
  const { prefs } = usePrefs();
  const [seat, setSeat] = useState<Seat | null>(null);
  const [checkedSeat, setCheckedSeat] = useState(false);
  const [view, setView] = useState<RoomView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");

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
    if (!seat || view?.phase === "verdict") return;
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

  const join = async () => {
    setBusy(true); setError(null);
    try {
      const r = await fetch(`/api/room/${code}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "join", name }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      saveSeat(code, d); setSeat({ player: d.player, token: d.token });
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  if (!checkedSeat) return null;

  // ---------------------------------------------------------------- not in this room yet: join
  if (!seat) {
    return (
      <section className="mx-auto max-w-md">
        <Mascot mood="idle" say={<>You’ve been invited to room <b>{code}</b>.</>} />
        <label htmlFor="name" className="mt-6 block font-bold">Your name</label>
        <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} className="mt-1 w-full rounded-md border border-rule bg-white px-3 py-2" />
        {error && <p role="alert" className="mt-3 rounded-md border-l-4 border-pen bg-pen-wash p-3">{error}</p>}
        <button type="button" onClick={join} disabled={busy} className="mt-4 rounded-md bg-ink px-6 py-3 text-lg font-bold text-white disabled:opacity-50">{busy ? "Joining…" : "Join the game"}</button>
      </section>
    );
  }

  if (!view) {
    return (
      <section className="mx-auto max-w-md py-10">
        <Mascot mood="thinking" say={error ?? "Opening the room…"} />
        {error && <Link href="/room" className="mt-4 inline-block font-bold underline">Back to rooms</Link>}
      </section>
    );
  }

  const me = view.me - 1;
  const partner = view.players[1 - me];
  const you = view.players[me];
  const written = claims.filter((c) => c.text.trim());
  const hasBluff = claims.some((c) => c.key === bluffKey);
  const canLock = written.length >= 3 && (!view.bluffLab || hasBluff);
  const lockIn = () => act({ action: "submit", claims: written.map((c) => ({ text: c.text, isBluff: c.key === bluffKey, sketch: c.sketch })) });
  const shareUrl = typeof window !== "undefined" ? `${window.location.origin}/room/${code}` : "";
  const status = (
    <div className="mb-6 flex flex-wrap items-center gap-3 text-sm">
      <span className="rounded-full border-2 border-ink bg-white px-3 py-1 font-bold tracking-widest">Room {code}</span>
      {view.players.map((p, i) => (
        <span key={i} className="rounded-full border border-rule bg-white px-3 py-1">
          {i === me ? `${p.name} (you)` : p.name}: {!p.joined ? "not here yet" : p.checked ? "marked ✓" : p.submitted ? "locked in ✓" : "writing…"}
        </span>
      ))}
      <span className="rounded-full border border-tick px-3 py-1 text-tick">🔒 {view.conceptCount} concepts hidden</span>
    </div>
  );

  if (view.phase === "verdict" && view.verdict) {
    return <VerdictReveal verdict={view.verdict} me={me} notes={view.notes ?? ""} onPlayAgain={() => (window.location.href = "/room")} />;
  }

  return (
    <section className="mx-auto max-w-3xl">
      {status}
      {error && <p role="alert" className="mb-4 rounded-md border-l-4 border-pen bg-pen-wash p-3">{error}</p>}

      {view.phase === "waiting" && (
        <div>
          <Mascot mood="idle" say="Send this code to your friend. The game starts as soon as they join." />
          <p className="mt-6 text-6xl font-bold tracking-[0.4em]">{code}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={async () => { await navigator.clipboard.writeText(shareUrl); setCopied(true); }}
              className="rounded-md border border-ink px-4 py-2 font-bold">{copied ? "Link copied ✓" : "Copy invite link"}</button>
            <a href={`https://wa.me/?text=${encodeURIComponent(`Join my Blank Page game: ${shareUrl}`)}`} target="_blank" rel="noreferrer" className="rounded-md border border-ink px-4 py-2 font-bold">Share on WhatsApp</a>
          </div>
        </div>
      )}

      {view.phase === "writing" && !you.submitted && (
        <div>
          <h1 className="text-3xl font-bold">{view.topic}</h1>
          <p className="text-ink-soft">Write everything you remember. {partner.name} is writing too, separately.</p>
          <div className="mt-3">
            <Timer seconds={view.timer} untimed={prefs.untimed} running startedAt={view.startedAt} clockOffset={clockOffset}
              label="Time left for both of you" onExpire={() => (canLock ? lockIn() : setTimeUp(true))} />
            {timeUp && (
              <p role="alert" className="mt-2 rounded-md border border-pen bg-pen-wash p-2 text-sm">
                Time’s up. Lock in what you have{view.bluffLab && !hasBluff ? " (tag one claim as your bluff first)" : ""}.
              </p>
            )}
          </div>
          {view.bluffLab && (
            <div className="mt-4 rounded-lg border-2 border-bluff bg-bluff-wash p-3">
              <p className="font-bold text-bluff">🎭 Bluff Lab is on</p>
              <p className="text-sm">Include one plausible lie and tag it. {partner.name} will try to spot it.</p>
            </div>
          )}
          <div className="mt-4"><ClaimEditor claims={claims} setClaims={setClaims} bluffKey={bluffKey} setBluffKey={setBluffKey} bluffLab={view.bluffLab} disabled={busy} /></div>
          <div className="mt-5 text-right">
            <button type="button" disabled={busy || !canLock}
              onClick={lockIn}
              className="rounded-md bg-pen px-6 py-3 text-lg font-bold text-white disabled:opacity-40">Lock in my write-up</button>
            <p className="mt-1 text-sm text-ink-soft">At least 3 claims{view.bluffLab ? ", with exactly one tagged as your bluff" : ""}.</p>
          </div>
        </div>
      )}

      {view.phase === "writing" && you.submitted && (
        <div>
          <Mascot mood="thinking" say={<>Locked in. Waiting for {partner.name} to finish writing…</>} />
          {view.timer > 0 && (
            <div className="mt-4">
              <Timer seconds={view.timer} untimed={false} running startedAt={view.startedAt} clockOffset={clockOffset} label={`${partner.name}’s time left`} />
            </div>
          )}
        </div>
      )}

      {view.phase === "checking" && view.partnerClaims && (
        <div>
          <Mascot mood="thinking" say={<>Swap time! Mark {partner.name}’s claims.{view.bluffLab ? " One of them is a deliberate bluff." : ""}</>} />
          <h1 className="mt-6 text-3xl font-bold">Swap and check</h1>
          <div className="mt-4"><PeerCheckPanel partnerName={partner.name} claims={view.partnerClaims} check={check} setCheck={setCheck} bluffLab={view.bluffLab} disabled={busy} /></div>
          <button type="button" disabled={busy} onClick={() => act({ action: "check", check })} className="mt-6 rounded-md bg-pen px-6 py-3 text-lg font-bold text-white disabled:opacity-50">
            {busy ? "Submitting…" : "Submit my marking"}
          </button>
        </div>
      )}

      {view.phase === "waiting-check" && <Mascot mood="thinking" say={<>Marking sent. Waiting for {partner.name} to finish marking you…</>} />}

      {view.phase === "judging" && (
        <div className="flex flex-col items-center py-10"><Mascot mood="thinking" size={120} say="Both markings are in. Checking every claim against your notes…" /></div>
      )}

      {view.phase === "error" && (
        <div>
          <Mascot mood="shocked" say={<>The marking hit a snag: {view.error}</>} />
          <button type="button" onClick={() => act({ action: "retry" })} disabled={busy} className="mt-4 rounded-md bg-ink px-5 py-2.5 font-bold text-white">Try marking again</button>
        </div>
      )}
    </section>
  );
}
