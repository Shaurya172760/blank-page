"use client";

import { useEffect, useRef, useState } from "react";

export const MAX_SKETCH_CHARS = 150_000;
const W = 640;
const H = 360;

/**
 * A small drawing pad for recall that is easier to draw than to write (a diagram, a cycle,
 * a graph). The caption is the claim that gets checked; the drawing travels with it so the
 * checker and the verdict can see it.
 */
export function SketchPad({ onAdd, onCancel }: { onAdd: (caption: string, png: string) => void; onCancel: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const history = useRef<ImageData[]>([]);
  const [caption, setCaption] = useState("");
  const [inked, setInked] = useState(false);
  const [error, setError] = useState("");

  const ctx = () => canvas.current?.getContext("2d") ?? null;

  useEffect(() => {
    const c = ctx();
    if (!c) return;
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, W, H);
  }, []);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };

  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = ctx();
    if (!c) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    history.current.push(c.getImageData(0, 0, W, H));
    if (history.current.length > 30) history.current.shift();
    drawing.current = true;
    last.current = point(e);
    move(e);
  };

  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = ctx();
    if (!c || !drawing.current || !last.current) return;
    const p = point(e);
    c.strokeStyle = getComputedStyle(e.currentTarget).getPropertyValue("--sketch-ink").trim() || "#1b2a4a";
    c.lineWidth = 3.5;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.beginPath();
    c.moveTo(last.current.x, last.current.y);
    c.lineTo(p.x, p.y);
    c.stroke();
    last.current = p;
    setInked(true);
  };

  const up = () => {
    drawing.current = false;
    last.current = null;
  };

  const undo = () => {
    const c = ctx();
    const prev = history.current.pop();
    if (c && prev) c.putImageData(prev, 0, 0);
    if (!history.current.length) setInked(false);
  };

  const clear = () => {
    const c = ctx();
    if (!c) return;
    history.current = [];
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, W, H);
    setInked(false);
  };

  const add = () => {
    if (!caption.trim()) return setError("Add a caption: it is the part that gets checked.");
    const png = canvas.current?.toDataURL("image/png") ?? "";
    if (png.length > MAX_SKETCH_CHARS) return setError("That sketch is too detailed to send. Clear a little and try again.");
    onAdd(caption.trim().replace(/\s+/g, " "), png);
  };

  return (
    <div className="sketch-pad mt-3 rounded-lg border-2 border-ink bg-paper p-3">
      <p className="font-bold">Sketch it</p>
      <p className="text-sm text-ink-soft">Draw the diagram, then write one sentence saying what it shows. The sentence is what gets checked.</p>
      <canvas
        ref={canvas} width={W} height={H}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up}
        className="mt-2 aspect-video w-full touch-none rounded-md border border-rule bg-white"
        role="img" aria-label="Drawing area"
      />
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" onClick={undo} disabled={!inked} className="btn-quiet">Undo</button>
        <button type="button" onClick={clear} disabled={!inked} className="btn-quiet">Clear</button>
      </div>
      <label htmlFor="sketch-caption" className="mt-3 block text-sm font-bold">What does your sketch show?</label>
      <input
        id="sketch-caption" value={caption} maxLength={300}
        onChange={(e) => { setCaption(e.target.value); setError(""); }}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
        placeholder="For example: the TLB is checked before the page table"
        className="mt-1 w-full rounded-md border border-rule bg-white px-3 py-2"
      />
      {error && <p role="alert" className="mt-1 text-sm text-pen">{error}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={add} disabled={!inked || !caption.trim()} className="btn-primary">Add sketch card</button>
        <button type="button" onClick={onCancel} className="btn-quiet">Cancel</button>
      </div>
    </div>
  );
}
