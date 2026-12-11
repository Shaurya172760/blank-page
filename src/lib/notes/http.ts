import { NextResponse } from "next/server";
import { AuthError } from "./identity";
import { NoteError } from "./repo";

/** Turns known errors into readable JSON responses; anything else is a 500. */
export function fail(err: unknown) {
  const status = err instanceof NoteError ? err.status : err instanceof AuthError ? 400 : 500;
  if (status === 500) console.error("[notes]", err);
  return NextResponse.json({ error: status === 500 ? "Something went wrong. Try again in a moment." : (err as Error).message }, { status });
}

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "cache-control": "no-store" } });
