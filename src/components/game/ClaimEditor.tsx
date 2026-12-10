"use client";

import { useEffect, useRef, useState } from "react";
import { splitSentences } from "@/lib/game/split";
import { SketchPad } from "./SketchPad";

export interface DraftClaim { key: string; text: string; sketch?: string }

const MAX_SKETCHES = 2;

let counter = 0;
const newKey = () => `c${Date.now().toString(36)}${(counter++).toString(36)}`;

/* eslint-disable @typescript-eslint/no-explicit-any */
type SpeechRec = any;
function getRecognition(): SpeechRec | null {
  if (typeof window === "undefined") return null;
  const W = window as any;
  const Ctor = W.SpeechRecognition || W.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/**
 * Claim-stream editor: whatever you type is split into numbered claim cards as soon as a
 * sentence ends (". " or Enter). Cards can be edited, removed and, in Bluff Lab, one is
 * secretly tagged as your bluff.
 */
export function ClaimEditor({ claims, setClaims, bluffKey, setBluffKey, bluffLab, disabled }: {
  claims: DraftClaim[];
  setClaims: (c: DraftClaim[]) => void;
  bluffKey: string | null;
  setBluffKey: (k: string | null) => void;
  bluffLab: boolean;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState("");
  const [listening, setListening] = useState(false);
  const [voiceOk, setVoiceOk] = useState(false);
  const [sketching, setSketching] = useState(false);
  const sketches = claims.filter((c) => c.sketch).length;
  const recRef = useRef<ReturnType<typeof getRecognition>>(null);
  const claimsRef = useRef(claims);
  claimsRef.current = claims;

  useEffect(() => setVoiceOk(!!getRecognition()), []);

  const commit = (sentences: string[]) => {
    const add = sentences.map((t) => t.trim()).filter((t) => t.length > 1).map((text) => ({ key: newKey(), text }));
    if (add.length) setClaims([...claimsRef.current, ...add]);
  };

  const onDraft = (value: string) => {
    const { complete, rest } = splitSentences(value);
    if (complete.length) {
      commit(complete);
      setDraft(rest);
    } else setDraft(value);
  };

  const flush = () => {
    if (draft.trim()) commit([draft]);
    setDraft("");
  };

  const toggleVoice = () => {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const rec = getRecognition();
    if (!rec) return;
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = navigator.language || "en-US";
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (e: any) => {
      const said = Array.from(e.results as ArrayLike<{ 0: { transcript: string }; isFinal: boolean }>)
        .slice(e.resultIndex)
        .filter((r) => r.isFinal)
        .map((r) => r[0].transcript.trim())
        .filter(Boolean);
      // Each spoken phrase becomes a claim card.
      commit(said.map((s) => s.charAt(0).toUpperCase() + s.slice(1) + (/[.!?]$/.test(s) ? "" : ".")));
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    rec.start();
    setListening(true);
  };

  useEffect(() => () => recRef.current?.stop(), []);

  const edit = (key: string, text: string) => setClaims(claims.map((c) => (c.key === key ? { ...c, text } : c)));
  const remove = (key: string) => {
    setClaims(claims.filter((c) => c.key !== key));
    if (bluffKey === key) setBluffKey(null);
  };

  return (
    <div>
      <ol className="space-y-2" aria-label="Your claim cards">
        {claims.map((c, i) => {
          const isBluff = bluffKey === c.key;
          return (
            <li key={c.key} className={`flex items-start gap-3 rounded-lg border bg-white p-3 shadow-sm ${isBluff ? "border-bluff ring-2 ring-bluff" : "border-rule"}`}>
              <span className="mt-1 w-7 shrink-0 text-right font-bold tabular-nums text-ink-soft">{i + 1}</span>
              {c.sketch && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.sketch} alt={`Your sketch: ${c.text}`} className="h-16 w-28 shrink-0 rounded border border-rule object-contain bg-white" />
              )}
              <textarea
                aria-label={`Claim ${i + 1}`}
                value={c.text}
                disabled={disabled}
                onChange={(e) => edit(c.key, e.target.value.replace(/\n/g, " "))}
                rows={Math.max(1, Math.ceil(c.text.length / 70))}
                className="min-w-0 flex-1 resize-none bg-transparent leading-relaxed outline-none focus-visible:outline-2"
              />
              {bluffLab && (
                <label className={`shrink-0 cursor-pointer rounded-full border px-2.5 py-1 text-sm ${isBluff ? "border-bluff bg-bluff text-white" : "border-rule text-ink-soft hover:border-bluff"}`}>
                  <input type="radio" name="bluff" className="sr-only" checked={isBluff} disabled={disabled} onChange={() => setBluffKey(c.key)} />
                  🎭 {isBluff ? "My bluff" : "Mark as bluff"}
                </label>
              )}
              <button type="button" onClick={() => remove(c.key)} disabled={disabled} className="shrink-0 px-1 text-ink-soft hover:text-pen" aria-label={`Delete claim ${i + 1}`}>
                ✕
              </button>
            </li>
          );
        })}
      </ol>

      <div className="mt-3 rounded-lg border-2 border-ink bg-white p-3 focus-within:shadow-[3px_3px_0_var(--color-ink)]">
        <label htmlFor="draft" className="sr-only">Write a claim</label>
        <textarea
          id="draft" value={draft} disabled={disabled} autoFocus rows={3}
          onChange={(e) => onDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); flush(); }
          }}
          onBlur={() => { if (draft.trim().length > 20) flush(); }}
          placeholder={claims.length ? "Keep going. Each sentence becomes a card." : "Start writing. Each sentence you finish becomes a card…"}
          className="w-full resize-none bg-transparent text-lg leading-relaxed outline-none"
        />
        <div className="flex items-center justify-between gap-3 text-sm text-ink-soft">
          <span>Press Enter or end a sentence with a full stop to make a card.</span>
          <span className="flex flex-wrap gap-2">
          {!sketching && sketches < MAX_SKETCHES && (
            <button type="button" onClick={() => setSketching(true)} disabled={disabled} className="rounded-full border border-ink px-3 py-1 font-bold text-ink">
              Draw it instead
            </button>
          )}
          {voiceOk && (
            <button type="button" onClick={toggleVoice} disabled={disabled} aria-pressed={listening}
              className={`rounded-full border px-3 py-1 font-bold ${listening ? "border-pen bg-pen text-white" : "border-ink text-ink"}`}>
              {listening ? "● Listening… tap to stop" : "🎤 Say it instead"}
            </button>
          )}
          </span>
        </div>
      </div>
      {sketching && (
        <SketchPad
          onCancel={() => setSketching(false)}
          onAdd={(caption, png) => {
            setClaims([...claimsRef.current, { key: newKey(), text: caption, sketch: png }]);
            setSketching(false);
          }}
        />
      )}
    </div>
  );
}
