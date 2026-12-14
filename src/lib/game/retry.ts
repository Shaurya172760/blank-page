// "Have another go": after the results, a missed concept is shown only as a cue (its title).
// The student writes one line, and this marks it against the concept before the note is revealed.
import { z } from "zod";
import { generateJSON } from "@/lib/ai/provider";
import { SYSTEM } from "./sourcemap";
import type { Concept } from "./types";
import { FEEDBACK_VOICE } from "@/lib/ai/voice";

export const RetrySchema = z.object({
  result: z.preprocess((v) => (typeof v === "string" ? v.toLowerCase().trim() : v), z.enum(["right", "partly", "wrong", "blank"])).catch("wrong"),
  feedback: z.string().default(""),
});
export type RetryResult = z.infer<typeof RetrySchema>;

export async function markRetry(concept: Pick<Concept, "title" | "keyFact" | "exactQuote">, attempt: string): Promise<RetryResult> {
  const text = attempt.trim();
  if (text.length < 3) return { result: "blank", feedback: "" };
  return generateJSON({
    task: "retry",
    system: SYSTEM,
    temperature: 0,
    fast: true,
    schema: RetrySchema,
    prompt: `A student was given a cue and asked to write the key fact about it from memory.
Mark their line against the key fact.
- "right": it states the key fact (their own words are fine).
- "partly": part of the key fact, or right but vague.
- "wrong": it contradicts the key fact.
- "blank": it doesn't attempt the fact (e.g. "I don't know").
"feedback": one short sentence to the student. Don't repeat the whole answer; it is shown to them next anyway.
${FEEDBACK_VOICE}

Return JSON: {"result":"right","feedback":"..."}

Cue: ${concept.title}
Key fact: ${concept.keyFact}
From the notes: "${concept.exactQuote}"

<attempt>
${text.slice(0, 400)}
</attempt>`,
  });
}
