"use client";

import { forwardRef } from "react";

export interface Mark { start: number; end: number; n: number }

/**
 * A plain textarea with a matching layer behind it that draws a wavy underline under flagged
 * words. The two share one grid cell, so the layer always lines up with the text and the
 * textarea grows with what's written.
 */
export const TextBlockEditor = forwardRef<HTMLTextAreaElement, {
  value: string;
  marks: Mark[];
  onChange: (v: string) => void;
  onBlur: () => void;
  placeholder?: string;
  label: string;
  readOnly?: boolean;
  fromInk?: boolean;
}>(function TextBlockEditor({ value, marks, onChange, onBlur, placeholder, label, readOnly, fromInk }, ref) {
  const pieces: React.ReactNode[] = [];
  let at = 0;
  for (const m of [...marks].sort((a, b) => a.start - b.start)) {
    if (m.start < at) continue;
    pieces.push(value.slice(at, m.start));
    pieces.push(
      <span key={m.start} className="rounded-[3px] bg-paper-3 underline decoration-ink decoration-wavy decoration-2 underline-offset-[5px]">
        {value.slice(m.start, m.end)}
      </span>,
    );
    at = m.end;
  }
  pieces.push(value.slice(at));

  const shared = "col-start-1 row-start-1 whitespace-pre-wrap break-words px-0 py-2 text-[length:var(--text-md)] leading-[1.75]";
  return (
    <div className={fromInk ? "border-l-2 border-rule pl-3" : ""}>
      {fromInk && <p className="text-xs text-muted">From your handwriting</p>}
      <div className="grid rounded-[4px] focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-focus">
        <div aria-hidden className={`${shared} text-ink`}>{pieces}{"\n "}</div>
        <textarea
          ref={ref}
          aria-label={label}
          value={value}
          readOnly={readOnly}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          placeholder={placeholder}
          spellCheck
          className={`${shared} h-full w-full resize-none overflow-hidden bg-transparent text-transparent caret-ink outline-none placeholder:text-muted selection:bg-accent-soft selection:text-transparent focus-visible:outline-none`}
        />
      </div>
    </div>
  );
});
