import { NextResponse } from "next/server";
import { ensureVerdict, joinRoom, leaveRoom, peekRoom, RoomError, submitCheck, submitWriteup, viewRoom } from "@/lib/room/room";
import { notesForRoom } from "@/lib/notes/room-notes";
import { clientKey, spend } from "@/lib/notes/limit";

// Looking up or joining by code is limited per address, so codes can't be found by guessing.
const lookup = async (req: Request) => {
  if (!(await spend("roomLookup", clientKey(req)))) throw new RoomError("Too many room codes tried. Wait a while and try again.", 429);
};

export const runtime = "nodejs";
export const maxDuration = 120;

const fail = (err: unknown) =>
  NextResponse.json({ error: (err as Error).message }, { status: typeof (err as { status?: unknown }).status === "number" ? (err as { status: number }).status : 500 });

const who = (req: Request, b?: { player?: number; token?: string }) => {
  const url = new URL(req.url);
  const player = Number(b?.player ?? url.searchParams.get("player"));
  const token = b?.token ?? req.headers.get("x-room-token") ?? "";
  if (player !== 1 && player !== 2) throw new RoomError("Unknown player.", 403);
  return { player: player as 1 | 2, token };
};

export async function GET(req: Request, ctx: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await ctx.params;
    if (new URL(req.url).searchParams.get("peek") !== null) { await lookup(req); return NextResponse.json(await peekRoom(code.toUpperCase())); }
    const { player, token } = who(req);
    return NextResponse.json(await viewRoom(code.toUpperCase(), player, token), { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return fail(err);
  }
}

export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  try {
    const { code: raw } = await ctx.params;
    const code = raw.toUpperCase();
    const b = await req.json();
    if (b.action === "join") {
      await lookup(req);
      const fromNote = b.noteId ? await notesForRoom(String(b.noteId)) : null;
      return NextResponse.json(await joinRoom(code, String(b.name ?? ""), fromNote?.text ?? "", fromNote?.board ?? null));
    }
    const { player, token } = who(req, b);
    if (b.action === "submit") await submitWriteup(code, player, token, Array.isArray(b.claims) ? b.claims : []);
    else if (b.action === "check") await submitCheck(code, player, token, b.check ?? {});
    else if (b.action === "leave") await leaveRoom(code, player, token);
    else if (b.action === "retry") { await viewRoom(code, player, token); await ensureVerdict(code); }
    else throw new RoomError("Unknown action.");
    return NextResponse.json(await viewRoom(code, player, token));
  } catch (err) {
    return fail(err);
  }
}
