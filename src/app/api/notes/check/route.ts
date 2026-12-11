import { z } from "zod";
import { currentOwner } from "@/lib/notes/identity";
import { getNote, NoteError } from "@/lib/notes/repo";
import { checkSentences } from "@/lib/notes/checker";
import { spend } from "@/lib/notes/limit";
import { fail, json } from "@/lib/notes/http";

export const runtime = "nodejs";
export const maxDuration = 60;

const Body = z.object({
  noteId: z.string().max(40),
  sentences: z.array(z.string().min(1).max(600)).min(1).max(40),
  topic: z.string().max(120).default(""),
  useSource: z.boolean().default(false),
});

export async function POST(req: Request) {
  try {
    const b = Body.parse(await req.json());
    const o = await currentOwner();
    if (!o) throw new NoteError("Open a note first.", 401);
    if (!o.ageBand) throw new NoteError("Tell us your age group before using AI checks.", 428);
    const note = await getNote(o, b.noteId);
    if (!(await spend("check", o.id, b.sentences.length))) throw new NoteError("You've checked a lot of sentences this hour. Checks resume shortly.", 429);
    const results = await checkSentences(b.sentences, { topic: b.topic || note.title, source: b.useSource ? note.source ?? null : null });
    return json({ results });
  } catch (err) {
    if (err instanceof z.ZodError) return json({ error: "That check request wasn't valid." }, 400);
    return fail(err);
  }
}
