"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { NotesLoader } from "@/components/game/NotesLoader";
import { Mascot } from "@/components/game/Mascot";
import { DEMO_PACKS } from "@/lib/game/demo-packs";
import { saveSeat } from "@/lib/room/seat";
import { NotePicker } from "@/components/notes/NotePicker";
import { CourseHint } from "@/components/notes/CourseHint";
import { CODE_LENGTH } from "@/lib/room/code";
import { TIMERS } from "@/components/game/Timer";
import { Spinner } from "@/components/site/Loading";
import { Split } from "@/components/site/Split";
import { Masthead } from "@/components/site/Masthead";

type Whose = "host" | "guest" | "both";


export default function RoomLobby() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [topic, setTopic] = useState("");
  const [notes, setNotes] = useState("");
  const [timer, setTimer] = useState(180);
  const [bluffLab, setBluffLab] = useState(true);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"create" | "join" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [whose, setWhose] = useState<Whose>("host");
  const [fromNote, setFromNote] = useState(false);
  const [noteId, setNoteId] = useState("");
  const [peek, setPeek] = useState<{ whose: Whose; host: string; topic: string; hostBoard?: string | null } | null>(null);
  const [joinNoteId, setJoinNoteId] = useState("");
  const [joinBoard, setJoinBoard] = useState<string | null>(null);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("note");
    if (id) { setFromNote(true); setNoteId(id); }
  }, []);

  // Before joining, find out whether this room needs the joiner's notes.
  useEffect(() => {
    setPeek(null);
    if (code.length !== CODE_LENGTH) return;
    fetch(`/api/room/${code}?peek=1`).then((r) => (r.ok ? r.json() : null)).then((d) => d && setPeek(d)).catch(() => {});
  }, [code]);

  const create = async () => {
    setError(null); setBusy("create");
    try {
      const r = await fetch("/api/room", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, topic, notes, timer, bluffLab, whose, noteId: whose !== "guest" && fromNote ? noteId : undefined }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      saveSeat(d.code, { ...d, noteId: whose !== "guest" && fromNote ? noteId : undefined });
      router.push(`/room/${d.code}`);
    } catch (e) { setError((e as Error).message); setBusy(null); }
  };

  const join = async () => {
    setError(null); setBusy("join");
    const c = code.trim().toUpperCase();
    try {
      const r = await fetch(`/api/room/${c}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "join", name, noteId: peek && peek.whose !== "host" ? joinNoteId : undefined }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      saveSeat(c, { ...d, noteId: peek && peek.whose !== "host" ? joinNoteId : undefined });
      router.push(`/room/${c}`);
    } catch (e) { setError((e as Error).message); setBusy(null); }
  };

  const joinButton = (extra: string) => (
    <button type="button" onClick={join} disabled={!!busy || code.length !== CODE_LENGTH || (!!peek && peek.whose !== "host" && !joinNoteId)} className={`btn btn-primary ${extra}`}>
      {busy === "join" ? <><Spinner /> {peek && peek.whose === "both" ? "Merging your notes…" : "Joining…"}</> : "Join"}
    </button>
  );

  const joinSection = (
    <section aria-labelledby="join-h" className="sheet p-6">
      <h2 id="join-h" className="text-2xl font-semibold">Join a room</h2>
      <label htmlFor="code" className="mt-4 block font-semibold">Room code</label>
      {/* The code and the Join button sit on one line at the same height; when the host asks for
          the guest's notes, the note picker comes first and Join moves under it. */}
      <div className="mt-1 flex items-stretch gap-2">
        <input id="code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, CODE_LENGTH))}
          placeholder="ABCDEF" autoComplete="off" className="field min-h-0! h-11 w-full max-w-[12ch] py-0 text-xl font-semibold tracking-[0.12em]" />
        {!(peek && peek.whose !== "host") && joinButton("h-11 min-h-0!")}
      </div>
      {peek && peek.whose !== "host" && (
        <div className="mt-4">
          <p className="mb-2 text-sm">{peek.host} wants {peek.whose === "both" ? "both of your notes, merged" : "your notes"} as the answer key.</p>
          <NotePicker label="Pick your notes" value={joinNoteId} onChange={(id, b) => { setJoinNoteId(id); setJoinBoard(b); }} />
          <CourseHint whose={peek.whose} host={peek.host} hostBoard={peek.hostBoard ?? null} myBoard={joinBoard} />
        </div>
      )}
      {peek && peek.whose === "host" && <CourseHint whose="host" host={peek.host} hostBoard={peek.hostBoard ?? null} myBoard={null} />}
      {peek && peek.whose !== "host" && joinButton("mt-5")}
    </section>
  );

  return (
    <>
    <Masthead className="grid items-end gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div>
        <h1 className="text-[length:var(--text-display-s)] leading-none">Play with a friend</h1>
        <div className="mt-5"><Mascot mood="idle" say="One of you adds the notes and gets a code. The other joins with it. Then you both write, swap and mark." /></div>
      </div>
      <div>
        <label htmlFor="name" className="block font-semibold">Your name</label>
        <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} placeholder="A first name or nickname"
          aria-describedby="name-hint" className="field mt-1" />
        <p id="name-hint" className="mt-1 text-sm text-muted">Only the other player sees it. Email addresses, links and phone numbers are taken out, and rooms are deleted after 12 hours.</p>
      </div>
    </Masthead>
    {error && <p role="alert" className="mb-6 rounded-input border-l-4 border-pen bg-pen-wash p-3">{error}</p>}
    <Split
      rail={joinSection}
      railOnPhone="before"
      stickyRail={false}
    >
      <section aria-labelledby="create-h" className="sheet p-6">
        <h2 id="create-h" className="text-2xl font-semibold">Start a room</h2>
        <div role="group" aria-label="Whose notes" className="mt-4">
          <p className="text-sm font-semibold text-ink">Mark both of you against</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {([["host", "My notes"], ["guest", "My friend's notes"], ["both", "Both, merged"]] as const).map(([w, label]) => (
              <button key={w} type="button" aria-pressed={whose === w} onClick={() => { setWhose(w); if (w === "both") setFromNote(true); }} className="chip">{label}</button>
            ))}
          </div>
          {whose === "both" && <p className="mt-2 text-sm text-muted">Your friend picks one of their notes when they join. Where your notes disagree, the trusted sources decide; anything still unsettled isn't marked. If you're on different courses (say CBSE and IB), each of you is marked only on your own notes.</p>}
        </div>
        {whose === "guest" ? (
          <p className="mt-4">Your friend picks one of their notes when they join. Both of you write from memory, then you're both marked against their notes.</p>
        ) : (
          <div className="mt-4">
            {whose === "host" && (
              <div className="mb-3 flex flex-wrap gap-2">
                <button type="button" aria-pressed={fromNote} onClick={() => setFromNote(true)} className="chip">One of my notes</button>
                <button type="button" aria-pressed={!fromNote} onClick={() => setFromNote(false)} className="chip">Paste, upload or a study sheet</button>
              </div>
            )}
            {fromNote
              ? <NotePicker label="Your notes for this game" value={noteId} onChange={setNoteId} />
              : <NotesLoader topic={topic} setTopic={setTopic} notes={notes} setNotes={setNotes}
                  onPack={(id) => { const p = DEMO_PACKS.find((x) => x.id === id)!; setTopic(p.title); setNotes(p.notes); }} />}
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {TIMERS.map((t) => (
            <button key={t.secs} type="button" aria-pressed={timer === t.secs} onClick={() => setTimer(t.secs)}
              className="chip">{t.label}</button>
          ))}
          <label className="ml-auto flex items-center gap-2 text-sm">
            <input type="checkbox" checked={bluffLab} onChange={(e) => setBluffLab(e.target.checked)} className="size-4 accent-bluff" /> Bluffing
          </label>
        </div>
        <button type="button" onClick={create} disabled={!!busy || (whose !== "guest" && fromNote && !noteId)} className="btn btn-primary btn-lg mt-5">
          {busy === "create" ? <><Spinner /> Reading your notes…</> : "Create room"}
        </button>
      </section>
    </Split>
    </>
  );
}
