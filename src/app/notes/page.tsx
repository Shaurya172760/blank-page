import type { Metadata } from "next";
import { NotesHome } from "@/components/notes/NotesHome";

export const metadata: Metadata = { title: "My notes | Blank Page" };

export default function NotesPage() {
  return <NotesHome />;
}
