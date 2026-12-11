"use client";

import { useState } from "react";

/** Asks for an age group once, before any AI feature runs. Nothing more precise is stored. */
export function AgeGate({ onDone }: { onDone: (band: "13-17" | "18+") => void }) {
  const [under13, setUnder13] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const pick = async (band: "13-17" | "18+") => {
    setBusy(true); setError("");
    const r = await fetch("/api/me", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "age", ageBand: band }) });
    setBusy(false);
    if (!r.ok) return setError("That didn't save. Try again.");
    onDone(band);
  };

  if (under13) {
    return (
      <div role="alert" className="sheet p-5">
        <p className="font-semibold text-ink">Notes and AI checks are for students aged 13 and over.</p>
        <p className="mt-1">You can still try the demo games on the home page, which don't store anything about you.</p>
      </div>
    );
  }

  return (
    <fieldset className="sheet p-5">
      <legend className="font-semibold text-ink">How old are you?</legend>
      <p className="mt-1 text-sm">We ask once so the AI features follow the rules for your age. Only the group is saved.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => setUnder13(true)} className="btn">Under 13</button>
        <button type="button" disabled={busy} onClick={() => pick("13-17")} className="btn">13 to 17</button>
        <button type="button" disabled={busy} onClick={() => pick("18+")} className="btn">18 or over</button>
      </div>
      <p className="mt-3 text-sm text-muted">If you're under 18, check with a parent or guardian that you can use AI features.</p>
      {error && <p role="alert" className="mt-2 text-sm text-ink">{error}</p>}
    </fieldset>
  );
}
