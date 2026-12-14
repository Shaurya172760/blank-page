import type { Metadata } from "next";
import { NotesHome } from "@/components/notes/NotesHome";
import { BackLink } from "@/components/site/BackLink";

export const metadata: Metadata = { title: "My notes | Blank Page" };

export default function NotesPage() {
  return (
    <>
      <div className="mx-auto mb-6 max-w-4xl"><BackLink /></div>
      <NotesHome />
    </>
  );
}
