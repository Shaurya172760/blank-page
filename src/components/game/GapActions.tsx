"use client";

import Link from "next/link";
import { useState } from "react";
import { addToNotes, startFocus } from "@/lib/game/focus";
import type { Concept, SourceMap } from "@/lib/game/types";
import { Spinner } from "@/components/site/Loading";

/** "Blurt just these" and, optionally, "Add to my notes" for a list of concepts. */
export function GapActions({ map, notes, ids, topic, noteId, addLabel }: {
  map: SourceMap;
  notes: string;
  ids: string[];
  topic: string;
  noteId?: string | null;
  /** Shown when the concepts can be added to the player's notes. */
  addLabel?: string;
}) {
  const [added, setAdded] = useState<{ id: string; created: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!ids.length) return null;
  const concepts = ids.map((id) => map.concepts.find((c) => c.id === id)).filter((c): c is Concept => !!c);

  const add = async () => {
    setBusy(true); setError(null);
    try { setAdded(await addToNotes(noteId, `${topic}: ideas to add`, concepts.map((c) => c.exactQuote))); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <button type="button" onClick={() => startFocus(topic, notes, map, ids)} className="btn btn-sm">
        Blurt just {ids.length === 1 ? "this one" : `these ${ids.length}`}
      </button>
      {addLabel && !added && <button type="button" onClick={add} disabled={busy} className="btn btn-sm">{busy ? <><Spinner /> Adding…</> : addLabel}</button>}
      {added && (
        <p className="text-sm" role="status">
          {added.created ? "Saved as a new note." : "Added to the end of your notes."}{" "}
          <Link href={`/notes/${added.id}`} className="font-semibold underline">Open it</Link> and put them in your own words.
        </p>
      )}
      {error && <p role="alert" className="w-full text-sm text-pen">{error}</p>}
    </div>
  );
}
