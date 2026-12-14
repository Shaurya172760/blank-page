"use client";

import Link from "next/link";

// Shown when a page breaks unexpectedly, so the visitor always has a way forward.
export default function PageError({ reset }: { error: Error; reset: () => void }) {
  return (
    <section className="mx-auto max-w-2xl py-10" role="alert">
      <h1 className="text-[length:var(--text-display-s)] leading-none">Something went wrong</h1>
      <p className="mt-4 max-w-[52ch] text-ink-2">This page hit an error. Your saved notes are safe. Try again, or go back to the home page.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" onClick={reset} className="btn btn-primary">Try again</button>
        <Link href="/" className="btn no-underline">Go to the home page</Link>
      </div>
    </section>
  );
}
