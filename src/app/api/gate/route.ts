import { NextResponse } from "next/server";
import { runTopic, summarise, topicCount } from "@/lib/gate";

export const runtime = "nodejs";
export const maxDuration = 60;

// Runs the accuracy test on the deployed site, one topic per request so each call
// stays inside the serverless time limit. Disabled unless GATE_TOKEN is set.
//   /api/gate?token=...&topic=0   (then 1, then 2)
export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = process.env.GATE_TOKEN;
  if (!token || url.searchParams.get("token") !== token) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const i = Number(url.searchParams.get("topic") ?? 0);
  if (!(i >= 0 && i < topicCount)) return NextResponse.json({ error: `topic must be 0-${topicCount - 1}` }, { status: 400 });
  try {
    const r = await runTopic(i);
    return NextResponse.json({ ...r, summary: summarise(r.scores), next: i + 1 < topicCount ? i + 1 : null });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
