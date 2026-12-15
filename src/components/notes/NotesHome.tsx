"use client";

import { boardLabel } from "@/lib/notes/boards";
import Link from "next/link";
import { Split } from "@/components/site/Split";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { NoteSummary } from "@/lib/notes/model";
import { AgeGate } from "./AgeGate";
import { NotesHomeSkeleton } from "@/components/site/Loading";

import type { Me } from "@/lib/site/me";
import { Masthead } from "@/components/site/Masthead";

const when = (t: number) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });

export function NotesHome() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [notes, setNotes] = useState<{ mine: NoteSummary[]; shared: NoteSummary[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");

  const load = async () => {
    const [m, n] = await Promise.all([fetch("/api/me").then((r) => r.json()), fetch("/api/notes").then((r) => r.json())]);
    setMe(m); setNotes(n);
  };
  useEffect(() => { load().catch(() => setError("Your notes couldn't be loaded. Check your connection.")); }, []);

  const create = async (sample = false) => {
    setBusy(true); setError("");
    const r = await fetch("/api/notes", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(sample ? { sample } : { board: (() => { try { return localStorage.getItem("bp-board") || null; } catch { return null; } })() }) });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) return setError(d.error ?? "Couldn't create a note.");
    router.push(`/notes/${d.id}`);
  };

  const redeem = async (e: React.FormEvent) => {
    e.preventDefault(); setCodeError("");
    const r = await fetch("/api/notes/redeem", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code }) });
    const d = await r.json();
    if (!r.ok) return setCodeError(d.error ?? "That code didn't work.");
    setCode(""); load();
  };

  if (error && (!me || !notes)) return <p role="alert" className="measure sheet p-5">{error}</p>;
  if (!me || !notes) return <NotesHomeSkeleton />;
  const needsAge = me.ageBand === null;

  return (
    <>
    <Masthead className="flex flex-wrap items-end justify-between gap-x-12 gap-y-6">
      <div>
        <h1 className="text-[length:var(--text-display-s)] leading-none">My notes</h1>
        <p className="mt-3 max-w-[46ch] text-[length:var(--text-lead)]">Write notes in your own words, typed or handwritten. Each sentence is checked against trusted sources, and you fix it yourself.</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={busy || needsAge} onClick={() => create()} className="btn btn-primary btn-lg">New note</button>
        <button type="button" disabled={busy || needsAge} onClick={() => create(true)} className="btn btn-lg whitespace-nowrap">Try a sample with mistakes</button>
      </div>
    </Masthead>
    {error && <p role="alert" className="mb-6">{error}</p>}
    {needsAge && <div className="mb-10"><AgeGate onDone={() => load()} /></div>}
    <Split
      rail={<div className="grid gap-8 lg:border-l lg:border-rule lg:pl-8">
        <section aria-labelledby="code-h">
          <h2 id="code-h" className="text-xl">Notes from a friend</h2>
          <form onSubmit={redeem} className="mt-3 flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="share-code" className="block text-sm font-semibold text-ink">Got a code from a friend?</label>
              <input id="share-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={8} placeholder="ABC234" className="field mt-1 w-40 font-mono tracking-[0.12em]" />
            </div>
            <button type="submit" disabled={code.trim().length < 6} className="btn">Add their notes</button>
          </form>
          {codeError && <p role="alert" className="mt-2 text-sm">{codeError}</p>}
        </section>
        <section aria-labelledby="acct-h">
          <h2 id="acct-h" className="text-xl">Account</h2>
          {me.kind === "user" ? (
            <p className="mt-2">Signed in as <span className="font-semibold text-ink">{me.name}</span>. <Link href="/account" className="font-semibold underline">Account and your data</Link></p>
          ) : (
            <>
              <p className="mt-2 text-sm text-ink-2">You&apos;re using Blank Page as a guest. Notes stay on this device for 30 days. Make an account to keep them and open them anywhere. It needs only a username and password, no email.</p>
              <div className="mt-3 flex flex-wrap gap-3">
                <Link href="/account?make=1&next=/notes" className="btn no-underline">Make an account</Link>
                <Link href="/account?next=/notes" className="btn no-underline">Sign in</Link>
              </div>
              <Link href="/account" className="mt-3 inline-block text-sm font-semibold underline">Download or delete your data</Link>
            </>
          )}
        </section>
      </div>}
      railOnPhone="after"
      stickyRail={false}
    >
      <section aria-labelledby="mine-h">
        <h2 id="mine-h" className="text-xl">{me.kind === "user" ? `${me.name}'s notes` : "Notes on this device"}</h2>
        {notes.mine.length ? (
          <ul className="ruled mt-4">
            {notes.mine.map((n) => (
              <li key={n.id}>
                <Link href={`/notes/${n.id}`} className="row-hover grid gap-1 py-4 no-underline sm:grid-cols-[minmax(0,1fr)_auto] sm:px-2">
                  <span className="text-lg font-semibold text-ink">{n.title}</span>
                  <span className="text-sm text-muted">{boardLabel(n.board) ? `${boardLabel(n.board)}, ` : ""}{n.words} words, {when(n.updatedAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="mt-3 text-muted">No notes yet. Start one, or open the sample to see how checks work.</p>}
      </section>

      <section aria-labelledby="shared-h" className="section-gap">
        <h2 id="shared-h" className="text-xl">From friends</h2>
        {notes.shared.length > 0 ? (
          <ul className="ruled mt-4">
            {notes.shared.map((n) => (
              <li key={n.id}>
                <Link href={`/notes/${n.id}`} className="row-hover grid gap-1 py-4 no-underline sm:grid-cols-[minmax(0,1fr)_auto] sm:px-2">
                  <span className="text-lg font-semibold text-ink">{n.title}</span>
                  <span className="text-sm text-muted">by {n.ownerName}{boardLabel(n.board) ? `, ${boardLabel(n.board)}` : ""}, {when(n.updatedAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="mt-3 text-muted">Notes a friend shares with you show up here. Add one with the code they give you.</p>}
      </section>
    </Split>
    </>
  );
}
