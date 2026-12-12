// Which seat (player 1 or 2) this browser holds in a room, plus its secret token.
export interface Seat { player: 1 | 2; token: string; /** The note this player brought, for "Add to my notes". */ noteId?: string }

export function saveSeat(code: string, seat: { player: number; token: string; noteId?: string }) {
  try { localStorage.setItem(`bp-room-${code}`, JSON.stringify({ player: seat.player, token: seat.token, ...(seat.noteId ? { noteId: seat.noteId } : {}) })); } catch {}
}

export function loadSeat(code: string): Seat | null {
  try {
    const s = JSON.parse(localStorage.getItem(`bp-room-${code}`) || "null");
    return s && (s.player === 1 || s.player === 2) && s.token ? s : null;
  } catch {
    return null;
  }
}

export function clearSeat(code: string) {
  try { localStorage.removeItem(`bp-room-${code}`); } catch {}
}
