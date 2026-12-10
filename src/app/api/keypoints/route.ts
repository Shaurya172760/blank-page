import { NextResponse } from "next/server";
import { extractKeyPoints } from "@/lib/engine/check";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const { notes } = (await req.json()) as { notes?: string };
    if (!notes || notes.trim().length < 80) {
      return NextResponse.json({ error: "Paste at least a paragraph of notes." }, { status: 400 });
    }
    const result = await extractKeyPoints(notes);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
