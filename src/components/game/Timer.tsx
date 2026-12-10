"use client";

import { useEffect, useState } from "react";

/** Countdown bar that pulses in the last 15 seconds; a calm stopwatch in untimed mode. */
export function Timer({ seconds, untimed, running, onExpire }: {
  seconds: number; untimed: boolean; running: boolean; onExpire?: () => void;
}) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [running]);
  const left = Math.max(0, seconds - elapsed);
  useEffect(() => {
    if (!untimed && seconds > 0 && left === 0) onExpire?.();
  }, [left, untimed, seconds, onExpire]);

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
        <span className="text-ink-soft">Time left</span>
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
