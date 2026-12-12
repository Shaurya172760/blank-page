"use client";

import { useState } from "react";

/**
 * A way out of a game at any point. When the player has written something, it asks once, in the
 * page (not a browser pop-up), before throwing the work away.
 */
export function QuitButton({ label = "Quit", confirm, dirty, onQuit }: {
  label?: string;
  /** What quitting loses, shown when asking. */
  confirm: string;
  dirty: boolean;
  onQuit: () => void;
}) {
  const [asking, setAsking] = useState(false);
  if (asking) {
    return (
      <div role="alertdialog" aria-label={label} className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-ink">{confirm}</span>
        <button type="button" onClick={onQuit} className="btn btn-sm">{label}</button>
        <button type="button" autoFocus onClick={() => setAsking(false)} className="btn btn-primary btn-sm">Keep going</button>
      </div>
    );
  }
  return (
    <button type="button" onClick={() => (dirty ? setAsking(true) : onQuit())} className="text-sm font-semibold text-muted underline underline-offset-4 hover:text-ink">
      {label}
    </button>
  );
}
