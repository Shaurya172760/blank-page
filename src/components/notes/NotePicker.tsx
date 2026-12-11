"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { NoteSummary } from "@/lib/notes/model";

/** Lets a player pick one of their notes, or a friend's shared note, for a game. */
export function NotePicker({ value, onChange, label }: { value: string; onChange: (id: string) => void; label: string }) {
  const [notes, setNotes] = useState<NoteSummary[] | null>(null);

  useEffect(() => {
    fetch("/api/notes").then((r) => r.json()).then((d) => {
      const all: NoteSummary[] = [...(d.mine ?? []), ...(d.shared ?? [])].filter((n) => n.words >= 15);
      setNotes(all);
      if (!value && all[0]) onChange(all[0].id);
    }).catch(() => setNotes([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!notes) return <p className="text-sm text-muted">Loading your notes…</p>;
  if (!notes.length) {
    return <p className="text-sm">You don't have notes long enough to play with yet. <Link href="/notes" className="font-semibold underline">Write some notes</Link>, then come back.</p>;
  }
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-ink">{label}</legend>
      <ul className="ruled mt-2 max-h-72 overflow-y-auto">
        {notes.map((n) => (
          <li key={n.id}>
            <label className="flex cursor-pointer items-baseline gap-3 py-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus">
              <input type="radio" name={label} checked={value === n.id} onChange={() => onChange(n.id)} className="size-4 accent-ink" />
              <span className="min-w-0">
                <span className="font-semibold text-ink">{n.title}</span>
                <span className="ml-2 text-sm text-muted">{n.mine ? `${n.words} words` : `from ${n.ownerName}`}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
