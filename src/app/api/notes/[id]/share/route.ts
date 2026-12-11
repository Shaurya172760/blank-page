import { currentOwner } from "@/lib/notes/identity";
import { NoteError, shareNote, unshareNote } from "@/lib/notes/repo";
import { fail, json } from "@/lib/notes/http";

export const runtime = "nodejs";

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const o = await currentOwner();
    if (!o) throw new NoteError("Write a note first.", 401);
    return json(await shareNote(o, (await ctx.params).id));
  } catch (err) {
    return fail(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const o = await currentOwner();
    if (!o) throw new NoteError("Write a note first.", 401);
    await unshareNote(o, (await ctx.params).id);
    return json({ ok: true });
  } catch (err) {
    return fail(err);
  }
}
