import { POINTS } from "@/lib/game/score";

// What each kind of feedback is worth, shown beside the lines while you mark a partner.
export function FeedbackPoints({ bluffLab }: { bluffLab: boolean }) {
  const rows: [string, number][] = [
    ...(bluffLab ? [["Naming the bluff", POINTS.bluffCaught] as [string, number]] : []),
    ["Flagging a real mistake", POINTS.errorCaught],
    ["Writing what’s actually true", POINTS.fixRight],
    ["Naming an idea they missed", POINTS.missingFlagged],
    ["Flagging a line that was right", POINTS.falseAlarm],
  ];
  return (
    <div>
      <h2 className="text-sm font-semibold text-ink">How feedback scores</h2>
      <ul className="ruled mt-2 text-sm text-ink-2">
        {rows.map(([label, pts]) => (
          <li key={label} className="flex justify-between gap-3 py-2">
            <span>{label}</span><span className="num font-semibold text-ink">{pts > 0 ? `+${pts}` : pts}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
