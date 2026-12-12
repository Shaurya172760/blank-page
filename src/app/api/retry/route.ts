import { z } from "zod";
import { ensureOwner } from "@/lib/notes/identity";
import { spend } from "@/lib/notes/limit";
import { fail, json } from "@/lib/notes/http";
import { NoteError } from "@/lib/notes/repo";
import { markRetry } from "@/lib/game/retry";

export const runtime = "nodejs";

const Body = z.object({
  concept: z.object({ title: z.string().max(200), keyFact: z.string().max(600), exactQuote: z.string().max(1200) }),
  attempt: z.string().max(600),
});

export async function POST(req: Request) {
  try {
    const b = Body.safeParse(await req.json());
    if (!b.success) throw new NoteError("That answer couldn't be read.", 400);
    const owner = await ensureOwner();
    if (!(await spend("retry", owner.id))) throw new NoteError("That's a lot of tries in an hour. Have a break and come back.", 429);
    return json(await markRetry(b.data.concept, b.data.attempt));
  } catch (err) {
    return fail(err);
  }
}
