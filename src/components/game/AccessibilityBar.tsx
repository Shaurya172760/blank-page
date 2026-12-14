"use client";

import { useState } from "react";
import { usePrefs } from "@/lib/game/prefs";

const OPTIONS = [
  { key: "dyslexic", label: "Dyslexia font", hint: "OpenDyslexic with wider spacing" },
  { key: "highContrast", label: "High contrast", hint: "Black on white with heavier lines" },
] as const;

function Chips() {
  const { prefs, set, dark } = usePrefs();
  return (
    <>
      <button type="button" aria-pressed={dark} title="Light text on a dark page" onClick={() => set({ theme: dark ? "light" : "dark" })} className="chip">
        Dark mode{dark ? <span className="sr-only"> (on)</span> : null}
      </button>
      {OPTIONS.map((o) => (
        <button key={o.key} type="button" aria-pressed={prefs[o.key]} title={o.hint} onClick={() => set({ [o.key]: !prefs[o.key] })} className="chip">
          {o.label}{prefs[o.key] ? <span className="sr-only"> (on)</span> : null}
        </button>
      ))}
    </>
  );
}

/**
 * Dark mode, dyslexia font and high contrast. On a wide screen they sit in the header; on a phone
 * they fold behind one "Reading options" button so the header stays one or two lines tall.
 */
export function AccessibilityBar() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div role="group" aria-label="Reading options" className="hidden flex-wrap items-center gap-2 sm:flex">
        <Chips />
      </div>
      <div className="sm:hidden">
        <button type="button" aria-expanded={open} aria-controls="reading-options" onClick={() => setOpen(!open)} className="chip">Reading options</button>
        {open && (
          <div id="reading-options" role="group" aria-label="Reading options" className="mt-2 flex flex-wrap gap-2">
            <Chips />
          </div>
        )}
      </div>
    </>
  );
}
