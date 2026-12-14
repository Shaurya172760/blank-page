"use client";

// Who is signed in, shared by the header and the account page. Pages that sign in or out call
// meChanged() so the header updates without a reload.
export interface Me { kind: "user" | "guest" | "none"; name: string | null; ageBand: "13-17" | "18+" | null }

export const ME_EVENT = "bp-me-changed";
export const meChanged = () => window.dispatchEvent(new Event(ME_EVENT));
export const fetchMe = async (): Promise<Me> => (await fetch("/api/me", { cache: "no-store" })).json();
