import { NextResponse } from "next/server";
import { cachedSourceMap } from "@/lib/game/sourcemap-cache";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: Request) {
  try {
    const { notes } = (await req.json()) as { notes?: string };
    if (!notes || notes.trim().length < 80) {
      return NextResponse.json({ error: "Paste at least a paragraph of notes." }, { status: 400 });
    }
    return NextResponse.json(await cachedSourceMap(notes));
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
