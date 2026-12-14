import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found | Blank Page" };

export default function NotFound() {
  return (
    <section className="mx-auto max-w-2xl py-10">
      <h1 className="text-[length:var(--text-display-s)] leading-none">This page isn&apos;t here</h1>
      <p className="mt-4 max-w-[52ch] text-ink-2">The link may be old, or a room may have closed: rooms are deleted 12 hours after the last move. A note shared with you may have been deleted by its owner.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/" className="btn btn-primary no-underline">Go to the home page</Link>
        <Link href="/notes" className="btn no-underline">My notes</Link>
        <Link href="/room" className="btn no-underline">Play with a friend</Link>
      </div>
    </section>
  );
}
