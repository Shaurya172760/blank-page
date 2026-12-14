import { NextResponse } from "next/server";
import { withProvider, type ProviderName, type SearchProvider } from "@/lib/ai/provider";
import { bakePack, fuzzRun, gameRun, notesRun, runTopic, summarise, topicCount } from "@/lib/gate";

export const runtime = "nodejs";
export const maxDuration = 120;

// Accuracy test and demo baking on the deployed site. Disabled unless GATE_TOKEN is set.
//   /api/gate?token=...&topic=0[&w=0]   accuracy test (topics 0-2, write-ups 0-2)
//   /api/gate?token=...&bake=0          bake demo pack 0-2 (source map + verdict JSON)
//   /api/gate?token=...&notes=web|source|read|merge   live notes pipeline checks
//   add &provider=adaption|gateway to run any of these on one provider (&models=a,b &fast=c to pick models, &search=adaption for Adaption web search)
//   /api/gate?token=...&probe=<sentence>   raw Adaption web search result
//   /api/gate?token=...&fuzz=1          adversarial write-up (gibberish, injection, duplicates, off-notes facts)
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const p = q.get("provider") as ProviderName | null;
  const list = (k: string) => q.get(k)?.split(",").filter(Boolean);
  return p ? withProvider(p, () => run(req), { main: list("models"), fast: list("fast"), search: (q.get("search") as SearchProvider | null) ?? undefined }) : run(req);
}

async function run(req: Request) {
  const url = new URL(req.url);
  const token = process.env.GATE_TOKEN;
  if (!token || url.searchParams.get("token") !== token) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  try {
    if (url.searchParams.get("fuzz") !== null) return NextResponse.json(await fuzzRun());
    // Raw Adaption web search for one sentence, to see what text comes back.
    const probe = url.searchParams.get("probe");
    if (probe !== null) {
      const { searchAndJudgeAdaption } = await import("@/lib/notes/search");
      const r = await searchAndJudgeAdaption("Search trusted educational sites for this fact, then say whether it is right in one sentence.", probe);
      return NextResponse.json({ text: r.text, sources: r.sources.map((x) => ({ ...x, text: x.text.slice(0, 600), chars: x.text.length })), raw: JSON.stringify(r.raw).slice(0, 4000) });
    }
    // One fresh concept list per accuracy-test topic, to freeze into fixtures/gate-maps.json.
    if (url.searchParams.get("maps") !== null) {
      const { gateMaps } = await import("@/lib/gate");
      return NextResponse.json(await gateMaps());
    }
    // Writes a simulated classmate for each accuracy-test topic, then marks its lines, to check that
    // the four right lines come out supported and the mistake and the bluff come out wrong.
    if (url.searchParams.get("classmate") !== null) {
      const { writeClassmate } = await import("@/lib/game/classmate");
      const { judge } = await import("@/lib/game/verdict");
      const { topics } = await import("../../../../fixtures/gate-fixtures");
      const frozen = (await import("../../../../fixtures/gate-maps.json")).default as { maps: unknown[] };
      const only = url.searchParams.get("classmate");
      const which = only ? [Number(only)] : [0, 1, 2];
      return NextResponse.json(await Promise.all(which.map(async (i) => {
        const t0 = Date.now();
        const c = await writeClassmate(topics[i].name, topics[i].notes);
        if (!c) return { topic: topics[i].name, classmate: null };
        const ms = Date.now() - t0;
        const sub = { name: c.name, claims: c.claims.map((text, k) => ({ id: `P1_S${k + 1}`, text, isBluff: k === c.bluffIndex })) };
        const v = await judge(topics[i].notes, frozen.maps[i] as never, [sub], [null]);
        const lines = c.claims.map((text, k) => ({ text, planted: k === c.bluffIndex ? "bluff" : k === c.misconceptionIndex ? "mistake" : "right", marked: v.audits[`P1_S${k + 1}`]?.groundTruth }));
        const ok = lines.every((l) => (l.planted === "right" ? l.marked === "SUPPORTED" : l.marked === "REAL_ERROR" || l.marked === "VALID_BLUFF"));
        return { topic: topics[i].name, name: c.name, ms, ok, lines };
      })));
    }
    if (url.searchParams.get("retry") !== null) {
      const { markRetry } = await import("@/lib/game/retry");
      const c = { title: "Where glycolysis happens", keyFact: "Glycolysis takes place in the cytoplasm and does not need oxygen.", exactQuote: "Glycolysis takes place in the cytoplasm and does not need oxygen." };
      const tries = ["It happens in the cytoplasm, without oxygen.", "In the cytoplasm I think", "In the mitochondria.", "no idea"];
      return NextResponse.json(await Promise.all(tries.map(async (t) => ({ attempt: t, ...(await markRetry(c, t)) }))));
    }
    if (url.searchParams.get("game") !== null) return NextResponse.json(await gameRun(Number(url.searchParams.get("game") || 0)));
    const notes = url.searchParams.get("notes");
    if (notes !== null) return NextResponse.json(await notesRun(notes));
    const bake = url.searchParams.get("bake");
    if (bake !== null) return NextResponse.json(await bakePack(Number(bake)));

    const i = Number(url.searchParams.get("topic") ?? 0);
    const wParam = url.searchParams.get("w");
    if (!(i >= 0 && i < topicCount)) return NextResponse.json({ error: `topic must be 0-${topicCount - 1}` }, { status: 400 });
    const r = await runTopic(i, 0, wParam === null ? undefined : Number(wParam), url.searchParams.get("legacy") === "1", url.searchParams.get("fresh") === "1");
    return NextResponse.json({ ...r, summary: summarise(r.scores) });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
