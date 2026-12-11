import { ensureOwner } from "@/lib/notes/identity";
import { redeemShare } from "@/lib/notes/repo";
import { fail, json } from "@/lib/notes/http";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const { code } = await req.json();
    const note = await redeemShare(await ensureOwner(), String(code ?? ""));
    return json({ id: note.id, title: note.title, ownerName: note.ownerName });
  } catch (err) {
    return fail(err);
  }
}
