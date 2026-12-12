import { NextResponse } from "next/server";
import { z } from "zod";
import { judge } from "@/lib/game/verdict";
import { SourceMapSchema } from "@/lib/game/types";

export const runtime = "nodejs";
export const maxDuration = 120;

const Claim = z.object({ id: z.string().max(20), text: z.string().min(1).max(600), isBluff: z.boolean().optional(), unsure: z.boolean().optional(), sketch: z.string().max(150_000).regex(/^data:image\/png;base64,/).optional() });
const Submission = z.object({ name: z.string().max(40), claims: z.array(Claim).min(1).max(40) });
const Check = z.object({
  marks: z.record(z.string(), z.enum(["true", "error", "bluff"])),
  reasons: z.record(z.string(), z.string().max(300)).optional(),
  missingNotes: z.string().max(600),
}).nullable();
const Body = z.object({
  notes: z.string().min(80),
  sourceMap: SourceMapSchema,
  submissions: z.array(Submission).min(1).max(2),
  checks: z.array(Check).max(2),
  simulateFriend: z.boolean().optional(),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Something was missing from the game data." }, { status: 400 });
  const b = parsed.data;
  try {
    const checks = b.submissions.map((_, i) => b.checks[i] ?? null);
    const verdict = await judge(b.notes, b.sourceMap, b.submissions, checks, { simulateFriend: b.simulateFriend });
    return NextResponse.json(verdict);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
