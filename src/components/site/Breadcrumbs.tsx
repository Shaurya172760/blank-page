"use client";

import Link from "next/link";

export interface Crumb {
  label: string;
  /** A page to link to. Leave out for the current page, which is shown but not linked. */
  href?: string;
  /** For a link that has to do something first (save a note, leave a game) before going there. */
  onClick?: () => void;
}

/**
 * Where this page sits: its parent pages, then the page itself, between the header and the
 * page title. Secondary to the header, so small and quiet. On a phone only the parent shows,
 * so the trail never wraps.
 */
export function Breadcrumbs({ trail, className = "" }: { trail: Crumb[]; className?: string }) {
  const last = trail.length - 1;
  return (
    <nav aria-label="Breadcrumb" className={`text-sm text-muted ${className}`}>
      <ol className="flex min-w-0 items-baseline">
        {trail.map((c, i) => {
          const current = i === last;
          // On small screens keep just the parent: the last link before the current page.
          const phone = i === last - 1 ? "" : "hidden sm:flex";
          return (
            <li key={`${c.label}-${i}`} className={`min-w-0 items-baseline ${current ? "hidden sm:flex" : `flex ${phone}`}`}>
              {i > 0 && <span aria-hidden className="mx-2 hidden sm:inline">/</span>}
              {current ? (
                <span aria-current="page" className="truncate text-ink-2">{c.label}</span>
              ) : c.onClick ? (
                <a href={c.href} onClick={(e) => { e.preventDefault(); c.onClick?.(); }} className="font-semibold text-ink-2 underline-offset-4 hover:text-ink hover:underline">{c.label}</a>
              ) : (
                <Link href={c.href ?? "/"} className="font-semibold text-ink-2 underline-offset-4 hover:text-ink hover:underline">{c.label}</Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
