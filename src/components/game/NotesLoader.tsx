"use client";

import { useState } from "react";
import { MAX_NOTES_CHARS } from "@/lib/limits";
import { DEMO_PACKS } from "@/lib/game/demo-packs";

/** Paste notes, drop/upload a PDF, Word or text file (read on the device), or pick a demo pack. */
export function NotesLoader({ topic, setTopic, notes, setNotes, onPack }: {
  topic: string; setTopic: (t: string) => void;
  notes: string; setNotes: (n: string) => void;
  onPack?: (packId: string) => void;
}) {
  const [reading, setReading] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const onFile = async (f?: File) => {
    if (!f) return;
    setError(null); setNote(null); setReading(true);
    try {
      const { extractNotes, MAX_UPLOAD_BYTES } = await import("@/lib/extract");
      if (f.size > MAX_UPLOAD_BYTES) throw new Error("That file is over 10 MB. Upload just the chapters you're revising.");
      const r = await extractNotes(await f.arrayBuffer(), f.name, f.type);
      setNotes(r.text);
      if (!topic) setTopic(f.name.replace(/\.[^.]+$/, ""));
      setNote(`Loaded ${f.name}${r.pages ? ` (${r.pages} ${r.pages === 1 ? "page" : "pages"})` : ""}. Check the text looks right.`);
    } catch (e) {
      setError((e as Error).message || "Couldn't read that file. Try another format, or paste the text.");
    } finally {
      setReading(false);
    }
  };

  return (
    <div className="space-y-4">
      {onPack && (
        <div>
          <p className="font-bold">Use a ready-made study sheet</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {DEMO_PACKS.map((p) => (
              <button key={p.id} type="button" onClick={() => onPack(p.id)} className="rounded-full border border-ink bg-white px-3 py-1 text-sm font-bold">
                {p.title}
              </button>
            ))}
          </div>
        </div>
      )}
      <div>
        <label htmlFor="topic" className="block font-bold">Topic</label>
        <input id="topic" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="For example: The French Revolution"
          className="mt-1 w-full rounded-md border border-rule bg-white px-3 py-2" />
      </div>
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="notes" className="block font-bold">Your notes</label>
          <label className="cursor-pointer text-sm font-bold underline underline-offset-4 focus-within:outline focus-within:outline-2">
            {reading ? "Reading file…" : "Upload PDF, Word or text"}
            <input type="file" className="sr-only" disabled={reading}
              accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
              onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
        </div>
        <textarea id="notes" value={notes} rows={10} disabled={reading}
          onChange={(e) => setNotes(e.target.value)}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); onFile(e.dataTransfer.files?.[0]); }}
          placeholder="Paste your class notes or a textbook section, or drop a PDF, Word or text file here."
          className={`mt-1 w-full rounded-md border bg-white p-3 ${dragging ? "border-2 border-dashed border-ink" : "border-rule"}`} />
        {note && <p className="text-sm text-tick" role="status">{note}</p>}
        {error && <p className="text-sm text-pen" role="alert">{error}</p>}
        {notes.length > MAX_NOTES_CHARS && (
          <p className="text-sm text-half">These notes are longer than about 25 pages, so only the first {MAX_NOTES_CHARS.toLocaleString()} characters will be used.</p>
        )}
        <p className="text-sm text-ink-soft">Files are read on your device and never uploaded. Up to 10 MB and about 25 pages. Notes are only used for this game.</p>
      </div>
    </div>
  );
}
