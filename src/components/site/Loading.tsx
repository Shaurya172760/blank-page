"use client";

import { useEffect, useState } from "react";
import { Breadcrumbs } from "./Breadcrumbs";
import { Split } from "./Split";
import { Masthead } from "./Masthead";
import { Mascot } from "@/components/game/Mascot";

// Loading states in the app's own material: ruled notebook lines and the ink of the page.
// Hallmark: a skeleton in the shape of what is coming wherever that shape is known; a spinner only
// beside a button's label; motion is opacity or transform only, and stops for reduced motion.

/** One placeholder bar. `w` is its width as a share of the line, so rows don't look stamped. */
export function Bar({ w = 100, h = "md", className = "" }: { w?: number; h?: "sm" | "md" | "lg" | "xl"; className?: string }) {
  return <span aria-hidden className={`sk sk-${h} ${className}`} style={{ width: `${w}%` }} />;
}

const WIDTHS = [88, 72, 94, 61, 80, 67, 90, 55];

/** Placeholder ruled lines, numbered in the margin like the blurt editor. */
export function RuledSkeleton({ rows = 5, numbered = false, meta = false }: { rows?: number; numbered?: boolean; meta?: boolean }) {
  return (
    <ul aria-hidden className="ruled">
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className={`grid items-center gap-4 py-4 ${numbered ? "grid-cols-[2rem_minmax(0,1fr)]" : meta ? "sm:grid-cols-[minmax(0,1fr)_10rem]" : ""}`}>
          {numbered && <span className="line-no">{String(i + 1).padStart(2, "0")}</span>}
          <Bar w={WIDTHS[i % WIDTHS.length]} />
          {meta && <Bar w={70} h="sm" className="hidden sm:block" />}
        </li>
      ))}
    </ul>
  );
}

/** The words a screen reader hears while a region loads; the skeleton itself is silent. */
export function LoadingLabel({ children }: { children: React.ReactNode }) {
  return <p role="status" className="sr-only">{children}</p>;
}

/** A small spinner to sit beside a busy button's label. It appears only after a moment, so quick actions don't flicker. */
export function Spinner() {
  return <span aria-hidden className="spinner" />;
}

/** What the marking does, shown while it runs. */
export const MARKING_STEPS = ["Each line is matched to the sentence of the notes that proves it right or wrong.", "Every idea in the notes is checked: written, partly written, or left out.", "Code checks every quote is really in the notes, then works out the score."];

/** Seconds since `since`, ticking once a second. */
function useElapsed(since: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return Math.max(0, Math.round((now - since) / 1000));
}

/**
 * A long AI wait, shown honestly: what is being checked (real counts), how the marking works, an
 * indeterminate bar (it never pretends to know how far along it is), and how long it has taken.
 */
export function WorkingPanel({ title, facts, steps, typical, children }: {
  title: string;
  facts?: string[];
  steps?: string[];
  typical?: string;
  children?: React.ReactNode;
}) {
  const [since] = useState(() => Date.now());
  const secs = useElapsed(since);
  return (
    <section aria-labelledby="working-h">
      <Split
        head={<>
          <Mascot mood="thinking" size={96} />
          <h1 id="working-h" className="mt-6 text-[length:var(--text-2xl)]" aria-live="polite">{title}</h1>
          <div className="progress-track measure mt-5" role="progressbar" aria-label={title} aria-busy="true"><span className="progress-run" /></div>
          <p className="mt-2 text-sm text-muted" aria-hidden>
            {secs < 3 ? "Starting…" : `${secs} seconds so far.`}{typical && secs >= 3 ? ` ${typical}` : ""}
          </p>
        </>}
        rail={steps && steps.length > 0 ? (
          <div>
            <h2 className="text-sm font-semibold text-ink">How it&apos;s marked</h2>
            <ol className="ruled mt-2">
              {steps.map((s, i) => (
                <li key={s} className="grid grid-cols-[2rem_minmax(0,1fr)] py-3 text-sm text-ink-2">
                  <span className="line-no">{String(i + 1).padStart(2, "0")}</span>{s}
                </li>
              ))}
            </ol>
          </div>
        ) : null}
        railOnPhone="after"
      >
        {facts && facts.length > 0 && (
          <div>
            <h2 className="text-sm font-semibold text-ink">Being checked</h2>
            <ul className="mt-2 grid gap-1 text-ink-2">
              {facts.map((f) => <li key={f}>{f}</li>)}
            </ul>
          </div>
        )}
        {children && <div className="mt-8">{children}</div>}
      </Split>
    </section>
  );
}

