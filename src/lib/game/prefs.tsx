"use client";

import { createContext, useContext, useEffect, useState } from "react";

export interface Prefs {
  untimed: boolean;
  dyslexic: boolean;
  highContrast: boolean;
}

const DEFAULT: Prefs = { untimed: false, dyslexic: false, highContrast: false };
const KEY = "bp-prefs";

const Ctx = createContext<{ prefs: Prefs; set: (p: Partial<Prefs>) => void }>({ prefs: DEFAULT, set: () => {} });

export function PrefsProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT);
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
  }, [prefs]);
  const set = (p: Partial<Prefs>) =>
    setPrefs((cur) => {
      const next = { ...cur, ...p };
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  return <Ctx.Provider value={{ prefs, set }}>{children}</Ctx.Provider>;
}

export const usePrefs = () => useContext(Ctx);
