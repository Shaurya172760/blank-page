import { z } from "zod";
import { currentOwner } from "@/lib/notes/identity";
import { deleteNote, getNote, NoteError, saveNote } from "@/lib/notes/repo";
import { NoteSaveSchema } from "@/lib/notes/model";
import { fail, json } from "@/lib/notes/http";

export const runtime = "nodejs";

async function owner() {
  const o = await currentOwner();
  if (!o) throw new NoteError("Open your notes on the device you wrote them on, or sign in.", 401);
  return o;
}

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const o = await owner();
    const note = await getNote(o, (await ctx.params).id);
    return json({ note, mine: note.owner === o.id });
  } catch (err) {
    return fail(err);
  }
}

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const o = await owner();
    const save = NoteSaveSchema.parse(await req.json());
    const note = await saveNote(o, (await ctx.params).id, save);
    return json({ version: note.version, updatedAt: note.updatedAt });
  } catch (err) {
    if (err instanceof z.ZodError) return json({ error: "This note couldn't be saved: " + (err.issues[0]?.message ?? "invalid") }, 400);
    return fail(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await deleteNote(await owner(), (await ctx.params).id);
    return json({ ok: true });
  } catch (err) {
    return fail(err);
  }
}
