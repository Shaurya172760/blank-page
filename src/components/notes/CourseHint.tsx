"use client";

import { boardLabel, differentCourses } from "@/lib/notes/boards";

/** Tells a player joining a room how the two courses affect marking. */
export function CourseHint({ whose, host, hostBoard, myBoard }: { whose: "host" | "guest" | "both"; host: string; hostBoard: string | null; myBoard: string | null }) {
  const theirs = boardLabel(hostBoard);
  const mine = boardLabel(myBoard);
  if (whose === "host" && theirs) {
    return (
      <p className="mt-3 text-sm text-muted">
        {host}'s notes follow {theirs}. If your course is different, true lines from your course can come back as "not in notes". A room that uses both your notes is fairer.
      </p>
    );
  }
  if (whose === "both" && differentCourses(hostBoard, myBoard) && theirs && mine) {
    return (
      <p className="mt-3 text-sm">
        You're on {mine} and {host} is on {theirs}. You'll each be marked only on the ideas in your own notes. Anything you remember from {host}'s course counts as a bonus, never as a miss.
      </p>
    );
  }
  return null;
}
