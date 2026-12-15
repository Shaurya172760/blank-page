"use client";

import { FixPractice } from "./FixPractice";
import { BOARDS, type Board } from "@/lib/notes/boards";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Block, InkBlock, Note, TextBlock } from "@/lib/notes/model";
import { joinWrappedLines, tidyBlocks } from "@/lib/notes/blocks";
import { segments, sentenceHash } from "@/lib/notes/text";
import { extractNotes } from "@/lib/extract";
import { TextBlockEditor, type Mark } from "./TextBlockEditor";
import { InkBlockEditor } from "./InkBlockEditor";
import { AgeGate } from "./AgeGate";
import { MathText } from "@/components/MathText";
import { hasMath } from "@/lib/text/math";
import { Bar, NoteEditorSkeleton, Spinner } from "@/components/site/Loading";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";

type Status = "ok" | "flag" | "not_checkable" | "unconfirmed" | "noise";
interface Check {
  status: Status;
  category?: string;
  span?: string;
  hints?: [string, string];
  source?: { title: string; url?: string; quote: string };
}
type Mode = "live" | "finish" | "off";

const CATEGORY_LABEL: Record<string, string> = {
  number: "a number", date: "a date", name: "a name", place: "a place", term: "a term", cause: "cause and effect",
  definition: "a definition", process: "a step in a process", other: "a detail",
};

let blockSeq = 0;
const newId = (p: string) => `${p}${Date.now().toString(36)}${(blockSeq++).toString(36)}`;

