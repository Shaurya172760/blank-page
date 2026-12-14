"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getStroke } from "perfect-freehand";
import type { InkBlock } from "@/lib/notes/model";

const token = (name: string, fallback: string) =>
  (typeof window !== "undefined" && getComputedStyle(document.documentElement).getPropertyValue(name).trim()) || fallback;

/** Turns perfect-freehand's outline points into a filled path. */
function outlinePath(points: number[][]): Path2D {
  const p = new Path2D();
  if (!points.length) return p;
  p.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    p.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
  }
  p.closePath();
  return p;
}

const toTriples = (flat: number[]) => {
  const out: number[][] = [];
  for (let i = 0; i + 2 < flat.length; i += 3) out.push([flat[i], flat[i + 1], flat[i + 2]]);
  return out;
};

export function drawInk(ctx: CanvasRenderingContext2D, block: Pick<InkBlock, "strokes" | "width" | "height">, live?: number[][], print = false) {
  ctx.fillStyle = print ? token("--color-print-paper", "white") : token("--color-paper", "Canvas");
  ctx.fillRect(0, 0, block.width, block.height);
  // Faint ruled lines, like paper. Left out of the picture sent to be read.
  if (!print) {
    ctx.fillStyle = token("--color-rule", "GrayText");
    for (let y = 48; y < block.height; y += 48) ctx.fillRect(0, y, block.width, 1);
  }
  ctx.fillStyle = print ? token("--color-print-ink", "black") : token("--color-ink", "CanvasText");
  const all = [...block.strokes.map(toTriples), ...(live ? [live] : [])];
  for (const pts of all) {
    if (!pts.length) continue;
    const simulate = pts.every((p) => p[2] === 0.5);
    ctx.fill(outlinePath(getStroke(pts, { size: 5, thinning: 0.55, smoothing: 0.55, streamline: 0.4, simulatePressure: simulate, last: true })));
  }
}

/**
 * A writing pad. Pen or finger; once a pen is used, finger touches are ignored so a resting
 * palm doesn't draw. Strokes are the saved record; "Convert" turns them into text to check.
 */
export function InkBlockEditor({ block, onChange, onConvert, onRemove, disabled }: {
  block: InkBlock;
  onChange: (b: InkBlock) => void;
  onConvert: (png: string) => void;
  onRemove: () => void;
  disabled?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef<number[][] | null>(null);
  const penSeen = useRef(false);
  const [drawing, setDrawing] = useState(false);

  const redraw = useCallback(() => {
    const c = canvas.current?.getContext("2d");
    if (c) drawInk(c, block, live.current ?? undefined);
  }, [block]);

  useEffect(() => { redraw(); }, [redraw]);
  // Writing on the pad must never select text or the page around it. Browsers start a selection
  // (or, on iPad, the long-press menu and Scribble) from touches the page doesn't claim, so the pad
  // claims every touch, and the whole page refuses to select while a stroke is going.
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const stop = (e: Event) => { if (!disabled) e.preventDefault(); };
    el.addEventListener("touchstart", stop, { passive: false });
    el.addEventListener("touchmove", stop, { passive: false });
    return () => {
      el.removeEventListener("touchstart", stop);
      el.removeEventListener("touchmove", stop);
      document.documentElement.classList.remove("inking");
    };
  }, [disabled]);
  // Redraw in the new colours when dark mode or high contrast is switched.
  useEffect(() => {
    const obs = new MutationObserver(() => redraw());
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-mode"] });
    return () => obs.disconnect();
  }, [redraw]);

  const point = (e: PointerEvent | React.PointerEvent, el: HTMLCanvasElement) => {
    const r = el.getBoundingClientRect();
    const pressure = e.pointerType === "pen" ? Math.max(0.05, e.pressure || 0.5) : 0.5;
    return [Math.round(((e.clientX - r.left) / r.width) * block.width * 10) / 10, Math.round(((e.clientY - r.top) / r.height) * block.height * 10) / 10, Math.round(pressure * 100) / 100];
  };

  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    if (e.pointerType === "pen") penSeen.current = true;
    if (e.pointerType === "touch" && penSeen.current) return; // resting palm
    e.preventDefault();
    window.getSelection()?.removeAllRanges();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    document.documentElement.classList.add("inking");
    e.currentTarget.setPointerCapture(e.pointerId);
    live.current = [point(e, e.currentTarget)];
    setDrawing(true);
    redraw();
  };

  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!live.current) return;
    const events = typeof e.nativeEvent.getCoalescedEvents === "function" ? e.nativeEvent.getCoalescedEvents() : [e.nativeEvent];
    for (const ev of events.length ? events : [e.nativeEvent]) live.current.push(point(ev, e.currentTarget));
    redraw();
  };

  const up = () => {
    document.documentElement.classList.remove("inking");
    if (!live.current) return;
    const pts = live.current;
    live.current = null;
    setDrawing(false);
    if (pts.length) onChange({ ...block, strokes: [...block.strokes, pts.flat()] });
  };

  const undo = () => onChange({ ...block, strokes: block.strokes.slice(0, -1) });
  const clear = () => onChange({ ...block, strokes: [] });

  const convert = () => {
    // Render at most 1024px wide: enough to read, cheap to send.
    const scale = Math.min(1, 1024 / block.width);
    const off = document.createElement("canvas");
    off.width = Math.round(block.width * scale);
    off.height = Math.round(block.height * scale);
    const ctx = off.getContext("2d");
    if (!ctx) return;
    ctx.scale(scale, scale);
    drawInk(ctx, block, undefined, true);
    onConvert(off.toDataURL("image/png"));
  };

  return (
    <div className="no-select border-t border-ink pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">Writing pad. Use a pen or your finger, then convert it to text to get it checked.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={undo} disabled={disabled || !block.strokes.length} className="btn btn-sm">Undo</button>
          <button type="button" onClick={clear} disabled={disabled || !block.strokes.length} className="btn btn-sm">Clear</button>
          <button type="button" onClick={onRemove} disabled={disabled} className="btn btn-sm">Remove</button>
          <button type="button" onClick={convert} disabled={disabled || !block.strokes.length || drawing} className="btn btn-primary btn-sm">Convert to text</button>
        </div>
      </div>
      <canvas
        ref={canvas}
        width={block.width}
        height={block.height}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onContextMenu={(e) => e.preventDefault()}
        className="mt-2 w-full touch-none rounded-input ring-1 ring-field outline-none"
        style={{ aspectRatio: `${block.width} / ${block.height}` }}
        role="img"
        aria-label={block.strokes.length ? `Writing pad, ${block.strokes.length} strokes. Convert it to text to read it.` : "Empty writing pad"}
      />
    </div>
  );
}
