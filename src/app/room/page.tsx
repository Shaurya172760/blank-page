"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { NotesLoader } from "@/components/game/NotesLoader";
import { Mascot } from "@/components/game/Mascot";
import { DEMO_PACKS } from "@/lib/game/demo-packs";
import { saveSeat } from "@/lib/room/seat";

const TIMERS = [{ label: "90 s", secs: 90 }, { label: "3 min", secs: 180 }, { label: "5 min", secs: 300 }, { label: "10 min", secs: 600 }];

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

  const create = async () => {
    setError(null); setBusy("create");
    try {
      const r = await fetch("/api/room", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, topic, notes, timer, bluffLab }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      saveSeat(d.code, d);
      router.push(`/room/${d.code}`);
    } catch (e) { setError((e as Error).message); setBusy(null); }
  };

  const join = async () => {
    setError(null); setBusy("join");
    const c = code.trim().toUpperCase();
    try {
      const r = await fetch(`/api/room/${c}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "join", name }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      saveSeat(c, d);
      router.push(`/room/${c}`);
    } catch (e) { setError((e as Error).message); setBusy(null); }
  };

  return (
    <div className="mx-auto max-w-5xl">
      <Mascot mood="idle" say="One of you adds the notes and gets a code. The other joins with it. Then you both write, swap and mark." />
      <div className="mt-6 max-w-sm">
        <label htmlFor="name" className="block font-bold">Your name</label>
        <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} placeholder="So your friend knows who you are"
          className="mt-1 w-full rounded-md border border-rule bg-white px-3 py-2" />
      </div>
      {error && <p role="alert" className="mt-4 rounded-md border-l-4 border-pen bg-pen-wash p-3">{error}</p>}

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section aria-labelledby="create-h" className="rounded-xl border-2 border-ink bg-white p-5">
          <h1 id="create-h" className="text-2xl font-bold">Start a room</h1>
          <div className="mt-4">
            <NotesLoader topic={topic} setTopic={setTopic} notes={notes} setNotes={setNotes}
              onPack={(id) => { const p = DEMO_PACKS.find((x) => x.id === id)!; setTopic(p.title); setNotes(p.notes); }} />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {TIMERS.map((t) => (
              <button key={t.secs} type="button" aria-pressed={timer === t.secs} onClick={() => setTimer(t.secs)}
                className={`rounded-full border px-3 py-1 text-sm ${timer === t.secs ? "border-ink bg-ink text-white" : "border-rule bg-white"}`}>{t.label}</button>
            ))}
            <label className="ml-auto flex items-center gap-2 text-sm">
              <input type="checkbox" checked={bluffLab} onChange={(e) => setBluffLab(e.target.checked)} className="size-4 accent-bluff" /> Bluff Lab
            </label>
          </div>
          <button type="button" onClick={create} disabled={!!busy} className="mt-5 rounded-md bg-ink px-6 py-3 text-lg font-bold text-white disabled:opacity-50">
            {busy === "create" ? "Reading your notes…" : "Create room"}
          </button>
        </section>

        <section aria-labelledby="join-h" className="h-fit rounded-xl border-2 border-ink bg-white p-5">
          <h2 id="join-h" className="text-2xl font-bold">Join a room</h2>
          <label htmlFor="code" className="mt-4 block font-bold">Room code</label>
          <input id="code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4))}
            placeholder="ABCD" autoComplete="off" className="mt-1 w-40 rounded-md border border-rule bg-white px-3 py-2 text-2xl font-bold tracking-[0.3em]" />
          <button type="button" onClick={join} disabled={!!busy || code.length !== 4} className="mt-4 block rounded-md bg-ink px-6 py-3 text-lg font-bold text-white disabled:opacity-50">
            {busy === "join" ? "Joining…" : "Join"}
          </button>
        </section>
      </div>
    </div>
  );
}
