import { generateJSON } from "@/lib/ai/provider";
import { findQuote } from "./verify";
import {
  CheckResult,
  GradeResponseSchema,
  KeyPoint,
  KeyPointsResponseSchema,
  PointResult,
  StudyPackResponseSchema,
  VerifiedIssue,
} from "./types";

import { MAX_NOTES_CHARS } from "@/lib/limits";

const SYSTEM = `You are the marking engine of a study app called Blank Page.
Students write everything they remember about a topic, then you compare it with THEIR OWN notes.
The notes are the only source of truth. Never use outside knowledge to mark something wrong.
Every claim you make must be backed by a verbatim quote, copied character for character.`;

// ---------------------------------------------------------------- key points

export async function extractKeyPoints(notes: string): Promise<{ topic: string; keyPoints: KeyPoint[] }> {
  const clipped = notes.slice(0, MAX_NOTES_CHARS);
  // Longer notes get more key points: roughly 6-12 for a page, up to 15-30 for ~25 pages.
  const [minPts, maxPts] =
    clipped.length < 8_000 ? [6, 12] : clipped.length < 30_000 ? [10, 20] : [15, 30];
  const res = await generateJSON({
    task: "keypoints",
    system: SYSTEM,
    prompt: `Read these study notes and list the key points a student revising this topic should be able to recall from memory.

Rules:
- ${minPts} to ${maxPts} points, in the order they appear in the notes, spread across the whole of the notes.
- "point": a short paraphrase (max 20 words) of one idea, fact, process step or relationship.
- "sourceQuote": a verbatim span copied exactly from the notes (5 to 30 words) that states this point.
- "importance": "core" for ideas the topic depends on, "detail" for supporting facts.
- Use ids "k1", "k2", ... in order.
- Do not add anything that is not in the notes.

Return JSON: {"topic": string, "keyPoints": [{"id","point","sourceQuote","importance"}]}

NOTES:
"""
${clipped}
"""`,
    schema: KeyPointsResponseSchema,
  });

  // Keep only points whose quote really is in the notes.
  const keyPoints = res.keyPoints.filter((k) => findQuote(k.sourceQuote, clipped).found);
  if (keyPoints.length === 0) throw new Error("Could not extract verifiable key points from these notes.");
  return { topic: res.topic, keyPoints };
}

// ---------------------------------------------------------------- grading

export async function gradeWriteup(notes: string, keyPoints: KeyPoint[], writeup: string) {
  const clipped = notes.slice(0, MAX_NOTES_CHARS);
  const list = keyPoints.map((k) => `${k.id} [${k.importance}]: ${k.point}`).join("\n");

  const res = await generateJSON({
    task: "grade",
    system: SYSTEM,
    prompt: `A student wrote everything they could remember about this topic without looking at their notes.
Mark their write-up against the key points and the notes.

For EVERY key point return one entry:
- "status": "covered" (the idea is clearly stated), "partial" (the gist is there but a key detail is missing or vague), or "missed".
- "writeupQuote": the verbatim span from the WRITE-UP that shows it (null if missed).
- "comment": one short sentence, written to the student ("You explained X but not Y").

Then list "issues": statements in the write-up that are a problem.
- "type": "wrong" ONLY if the statement contradicts the notes. "unsupported" if the notes do not cover it at all (do not call it wrong).
- "writeupQuote": the verbatim span from the WRITE-UP.
- "explanation": why it is a problem, one sentence.
- "correction": the corrected statement, based on the notes.
- "notesQuote": the verbatim span from the NOTES that shows the correct version (null for "unsupported").
Spelling mistakes and informal wording are fine; do not raise issues for them. Do not invent issues: an empty list is fine.

Return JSON: {"points":[{"id","status","writeupQuote","comment"}],"issues":[{"writeupQuote","type","explanation","correction","notesQuote"}]}

KEY POINTS:
${list}

NOTES:
"""
${clipped}
"""

STUDENT WRITE-UP:
"""
${writeup}
"""`,
    schema: GradeResponseSchema,
  });

  // Make sure every key point has exactly one result.
  const byId = new Map(res.points.map((p) => [p.id, p]));
  const points: PointResult[] = keyPoints.map(
    (k) => byId.get(k.id) ?? { id: k.id, status: "missed", writeupQuote: null, comment: "Not mentioned." },
  );

  // A "covered"/"partial" verdict must point at text the student actually wrote.
  for (const p of points) {
    if (p.status !== "missed" && (!p.writeupQuote || !findQuote(p.writeupQuote, writeup).found)) {
      p.status = "missed";
      p.comment = "Not found in your write-up.";
      p.writeupQuote = null;
    }
  }

  // An issue is only shown if its quotes are real.
  let dropped = 0;
  const issues: VerifiedIssue[] = [];
  for (const i of res.issues) {
    const inWriteup = findQuote(i.writeupQuote, writeup).found;
    const inNotes = i.type === "unsupported" || (i.notesQuote ? findQuote(i.notesQuote, clipped).found : false);
    if (inWriteup && inNotes) issues.push({ ...i, verified: true });
    else dropped++;
  }

  return { points, issues, droppedIssues: dropped };
}

