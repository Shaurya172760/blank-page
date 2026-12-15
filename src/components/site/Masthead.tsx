// The band at the top of a page: breadcrumbs, title and intro on the page's grid, the paper
// running to both edges of the window (see .masthead and .band in globals.css).
export function Masthead({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`band masthead flush-top ${className}`}>{children}</div>;
}
