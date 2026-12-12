// "Blurt just these": a short game on a few concepts, started from a results screen. The notes and
// the trimmed concept list travel to the home page in sessionStorage (this tab only).
import type { SourceMap } from "./types";

const KEY = "bp-focus";

export interface Focus { topic: string; notes: string; sourceMap: SourceMap }

export function startFocus(topic: string, notes: string, map: SourceMap, ids: string[]) {
  const focus: Focus = { topic: `${topic}: ${ids.length} idea${ids.length === 1 ? "" : "s"}`, notes, sourceMap: { ...map, concepts: map.concepts.filter((c) => ids.includes(c.id)).map(({ owner: _o, ...c }) => c) } };
  try { sessionStorage.setItem(KEY, JSON.stringify(focus)); } catch {}
  window.location.href = "/?focus=1";
}

export function takeFocus(): Focus | null {
  try {
    const f = JSON.parse(sessionStorage.getItem(KEY) || "null");
    sessionStorage.removeItem(KEY);
    return f && f.notes && f.sourceMap?.concepts?.length ? f : null;
  } catch {
    return null;
  }
}

/** Adds lines to the note used in the game (or a new note). Returns the note id. */
export async function addToNotes(noteId: string | null | undefined, title: string, lines: string[]): Promise<{ id: string; created: boolean }> {
  const r = await fetch("/api/notes/append", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ noteId: noteId ?? null, title, text: lines.join("\n") }),
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error ?? "Couldn't add them.");
  return d;
}
