"use client";

import { createContext, useContext, useEffect, useState } from "react";

export interface Prefs {
  untimed: boolean;
  dyslexic: boolean;
  highContrast: boolean;
  /** null follows the device's light or dark setting. */
  theme: "light" | "dark" | null;
}

const DEFAULT: Prefs = { untimed: false, dyslexic: false, highContrast: false, theme: null };

const systemDark = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches;
export const isDark = (p: Prefs) => (p.theme ? p.theme === "dark" : !!systemDark());
const KEY = "bp-prefs";

const Ctx = createContext<{ prefs: Prefs; set: (p: Partial<Prefs>) => void; dark: boolean }>({ prefs: DEFAULT, set: () => {}, dark: false });

export function PrefsProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT);
  // Whether the page is dark right now. Starts false to match the server render, then follows
  // the saved choice or the device setting.
  const [dark, setDark] = useState(false);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      // The untimed switch was removed from the header, so an old saved "untimed" is ignored.
      if (saved) setPrefs({ ...DEFAULT, ...JSON.parse(saved), untimed: false });
    } catch {}
  }, []);
  useEffect(() => {
    const el = document.documentElement;
    el.classList.toggle("dyslexic", prefs.dyslexic);
    el.classList.toggle("high-contrast", prefs.highContrast);
    const mode = (d: boolean) => { if (d) el.dataset.mode = "dark"; else delete el.dataset.mode; };
    mode(isDark(prefs));
    setDark(isDark(prefs));
    if (prefs.theme) return;
    // Following the device: switch when its setting changes.
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    const on = () => { mode(mq.matches); setDark(mq.matches); };
    mq?.addEventListener("change", on);
    return () => mq?.removeEventListener("change", on);
  }, [prefs]);
  const set = (p: Partial<Prefs>) =>
    setPrefs((cur) => {
      const next = { ...cur, ...p };
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  return <Ctx.Provider value={{ prefs, set, dark }}>{children}</Ctx.Provider>;
}

export const usePrefs = () => useContext(Ctx);
