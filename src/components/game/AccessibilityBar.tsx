"use client";

import { usePrefs } from "@/lib/game/prefs";

const OPTIONS = [
  { key: "dyslexic", label: "Dyslexia font", hint: "OpenDyslexic with wider spacing" },
  { key: "highContrast", label: "High contrast", hint: "Black on white with heavier lines" },
] as const;

/** Dark mode, dyslexia font and high contrast as toggle chips. The header places them: in the bar
 * on a laptop, inside the menu on a phone or tablet. */
export function ReadingOptions() {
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
