import type { Metadata } from "next";
import { NoteEditor } from "@/components/notes/NoteEditor";

export const metadata: Metadata = { title: "Note | Blank Page" };

export default async function NotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <NoteEditor id={id} />;
}
