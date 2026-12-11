import { currentOwner } from "@/lib/notes/identity";
import { getNote, NoteError } from "@/lib/notes/repo";
import { revealCheck } from "@/lib/notes/checker";
import { fail, json } from "@/lib/notes/http";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const { noteId, sentence, useSource } = await req.json();
    const o = await currentOwner();
    if (!o) throw new NoteError("Open a note first.", 401);
    const note = await getNote(o, String(noteId ?? ""));
    const r = await revealCheck(String(sentence ?? "").slice(0, 600), useSource ? note.source : null);
    if (!r) throw new NoteError("No correction is stored for that sentence.", 404);
    return json(r);
  } catch (err) {
    return fail(err);
  }
}
