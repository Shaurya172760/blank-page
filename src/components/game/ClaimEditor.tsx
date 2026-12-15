"use client";

import { useEffect, useRef, useState } from "react";
import { splitSentences } from "@/lib/game/split";
import { SketchPad } from "./SketchPad";
import { isNoise } from "@/lib/engine/verify";
import { MathText } from "@/components/MathText";
import { hasMath } from "@/lib/text/math";

export interface DraftClaim { key: string; text: string; sketch?: string; /** The writer is guessing. */ unsure?: boolean }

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
 * sentence ends (". " or Enter). Cards can be edited, removed and, with bluffing on, one is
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
  const toggleUnsure = (key: string) => setClaims(claims.map((c) => (c.key === key ? { ...c, unsure: !c.unsure } : c)));
  const remove = (key: string) => {
    setClaims(claims.filter((c) => c.key !== key));
    if (bluffKey === key) setBluffKey(null);
  };

  return (
    <div>
      <ol className="ruled" aria-label="Your lines">
        {claims.map((c, i) => {
          const isBluff = bluffKey === c.key;
          return (
            <li key={c.key} className={`enter flex flex-wrap items-start gap-x-3 gap-y-2 py-3 ${isBluff ? "bg-paper-2" : ""}`}>
              <span className="line-no mt-1 w-7 shrink-0 text-right">{String(i + 1).padStart(2, "0")}</span>
              {c.sketch && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.sketch} alt={`Your sketch: ${c.text}`} className="h-16 w-28 shrink-0 rounded border border-rule object-contain bg-white" />
              )}
              <div className="min-w-0 flex-1">
              <textarea
                aria-label={`Claim ${i + 1}`}
                value={c.text}
                disabled={disabled}
                onChange={(e) => edit(c.key, e.target.value.replace(/\n/g, " "))}
                rows={Math.max(1, Math.ceil(c.text.length / 55))}
                aria-describedby={isNoise(c.text) ? `short-${c.key}` : undefined}
                className="w-full resize-none bg-transparent leading-relaxed outline-none [field-sizing:content] focus-visible:outline-2 focus-visible:outline-focus"
              />
              {hasMath(c.text) && <p className="mt-1 border-l-2 border-rule pl-3 text-ink-soft" aria-label="How your maths looks"><MathText text={c.text} /></p>}
              </div>
              {/* On a phone the line's controls drop under it, so the line keeps the full width. */}
              <div className="flex w-full flex-wrap items-center gap-2 pl-10 sm:w-auto sm:pl-0">
              {isNoise(c.text) && <span id={`short-${c.key}`} className="shrink-0 text-xs text-muted">too short to check</span>}
              {!isBluff && (
                <button type="button" aria-pressed={!!c.unsure} onClick={() => toggleUnsure(c.key)} disabled={disabled}
                  title="Tag lines you're guessing. Lines you were sure of but got wrong come first in your results."
                  className="chip chip-quiet shrink-0">
                  Not sure
                </button>
              )}
              {bluffLab && (
                <label className={`chip chip-quiet shrink-0 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-focus ${isBluff ? "!border-bluff !bg-bluff !text-white" : ""}`}>
                  <input type="radio" name="bluff" className="sr-only" checked={isBluff} disabled={disabled} onChange={() => setBluffKey(c.key)} />
                  {isBluff ? "My bluff" : "Mark as bluff"}
                </label>
              )}
              <button type="button" onClick={() => remove(c.key)} disabled={disabled} className="shrink-0 rounded-pill px-2 py-1 text-ink-soft hover:bg-pen-wash hover:text-pen active:bg-pen-wash" aria-label={`Delete claim ${i + 1}`}>
                ✕
              </button>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-1 flex items-start gap-3 border-b-2 border-ink py-3 focus-within:border-focus">
        <span aria-hidden className="line-no mt-1 w-7 shrink-0 text-right">{String(claims.length + 1).padStart(2, "0")}</span>
        <div className="min-w-0 flex-1">
        <label htmlFor="draft" className="sr-only">Write a claim</label>
        <textarea
          id="draft" value={draft} disabled={disabled} autoFocus rows={3}
          onChange={(e) => onDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); flush(); }
          }}
          onBlur={() => { if (draft.trim().length > 20) flush(); }}
          placeholder={claims.length ? "Keep going. Each sentence gets its own line." : "Start writing. Each sentence you finish gets its own numbered line…"}
          className="w-full resize-none bg-transparent text-lg leading-relaxed outline-none"
        />
        <div className="flex items-center justify-between gap-3 text-sm text-ink-soft">
          <span>Press Enter or end a sentence with a full stop to start a new line.</span>
          <span className="flex flex-wrap gap-2">
          {!sketching && sketches < MAX_SKETCHES && (
            <button type="button" onClick={() => setSketching(true)} disabled={disabled} className="btn btn-sm">
              Draw it instead
            </button>
          )}
          {voiceOk && (
            <button type="button" onClick={toggleVoice} disabled={disabled} aria-pressed={listening}
              className={`btn btn-sm ${listening ? "!bg-pen-wash !text-pen" : ""}`}>
              {listening ? "Listening. Tap to stop" : "Say it instead"}
            </button>
          )}
          </span>
        </div>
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
