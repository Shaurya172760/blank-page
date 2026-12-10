"use client";

import { usePrefs } from "@/lib/game/prefs";

const OPTIONS = [
  { key: "untimed", label: "Untimed", hint: "Replace the countdown with a calm stopwatch" },
  { key: "dyslexic", label: "Dyslexia font", hint: "OpenDyslexic with wider spacing" },
  { key: "highContrast", label: "High contrast", hint: "Black on white with heavier lines" },
] as const;

export function AccessibilityBar() {
  const { prefs, set } = usePrefs();
  return (
    <div role="group" aria-label="Accessibility options" className="flex flex-wrap items-center gap-2 text-sm">
      {OPTIONS.map((o) => (
        <button
          key={o.key}
          type="button"
          aria-pressed={prefs[o.key]}
          title={o.hint}
          onClick={() => set({ [o.key]: !prefs[o.key] })}
          className={`rounded-full border px-3 py-1 ${prefs[o.key] ? "border-ink bg-ink text-white" : "border-rule bg-white text-ink"}`}
        >
          {prefs[o.key] ? "✓ " : ""}{o.label}
        </button>
      ))}
    </div>
  );
}
