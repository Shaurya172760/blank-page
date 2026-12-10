"use client";

// "Page", the game's host: a sheet of exam paper with a folded corner.
// Four moods, each with its own face, plus a speech bubble.
export type Mood = "idle" | "thinking" | "hyped" | "shocked" | "coach";

export function Mascot({ mood = "idle", say, size = 88 }: { mood?: Mood; say?: React.ReactNode; size?: number }) {
  return (
    <div className="flex items-end gap-3">
      <svg
        width={size} height={size * 1.15} viewBox="0 0 80 92" role="img"
        aria-label={`Page the mascot looks ${mood === "idle" ? "ready" : mood}`}
        className="mascot-bob shrink-0"
      >
        {/* paper body with folded corner */}
        <path d="M10 6 H56 L72 22 V84 a4 4 0 0 1 -4 4 H10 a4 4 0 0 1 -4 -4 V10 a4 4 0 0 1 4 -4 Z" fill="var(--color-card)" stroke="var(--color-ink)" strokeWidth="2.5" />
        <path d="M56 6 V18 a4 4 0 0 0 4 4 H72" fill="var(--color-paper-3)" stroke="var(--color-ink)" strokeWidth="2.5" strokeLinejoin="round" />
        {/* ruled lines */}
        {[62, 70, 78].map((y) => <line key={y} x1="14" x2="64" y1={y} y2={y} stroke="var(--color-rule)" strokeWidth="1.5" />)}
        <line x1="18" x2="18" y1="8" y2="86" stroke="var(--color-margin)" strokeWidth="1.2" />

        {mood === "idle" && (<>
          <circle cx="30" cy="38" r="3.2" fill="var(--color-ink)" /><circle cx="50" cy="38" r="3.2" fill="var(--color-ink)" />
          <path d="M32 49 q8 6 16 0" stroke="var(--color-ink)" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </>)}
        {mood === "thinking" && (<>
          <circle cx="32" cy="35" r="3.2" fill="var(--color-ink)" /><circle cx="52" cy="35" r="3.2" fill="var(--color-ink)" />
          <path d="M33 50 h12" stroke="var(--color-ink)" strokeWidth="2.5" strokeLinecap="round" />
          {/* pencil */}
          <g transform="rotate(35 66 52)">
            <rect x="62" y="38" width="7" height="24" fill="var(--color-accent)" stroke="var(--color-ink)" strokeWidth="1.5" />
            <path d="M62 62 l3.5 7 l3.5 -7 Z" fill="var(--color-sand)" stroke="var(--color-ink)" strokeWidth="1.5" />
          </g>
        </>)}
        {mood === "hyped" && (<>
          <path d="M25 38 l5 -5 l5 5" stroke="var(--color-ink)" strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M45 38 l5 -5 l5 5" stroke="var(--color-ink)" strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M28 46 q12 14 24 0 Z" fill="var(--color-accent-3)" stroke="var(--color-ink)" strokeWidth="2" />
          <path d="M8 14 l2 5 l5 1 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -1 Z" fill="var(--color-accent-deep)" />
          <path d="M74 32 l1.5 3.5 l3.5 1 l-3.5 1.5 l-1.5 3.5 l-1.5 -3.5 l-3.5 -1.5 l3.5 -1 Z" fill="var(--color-accent-deep)" />
        </>)}
        {mood === "shocked" && (<>
          <circle cx="30" cy="37" r="5" fill="var(--color-card)" stroke="var(--color-ink)" strokeWidth="2.2" /><circle cx="30" cy="37" r="2" fill="var(--color-ink)" />
          <circle cx="50" cy="37" r="5" fill="var(--color-card)" stroke="var(--color-ink)" strokeWidth="2.2" /><circle cx="50" cy="37" r="2" fill="var(--color-ink)" />
          <ellipse cx="40" cy="52" rx="4" ry="5" fill="var(--color-ink)" />
        </>)}
        {mood === "coach" && (<>
          <circle cx="30" cy="38" r="6" fill="none" stroke="var(--color-ink)" strokeWidth="2" />
          <circle cx="50" cy="38" r="6" fill="none" stroke="var(--color-ink)" strokeWidth="2" />
          <path d="M36 38 h8" stroke="var(--color-ink)" strokeWidth="2" />
          <circle cx="30" cy="38" r="2.2" fill="var(--color-ink)" /><circle cx="50" cy="38" r="2.2" fill="var(--color-ink)" />
          <path d="M33 50 q7 4 14 0" stroke="var(--color-ink)" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </>)}
      </svg>
      {say && (
        <div role="status" className="sheet relative mb-4 max-w-md px-5 py-3 text-base">
          <span aria-hidden className="absolute -left-1.5 bottom-5 h-3 w-3 rotate-45 bg-card" />
          {say}
        </div>
      )}
    </div>
  );
}
