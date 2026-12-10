// Day-1 accuracy test: does the AI catch planted mistakes and omissions without
// inventing problems? Run with:  npm run gate   (needs GEMINI_API_KEY in .env.local)
import fs from "node:fs";
import path from "node:path";
import { topics } from "../fixtures/gate-fixtures";
import { extractKeyPoints, gradeWriteup } from "../src/lib/engine/check";
import { activeProvider } from "../src/lib/ai/provider";
import { normalize, tokens } from "../src/lib/engine/verify";
import type { KeyPoint, PointResult } from "../src/lib/engine/types";

if (fs.existsSync(".env.local")) process.loadEnvFile(".env.local");

const DELAY_MS = Number(process.env.GATE_DELAY_MS ?? 7000); // stay under free-tier rate limits
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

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

async function main() {
  const provider = activeProvider();
  if (provider === "mock") {
    console.error("No API key found. Put GEMINI_API_KEY=... in .env.local and run again.");
    process.exit(1);
  }
  console.log(`Provider: ${provider}  (model: ${process.env.GEMINI_MODEL || process.env.ANTHROPIC_MODEL || "default"})\n`);

  let planted = 0, caught = 0, falseAlarms = 0, dropped = 0;
  let omittedTotal = 0, omittedFlagged = 0, notExtracted = 0;
  let includedTotal = 0, includedOk = 0;
  const report: unknown[] = [];

  for (const topic of topics) {
    const kp = await extractKeyPoints(topic.notes);
    await sleep(DELAY_MS);
    console.log(`== ${topic.name}: ${kp.keyPoints.length} key points`);

    for (const w of topic.writeups) {
      const g = await gradeWriteup(topic.notes, kp.keyPoints, w.text);
      await sleep(DELAY_MS);
      const wrong = g.issues.filter((i) => i.type === "wrong");
      dropped += g.droppedIssues;

      // planted errors
      const caughtHere = w.plantedErrors.filter((p) => wrong.some((i) => overlaps(i.writeupQuote, p)));
      const alarms = wrong.filter((i) => !w.plantedErrors.some((p) => overlaps(i.writeupQuote, p)));
      planted += w.plantedErrors.length;
      caught += caughtHere.length;
      falseAlarms += alarms.length;

      // omissions
      const status = (k: KeyPoint) => g.points.find((p: PointResult) => p.id === k.id)?.status ?? "missed";
      for (const kw of w.omitted) {
        const ks = matching(kp.keyPoints, kw);
        if (ks.length === 0) { notExtracted++; continue; }
        omittedTotal++;
        if (ks.every((k) => status(k) !== "covered")) omittedFlagged++;
      }
      // correct inclusions
      for (const kw of w.included) {
        const ks = matching(kp.keyPoints, kw);
        if (ks.length === 0) continue;
        includedTotal++;
        if (ks.some((k) => status(k) !== "missed")) includedOk++;
      }

      console.log(
        `  ${w.id}: errors caught ${caughtHere.length}/${w.plantedErrors.length}, false alarms ${alarms.length}` +
          (alarms.length ? `  -> ${alarms.map((a) => `"${a.writeupQuote}"`).join("; ")}` : ""),
      );
      report.push({ id: w.id, points: g.points, issues: g.issues, dropped: g.droppedIssues });
    }
  }

  const pct = (a: number, b: number) => (b === 0 ? "n/a" : `${Math.round((a / b) * 100)}%`);
  const writeups = topics.reduce((n, t) => n + t.writeups.length, 0);
  console.log(`
RESULTS
  Planted errors caught:        ${caught}/${planted} (${pct(caught, planted)})   target >= 80%
  False "wrong" flags:          ${falseAlarms} across ${writeups} write-ups        target <= 2
  Omissions flagged:            ${omittedFlagged}/${omittedTotal} (${pct(omittedFlagged, omittedTotal)})   target >= 80%
  Correct points not missed:    ${includedOk}/${includedTotal} (${pct(includedOk, includedTotal)})   target >= 90%
  Omitted ideas not extracted:  ${notExtracted} (key point never created)
  Issues dropped by quote check: ${dropped}`);

  const pass =
    planted > 0 && caught / planted >= 0.8 && falseAlarms <= 2 &&
    (omittedTotal === 0 || omittedFlagged / omittedTotal >= 0.8) &&
    (includedTotal === 0 || includedOk / includedTotal >= 0.9);
  console.log(`\nGATE: ${pass ? "PASS" : "NOT YET"}\n`);

  fs.mkdirSync("gate-results", { recursive: true });
  const file = path.join("gate-results", `gate-${Date.now()}.json`);
  fs.writeFileSync(file, JSON.stringify(report, null, 2));
  console.log(`Details saved to ${file}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