/** Waiting on another person: no bar (nothing is processing), just who and what happens next. */
export function WaitingPanel({ say, note, children }: { say: React.ReactNode; note?: string; children?: React.ReactNode }) {
  return (
    <div>
      <Mascot mood="thinking" say={say} />
      <p className="mt-4 text-sm text-muted">{note ?? "This page moves on by itself when they're done."}</p>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

// ---------- page skeletons, each in the shape of the page that is coming ----------

/** My notes: the heading is known, the list isn't yet. */
export function NotesHomeSkeleton() {
  return (
    <div>
      <Masthead>
        <h1 className="text-[length:var(--text-display-s)] leading-none">My notes</h1>
        <div className="mt-4 grid max-w-[46ch] gap-2"><Bar w={100} /><Bar w={78} /></div>
      </Masthead>
      <LoadingLabel>Loading your notes…</LoadingLabel>
      <Bar w={22} h="lg" />
      <div className="mt-4"><RuledSkeleton rows={4} meta /></div>
    </div>
  );
}

/** A note: title, course, ruled lines of writing, and the checks column. */
export function NoteEditorSkeleton() {
  return (
    <div className="split split-nohead">
      <LoadingLabel>Opening your note…</LoadingLabel>
      <div className="split-body min-w-0">
        <Breadcrumbs trail={[{ label: "My notes", href: "/notes" }, { label: "Opening…" }]} />
        <div className="mt-6 border-b border-ink pb-3"><Bar w={55} h="xl" /></div>
        <div className="mt-4 flex items-center gap-3"><Bar w={8} h="sm" /><Bar w={18} /></div>
        <div className="mt-6"><RuledSkeleton rows={6} /></div>
      </div>
      <aside aria-hidden className="split-rail split-rail-static grid content-start gap-3">
        <Bar w={40} h="lg" />
        <div className="flex gap-2"><Bar w={30} h="lg" /><Bar w={30} h="lg" /><Bar w={20} h="lg" /></div>
        <Bar w={90} h="sm" /><Bar w={70} h="sm" />
      </aside>
    </div>
  );
}

/** Account: the form's fields are known. */
export function AccountSkeleton() {
  return (
    <div className="max-w-xl" aria-hidden>
      <LoadingLabel>Loading your account…</LoadingLabel>
      <div className="flex gap-2"><Bar w={14} h="lg" /><Bar w={24} h="lg" /></div>
      <div className="mt-6"><Bar w={30} h="lg" /></div>
      <div className="mt-3 grid gap-2"><Bar w={100} /><Bar w={70} /></div>
      <div className="mt-6 grid max-w-sm gap-4">
        <div className="grid gap-2"><Bar w={30} h="sm" /><Bar w={100} h="xl" /></div>
        <div className="grid gap-2"><Bar w={30} h="sm" /><Bar w={100} h="xl" /></div>
        <Bar w={30} h="xl" />
      </div>
    </div>
  );
}

/** A list of notes to pick from. */
export function PickerSkeleton() {
  return (
    <div>
      <LoadingLabel>Loading your notes…</LoadingLabel>
      <RuledSkeleton rows={3} />
    </div>
  );
}

/** A room while it opens: the code is known, the players aren't yet. */
export function RoomSkeleton({ code, error }: { code: string; error?: string | null }) {
  return (
    <section className="measure">
      {error ? null : <LoadingLabel>Opening room {code}…</LoadingLabel>}
      <Mascot mood="thinking" say={error ?? <>Opening room <b>{code}</b>…</>} />
      {!error && (
        <div className="mt-8" aria-hidden>
          <div className="flex gap-3"><Bar w={25} /><Bar w={25} /></div>
          <div className="mt-6"><Bar w={45} h="xl" /></div>
          <div className="mt-6"><RuledSkeleton rows={3} numbered /></div>
        </div>
      )}
    </section>
  );
}
