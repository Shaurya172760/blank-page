"use client";

import { boardLabel } from "@/lib/notes/boards";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { NoteSummary } from "@/lib/notes/model";
import { AgeGate } from "./AgeGate";

interface Me { kind: "user" | "guest" | "none"; name: string | null; ageBand: "13-17" | "18+" | null }

const when = (t: number) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });

export function NotesHome() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [notes, setNotes] = useState<{ mine: NoteSummary[]; shared: NoteSummary[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [auth, setAuth] = useState<"login" | "register" | null>(null);
  const [form, setForm] = useState({ name: "", password: "", ageBand: "" as "" | "13-17" | "18+" });
  const [authError, setAuthError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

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

  const submitAuth = async (e: React.FormEvent) => {
    e.preventDefault(); setAuthError("");
    if (auth === "register" && !form.ageBand) return setAuthError("Pick your age group.");
    const r = await fetch("/api/me", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: auth, ...form, ageBand: form.ageBand || undefined }) });
    const d = await r.json();
    if (!r.ok) return setAuthError(d.error ?? "That didn't work.");
    setAuth(null); setForm({ name: "", password: "", ageBand: "" }); load();
  };

  const logout = async () => { await fetch("/api/me", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "logout" }) }); load(); };
  const deleteEverything = async () => { await fetch("/api/me", { method: "DELETE" }); setConfirmDelete(false); load(); };

  if (!me || !notes) return <p className="text-muted">{error || "Loading your notes…"}</p>;
  const needsAge = me.ageBand === null;

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[length:var(--text-display-s)] leading-none">My notes</h1>
          <p className="mt-3 max-w-[46ch]">Write notes in your own words, typed or written by hand. Each sentence is checked against trusted sources, and you fix it yourself.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={busy || needsAge} onClick={() => create()} className="btn btn-primary btn-lg">New note</button>
          <button type="button" disabled={busy || needsAge} onClick={() => create(true)} className="btn btn-lg">Try a sample with mistakes</button>
        </div>
      </div>
      {error && <p role="alert" className="mt-3">{error}</p>}
      {needsAge && <div className="mt-6"><AgeGate onDone={() => load()} /></div>}

      <section aria-labelledby="mine-h" className="mt-10">
        <h2 id="mine-h" className="text-xl">{me.kind === "user" ? `${me.name}'s notes` : "Notes on this device"}</h2>
        {notes.mine.length ? (
          <ul className="ruled mt-4">
            {notes.mine.map((n) => (
              <li key={n.id}>
                <Link href={`/notes/${n.id}`} className="grid gap-1 py-4 no-underline hover:bg-paper-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:px-2">
                  <span className="text-lg font-semibold text-ink">{n.title}</span>
                  <span className="text-sm text-muted">{boardLabel(n.board) ? `${boardLabel(n.board)}, ` : ""}{n.words} words, {when(n.updatedAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="mt-3 text-muted">No notes yet. Start one, or open the sample to see how checks work.</p>}
      </section>

      <section aria-labelledby="shared-h" className="mt-12">
        <h2 id="shared-h" className="text-xl">From friends</h2>
        {notes.shared.length > 0 && (
          <ul className="ruled mt-4">
            {notes.shared.map((n) => (
              <li key={n.id}>
                <Link href={`/notes/${n.id}`} className="grid gap-1 py-4 no-underline hover:bg-paper-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:px-2">
                  <span className="text-lg font-semibold text-ink">{n.title}</span>
                  <span className="text-sm text-muted">by {n.ownerName}{boardLabel(n.board) ? `, ${boardLabel(n.board)}` : ""}, {when(n.updatedAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={redeem} className="mt-4 flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="share-code" className="block text-sm font-semibold text-ink">Got a code from a friend?</label>
            <input id="share-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={8} placeholder="ABC234" className="field mt-1 w-40 font-mono tracking-[0.12em]" />
          </div>
          <button type="submit" disabled={code.trim().length < 6} className="btn">Add their notes</button>
        </form>
        {codeError && <p role="alert" className="mt-2 text-sm">{codeError}</p>}
      </section>

      <section aria-labelledby="acct-h" className="mt-12 border-t border-ink pt-6">
        <h2 id="acct-h" className="text-xl">Account</h2>
        {me.kind === "user" ? (
          <p className="mt-2">Signed in as <span className="font-semibold text-ink">{me.name}</span>. <button type="button" onClick={logout} className="font-semibold underline">Sign out</button></p>
        ) : (
          <p className="mt-2 max-w-[60ch]">You're using Blank Page as a guest. Notes stay on this device for 30 days. Make an account to keep them and open them anywhere. It needs only a username and password, no email.</p>
        )}
        {me.kind !== "user" && !auth && (
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" onClick={() => setAuth("register")} className="btn">Make an account</button>
            <button type="button" onClick={() => setAuth("login")} className="btn">Sign in</button>
          </div>
        )}
        {auth && (
          <form onSubmit={submitAuth} className="mt-4 grid max-w-sm gap-3">
            <div>
              <label htmlFor="u-name" className="block text-sm font-semibold text-ink">Username</label>
              <input id="u-name" autoComplete="username" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="field mt-1" />
              {auth === "register" && <p className="mt-1 text-xs text-muted">3 to 20 letters, numbers or underscores. Don't use your real name.</p>}
            </div>
            <div>
              <label htmlFor="u-pass" className="block text-sm font-semibold text-ink">Password</label>
              <input id="u-pass" type="password" autoComplete={auth === "register" ? "new-password" : "current-password"} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="field mt-1" />
            </div>
            {auth === "register" && (
              <fieldset>
                <legend className="text-sm font-semibold text-ink">Age group</legend>
                <div className="mt-1 flex gap-2">
                  {(["13-17", "18+"] as const).map((b) => (
                    <button key={b} type="button" aria-pressed={form.ageBand === b} onClick={() => setForm({ ...form, ageBand: b })} className="chip">{b === "13-17" ? "13 to 17" : "18 or over"}</button>
                  ))}
                </div>
                <p className="mt-1 text-xs text-muted">Under 13? Notes aren't available yet. If you're under 18, check with a parent or guardian first.</p>
              </fieldset>
            )}
            {authError && <p role="alert" className="text-sm">{authError}</p>}
            <div className="flex gap-3">
              <button type="submit" className="btn btn-primary">{auth === "register" ? "Make account" : "Sign in"}</button>
              <button type="button" onClick={() => setAuth(null)} className="btn">Cancel</button>
            </div>
            {me.kind === "guest" && <p className="text-xs text-muted">Notes you wrote as a guest on this device move into the account.</p>}
          </form>
        )}

        <div className="mt-6 flex flex-wrap gap-3 text-sm">
          <a href="/api/me/export" className="btn btn-sm">Download my notes</a>
          {!confirmDelete
            ? <button type="button" onClick={() => setConfirmDelete(true)} className="btn btn-sm">Delete all my data</button>
            : <span className="flex flex-wrap items-center gap-2" role="alert">This deletes every note{me.kind === "user" ? " and your account" : ""}. It can't be undone.
                <button type="button" onClick={deleteEverything} className="btn btn-primary btn-sm">Delete everything</button>
                <button type="button" onClick={() => setConfirmDelete(false)} className="btn btn-sm">Keep my data</button></span>}
          <Link href="/privacy" className="self-center font-semibold underline">Privacy</Link>
        </div>
      </section>
    </div>
  );
}
