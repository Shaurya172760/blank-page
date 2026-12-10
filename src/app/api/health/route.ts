import { NextResponse } from "next/server";
import { gatewayCredits, ping } from "@/lib/ai/provider";
import { storeCheck } from "@/lib/room/store";

export const runtime = "nodejs";
export const maxDuration = 60;

// Checks the AI key, model and latency. Protected by the same token as /api/gate.
export async function GET(req: Request) {
  const token = process.env.GATE_TOKEN;
  const url = new URL(req.url);
  if (!token || url.searchParams.get("token") !== token) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const [credits, store] = await Promise.all([gatewayCredits(), storeCheck()]);
  if (url.searchParams.get("only") === "store") return NextResponse.json({ store, credits });
  try {
    return NextResponse.json({ ...(await ping(url.searchParams.get("model") ?? undefined)), credits, store });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message, credits, store }, { status: 500 });
  }
}
