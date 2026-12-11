import { z } from "zod";
import { adoptGuestNotes, deleteAll } from "@/lib/notes/repo";
import { currentOwner, deleteAccount, ensureOwner, guestId, login, logout, register, setGuestAge } from "@/lib/notes/identity";
import { fail, json } from "@/lib/notes/http";

export const runtime = "nodejs";

export async function GET() {
  const o = await currentOwner();
  return json(o ? { kind: o.kind, name: o.name, ageBand: o.ageBand } : { kind: "none", name: null, ageBand: null });
}

const Body = z.object({
  action: z.enum(["register", "login", "logout", "age"]),
  name: z.string().max(40).optional(),
  password: z.string().max(200).optional(),
  ageBand: z.enum(["13-17", "18+"]).optional(),
});

export async function POST(req: Request) {
  try {
    const b = Body.parse(await req.json());
    if (b.action === "logout") { await logout(); return json({ ok: true }); }
    if (b.action === "age") {
      if (!b.ageBand) return json({ error: "Pick an age band." }, 400);
      await ensureOwner();
      await setGuestAge(b.ageBand);
      return json({ ok: true });
    }
    const guest = await guestId();
    const owner = b.action === "register"
      ? await register(b.name ?? "", b.password ?? "", b.ageBand ?? (() => { throw new Error("Pick an age band."); })())
      : await login(b.name ?? "", b.password ?? "");
    const moved = guest ? await adoptGuestNotes(guest, owner) : 0;
    return json({ kind: owner.kind, name: owner.name, ageBand: owner.ageBand, moved });
  } catch (err) {
    if (err instanceof z.ZodError) return json({ error: "That request wasn't valid." }, 400);
    return fail(err);
  }
}

/** Deletes every note this person owns, and their account if they have one. */
export async function DELETE() {
  try {
    const o = await currentOwner();
    if (!o) return json({ deleted: 0 });
    const deleted = await deleteAll(o);
    if (o.kind === "user") await deleteAccount(o.name);
    return json({ deleted });
  } catch (err) {
    return fail(err);
  }
}
