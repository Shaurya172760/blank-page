import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { PrefsProvider } from "@/lib/game/prefs";
import { AccessibilityBar } from "@/components/game/AccessibilityBar";

export const metadata: Metadata = {
  title: "Blank Page: write what you remember, find out what you missed",
  description:
    "A recall game for students. Hide your notes, write everything you remember, swap with a friend to mark each other (and catch their bluff), then get an AI verdict that quotes your own notes.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="antialiased">
        <PrefsProvider>
          <header className="border-b border-ink bg-paper">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3">
              <nav aria-label="Main" className="flex items-baseline gap-6">
                <Link href="/" className="font-display text-2xl font-bold tracking-[-0.04em] text-ink no-underline">Blank Page</Link>
                <Link href="/notes" className="font-semibold text-ink-2 underline-offset-4 hover:underline">My notes</Link>
              </nav>
              <AccessibilityBar />
            </div>
          </header>
          <main className="mx-auto max-w-6xl px-5 pt-10 pb-16">{children}</main>
          <footer className="mx-auto max-w-6xl border-t border-rule px-5 py-6 text-sm text-muted">
            Blank Page uses AI to mark and check, and AI can be wrong. <Link href="/privacy" className="underline">Privacy and AI use</Link>
          </footer>
        </PrefsProvider>
      </body>
    </html>
  );
}