// ---------------------------------------------------------------- study pack

export async function buildStudyPack(
  notes: string,
  keyPoints: KeyPoint[],
  points: PointResult[],
  issues: VerifiedIssue[],
) {
  const clipped = notes.slice(0, MAX_NOTES_CHARS);
  const weak = points
    .filter((p) => p.status !== "covered")
    .map((p) => {
      const k = keyPoints.find((x) => x.id === p.id)!;
      return `${k.id} (${p.status}): ${k.point}`;
    });
  const wrong = issues.filter((i) => i.type === "wrong").map((i) => `"${i.writeupQuote}" -> ${i.correction}`);

  if (weak.length === 0 && wrong.length === 0) {
    weak.push(...keyPoints.filter((k) => k.importance === "core").map((k) => `${k.id} (stretch): ${k.point}`));
  }

  const res = await generateJSON({
    task: "studypack",
    system: SYSTEM,
    temperature: 0.4,
    prompt: `Build a short study pack for this student, aimed ONLY at their gaps and mistakes.

Gaps:
${weak.join("\n") || "(none)"}

Mistakes:
${wrong.join("\n") || "(none)"}

Return JSON: {"advice": [string], "questions": [{"question","answer","kind","notesQuote","targets"}]}
- "advice": 2 to 3 specific, practical tips (max 25 words each) about what to revisit and how. Talk to the student as "you".
- "questions": 3 to 5 questions. Mix "kind": "recall" (state a fact), "why" (explain a reason or link) and "apply" (use the idea in a new situation).
  Each answer must be supported by "notesQuote", a verbatim span from the notes. "targets" lists the key point ids it practises.

NOTES:
"""
${clipped}
"""`,
    schema: StudyPackResponseSchema,
  });

  // Drop questions whose answers are not grounded in the notes.
  const questions = res.questions.filter((q) => findQuote(q.notesQuote, clipped).found);
  return { advice: res.advice, questions };
}

// ---------------------------------------------------------------- scoring

export function score(keyPoints: KeyPoint[], points: PointResult[]): number {
  let total = 0;
  let got = 0;
  for (const k of keyPoints) {
    const w = k.importance === "core" ? 2 : 1;
    total += w;
    const st = points.find((p) => p.id === k.id)?.status;
    got += st === "covered" ? w : st === "partial" ? w / 2 : 0;
  }
  return total === 0 ? 0 : Math.round((got / total) * 100);
}

// ---------------------------------------------------------------- full pipeline

export async function checkWriteup(
  notes: string,
  writeup: string,
  existing?: { topic: string; keyPoints: KeyPoint[] },
): Promise<CheckResult> {
  const kp = existing ?? (await extractKeyPoints(notes));
  const graded = await gradeWriteup(notes, kp.keyPoints, writeup);
  const studyPack = await buildStudyPack(notes, kp.keyPoints, graded.points, graded.issues);
  return {
    topic: kp.topic,
    keyPoints: kp.keyPoints,
    points: graded.points,
    issues: graded.issues,
    droppedIssues: graded.droppedIssues,
    score: score(kp.keyPoints, graded.points),
    studyPack,
  };
}
