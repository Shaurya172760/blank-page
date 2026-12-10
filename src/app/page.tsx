"use client";

import { useEffect, useRef, useState } from "react";
import type { CheckResult, KeyPoint } from "@/lib/engine/types";
import { DEMO_NOTES, DEMO_RESULT, DEMO_TOPIC, DEMO_WRITEUP } from "@/lib/demo";
import { Results } from "@/components/Results";
import { MAX_NOTES_CHARS } from "@/lib/limits";

type Step = "setup" | "write" | "checking" | "results";
type KP = { topic: string; keyPoints: KeyPoint[] };

const TIMERS = [
  { label: "5 min", secs: 300 },
  { label: "10 min", secs: 600 },
  { label: "15 min", secs: 900 },
  { label: "No timer", secs: 0 },
];

export default function Home() {
  const [step, setStep] = useState<Step>("setup");
  const [topic, setTopic] = useState("");
  const [notes, setNotes] = useState("");
  const [timer, setTimer] = useState(600);
  const [writeup, setWriteup] = useState("");
  const [result, setResult] = useState<CheckResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [easyRead, setEasyRead] = useState(false);
  const [demo, setDemo] = useState(false);
  const [reading, setReading] = useState(false);
  const [fileNote, setFileNote] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const kpPromise = useRef<Promise<KP | null> | null>(null);

  // Restore the reading preference.
  useEffect(() => {
    try {
      setEasyRead(localStorage.getItem("bp-easy-read") === "1");
    } catch {}
  }, []);
  const toggleEasy = () => {
    setEasyRead((v) => {
      try { localStorage.setItem("bp-easy-read", v ? "0" : "1"); } catch {}
      return !v;
    });
  };

  const startWriting = () => {
    setError(null);
    if (notes.trim().length < 80) {
      setError("Paste at least a paragraph of your notes so there is something to check against.");
      return;
    }
    // Start reading the notes while the student writes, so marking is faster later.
    kpPromise.current = demo
      ? Promise.resolve({ topic: DEMO_TOPIC, keyPoints: DEMO_RESULT.keyPoints })
      : fetch("/api/keypoints", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ notes }) })
          .then(async (r) => (r.ok ? ((await r.json()) as KP) : null))
          .catch(() => null);
    setWriteup(demo ? DEMO_WRITEUP : "");
    setStep("write");
  };

  const check = async () => {
    setError(null);
    if (writeup.trim().length < 20) {
      setError("Write a little more first. Even a few lines is enough to check.");
      return;
    }
    setStep("checking");
    if (demo) {
      await new Promise((r) => setTimeout(r, 1200));
      setResult(DEMO_RESULT);
      setStep("results");
      return;
    }
    try {
      const kp = await kpPromise.current;
      const res = await fetch("/api/check", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ notes, writeup, keyPoints: kp ?? undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Marking failed.");
      if (topic.trim()) data.topic = topic.trim();
      setResult(data);
      setStep("results");
    } catch (e) {
      setError(`${(e as Error).message} Your writing is still here, so you can try again.`);
      setStep("write");
    }
  };

  const loadDemo = () => {
    setDemo(true);
    setTopic(DEMO_TOPIC);
    setNotes(DEMO_NOTES);
    setTimer(0);
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setError(null);
    setFileNote(null);
    const title = f.name.replace(/\.[^.]+$/, "");
    if (/\.(txt|md)$/i.test(f.name)) {
      setNotes(await f.text());
      setDemo(false);
      if (!topic) setTopic(title);
      setFileNote(`Loaded ${f.name}.`);
      return;
    }
    setReading(true);
    try {
      // Read the file here in the browser: it is never uploaded, so size isn't limited by the server.
      const { extractNotes, MAX_UPLOAD_BYTES } = await import("@/lib/extract");
      if (f.size > MAX_UPLOAD_BYTES) throw new Error("That file is over 10 MB. Upload just the chapters you're revising.");
      const data = await extractNotes(await f.arrayBuffer(), f.name, f.type);
      setNotes(data.text);
      setDemo(false);
      if (!topic) setTopic(title);
      setFileNote(`Loaded ${f.name}${data.pages ? ` (${data.pages} ${data.pages === 1 ? "page" : "pages"})` : ""}. Check the text below looks right.`);
    } catch (e) {
      setError((e as Error).message || "Couldn't read that file. Try another format, or paste the text.");
    } finally {
      setReading(false);
    }
  };

  return (
    <div className={easyRead ? "easy-read" : ""}>
      <header className="border-b border-rule bg-white">
        <div className="mx-auto max-w-6xl px-5 py-4 flex items-center justify-between gap-4">
          <button onClick={() => { setStep("setup"); setResult(null); }} className="text-2xl font-bold tracking-tight">
            Blank Page
          </button>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={easyRead} onChange={toggleEasy} className="size-4 accent-ink" />
            Easier reading
          </label>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-10">
        {error && (
          <p role="alert" className="mb-6 rounded-md border-l-4 border-pen bg-pen-wash p-4">{error}</p>
        )}

        {step === "setup" && (
          <section className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
            <div className="max-w-md">
              <h1 className="text-4xl font-bold leading-tight">Write what you remember. See what you missed.</h1>
              <p className="mt-4 text-lg text-ink-soft">
                Add your notes, then close them. Write everything you can remember on a blank page.
                Blank Page marks it against your own notes: what you got, what you missed and what’s wrong.
              </p>
              <p className="mt-4 text-ink-soft">
                Recalling from memory beats rereading, but only if you find out what you got wrong. That’s the part this does.
              </p>
              <button onClick={loadDemo} className="mt-6 font-bold underline underline-offset-4">
                Try it with sample notes on photosynthesis
              </button>
            </div>

            <form
              className="space-y-5"
              onSubmit={(e) => { e.preventDefault(); startWriting(); }}
            >
              <div>
                <label htmlFor="topic" className="block font-bold">Topic</label>
                <input
                  id="topic" value={topic} onChange={(e) => setTopic(e.target.value)}
                  placeholder="For example: Causes of the First World War"
                  className="mt-1 w-full rounded-md border border-rule bg-white px-3 py-2"
                />
              </div>
              <div>
                <div className="flex items-baseline justify-between gap-3">
                  <label htmlFor="notes" className="block font-bold">Your notes</label>
                  <label className="text-sm font-bold underline underline-offset-4 cursor-pointer focus-within:outline focus-within:outline-2">
                    {reading ? "Reading file…" : "Upload PDF, Word or text"}
                    <input
                      type="file" disabled={reading} className="sr-only"
                      accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                      onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }}
                    />
                  </label>
                </div>
                <textarea
                  id="notes" value={notes} onChange={(e) => { setNotes(e.target.value); setDemo(false); }}
                  onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => { e.preventDefault(); setDragging(false); onFile(e.dataTransfer.files?.[0]); }}
                  rows={12} disabled={reading}
                  placeholder="Paste your class notes or a textbook section, or drop a PDF, Word or text file here."
                  className={`mt-1 w-full rounded-md border bg-white p-3 ${dragging ? "border-ink border-2 border-dashed" : "border-rule"}`}
                />
                {fileNote && <p className="text-sm text-tick" role="status">{fileNote}</p>}
                {notes.length > MAX_NOTES_CHARS && (
                  <p className="text-sm text-half">
                    These notes are longer than about 25 pages, so only the first {MAX_NOTES_CHARS.toLocaleString()} characters will be used.
                    Split them into parts for best results.
                  </p>
                )}
                <p className="text-sm text-ink-soft">
                  Files are read on your device and never uploaded. Up to 10 MB and about 25 pages of notes. Notes are only used to mark this page and aren’t stored.
                </p>
              </div>
              <fieldset>
                <legend className="font-bold">Time limit</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {TIMERS.map((t) => (
                    <label key={t.secs} className={`cursor-pointer rounded-md border px-3 py-1.5 ${timer === t.secs ? "border-ink bg-ink text-white" : "border-rule bg-white"}`}>
                      <input type="radio" name="timer" className="sr-only" checked={timer === t.secs} onChange={() => setTimer(t.secs)} />
                      {t.label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <button type="submit" className="rounded-md bg-ink text-white px-6 py-3 text-lg font-bold hover:bg-ink-soft">
                Hide my notes and start writing
              </button>
            </form>
          </section>
        )}

        {(step === "write" || step === "checking") && (
          <WriteStep
            topic={topic || "your topic"}
            seconds={timer}
            value={writeup}
            onChange={setWriteup}
            onDone={check}
            busy={step === "checking"}
          />
        )}

        {step === "results" && result && (
          <Results
            writeup={writeup}
            result={result}
            onRetry={() => { setWriteup(""); setResult(null); setStep("write"); }}
            onNew={() => { setStep("setup"); setResult(null); setNotes(""); setTopic(""); setDemo(false); }}
          />
        )}
      </main>
    </div>
  );
}

function WriteStep({ topic, seconds, value, onChange, onDone, busy }: {
  topic: string; seconds: number; value: string;
  onChange: (v: string) => void; onDone: () => void; busy: boolean;
}) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    if (!seconds || busy) return;
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [seconds, busy]);
  const words = value.trim() ? value.trim().split(/\s+/).length : 0;
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");

  return (
    <section aria-labelledby="write-h" className="mx-auto max-w-3xl">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 id="write-h" className="text-3xl font-bold">{topic}</h1>
          <p className="text-ink-soft">Write everything you remember. Facts, steps, causes, examples. Don’t look anything up.</p>
        </div>
        {seconds > 0 && (
          <p className={`text-2xl font-bold tabular-nums ${left === 0 ? "text-pen" : ""}`} aria-live={left <= 10 ? "polite" : "off"}>
            {left === 0 ? "Time’s up" : `${mm}:${ss}`}
          </p>
        )}
      </div>
      <label htmlFor="page" className="sr-only">Your page</label>
      <textarea
        id="page" value={value} onChange={(e) => onChange(e.target.value)} disabled={busy}
        autoFocus rows={16} spellCheck={false}
        className="ruled mt-4 w-full resize-y rounded-md border border-rule text-lg shadow-sm"
        placeholder="Start anywhere…"
      />
      <div className="mt-3 flex items-center justify-between">
        <p className="text-sm text-ink-soft">{words} words</p>
        <button onClick={onDone} disabled={busy} className="rounded-md bg-pen text-white px-6 py-3 text-lg font-bold disabled:opacity-60">
          {busy ? "Marking your page…" : "Mark my page"}
        </button>
      </div>
    </section>
  );
}
