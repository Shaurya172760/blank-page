import { BOARD_IDS } from "@/lib/notes/boards";
import { z } from "zod";
import { ensureOwner, currentOwner } from "@/lib/notes/identity";
import { createNote, listNotes } from "@/lib/notes/repo";
import { BlockSchema } from "@/lib/notes/model";
import { SAMPLE_NOTE } from "@/lib/notes/sample";
import { fail, json } from "@/lib/notes/http";

export const runtime = "nodejs";

export async function GET() {
  try {
    const o = await currentOwner();
    return json(o ? await listNotes(o) : { mine: [], shared: [] });
  } catch (err) {
    return fail(err);
  }
}

const Body = z.object({ title: z.string().max(120).optional(), board: z.enum(BOARD_IDS).nullable().optional(), blocks: z.array(BlockSchema).max(60).optional(), sample: z.boolean().optional() });

export async function POST(req: Request) {
  try {
    const b = Body.parse(await req.json().catch(() => ({})));
    const o = await ensureOwner();
    const note = await createNote(o, b.sample ? SAMPLE_NOTE : { title: b.title, blocks: b.blocks, board: b.board ?? null });
    return json({ id: note.id }, 201);
  } catch (err) {
    if (err instanceof z.ZodError) return json({ error: "That note wasn't valid." }, 400);
    return fail(err);
  }
}
