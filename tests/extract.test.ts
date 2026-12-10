import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { extractNotes, kindOf, tidy, ExtractError } from "../src/lib/extract";

const dir = path.join(__dirname, "files");
const load = (f: string) => {
  const b = fs.readFileSync(path.join(dir, f));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};

test("detects file kinds by name and type", () => {
  assert.equal(kindOf("Bio Notes.PDF"), "pdf");
  assert.equal(kindOf("x.docx"), "docx");
  assert.equal(kindOf("x.md"), "text");
  assert.equal(kindOf("x", "text/plain"), "text");
  assert.equal(kindOf("x.pptx"), null);
});

test("tidy collapses messy whitespace", () => {
  assert.equal(tidy("a  \t b\r\n\r\n\r\n\n c "), "a b\n\nc");
});

test("reads text from a PDF across pages", async () => {
  const r = await extractNotes(load("notes.pdf"), "notes.pdf");
  assert.equal(r.kind, "pdf");
  assert.equal(r.pages, 2);
  assert.match(r.text, /Calvin cycle happens in the stroma/);
  assert.match(r.text, /page 2/);
});

test("reads text from a Word document", async () => {
  const r = await extractNotes(load("notes.docx"), "notes.docx");
  assert.equal(r.kind, "docx");
  assert.match(r.text, /^Photosynthesis/);
  assert.match(r.text, /thylakoid membranes/);
});

test("explains when a PDF has no text layer", async () => {
  await assert.rejects(extractNotes(load("scanned.pdf"), "scanned.pdf"), (e: Error) => e instanceof ExtractError && /scanned/.test(e.message));
});

test("rejects old .doc files with a fix", async () => {
  await assert.rejects(extractNotes(new ArrayBuffer(10), "old.doc"), /Save As > \.docx/);
});

test("reads plain text", async () => {
  const r = await extractNotes(new TextEncoder().encode("Line one\n\n\n\nLine two").buffer as ArrayBuffer, "n.txt");
  assert.equal(r.text, "Line one\n\nLine two");
});
