// The site's one two-column layout (see .split in globals.css): a heading, a main column and a
// rail beside it on a laptop. On a phone it is one column in the order given by `railOnPhone`.
export function Split({ head, rail, children, railOnPhone = "before", stickyRail = true, className = "", railClassName = "" }: {
  head?: React.ReactNode;
  rail: React.ReactNode;
  children: React.ReactNode;
  railOnPhone?: "before" | "after";
  stickyRail?: boolean;
  className?: string;
  railClassName?: string;
}) {
  const railEl = <aside className={`split-rail min-w-0 ${stickyRail ? "" : "split-rail-static"} ${railClassName}`}>{rail}</aside>;
  return (
    <div className={`split ${head ? "" : "split-nohead"} ${className}`}>
      {head && <div className="split-head min-w-0">{head}</div>}
      {railOnPhone === "before" && railEl}
      <div className="split-body min-w-0">{children}</div>
      {railOnPhone === "after" && railEl}
    </div>
  );
}
