import { NextResponse } from "next/server";
import { currentOwner } from "@/lib/notes/identity";
import { exportAll } from "@/lib/notes/repo";
import { fail } from "@/lib/notes/http";

export const runtime = "nodejs";

export async function GET() {
  try {
    const o = await currentOwner();
    const data = o ? await exportAll(o) : { notes: [] };
    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: { "content-type": "application/json", "content-disposition": 'attachment; filename="blank-page-notes.json"', "cache-control": "no-store" },
    });
  } catch (err) {
    return fail(err);
  }
}
