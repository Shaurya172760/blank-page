"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { fetchMe, ME_EVENT, type Me } from "@/lib/site/me";

const LINKS = [
  { href: "/", label: "Blurt", match: (p: string) => p === "/" },
  { href: "/notes", label: "My notes", match: (p: string) => p.startsWith("/notes") },
  { href: "/room", label: "Play with a friend", match: (p: string) => p.startsWith("/room") },
];

/** The main links, with the current section marked, so it's always clear where you are. */
export function HeaderNav() {
  const path = usePathname() ?? "/";
  return (
    <nav aria-label="Main" className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
      <Link href="/" className="font-display text-2xl font-bold tracking-[-0.04em] text-ink no-underline">Blank Page</Link>
      {LINKS.map((l) => {
        const here = l.match(path);
        return (
          <Link key={l.href} href={l.href} aria-current={here ? "page" : undefined}
            className={`font-semibold underline-offset-4 ${here ? "text-ink underline decoration-2" : "text-ink-2 hover:underline"}`}>
            {l.label}
          </Link>
        );
      })}
    </nav>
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
