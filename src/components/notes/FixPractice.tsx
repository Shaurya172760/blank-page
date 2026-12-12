"use client";

import { useState } from "react";

/**
 * Practice from your own fixes: each sentence you corrected after a flag comes back as a
 * question. Spotting the error again later is what makes the correction stick.
 */
export function FixPractice({ items }: { items: { hash: string; wrong: string; correct: string }[] }) {
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const [answer, setAnswer] = useState("");
  const [shown, setShown] = useState(false);
  const [score, setScore] = useState({ got: 0, done: 0 });
  if (!items.length) return null;

  if (!open) {
    return (
      <div className="mt-6">
        <button type="button" onClick={() => { setOpen(true); setI(0); setScore({ got: 0, done: 0 }); }} className="btn btn-sm">
          Practise your fixes ({items.length})
        </button>
      </div>
    );
  }
  if (i >= items.length) {
    return (
      <div className="mt-6" role="status">
        <p className="font-semibold text-ink">You spotted {score.got} of {score.done}.</p>
        <button type="button" onClick={() => setOpen(false)} className="btn btn-sm mt-2">Done</button>
      </div>
    );
  }
  const item = items[i];
  const next = (got: boolean) => {
    setScore((s) => ({ got: s.got + (got ? 1 : 0), done: s.done + 1 }));
    setI(i + 1); setAnswer(""); setShown(false);
  };
  return (
    <div className="mt-6">
      <p className="text-sm text-muted">Fix {i + 1} of {items.length}. This was in your notes once. What's wrong with it?</p>
      <p className="mt-2 text-ink">“{item.wrong}”</p>
      <label htmlFor="fix-answer" className="sr-only">The correct version</label>
      <textarea id="fix-answer" value={answer} onChange={(e) => setAnswer(e.target.value)} rows={2} maxLength={400}
        placeholder="Write the correct version" className="field mt-2" />
      {!shown ? (
        <button type="button" onClick={() => setShown(true)} className="btn btn-sm mt-2">Check</button>
      ) : (
        <div className="mt-2">
          <p className="from-notes text-sm">Correct: {item.correct}</p>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => next(true)} className="btn btn-sm">I got it</button>
            <button type="button" onClick={() => next(false)} className="btn btn-sm">Not yet</button>
          </div>
        </div>
      )}
    </div>
  );
}
