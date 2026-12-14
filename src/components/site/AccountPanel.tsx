"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { fetchMe, meChanged, type Me } from "@/lib/site/me";
import { AccountSkeleton } from "./Loading";
import { Spinner } from "./Loading";

/**
 * Signing in, making an account, signing out, and downloading or deleting your data.
 * Lives on /account, which the header's Sign in link opens.
 */
export function AccountPanel() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const [me, setMe] = useState<Me | null>(null);
  const [auth, setAuth] = useState<"login" | "register">(params.get("make") ? "register" : "login");
  const [form, setForm] = useState({ name: "", password: "", ageBand: "" as "" | "13-17" | "18+" });
  const [authError, setAuthError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [done, setDone] = useState("");

  const load = () => fetchMe().then(setMe).catch(() => setMe({ kind: "none", name: null, ageBand: null }));
  useEffect(() => { load(); }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setAuthError("");
    if (auth === "register" && !form.ageBand) return setAuthError("Pick your age group.");
    setBusy(true);
    const r = await fetch("/api/me", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: auth, ...form, ageBand: form.ageBand || undefined }) });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) return setAuthError(d.error ?? "That didn't work.");
    setForm({ name: "", password: "", ageBand: "" });
    meChanged();
    // Only ever go back to a page of this site.
    if (next && next.startsWith("/") && !next.startsWith("//")) return router.push(next);
    setDone(auth === "register" ? "Account made. You're signed in." : "You're signed in.");
    load();
  };

  const logout = async () => {
    await fetch("/api/me", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "logout" }) });
    meChanged(); setDone("You're signed out."); load();
  };
  const deleteEverything = async () => {
    await fetch("/api/me", { method: "DELETE" });
    setConfirmDelete(false); meChanged(); setDone("Everything was deleted."); load();
  };

  if (!me) return <AccountSkeleton />;

  return (
    <div className="max-w-xl">
      {done && <p role="status" className="mb-6 border-l-2 border-ink pl-3">{done}</p>}

      {me.kind === "user" ? (
        <section aria-labelledby="who-h">
          <h2 id="who-h" className="text-xl">Signed in as {me.name}</h2>
          <p className="mt-2 text-ink-2">Your notes are saved to this account, so you can open them on any device.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href="/notes" className="btn btn-primary no-underline">Go to my notes</Link>
            <button type="button" onClick={logout} className="btn">Sign out</button>
          </div>
        </section>
      ) : (
        <section aria-labelledby="auth-h">
          <div role="group" aria-label="Sign in or make an account" className="flex gap-2">
            <button type="button" aria-pressed={auth === "login"} onClick={() => { setAuth("login"); setAuthError(""); }} className="chip">Sign in</button>
            <button type="button" aria-pressed={auth === "register"} onClick={() => { setAuth("register"); setAuthError(""); }} className="chip">Make an account</button>
          </div>
          <h2 id="auth-h" className="mt-5 text-xl">{auth === "login" ? "Sign in" : "Make an account"}</h2>
          <p className="mt-1 max-w-[56ch] text-ink-2">
            {me.kind === "guest"
              ? "You're using Blank Page as a guest: your notes stay on this device for 30 days. An account keeps them and opens them anywhere. It needs only a username and password, no email."
              : "An account keeps your notes and opens them anywhere. It needs only a username and password, no email. You can also use Blank Page as a guest without one."}
          </p>
          <form onSubmit={submit} className="mt-4 grid max-w-sm gap-3">
            <div>
              <label htmlFor="u-name" className="block text-sm font-semibold text-ink">Username</label>
              <input id="u-name" autoComplete="username" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="field mt-1" />
              {auth === "register" && <p className="mt-1 text-xs text-muted">3 to 20 letters, numbers or underscores. Don&apos;t use your real name.</p>}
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
                <p className="mt-1 text-xs text-muted">Under 13? Notes aren&apos;t available yet. If you&apos;re under 18, check with a parent or guardian first.</p>
              </fieldset>
            )}
            {authError && <p role="alert" className="text-sm">{authError}</p>}
            <div><button type="submit" disabled={busy} className="btn btn-primary">{busy ? <><Spinner /> One moment…</> : auth === "register" ? "Make account" : "Sign in"}</button></div>
            {me.kind === "guest" && <p className="text-xs text-muted">Notes you wrote as a guest on this device move into the account.</p>}
          </form>
        </section>
      )}

      {me.kind !== "none" && (
        <section aria-labelledby="data-h" className="mt-12 border-t border-ink pt-6">
          <h2 id="data-h" className="text-xl">Your data</h2>
          <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
            <a href="/api/me/export" className="btn btn-sm no-underline">Download my notes</a>
            {!confirmDelete
              ? <button type="button" onClick={() => setConfirmDelete(true)} className="btn btn-sm">Delete all my data</button>
              : <span className="flex flex-wrap items-center gap-2" role="alert">This deletes every note{me.kind === "user" ? " and your account" : ""}. It can&apos;t be undone.
                  <button type="button" onClick={deleteEverything} className="btn btn-primary btn-sm">Delete everything</button>
                  <button type="button" onClick={() => setConfirmDelete(false)} className="btn btn-sm">Keep my data</button></span>}
            <Link href="/privacy" className="font-semibold underline">Privacy and AI use</Link>
          </div>
        </section>
      )}
    </div>
  );
}
