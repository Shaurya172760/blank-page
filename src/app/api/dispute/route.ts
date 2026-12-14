import { z } from "zod";
import { ensureOwner } from "@/lib/notes/identity";
import { spend } from "@/lib/notes/limit";
import { fail, json } from "@/lib/notes/http";
import { NoteError } from "@/lib/notes/repo";
import { kv } from "@/lib/notes/kv";

export const runtime = "nodejs";

// A student disagrees with a mark. Kept (without who sent it) so marking mistakes can be reviewed
// and counted; it doesn't change the score, so it can't be used to game it.
const Body = z.object({
  kind: z.enum(["line", "concept", "flag", "peer"]),
  topic: z.string().max(120),
  text: z.string().max(600),
  mark: z.string().max(40),
  evidence: z.string().max(600).nullable().optional(),
  reason: z.string().max(360).optional(),
});

export async function POST(req: Request) {
  try {
    const b = Body.safeParse(await req.json());
    if (!b.success) throw new NoteError("That report couldn't be read.", 400);
    const owner = await ensureOwner();
    if (!(await spend("dispute", owner.id))) throw new NoteError("Thanks, that's plenty of reports for now.", 429);
    await kv.zadd("bp:disputes", Date.now(), JSON.stringify({ ...b.data, at: Date.now() }));
    return json({ ok: true });
  } catch (err) {
    return fail(err);
  }
}
