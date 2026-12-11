import { currentOwner } from "@/lib/notes/identity";
import { NoteError } from "@/lib/notes/repo";
import { transcribe } from "@/lib/notes/transcribe";
import { spend } from "@/lib/notes/limit";
import { fail, json } from "@/lib/notes/http";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const { png } = await req.json();
    const o = await currentOwner();
    if (!o) throw new NoteError("Open a note first.", 401);
    if (!o.ageBand) throw new NoteError("Tell us your age group before using AI features.", 428);
    const data = String(png ?? "").replace(/^data:image\/png;base64,/, "");
    if (!data || data.length > 4_000_000 || !/^[A-Za-z0-9+/=]+$/.test(data)) throw new NoteError("That drawing couldn't be read. Try a smaller area.", 400);
    if (!(await spend("transcribe", o.id))) throw new NoteError("You've converted a lot of handwriting this hour. Try again shortly.", 429);
    return json(await transcribe(data));
  } catch (err) {
    return fail(err);
  }
}
