// Server only. A saved note as the text a game is marked against: flagged sentences left out.
import { currentOwner } from "./identity";
import { getNote, NoteError } from "./repo";
import { blocksText, keyText } from "./text";

export async function notesForRoom(noteId: string): Promise<{ title: string; text: string; board: string | null }> {
  const owner = await currentOwner();
  if (!owner) throw new NoteError("Open My notes on this device first.", 401);
  const note = await getNote(owner, noteId);
  return { title: note.title, board: note.board ?? null, text: keyText(blocksText(note.blocks), note.openFlags ?? []).text };
}
