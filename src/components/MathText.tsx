"use client";

import katex from "katex";
import { splitMath } from "@/lib/text/math";

/**
 * Text that may hold maths in $...$ or $$...$$. The maths is drawn with KaTeX; anything KaTeX
 * can't read is shown as typed. Plain text costs nothing extra.
 */
export function MathText({ text }: { text: string }) {
  const pieces = splitMath(text);
  if (pieces.length === 1 && pieces[0].kind === "text") return <>{text}</>;
  return (
    <>
      {pieces.map((p, i) => {
        if (p.kind === "text") return <span key={i}>{p.text}</span>;
        const html = katex.renderToString(p.tex, { displayMode: p.display, throwOnError: false, strict: "ignore", output: "htmlAndMathml", trust: false, maxSize: 20, maxExpand: 200 });
        return <span key={i} className={p.display ? "block overflow-x-auto py-1" : undefined} dangerouslySetInnerHTML={{ __html: html }} />;
      })}
    </>
  );
}
