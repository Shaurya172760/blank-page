import { z } from "zod";
import { ensureOwner } from "@/lib/notes/identity";
import { appendToNote, NoteError } from "@/lib/notes/repo";
import { fail, json } from "@/lib/notes/http";

export const runtime = "nodejs";

// "Add to my notes" after a game: the lines go on the end of the note used in the game, or into
// a new note when that note isn't the student's own.
const Body = z.object({ noteId: z.string().max(40).nullable().optional(), title: z.string().max(120), text: z.string().min(1).max(20_000) });

export async function POST(req: Request) {
  try {
    const b = Body.safeParse(await req.json());
    if (!b.success) throw new NoteError("Nothing to add.", 400);
    const owner = await ensureOwner();
    return json(await appendToNote(owner, b.data.noteId ?? null, b.data.title, b.data.text));
  } catch (err) {
    return fail(err);
  }
}
