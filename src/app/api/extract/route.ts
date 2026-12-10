import { NextResponse } from "next/server";
import { extractNotes, ExtractError, MAX_UPLOAD_BYTES } from "@/lib/extract";

export const runtime = "nodejs";

// Receives one uploaded notes file and returns its text. The file is never stored.
export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "No file received." }, { status: 400 });
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: "That file is over 4 MB. Upload just the chapter you're revising." }, { status: 413 });
    }
    const result = await extractNotes(await file.arrayBuffer(), file.name, file.type);
    return NextResponse.json({ ...result, title: file.name.replace(/\.[^.]+$/, "") });
  } catch (err) {
    const known = err instanceof ExtractError;
    return NextResponse.json(
      { error: known ? err.message : "Couldn't read that file. Try another format, or paste the text." },
      { status: known ? 422 : 500 },
    );
  }
}
