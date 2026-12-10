import { NextResponse } from "next/server";
import { createRoom, RoomError } from "@/lib/room/room";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: Request) {
  try {
    const b = await req.json();
    const r = await createRoom({
      topic: String(b.topic ?? ""), notes: String(b.notes ?? ""), name: String(b.name ?? ""),
      bluffLab: b.bluffLab !== false, timer: Number(b.timer ?? 180),
    });
    return NextResponse.json(r);
  } catch (err) {
    const status = err instanceof RoomError ? err.status : 500;
    return NextResponse.json({ error: (err as Error).message }, { status });
  }
}
