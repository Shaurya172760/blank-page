// A crude stand-in for the AI, used ONLY for local end-to-end tests (AI_PROVIDER=mock).
// It matches claims to sentences of the notes by word overlap. Never used in production.
import type { JsonRequest } from "./provider";
import { tokens } from "@/lib/engine/verify";

const between = (s: string, a: string, b: string) => {
  const i = s.indexOf(a);
  const j = s.indexOf(b, i + a.length);
  return i >= 0 && j > i ? s.slice(i + a.length, j) : "";
};

function sentences(notes: string) {
  return notes.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter((s) => s.split(" ").length >= 5);
}

function best(claim: string, sents: string[]) {
  const c = new Set(tokens(claim).filter((w) => w.length > 3));
  let top = { s: "", score: 0 };
  for (const s of sents) {
    const t = tokens(s).filter((w) => w.length > 3);
    const hit = t.filter((w) => c.has(w)).length / Math.max(1, c.size);
    if (hit > top.score) top = { s, score: hit };
  }
  return top;
}

export function devMock(req: JsonRequest<unknown>): unknown {
  const notes = between(req.prompt, "<notes>\n", "\n</notes>");
  const sents = sentences(notes);
  if (req.task === "note-screen") {
    const list = between(req.prompt, "<sentences>\n", "\n</sentences>").split("\n").filter(Boolean);
    return { items: list.map((_, i) => ({ n: i + 1, verdict: "suspect", category: "term" })) };
  }
  if (req.task === "note-judge") {
    const sentence = between(req.prompt, "<sentence>\n", "\n</sentence>");
    const m = req.prompt.match(/<source name="[^"]*">\n([\s\S]*?)\n<\/source>/);
    const top = best(sentence, sentences(m ? m[1] : ""));
    if (top.score < 0.4) return { verdict: "NOT_FOUND" };
    const src = new Set(tokens(top.s));
    const wrong = tokens(sentence).find((w) => w.length > 3 && !src.has(w));
    if (!wrong) return { verdict: "SUPPORTED", sourceQuote: top.s };
    const span = sentence.split(/\s+/).find((w) => w.toLowerCase().replace(/[^a-z0-9]/g, "") === wrong) ?? wrong;
    return { verdict: "CONTRADICTED", sourceQuote: top.s, span, category: "term", hint1: "Check one of the terms here.", hint2: "Which word doesn't match your source?", correct: top.s, why: "That's what the source says." };
  }
  if (req.task === "transcribe") return { text: "Mock handwriting: the mitochondria make ATP.", unreadable: 0 };
  if (req.task === "merge") {
    const a = between(req.prompt, "<notes_a>\n", "\n</notes_a>").split("\n").filter(Boolean);
    const b = between(req.prompt, "<notes_b>\n", "\n</notes_b>").split("\n").filter(Boolean);
    return { groups: [...a.map((_, i) => ({ a: [`A${i + 1}`], b: [], relation: "complementary" })), ...b.map((_, i) => ({ a: [], b: [`B${i + 1}`], relation: "complementary" }))] };
  }
  if (req.task === "sourcemap") {
    return {
      topic: "Test topic",
      concepts: sents.slice(0, 8).map((s, i) => ({
        id: `C${i + 1}`, title: s.split(" ").slice(0, 4).join(" "), keyFact: s.slice(0, 120),
        exactQuote: s.split(" ").slice(0, 14).join(" "), importance: i % 3 === 2 ? "detail" : "core",
      })),
    };
  }
  if (req.task === "coverage" || req.task === "coverage-recheck") {
    // Crude: a concept counts as present when one line shares half its key-fact words.
    const concepts = [...req.prompt.matchAll(/^(C\d+): (.+)$/gm)].map(([, id, text]) => ({ id, text }));
    const lines = [...req.prompt.matchAll(/^\s+(P(\d)_S\d+): (.+)$/gm)].map(([, id, p, text]) => ({ id, p: Number(p), text }));
    const players = [...new Set(lines.map((l) => l.p))];
    return {
      players: players.map((p) => ({
        player: p,
        concepts: concepts.map((c) => {
          const want = new Set(tokens(c.text).filter((w) => w.length > 3));
          const hit = lines.filter((l) => l.p === p).map((l) => ({ l, n: tokens(l.text).filter((w) => want.has(w)).length / Math.max(1, want.size) })).sort((a, b) => b.n - a.n)[0];
          const status = !hit || hit.n < 0.2 ? "absent" : hit.n < 0.4 ? "partial" : "present";
          return req.task === "coverage"
            ? { conceptId: c.id, status, claimIds: hit && status !== "absent" ? [hit.l.id] : [], quote: hit && status !== "absent" ? hit.l.text : null, missing: status === "partial" ? "some detail" : null }
            : { conceptId: c.id, found: false, claimIds: [], quote: null };
        }),
      })),
    };
  }
  if (req.task === "classmate") {
    const line = (q: string) => ({ text: q.split(" ").slice(0, 9).join(" ") + " and so on.", quote: q });
    return {
      right: sents.slice(0, 4).map(line),
      mistake: { text: "This mock classmate line is a mistake.", quote: sents[4] ?? sents[0] },
      bluff: { text: "This mock classmate line is the bluff.", quote: sents[5] ?? sents[1] ?? sents[0] },
    };
  }
  if (req.task === "retry") {
    const attempt = between(req.prompt, "<attempt>\n", "\n</attempt>");
    const fact = (req.prompt.match(/^Key fact: (.+)$/m) ?? [])[1] ?? "";
    const want = new Set(tokens(fact).filter((w) => w.length > 3));
    const n = tokens(attempt).filter((w) => want.has(w)).length / Math.max(1, want.size);
    return { result: n >= 0.4 ? "right" : n >= 0.2 ? "partly" : "wrong", feedback: "Mock feedback." };
  }
  if (req.task === "verdict") {
    const claimLines = [...req.prompt.matchAll(/^\s+(P\d_S\d+)( \[TAGGED AS BLUFF by its author\])?: (.+)$/gm)];
    const audits = claimLines.map(([, id, bluff, text]) => {
      const m = best(text, sents);
      const supported = m.score >= 0.5;
      return {
        claimId: id,
        groundTruth: bluff ? (supported ? "ACCIDENTAL_TRUTH" : "VALID_BLUFF") : supported ? "SUPPORTED" : "UNVERIFIABLE",
        conceptId: `C${Math.max(1, Math.min(8, sents.indexOf(m.s) + 1))}`,
        evidenceQuote: m.s ? m.s.split(" ").slice(0, 12).join(" ") : null,
        explanation: supported ? "Matches your notes." : "Not clearly in your notes.",
        correction: bluff && !supported ? m.s : null,
      };
    });
    const players = req.prompt.includes("PLAYER 2") ? [1, 2] : [1];
    return {
      audits,
      missingFlags: players.map((p) => ({ checker: p, conceptIds: [] })),
      players: players.map((p) => ({
        player: p, coachLine: "Good effort. Focus on the gaps below.",
        drills: sents[0] ? [{ type: "cloze", targetConceptId: "C1", reason: "MISSED_CONCEPT", advice: "Reread this line.", question: "", answer: sents[0], sourceQuote: sents[0], clozeAnswer: sents[0].split(" ")[0] }] : [],
      })),
    };
  }
  return {};
}
