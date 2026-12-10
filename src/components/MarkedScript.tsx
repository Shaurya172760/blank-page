"use client";

import { locate } from "@/lib/engine/verify";
import type { CheckResult } from "@/lib/engine/types";

type Kind = "covered" | "partial" | "wrong";
interface Span { start: number; end: number; kind: Kind; ref: string }

const STYLE: Record<Kind, string> = {
  covered: "bg-tick-wash decoration-tick underline decoration-2 underline-offset-4",
  partial: "bg-half-wash decoration-half underline decoration-dotted decoration-2 underline-offset-4",
  wrong: "bg-pen-wash decoration-pen underline decoration-wavy decoration-2 underline-offset-4",
};
const MARK: Record<Kind, { sym: string; label: string; color: string }> = {
  covered: { sym: "✓", label: "correct", color: "text-tick" },
  partial: { sym: "½", label: "half there", color: "text-half" },
  wrong: { sym: "✗", label: "wrong", color: "text-pen" },
};

/** The student's own write-up, marked like a returned exam script. */
export function MarkedScript({ text, result, onSelect }: {
  text: string;
  result: CheckResult;
  onSelect?: (ref: string) => void;
}) {
  const spans: Span[] = [];
  result.issues.forEach((i, n) => {
    const pos = locate(i.writeupQuote, text);
    if (pos) spans.push({ ...pos, kind: "wrong", ref: `issue-${n}` });
  });
  for (const p of result.points) {
    if (p.status === "missed" || !p.writeupQuote) continue;
    const pos = locate(p.writeupQuote, text);
    if (pos) spans.push({ ...pos, kind: p.status, ref: `point-${p.id}` });
  }
  // Wrong marks win over ticks; then keep spans in order without overlaps.
  const rank = { wrong: 0, partial: 1, covered: 2 };
  spans.sort((a, b) => rank[a.kind] - rank[b.kind]);
  const placed: Span[] = [];
  for (const s of spans) {
    if (!placed.some((p) => s.start < p.end && p.start < s.end)) placed.push(s);
  }
  placed.sort((a, b) => a.start - b.start);

  const out: React.ReactNode[] = [];
  let cursor = 0;
  placed.forEach((s, i) => {
    if (s.start > cursor) out.push(text.slice(cursor, s.start));
    const m = MARK[s.kind];
    out.push(
      <span key={i}>
        <mark className={`${STYLE[s.kind]} text-inherit rounded-sm`}>{text.slice(s.start, s.end)}</mark>
        <button
          type="button"
          onClick={() => onSelect?.(s.ref)}
          className={`mark font-hand text-2xl leading-none align-[-0.15em] px-1 ${m.color}`}
          style={{ animationDelay: `${i * 90}ms` }}
          aria-label={`Marked ${m.label}. Show details`}
        >
          {m.sym}
        </button>
      </span>,
    );
    cursor = s.end;
  });
  if (cursor < text.length) out.push(text.slice(cursor));

  return (
    <div className="ruled rounded-md border border-rule shadow-sm whitespace-pre-wrap text-lg min-h-64">
      {out}
    </div>
  );
}
