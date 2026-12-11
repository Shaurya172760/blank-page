// A sample note for trying the checker: a student's own notes on cellular respiration with two
// honest mistakes in it, checked against the demo textbook page so the result doesn't depend on
// a web search.
import { DEMO_PACKS } from "@/lib/game/demo-packs";
import type { NoteSave } from "./model";

const textbook = DEMO_PACKS.find((p) => p.id === "cellular-respiration")!;

export const SAMPLE_NOTE: Partial<NoteSave> = {
  title: "Cellular respiration (sample with 2 mistakes)",
  blocks: [{
    id: "t1",
    kind: "text",
    text: [
      "Cellular respiration releases energy from glucose to make ATP.",
      "Glycolysis happens in the mitochondria and does not need oxygen.",
      "Each glucose is split into two pyruvate molecules, with a net gain of 2 ATP.",
      "The Krebs cycle takes place in the mitochondrial matrix.",
      "Oxygen is the final electron acceptor, and it combines with electrons and hydrogen ions to form water.",
      "In animals, anaerobic respiration turns pyruvate into ethanol and carbon dioxide.",
      "Mitochondria are found in large numbers in muscle cells because they need a lot of energy.",
    ].join("\n"),
  }],
  source: { name: "Textbook page: Cellular respiration (demo)", text: textbook.notes },
};
