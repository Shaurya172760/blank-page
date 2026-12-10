// Turns a notes file into plain text. Runs in the browser, so the file never leaves the
// student's device (and isn't limited by server upload sizes). Also runs in Node for tests.
import mammoth from "mammoth";
import { extractText as pdfText, getDocumentProxy } from "unpdf";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export type NotesFileKind = "pdf" | "docx" | "text";

export class ExtractError extends Error {}

export function kindOf(name: string, mime = ""): NotesFileKind | null {
  const n = name.toLowerCase();
  if (n.endsWith(".pdf") || mime === "application/pdf") return "pdf";
  if (n.endsWith(".docx") || mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") return "docx";
  if (/\.(txt|md|markdown)$/.test(n) || mime.startsWith("text/")) return "text";
  return null;
}

/** Collapses the ragged whitespace PDFs and Word files tend to produce. */
export function tidy(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function extractNotes(
  data: ArrayBuffer,
  name: string,
  mime = "",
): Promise<{ text: string; kind: NotesFileKind; pages?: number }> {
  const kind = kindOf(name, mime);
  if (!kind) {
    if (name.toLowerCase().endsWith(".doc")) {
      throw new ExtractError("Old .doc files aren't supported. In Word, choose File > Save As > .docx, then upload that.");
    }
    throw new ExtractError("Upload a PDF, a Word document (.docx) or a text file.");
  }
  if (data.byteLength > MAX_UPLOAD_BYTES) {
    throw new ExtractError("That file is over 10 MB. Upload just the chapters you're revising.");
  }

  if (kind === "text") return { kind, text: tidy(new TextDecoder().decode(data)) };

  if (kind === "docx") {
    try {
      // mammoth's browser build takes an ArrayBuffer; its Node build (used by tests) takes a Buffer.
      const input = typeof window === "undefined" ? { buffer: Buffer.from(data) } : { arrayBuffer: data };
      const { value } = await mammoth.extractRawText(input);
      return { kind, text: tidy(value) };
    } catch {
      throw new ExtractError("Couldn't read that Word document. Try saving it again as .docx, or paste the text instead.");
    }
  }

  let pdf;
  try {
    pdf = await getDocumentProxy(new Uint8Array(data));
  } catch {
    throw new ExtractError("Couldn't open that PDF. It may be damaged or password-protected.");
  }
  const { totalPages, text } = await pdfText(pdf, { mergePages: true });
  const clean = tidy(Array.isArray(text) ? text.join("\n\n") : text);
  if (clean.length < 40) {
    throw new ExtractError(
      "This PDF looks like scanned images, so there's no text to read. Upload a typed version, or paste your notes instead.",
    );
  }
  return { kind, text: clean, pages: totalPages };
}
