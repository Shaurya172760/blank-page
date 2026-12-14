import { NextResponse } from "next/server";
import { createRoom, type Whose } from "@/lib/room/room";
import { notesForRoom } from "@/lib/notes/room-notes";
import { clientKey, spend } from "@/lib/notes/limit";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: Request) {
  try {
    if (!(await spend("roomCreate", clientKey(req)))) return NextResponse.json({ error: "That's a lot of rooms for one hour. Try again a bit later." }, { status: 429 });
    const b = await req.json();
    const whose: Whose = ["host", "guest", "both"].includes(b.whose) ? b.whose : "host";
    // A saved note is turned into its answer-key text on the server; flagged sentences are left out.
    const fromNote = b.noteId ? await notesForRoom(String(b.noteId)) : null;
    const r = await createRoom({
      topic: String(fromNote?.title || b.topic || ""), notes: fromNote?.text ?? String(b.notes ?? ""), name: String(b.name ?? ""),
      bluffLab: b.bluffLab !== false, timer: Number(b.timer ?? 180), whose, board: fromNote?.board ?? null,
    });
    return NextResponse.json(r);
  } catch (err) {
    const status = typeof (err as { status?: unknown }).status === "number" ? (err as { status: number }).status : 500;
    return NextResponse.json({ error: (err as Error).message }, { status });
  }
}
