"use client";

import { usePrefs } from "@/lib/game/prefs";

const OPTIONS = [
  { key: "dyslexic", label: "Dyslexia font", hint: "OpenDyslexic with wider spacing" },
  { key: "highContrast", label: "High contrast", hint: "Black on white with heavier lines" },
] as const;

export function AccessibilityBar() {
  const { prefs, set, dark } = usePrefs();
  return (
    <div role="group" aria-label="Reading options" className="flex flex-wrap items-center gap-2">
      <button type="button" aria-pressed={dark} title="Light text on a dark page" onClick={() => set({ theme: dark ? "light" : "dark" })} className="chip">
        Dark mode{dark ? <span className="sr-only"> (on)</span> : null}
      </button>
      {OPTIONS.map((o) => (
        <button
          key={o.key}
          type="button"
          aria-pressed={prefs[o.key]}
          title={o.hint}
          onClick={() => set({ [o.key]: !prefs[o.key] })}
          className="chip"
        >
          {o.label}{prefs[o.key] ? <span className="sr-only"> (on)</span> : null}
        </button>
      ))}
    </div>
  );
}
