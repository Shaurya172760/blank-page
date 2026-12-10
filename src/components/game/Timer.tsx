"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Countdown bar that pulses in the last 15 seconds; a calm stopwatch in untimed mode.
 * With `startedAt` (a server timestamp) every player counts down from the same moment:
 * `clockOffset` is server time minus this device's time, so a wrong device clock doesn't matter.
 */
export function Timer({ seconds, untimed, running, onExpire, startedAt, clockOffset = 0, label = "Time left" }: {
  seconds: number; untimed: boolean; running: boolean; onExpire?: () => void;
  startedAt?: number | null; clockOffset?: number; label?: string;
}) {
  const [elapsed, setElapsed] = useState(0);
  const shared = typeof startedAt === "number";
  useEffect(() => {
    if (!running) return;
    if (shared) {
      const tick = () => setElapsed(Math.max(0, Math.floor((Date.now() + clockOffset - (startedAt as number)) / 1000)));
      tick();
      const t = setInterval(tick, 250);
      return () => clearInterval(t);
    }
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [running, shared, startedAt, clockOffset]);
  const left = Math.max(0, seconds - elapsed);
  const fired = useRef(false);
  const expire = useRef(onExpire);
  expire.current = onExpire;
  useEffect(() => {
    if (!untimed && seconds > 0 && left === 0 && !fired.current) {
      fired.current = true;
      expire.current?.();
    }
  }, [left, untimed, seconds]);

  const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  if (untimed || seconds === 0) {
    return (
      <div className="flex items-center justify-between text-sm text-ink-soft" aria-label="Stopwatch">
        <span>Untimed. Take as long as you need.</span>
        <span className="tabular-nums">{fmt(elapsed)}</span>
      </div>
    );
  }
  const pct = (left / seconds) * 100;
  const urgent = left <= 15;
  return (
    <div>
      <div className="flex items-center justify-between text-sm">
        <span className="text-ink-soft">{label}</span>
        <span className={`tabular-nums text-lg font-bold ${urgent ? "text-pen" : ""}`} aria-live={left <= 15 && left % 5 === 0 ? "polite" : "off"}>
          {left === 0 ? "Time’s up" : fmt(left)}
        </span>
      </div>
      <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-rule" role="progressbar" aria-valuemin={0} aria-valuemax={seconds} aria-valuenow={left} aria-label="Time remaining">
        <div className={`h-full rounded-full transition-[width] duration-1000 ease-linear ${urgent ? "bg-pen pulse-bar" : "bg-ink"}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
