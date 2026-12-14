// Finds maths written the usual way in notes: $...$ inline and $$...$$ on its own.
// A "$" counts as maths only when the opening one isn't followed by a space and the closing
// one isn't preceded by a space or followed by a digit, so prices like "$5 and $10" stay text.
export type Piece = { kind: "text"; text: string } | { kind: "math"; tex: string; display: boolean };

export function splitMath(s: string): Piece[] {
  const out: Piece[] = [];
  const re = /\$\$([^$]+?)\$\$|\$(?!\s)([^$\n]+?)(?<!\s)\$(?!\d)/g;
  let last = 0;
  for (let m = re.exec(s); m; m = re.exec(s)) {
    if (m.index > last) out.push({ kind: "text", text: s.slice(last, m.index) });
    out.push(m[1] !== undefined ? { kind: "math", tex: m[1].trim(), display: true } : { kind: "math", tex: m[2], display: false });
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push({ kind: "text", text: s.slice(last) });
  return out;
}

export const hasMath = (s: string) => splitMath(s).some((p) => p.kind === "math");
