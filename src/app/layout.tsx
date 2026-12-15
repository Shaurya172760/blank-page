import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import "katex/dist/katex.min.css";
import { PrefsProvider } from "@/lib/game/prefs";
import { AccessibilityBar } from "@/components/game/AccessibilityBar";
import { AccountLink, HeaderNav } from "@/components/site/HeaderNav";

export const metadata: Metadata = {
  title: "Blank Page: write your notes, then prove you know them",
  description:
    "Write your notes, checked as you type, then write down everything you remember. AI marks every line against your own notes and quotes the proof. Play alone, against a simulated classmate or with a friend.",
};

// Applies saved reading options before the first paint, so a dark-mode page never flashes white.
const PREFS_SCRIPT = `try{var p=JSON.parse(localStorage.getItem("bp-prefs")||"{}"),c=document.documentElement.classList,d=p.theme?p.theme==="dark":matchMedia("(prefers-color-scheme: dark)").matches;if(d)document.documentElement.dataset.mode="dark";if(p.highContrast)c.add("high-contrast");if(p.dyslexic)c.add("dyslexic")}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREFS_SCRIPT }} />
      </head>
      <body className="antialiased">
        <PrefsProvider>
          <a href="#main" className="skip-link">Skip to main content</a>
          <header className="border-b border-ink bg-paper">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
              <HeaderNav />
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <AccessibilityBar />
                <span className="border-l border-rule pl-4"><AccountLink /></span>
              </div>
            </div>
          </header>
          <main id="main" tabIndex={-1} className="mx-auto max-w-6xl px-4 pt-6 pb-20 outline-none sm:px-6 sm:pt-8 lg:px-8">{children}</main>
          <footer className="mx-auto max-w-6xl border-t border-rule px-4 py-6 text-sm text-muted sm:px-6 lg:px-8">
            Blank Page uses AI to mark and check, and AI can be wrong. <Link href="/privacy" className="underline">Privacy and AI use</Link>{" "}
            <Link href="/sources" className="ml-3 underline">Sources we check against</Link>
          </footer>
        </PrefsProvider>
      </body>
    </html>
  );
}
