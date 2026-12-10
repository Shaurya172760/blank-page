import { NextResponse } from "next/server";
import { runTopic, summarise, topicCount } from "@/lib/gate";

export const runtime = "nodejs";
export const maxDuration = 120;

// Runs the accuracy test on the deployed site in small pieces so each request stays
// inside the serverless time limit. Disabled unless GATE_TOKEN is set.
//   /api/gate?token=...&topic=0&w=0   (topics 0-2, write-ups 0-2; omit w to run a whole topic)
export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = process.env.GATE_TOKEN;
  if (!token || url.searchParams.get("token") !== token) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const i = Number(url.searchParams.get("topic") ?? 0);
  const wParam = url.searchParams.get("w");
  const w = wParam === null ? undefined : Number(wParam);
  if (!(i >= 0 && i < topicCount)) return NextResponse.json({ error: `topic must be 0-${topicCount - 1}` }, { status: 400 });
  try {
    const r = await runTopic(i, 0, w);
    return NextResponse.json({ ...r, summary: summarise(r.scores) });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
