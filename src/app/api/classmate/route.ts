import { NextResponse } from "next/server";
import { z } from "zod";
import { writeClassmate } from "@/lib/game/classmate";
import { clientKey, spend } from "@/lib/notes/limit";

export const runtime = "nodejs";
export const maxDuration = 60;

const Body = z.object({ topic: z.string().max(120).default(""), notes: z.string().min(80).max(250_000) });

export async function POST(req: Request) {
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: "Add at least a paragraph of notes first." }, { status: 400 });
  if (!(await spend("classmate", clientKey(req)))) return NextResponse.json({ error: "That's a lot of classmates for one hour. Try again later." }, { status: 429 });
  try {
    const c = await writeClassmate(b.data.topic, b.data.notes);
    if (!c) return NextResponse.json({ error: "A classmate couldn't be written from these notes. Play solo instead." }, { status: 422 });
    return NextResponse.json(c);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
