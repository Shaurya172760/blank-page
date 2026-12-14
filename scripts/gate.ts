// Day-1 accuracy test: does the AI catch planted mistakes and omissions without
// inventing problems? Run with:  npm run gate   (needs GEMINI_API_KEY in .env.local)
import fs from "node:fs";
import { activeProvider } from "../src/lib/ai/provider";
import { labelStats, runTopic, summarise, topicCount, type LabelRow, type WriteupScore } from "../src/lib/gate";

if (fs.existsSync(".env.local")) process.loadEnvFile(".env.local");

async function main() {
  if (activeProvider() === "mock") {
    console.error("No API key found. Put GEMINI_API_KEY=... in .env.local and run again.");
    process.exit(1);
  }
  const delay = Number(process.env.GATE_DELAY_MS ?? 7000);
  const all: WriteupScore[] = [];
  const rows: LabelRow[] = [];
  for (let i = 0; i < topicCount; i++) {
    const r = await runTopic(i, delay, undefined, process.env.GATE_LEGACY === "1");
    console.log(`== ${r.topic}: ${r.concepts} concepts`);
    for (const s of r.scores) {
      console.log(`  ${s.id}: errors caught ${s.caught}/${s.planted}, false alarms ${s.falseAlarms.length}` +
        (s.falseAlarms.length ? ` -> ${s.falseAlarms.map((a) => `"${a}"`).join("; ")}` : ""));
    }
    all.push(...r.scores);
    rows.push(...r.labelRows);
  }
  console.log("\n", summarise(all));
  if (rows.length) console.log("\nAgainst the hand labels:", labelStats(rows));
}

main().catch((e) => { console.error(e); process.exit(1); });
