// Shared accuracy-test logic, used by `npm run gate` and by /api/gate on the deployed site.
import { topics } from "../../fixtures/gate-fixtures";
import { extractKeyPoints, gradeWriteup } from "./engine/check";
import { normalize, tokens } from "./engine/verify";
import type { KeyPoint } from "./engine/types";

export interface WriteupScore {
  id: string;
  planted: number;
  caught: number;
  falseAlarms: string[];
  omitted: number;
  omittedFlagged: number;
  notExtracted: number;
  included: number;
  includedOk: number;
  dropped: number;
}

function overlaps(a: string, b: string): boolean {
  const na = normalize(a);
  const nb = normalize(b);
  if (na.includes(nb) || nb.includes(na)) return true;
  const tb = tokens(b);
  const ta = new Set(tokens(a));
  const hit = tb.filter((w) => ta.has(w)).length;
  return tb.length > 0 && hit / tb.length >= 0.6;
}

function matching(keyPoints: KeyPoint[], keywords: string[]): KeyPoint[] {
  return keyPoints.filter((k) => {
    const hay = normalize(`${k.point} ${k.sourceQuote}`);
    return keywords.some((w) => hay.includes(normalize(w)));
  });
}

export const topicCount = topics.length;

export async function runTopic(index: number, delayMs = 0, only?: number) {
  const topic = topics[index];
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const timings: Record<string, number> = {};
  let t = Date.now();
  const kp = await extractKeyPoints(topic.notes);
  timings.keyPointsMs = Date.now() - t;
  const scores: WriteupScore[] = [];

  const list = only === undefined ? topic.writeups : [topic.writeups[only]];
  for (const w of list) {
    if (delayMs) await sleep(delayMs);
    t = Date.now();
    const g = await gradeWriteup(topic.notes, kp.keyPoints, w.text);
    timings[`${w.id}Ms`] = Date.now() - t;
    const wrong = g.issues.filter((i) => i.type === "wrong");
    const status = (k: KeyPoint) => g.points.find((p) => p.id === k.id)?.status ?? "missed";
    const s: WriteupScore = {
      id: w.id, planted: w.plantedErrors.length, caught: 0, falseAlarms: [],
      omitted: 0, omittedFlagged: 0, notExtracted: 0, included: 0, includedOk: 0, dropped: g.droppedIssues,
    };
    s.caught = w.plantedErrors.filter((p) => wrong.some((i) => overlaps(i.writeupQuote, p))).length;
    s.falseAlarms = wrong.filter((i) => !w.plantedErrors.some((p) => overlaps(i.writeupQuote, p))).map((i) => i.writeupQuote);
    for (const kw of w.omitted) {
      const ks = matching(kp.keyPoints, kw);
      if (ks.length === 0) { s.notExtracted++; continue; }
      s.omitted++;
      if (ks.every((k) => status(k) !== "covered")) s.omittedFlagged++;
    }
    for (const kw of w.included) {
      const ks = matching(kp.keyPoints, kw);
      if (ks.length === 0) continue;
      s.included++;
      if (ks.some((k) => status(k) !== "missed")) s.includedOk++;
    }
    scores.push(s);
  }
  return { topic: topic.name, keyPoints: kp.keyPoints.length, scores, timings };
}

export function summarise(all: WriteupScore[]) {
  const sum = (f: (s: WriteupScore) => number) => all.reduce((n, s) => n + f(s), 0);
  const planted = sum((s) => s.planted), caught = sum((s) => s.caught);
  const falseAlarms = sum((s) => s.falseAlarms.length);
  const omitted = sum((s) => s.omitted), omittedFlagged = sum((s) => s.omittedFlagged);
  const included = sum((s) => s.included), includedOk = sum((s) => s.includedOk);
  const pass =
    planted > 0 && caught / planted >= 0.8 && falseAlarms <= 2 &&
    (omitted === 0 || omittedFlagged / omitted >= 0.8) &&
    (included === 0 || includedOk / included >= 0.9);
  return {
    plantedErrorsCaught: `${caught}/${planted}`,
    falseWrongFlags: falseAlarms,
    omissionsFlagged: `${omittedFlagged}/${omitted}`,
    correctPointsKept: `${includedOk}/${included}`,
    notExtracted: sum((s) => s.notExtracted),
    droppedByQuoteCheck: sum((s) => s.dropped),
    targets: "errors >= 80%, false flags <= 2, omissions >= 80%, correct kept >= 90%",
    pass,
  };
}
