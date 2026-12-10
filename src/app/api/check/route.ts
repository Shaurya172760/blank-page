import { NextResponse } from "next/server";
import { checkWriteup } from "@/lib/engine/check";
import { KeyPointsResponseSchema } from "@/lib/engine/types";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { notes?: string; writeup?: string; keyPoints?: unknown };
    const notes = body.notes ?? "";
    const writeup = body.writeup ?? "";
    if (notes.trim().length < 80) return NextResponse.json({ error: "Notes are missing." }, { status: 400 });
    if (writeup.trim().length < 20) {
      return NextResponse.json({ error: "Write a little more before checking." }, { status: 400 });
    }
    const parsed = KeyPointsResponseSchema.safeParse(body.keyPoints);
    const result = await checkWriteup(notes, writeup, parsed.success ? parsed.data : undefined);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
