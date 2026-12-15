"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ReadingOptions } from "@/components/game/AccessibilityBar";
import { fetchMe, ME_EVENT, type Me } from "@/lib/site/me";

const LINKS = [
  { href: "/", label: "Blurt", match: (p: string) => p === "/" },
  { href: "/notes", label: "My notes", match: (p: string) => p.startsWith("/notes") },
  { href: "/room", label: "Play with a friend", match: (p: string) => p.startsWith("/room") },
];

/**
 * The site header. From 640px up: the wordmark and main links on the left, reading options and the
 * account on the right, wrapping onto a second line on a tablet. On a phone (below 640px) the links
 * and reading options fold into one Menu button, so the bar is a single line: wordmark, Sign in, Menu. The menu closes on Escape, on a tap outside
 * it and when you go to another page.
 */
export function SiteHeader() {
  const path = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !btn.current?.contains(t)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onDown); };
  }, [open]);

  return (
    <header className="relative z-40 border-b border-ink bg-paper">
      <div className="page flex items-center justify-between gap-3 py-3 sm:flex-wrap">
        <nav aria-label="Main" className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
          <Link href="/" className="whitespace-nowrap font-display text-xl font-bold sm:text-2xl tracking-[-0.04em] text-ink no-underline">Blank Page</Link>
          <div className="hidden flex-wrap items-baseline gap-x-6 gap-y-2 sm:flex">
            {LINKS.map((l) => {
              const here = l.match(path);
              return (
                <Link key={l.href} href={l.href} aria-current={here ? "page" : undefined}
                  className={`font-semibold underline-offset-4 ${here ? "text-ink underline decoration-2" : "text-ink-2 hover:underline"}`}>
                  {l.label}
                </Link>
              );
            })}
          </div>
        </nav>
        <div className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-2 sm:gap-x-4">
          <div role="group" aria-label="Reading options" className="hidden flex-wrap items-center gap-2 sm:flex"><ReadingOptions /></div>
          <span className="sm:border-l sm:border-rule sm:pl-4"><AccountLink /></span>
          {/* Phones only. .btn sets its own display, so the wrapper is what hides it on wider screens. */}
          <div className="sm:hidden">
          <button ref={btn} type="button" aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen(!open)}
            className="btn btn-sm gap-2">
            <svg aria-hidden width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              {open ? <path d="M4 4l10 10M14 4L4 14" /> : <path d="M2 4.5h14M2 9h14M2 13.5h14" />}
            </svg>
            <span className="max-[359px]:sr-only">{open ? "Close" : "Menu"}</span>
          </button>
          </div>
        </div>
      </div>
      {open && (
        <div id="site-menu" ref={panel} className="absolute inset-x-0 top-full border-b border-ink bg-paper sm:hidden">
          <div className="page pb-6 pt-2">
            <nav aria-label="Site menu">
              <ul>
                {LINKS.map((l) => {
                  const here = l.match(path);
                  return (
                    <li key={l.href} className="border-b border-rule">
                      <Link href={l.href} aria-current={here ? "page" : undefined} onClick={() => setOpen(false)}
                        className={`row-hover flex items-center justify-between py-3.5 text-lg font-semibold no-underline ${here ? "text-ink" : "text-ink-2"}`}>
                        {l.label}{here && <span className="text-sm font-normal text-muted">You&apos;re here</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
            <p className="mt-5 text-sm font-semibold text-ink">Reading options</p>
            <div role="group" aria-label="Reading options" className="mt-2 flex flex-wrap gap-2"><ReadingOptions /></div>
          </div>
        </div>
      )}
    </header>
  );
}

/** Sign in when nobody is signed in; the username when someone is. Both open the account page. */
export function AccountLink() {
  const path = usePathname() ?? "/";
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    const load = () => { fetchMe().then(setMe).catch(() => setMe(null)); };
    load();
    window.addEventListener(ME_EVENT, load);
    return () => window.removeEventListener(ME_EVENT, load);
  }, []);
  const here = path.startsWith("/account");
  const next = here || path.startsWith("/_") ? "" : `?next=${encodeURIComponent(path)}`;
  if (me?.kind === "user") {
    return <Link href="/account" aria-current={here ? "page" : undefined} className="font-semibold text-ink underline-offset-4 hover:underline" title="Your account">{me.name}</Link>;
  }
  if (here) return null; // already on the sign-in page
  return <Link href={`/account${next}`} aria-current={here ? "page" : undefined} className="btn btn-primary btn-sm no-underline">Sign in</Link>;
}