export function NoteEditor({ id }: { id: string }) {
  const router = useRouter();
  const [note, setNote] = useState<Note | null>(null);
  const [mine, setMine] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [title, setTitle] = useState("");
  const [board, setBoard] = useState<Board | null>(null);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [source, setSource] = useState<Note["source"]>(null);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [dismissReasons, setDismissReasons] = useState<Record<string, string>>({});
  const [practice, setPractice] = useState<{ hash: string; wrong: string; correct: string }[]>([]);
  // "I'm sure it's right" asks why first; "Show the answer" waits for a fix or a pause.
  const [asking, setAsking] = useState<Record<string, string>>({});
  const [unlocked, setUnlocked] = useState<Record<string, boolean>>({});
  const version = useRef(0);
  const [save, setSave] = useState<"saved" | "saving" | "unsaved" | "error">("saved");
  const [saveError, setSaveError] = useState("");
  const lastSaved = useRef("");

  const [mode, setMode] = useState<Mode>("live");
  const [useSource, setUseSource] = useState(false);
  const [checks, setChecks] = useState<Record<string, Check>>({});
  const pending = useRef(new Set<string>());
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState("");
  const [needAge, setNeedAge] = useState(false);

  const [hintLevel, setHintLevel] = useState<Record<string, number>>({});
  const [revealed, setRevealed] = useState<Record<string, { correct?: string; why?: string }>>({});
  const [changed, setChanged] = useState<{ hash: string; text: string }[]>([]);
  const [convert, setConvert] = useState<{ blockId: string; text: string; busy: boolean; error: string; unreadable: number } | null>(null);
  const [share, setShare] = useState<{ code: string; expiresAt: number } | null>(null);
  const [uploadError, setUploadError] = useState("");
  const textRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  // ---------- load ----------
  useEffect(() => {
    try { const m = localStorage.getItem("bp-check-mode"); if (m === "live" || m === "finish" || m === "off") setMode(m); } catch {}
    fetch(`/api/notes/${id}`).then(async (r) => {
      const d = await r.json();
      if (!r.ok) return setLoadError(d.error ?? "This note couldn't be opened.");
      const n = d.note as Note;
      setNote(n); setMine(d.mine); setTitle(n.title); setBoard(n.board ?? null); setBlocks(tidyBlocks(n.blocks, () => newId("t"))); setSource(n.source ?? null);
      setDismissed(n.dismissed ?? []); setDismissReasons(n.dismissReasons ?? {}); setPractice(n.practice ?? []);
      setUseSource(!!n.source); version.current = n.version;
      lastSaved.current = JSON.stringify({ title: n.title, board: n.board ?? null, blocks: n.blocks, source: n.source ?? null, dismissed: n.dismissed ?? [], openFlags: n.openFlags ?? [], dismissReasons: n.dismissReasons ?? {}, practice: n.practice ?? [] });
    }).catch(() => setLoadError("This note couldn't be opened. Check your connection."));
  }, [id]);

  const setModePref = (m: Mode) => { setMode(m); try { localStorage.setItem("bp-check-mode", m); } catch {} };

  // ---------- sentences and flags ----------
  const textBlocks = blocks.filter((b): b is TextBlock => b.kind === "text");
  const segs = useMemo(() => textBlocks.map((b) => ({ block: b, segs: segments(b.text).map((s) => ({ ...s, hash: sentenceHash(s.text) })) })), [textBlocks]);
  const allSegs = segs.flatMap((x) => x.segs.map((s) => ({ ...s, blockId: x.block.id })));
  const flags = allSegs.filter((s) => checks[s.hash]?.status === "flag" && !dismissed.includes(s.hash));
  // Flags still open: checked ones, plus saved flags on sentences whose check hasn't come back yet.
  const openFlags = [...new Set(allSegs.filter((s) => !dismissed.includes(s.hash) && (checks[s.hash] ? checks[s.hash].status === "flag" : note?.openFlags?.includes(s.hash))).map((s) => s.hash))];
  const counts = useMemo(() => {
    const done = allSegs.filter((s) => checks[s.hash]);
    return {
      checked: done.length,
      flagged: openFlags.length,
      unchecked: done.filter((s) => ["unconfirmed", "not_checkable", "noise"].includes(checks[s.hash].status)).length,
    };
  }, [allSegs, checks, openFlags.length]);

  // Remember flagged sentences that the student has since rewritten, so they can see the correction.
  const lastFlags = useRef<{ hash: string; text: string }[]>([]);
  useEffect(() => {
    const now = new Set(allSegs.map((s) => s.hash));
    const gone = lastFlags.current.filter((f) => !now.has(f.hash));
    if (gone.length) {
      setChanged((c) => [...gone, ...c.filter((x) => !gone.some((g) => g.hash === x.hash))].slice(0, 3));
      for (const g of gone) void keepAsPractice(g.text, g.hash);
    }
    lastFlags.current = flags.map((f) => ({ hash: f.hash, text: f.text }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocks, checks]);

  // ---------- checking ----------
  const runCheck = useCallback(async (finish: boolean) => {
    if (!note || mode === "off") return;
    const want: { hash: string; text: string }[] = [];
    for (const b of blocks) {
      if (b.kind !== "text") continue;
      for (const s of segments(b.text, finish)) {
        if (!s.complete) continue;
        const hash = sentenceHash(s.text);
        if (checks[hash] || pending.current.has(hash) || want.some((w) => w.hash === hash)) continue;
        want.push({ hash, text: s.text });
      }
    }
    if (!want.length) return;
    const batch = want.slice(0, 40);
    batch.forEach((w) => pending.current.add(w.hash));
    setChecking(true); setCheckError("");
    try {
      const r = await fetch("/api/notes/check", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ noteId: note.id, sentences: batch.map((w) => w.text), topic: title, useSource: useSource && !!source }),
      });
      const d = await r.json();
      if (r.status === 428) { setNeedAge(true); return; }
      if (!r.ok) { setCheckError(d.error ?? "Checks paused. They'll resume when you keep writing."); return; }
      setChecks((c) => { const next = { ...c }; batch.forEach((w, i) => { if (d.results?.[i]) next[w.hash] = d.results[i]; }); return next; });
    } catch {
      setCheckError("Checks paused: no connection.");
    } finally {
      batch.forEach((w) => pending.current.delete(w.hash));
      setChecking(false);
    }
  }, [note, mode, blocks, checks, title, useSource, source]);

  // Live: check finished sentences a moment after typing stops.
  const textKey = textBlocks.map((b) => b.text).join("\u0001");
  useEffect(() => {
    if (mode !== "live" || !note) return;
    const t = setTimeout(() => runCheck(false), 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [textKey, mode, note, useSource]);

  // A different source means different answers.
  const firstSource = useRef(true);
  useEffect(() => {
    if (firstSource.current) { firstSource.current = false; return; }
    setChecks({});
  }, [useSource, source?.text]);

  // ---------- saving ----------
  const payloadNow = () => JSON.stringify({ title, board, blocks, source, dismissed, openFlags, dismissReasons, practice });
  const saveNow = async (): Promise<boolean> => {
    if (!note || !mine) return true;
    const payload = payloadNow();
    if (payload === lastSaved.current) return true;
    setSave("saving");
    try {
      const r = await fetch(`/api/notes/${note.id}`, {
        method: "PUT", headers: { "content-type": "application/json" },
        body: JSON.stringify({ title, board, blocks, source, dismissed, openFlags, dismissReasons, practice, version: version.current }),
      });
      const d = await r.json();
      if (!r.ok) { setSave("error"); setSaveError(d.error ?? "Not saved."); return false; }
      version.current = d.version; lastSaved.current = payload; setSave("saved"); setSaveError("");
      return true;
    } catch { setSave("error"); setSaveError("Not saved: no connection. Keep this tab open."); return false; }
  };
  useEffect(() => {
    if (!note || !mine) return;
    if (payloadNow() === lastSaved.current) return;
    setSave("unsaved");
    const t = setTimeout(() => { void saveNow(); }, 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, board, blocks, source, dismissed, openFlags.join(","), dismissReasons, practice]);

  // Leaving: the back button saves first; closing the tab with unsaved changes asks first.
  const [leaving, setLeaving] = useState(false);
  const goBack = async () => {
    setLeaving(true);
    const ok = await saveNow();
    setLeaving(false);
    if (ok) router.push("/notes");
  };
  const [confirmDel, setConfirmDel] = useState(false);
  const deleteNote = async () => {
    if (!note) return;
    const r = await fetch(`/api/notes/${note.id}`, { method: "DELETE" });
    if (r.ok) { lastSaved.current = payloadNow(); unsavedOut.current = null; router.push("/notes"); }
    else { setConfirmDel(false); setSave("error"); setSaveError("The note couldn't be deleted. Try again."); }
  };
  // The tab title follows the note's title, so open tabs and history are easy to tell apart.
  useEffect(() => { if (note) document.title = `${title.trim() || "Untitled note"} | Blank Page`; }, [title, note]);
  // Leaving by a link (the header, say) doesn't fire beforeunload, so unsaved changes are sent on the way out.
  const unsavedOut = useRef<{ url: string; body: string } | null>(null);
  useEffect(() => {
    unsavedOut.current = note && mine && payloadNow() !== lastSaved.current
      ? { url: `/api/notes/${note.id}`, body: JSON.stringify({ title, board, blocks, source, dismissed, openFlags, dismissReasons, practice, version: version.current }) }
      : null;
  });
  useEffect(() => () => {
    // A link inside the app keeps the page alive, so an ordinary request finishes after this unmounts.
    const p = unsavedOut.current;
    if (p) fetch(p.url, { method: "PUT", headers: { "content-type": "application/json" }, body: p.body }).catch(() => {});
  }, []);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (mine && note && payloadNow() !== lastSaved.current) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  });

  // ---------- block editing ----------
  const setBlock = (b: Block) => setBlocks((bs) => bs.map((x) => (x.id === b.id ? b : x)));
  // A pad is "open" until its writing has been converted to text.
  const openPad = blocks.some((b) => b.kind === "ink" && !blocks.some((t) => t.kind === "text" && t.fromInk === b.id));
  const addInk = () => {
    const id = newId("i");
    setBlocks((bs) => tidyBlocks([...bs, { id, kind: "ink", width: 1000, height: 600, strokes: [] }], () => newId("t")));
    requestAnimationFrame(() => document.getElementById(`pad-${id}`)?.scrollIntoView({ block: "center" }));
  };
  // Sections are kept tidy (see tidyBlocks): no empty typing box beside anything else (a pad added
  // to a new note replaces it), and typed sections side by side are joined.
  const tidy = () => setBlocks((bs) => tidyBlocks(bs, () => newId("t")));
  const removeBlock = (bid: string) => setBlocks((bs) => tidyBlocks(bs.filter((x) => x.id !== bid && !(x.kind === "text" && x.fromInk === bid)), () => newId("t")));

  const doConvert = async (blockId: string, png: string) => {
    setConvert({ blockId, text: "", busy: true, error: "", unreadable: 0 });
    try {
      const r = await fetch("/api/notes/transcribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ png }) });
      const d = await r.json();
      if (r.status === 428) { setNeedAge(true); setConvert(null); return; }
      if (!r.ok) return setConvert({ blockId, text: "", busy: false, error: d.error ?? "Couldn't read that.", unreadable: 0 });
      setConvert({ blockId, text: joinWrappedLines(d.text ?? ""), busy: false, error: "", unreadable: d.unreadable ?? 0 });
    } catch {
      setConvert({ blockId, text: "", busy: false, error: "Couldn't reach the reader. Check your connection.", unreadable: 0 });
    }
  };

  // "Add to my notes": the text read from the pad goes into your typed notes where the pad was,
  // and the pad goes. Typed text either side joins up with it, so the note stays one typing box.
  const acceptConvert = () => {
    const text = convert?.text.trim();
    if (!convert || !text) return setConvert(null);
    const at = blocks.findIndex((b) => b.id === convert.blockId);
    const prev = blocks[at - 1];
    const tb: TextBlock = { id: newId("t"), kind: "text", text };
    const target = prev && prev.kind === "text" && !prev.fromInk ? prev : tb;
    const before = target === prev ? (prev as TextBlock).text : "";
    setBlocks((bs) => tidyBlocks(
      bs.flatMap((b) => (b.id === convert.blockId ? [tb] : b.kind === "text" && b.fromInk === convert.blockId ? [] : [b])),
      () => newId("t"),
    ));
    setConvert(null);
    // Show where it went: the cursor lands at the end of the added text.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const el = textRefs.current[target.id];
      if (!el) return;
      const end = (before.trim() ? before.length + 1 : 0) + text.length;
      el.focus(); el.setSelectionRange(end, end); el.scrollIntoView({ block: "center" });
    }));
  };

  const upload = async (file: File) => {
    setUploadError("");
    try {
      const { text } = await extractNotes(await file.arrayBuffer(), file.name, file.type);
      setSource({ name: file.name.slice(0, 200), text: text.slice(0, 100_000) });
      setUseSource(true);
    } catch (err) {
      setUploadError((err as Error).message || "That file couldn't be read.");
    }
  };

  // A sentence the student fixed becomes a practice question: "what was wrong with this?"
  const keepAsPractice = async (sentence: string, hash: string) => {
    if (!note || practice.some((p) => p.hash === hash)) return;
    try {
      const r = await fetch("/api/notes/reveal", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ noteId: note.id, sentence, useSource: useSource && !!source }) });
      if (!r.ok) return;
      const d = await r.json();
      if (d.correct) setPractice((p) => [{ hash, wrong: sentence, correct: d.correct }, ...p.filter((x) => x.hash !== hash)].slice(0, 60));
    } catch {}
  };

  const keepMine = (f: { hash: string; text: string }) => {
    const why = (asking[f.hash] ?? "").trim();
    setDismissReasons((r) => ({ ...r, [f.hash]: why }));
    setDismissed((d) => [...d, f.hash]);
    setAsking((a) => { const { [f.hash]: _, ...rest } = a; return rest; });
    // Counted, without who sent it, so wrong flags can be found.
    void fetch("/api/dispute", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "flag", topic: title || "Untitled", text: f.text, mark: "flagged", evidence: checks[f.hash]?.source?.quote ?? null, reason: why }) }).catch(() => {});
  };

  const reveal = async (sentence: string, hash: string) => {
    if (!note) return;
    const r = await fetch("/api/notes/reveal", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ noteId: note.id, sentence, useSource: useSource && !!source }) });
    const d = await r.json();
    setRevealed((x) => ({ ...x, [hash]: r.ok ? d : { why: d.error ?? "No correction stored." } }));
  };

  const makeShare = async () => {
    if (!note) return;
    const r = await fetch(`/api/notes/${note.id}/share`, { method: "POST" });
    if (r.ok) setShare(await r.json());
  };

  if (loadError) return <div className="measure"><p role="alert" className="sheet p-5">{loadError}</p><Link href="/notes" className="btn mt-4">Back to my notes</Link></div>;
  if (!note) return <NoteEditorSkeleton />;

  const marksFor = (b: TextBlock): Mark[] =>
    flags.filter((f) => f.blockId === b.id).map((f, i) => {
      const span = checks[f.hash]?.span;
      const off = span ? f.text.indexOf(span) : -1;
      return off >= 0 ? { start: f.start + off, end: f.start + off + span!.length, n: i } : { start: f.start, end: f.end, n: i };
    });

  const shown = flags.slice(0, 3);

  return (
    <div className="split split-nohead">
      <div className="split-body min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* "My notes" saves the note before it leaves. */}
          <Breadcrumbs className="min-w-0" trail={[{ label: "My notes", href: "/notes", onClick: () => { if (!leaving) void goBack(); } }, { label: title.trim() || "Untitled note" }]} />
          <p className="text-sm text-muted" role="status">
            {!mine ? `Shared by ${note.ownerName}. You can read and blurt from it.` : leaving || save === "saving" ? "Saving…" : save === "saved" ? "Saved" : save === "unsaved" ? "Unsaved changes" : saveError}
          </p>
        </div>

        <label htmlFor="note-title" className="sr-only">Title</label>
        <input id="note-title" value={title} readOnly={!mine} maxLength={120} onChange={(e) => setTitle(e.target.value)}
          placeholder="Title, like Photosynthesis or The causes of WW1"
          className="mt-4 w-full border-b border-ink bg-transparent pb-2 font-display text-[length:var(--text-2xl)] font-bold tracking-[-0.03em] text-ink outline-none placeholder:text-muted focus-visible:border-focus" />

        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          <label htmlFor="note-board" className="text-muted">Course</label>
          <select id="note-board" value={board ?? ""} disabled={!mine}
            onChange={(e) => { const v = (e.target.value || null) as Board | null; setBoard(v); try { if (v) localStorage.setItem("bp-board", v); } catch {} }}
            className="field w-auto! py-1 text-sm">
            <option value="">Not set</option>
            {BOARDS.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
          </select>
          <span className="text-muted">With a friend on another course, neither of you is marked down for what only the other's course covers.</span>
        </div>

        <div className="mt-6 space-y-6">
          {blocks.map((b) => b.kind === "text" ? (
            <div key={b.id}>
            <TextBlockEditor
              ref={(el) => { textRefs.current[b.id] = el; }}
              value={b.text}
              marks={marksFor(b)}
              readOnly={!mine}
              fromInk={!!b.fromInk}
              label={b.fromInk ? "Text from your writing pad" : "Your notes"}
              placeholder={blocks.length === 1 ? "Write your notes in your own words. Each sentence is checked when you finish it." : "Keep writing…"}
              onChange={(text) => setBlock({ ...b, text })}
              onBlur={() => { tidy(); if (mode === "live") runCheck(true); }}
            />
            {hasMath(b.text) && (
              <div className="mt-2 border-l-2 border-rule pl-3 text-sm" aria-label="How your maths looks">
                <p className="text-xs text-muted">Maths preview</p>
                <p className="mt-1 whitespace-pre-wrap"><MathText text={b.text} /></p>
              </div>
            )}
            </div>
          ) : (
            <div key={b.id} id={`pad-${b.id}`}>
              <InkBlockEditor block={b as InkBlock} disabled={!mine} onChange={setBlock} onRemove={() => removeBlock(b.id)} onConvert={(png) => doConvert(b.id, png)} />
              {convert?.blockId === b.id && (
                <div className="sheet mt-3 p-4" aria-live="polite">
                  {convert.busy ? (<div aria-busy="true"><p className="flex items-center gap-2" role="status"><Spinner /> Reading what you wrote…</p><div className="mt-3 grid gap-2" aria-hidden><Bar w={92} /><Bar w={74} /><Bar w={83} /></div></div>) : convert.error ? (
                    <p role="alert">{convert.error} <button type="button" onClick={() => setConvert(null)} className="underline">Close</button></p>
                  ) : (
                    <>
                      <label htmlFor={`conv-${b.id}`} className="font-semibold text-ink">Is this what you wrote?</label>
                      <p className="text-sm text-muted">Fix anything the reader got wrong. Leave your own mistakes in: that's what the check is for. Adding it puts the text into your notes in place of the pad.{convert.unreadable ? ` ${convert.unreadable} word${convert.unreadable === 1 ? "" : "s"} couldn't be read and show as [?].` : ""}</p>
                      <textarea id={`conv-${b.id}`} value={convert.text} onChange={(e) => setConvert({ ...convert, text: e.target.value })} rows={Math.min(12, Math.max(3, convert.text.split("\n").length + 1))} className="field mt-2" />
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button type="button" onClick={acceptConvert} className="btn btn-primary btn-sm">Add to my notes</button>
                        <button type="button" onClick={() => setConvert(null)} className="btn btn-sm">Cancel</button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {mine && (
          <div className="mt-6 flex flex-wrap gap-2">
            {/* One open pad at a time: the button comes back once the pad is converted to text or removed. */}
            {!openPad && <button type="button" onClick={addInk} className="btn">Add a writing pad</button>}
          </div>
        )}

        <section aria-labelledby="use-h" className="mt-12 border-t border-ink pt-6">
          <h2 id="use-h" className="text-xl">Use these notes</h2>
          <p className="mt-1 text-sm text-muted">Sentences still flagged are left out of the answer key, so nobody is marked against a mistake.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href={`/?note=${note.id}`} className="btn btn-primary">Blurt solo</Link>
            <Link href={`/room?note=${note.id}`} className="btn">Blurt with a friend</Link>
            {mine && <button type="button" onClick={makeShare} className="btn">Share with a friend</button>}
          </div>
          {share && (
            <p className="mt-3" role="status">
              Give your friend this code: <span className="font-mono text-lg font-semibold tracking-[0.12em] text-ink">{share.code}</span>. They enter it under My notes. It works for 7 days.
            </p>
          )}
        </section>

        {mine && (
          <section aria-labelledby="del-h" className="mt-12 border-t border-rule pt-6">
            <h2 id="del-h" className="sr-only">Delete this note</h2>
            {!confirmDel
              ? <button type="button" onClick={() => setConfirmDel(true)} className="btn btn-sm">Delete this note</button>
              : <p role="alert" className="flex flex-wrap items-center gap-2">Delete “{title || "Untitled"}”? It can&apos;t be undone, and friends you shared it with lose it too.
                  <button type="button" onClick={deleteNote} className="btn btn-primary btn-sm">Delete note</button>
                  <button type="button" onClick={() => setConfirmDel(false)} className="btn btn-sm">Keep it</button></p>}
          </section>
        )}
      </div>

      <aside aria-labelledby="check-h" className="split-rail lg:border-l lg:border-rule lg:pl-8">
        <h2 id="check-h" className="text-xl">Checks</h2>
        <div role="group" aria-label="When to check" className="mt-3 flex flex-wrap gap-2">
          {([["live", "As I write"], ["finish", "When I ask"], ["off", "Off"]] as const).map(([m, label]) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setModePref(m)} className="chip">{label}</button>
          ))}
        </div>
        {mode === "finish" && <button type="button" onClick={() => runCheck(true)} disabled={checking} className="btn btn-primary btn-sm mt-3">Check my notes</button>}

        <div className="mt-4 text-sm">
          <p className="font-semibold text-ink">Checked against</p>
          <div role="group" aria-label="Checked against" className="mt-2 flex flex-wrap gap-2">
            <button type="button" aria-pressed={!useSource} onClick={() => setUseSource(false)} className="chip">Trusted websites</button>
            {source && <button type="button" aria-pressed={useSource} onClick={() => setUseSource(true)} className="chip max-w-full truncate">{source.name}</button>}
          </div>
          {mine && (
            <label className="mt-2 inline-block cursor-pointer text-sm font-semibold underline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus">
              {source ? "Replace the chapter" : "Upload your chapter or handout"}
              <input type="file" accept=".pdf,.docx,.txt,.md,text/plain,application/pdf" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
            </label>
          )}
          {uploadError && <p role="alert" className="mt-1">{uploadError}</p>}
          <p className="mt-2 text-muted">{useSource && source ? "Your notes are checked against the file you uploaded." : <>Your notes are checked against NCERT, OpenStax, Khan Academy, BBC Bitesize, Britannica and a few more. <Link href="/sources" className="underline">See the full list and why</Link>.</>}</p>
        </div>

        {needAge && <div className="mt-4"><AgeGate onDone={() => { setNeedAge(false); runCheck(true); }} /></div>}

        <p className="mt-4 text-sm" role="status" aria-live="polite">
          {mode === "off" ? "Checks are off." : checking ? "Checking…" : counts.checked
            ? `${counts.checked} sentence${counts.checked === 1 ? "" : "s"} checked. ${counts.flagged ? `${counts.flagged} need${counts.flagged === 1 ? "s" : ""} a look.` : "Nothing contradicts the sources."}${counts.unchecked ? ` ${counts.unchecked} couldn't be checked.` : ""}`
            : "Finished sentences are checked a moment after you stop typing."}
        </p>
        {checkError && <p role="alert" className="mt-1 text-sm">{checkError}</p>}

        <ol className="ruled mt-4" aria-label="Sentences to look at">
          {shown.map((f) => {
            const c = checks[f.hash];
            const level = hintLevel[f.hash] ?? 1;
            const ans = revealed[f.hash];
            return (
              <li key={f.hash} className="py-4">
                <button type="button" onClick={() => { const el = textRefs.current[f.blockId]; if (el) { el.focus(); el.setSelectionRange(f.start, f.end); } }}
                  className="text-left text-ink underline decoration-wavy decoration-1 underline-offset-4 hover:decoration-2">
                  “{f.text.length > 140 ? f.text.slice(0, 137) + "…" : f.text}”
                </button>
                <p className="mt-2 text-sm text-muted">Might be wrong: {CATEGORY_LABEL[c.category ?? "other"]}</p>
                <p className="mt-1">{c.hints?.[0]}</p>
                {level >= 2 && <p className="mt-2">{c.hints?.[1]}</p>}
                {level >= 3 && c.source && (
                  <p className="from-notes mt-2 text-sm">
                    {c.source.url ? <a href={c.source.url} target="_blank" rel="noreferrer" className="font-semibold underline">{c.source.title}</a> : <span className="font-semibold">{c.source.title}</span>}: “{c.source.quote}”
                  </p>
                )}
                {ans && <p className="mt-2 border-l-2 border-ink pl-3 text-sm"><span className="font-semibold text-ink">{ans.correct}</span>{ans.why ? ` ${ans.why}` : ""}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  {level < 2 && <button type="button" onClick={() => setHintLevel((h) => ({ ...h, [f.hash]: 2 }))} className="btn btn-sm">Another hint</button>}
                  {level === 2 && <button type="button" onClick={() => {
                    setHintLevel((h) => ({ ...h, [f.hash]: 3 }));
                    setTimeout(() => setUnlocked((u) => ({ ...u, [f.hash]: true })), 45_000);
                  }} className="btn btn-sm">Show the source</button>}
                  {level >= 3 && !ans && unlocked[f.hash] && <button type="button" onClick={() => reveal(f.text, f.hash)} className="btn btn-sm">Show the answer</button>}
                  {asking[f.hash] === undefined && <button type="button" onClick={() => setAsking((a) => ({ ...a, [f.hash]: "" }))} className="btn btn-sm">I'm sure it's right</button>}
                </div>
                {level >= 3 && !ans && !unlocked[f.hash] && (
                  <p className="mt-2 text-sm text-muted">Try fixing the sentence yourself first. If you're still stuck, you can see the answer in under a minute.</p>
                )}
                {asking[f.hash] !== undefined && (
                  <div className="mt-3">
                    <label htmlFor={`why-${f.hash}`} className="text-sm font-semibold text-ink">Why are you sure? One line is enough.</label>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <input id={`why-${f.hash}`} value={asking[f.hash]} maxLength={200} autoFocus
                        onChange={(e) => setAsking((a) => ({ ...a, [f.hash]: e.target.value }))}
                        placeholder="For example: my teacher said so in class" className="field min-w-0 flex-1 py-1.5 text-sm" />
                      <button type="button" disabled={(asking[f.hash] ?? "").trim().length < 5} onClick={() => keepMine(f)} className="btn btn-sm">Keep my sentence</button>
                      <button type="button" onClick={() => setAsking((a) => { const { [f.hash]: _, ...rest } = a; return rest; })} className="text-sm text-muted underline underline-offset-4 hover:text-ink">Cancel</button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        {flags.length > shown.length && <p className="mt-2 text-sm text-muted">{flags.length - shown.length} more after you fix these.</p>}
        {shown.length > 0 && <p className="mt-3 text-sm text-muted">Fix the sentence in your notes. It's checked again when you finish it.</p>}

        {changed.length > 0 && (
          <div className="mt-6">
            <p className="text-sm font-semibold text-ink">You changed a flagged sentence</p>
            <ul className="ruled mt-2">
              {changed.map((c) => (
                <li key={c.hash} className="py-3 text-sm">
                  <span className="line-through">{c.text}</span>
                  {revealed[c.hash]
                    ? <p className="mt-1"><span className="font-semibold text-ink">{revealed[c.hash].correct}</span>{revealed[c.hash].why ? ` ${revealed[c.hash].why}` : ""}</p>
                    : <button type="button" onClick={() => reveal(c.text, c.hash)} className="mt-1 block font-semibold underline">Compare with the correct version</button>}
                </li>
              ))}
            </ul>
          </div>
        )}

        <FixPractice items={practice} />

        <p className="mt-6 text-xs text-muted">Checks are made by AI and can be wrong. A sentence is flagged only when a source contradicts it and the quote is confirmed. You decide what to change.</p>
      </aside>
    </div>
  );
}
