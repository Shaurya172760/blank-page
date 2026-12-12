// Which course a set of notes was written for. Two students on different courses can still play
// together, but neither is marked down for an idea that only the other's course covers.

export const BOARDS = [
  { id: "cbse", label: "CBSE" },
  { id: "icse", label: "ICSE / ISC" },
  { id: "ib", label: "IB" },
  { id: "cambridge", label: "Cambridge (IGCSE, A level)" },
  { id: "state", label: "State board" },
  { id: "other", label: "Other" },
] as const;

export type Board = (typeof BOARDS)[number]["id"];
export const BOARD_IDS = BOARDS.map((b) => b.id) as [Board, ...Board[]];

export const boardLabel = (b?: string | null) => BOARDS.find((x) => x.id === b)?.label ?? null;

/** True only when both courses are known and differ. "Other" never counts as a match. */
export const differentCourses = (a?: string | null, b?: string | null) =>
  !!a && !!b && (a !== b || a === "other");
