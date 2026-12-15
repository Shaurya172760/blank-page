// The top of a page: breadcrumbs, title and intro, on the page's grid with room below before the
// page itself (see .masthead in globals.css).
export function Masthead({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`masthead ${className}`}>{children}</div>;
}
