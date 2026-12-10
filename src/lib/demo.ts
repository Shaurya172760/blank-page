import type { CheckResult } from "@/lib/engine/types";
import { topics } from "../../fixtures/gate-fixtures";

// Demo mode: a complete example that works with no API key, so anyone (including judges)
// can see the whole flow instantly. The marking below follows the same rules as the live engine.

export const DEMO_NOTES = topics[0].notes;
export const DEMO_TOPIC = "Photosynthesis";
export const DEMO_WRITEUP = topics[0].writeups[0].text;

export const DEMO_RESULT: CheckResult = {
  topic: DEMO_TOPIC,
  keyPoints: [
    { id: "k1", importance: "core", point: "Photosynthesis makes glucose from carbon dioxide and water using light energy", sourceQuote: "make glucose from carbon dioxide and water using light energy" },
    { id: "k2", importance: "detail", point: "Overall equation: carbon dioxide + water (with light) gives glucose + oxygen", sourceQuote: "carbon dioxide plus water, with light, gives glucose plus oxygen" },
    { id: "k3", importance: "core", point: "It happens in chloroplasts, which contain chlorophyll", sourceQuote: "It takes place in chloroplasts. Chloroplasts contain the green pigment chlorophyll" },
    { id: "k4", importance: "detail", point: "Chlorophyll absorbs red and blue light and reflects green", sourceQuote: "absorbs mainly red and blue light and reflects green light" },
    { id: "k5", importance: "core", point: "Light-dependent reactions happen on the thylakoid membranes", sourceQuote: "The light-dependent reactions happen on the thylakoid membranes" },
    { id: "k6", importance: "core", point: "Photolysis splits water, releasing oxygen and making ATP and NADPH", sourceQuote: "Light energy is used to split water molecules, a process called photolysis" },
    { id: "k7", importance: "core", point: "The Calvin cycle (light-independent reactions) happens in the stroma", sourceQuote: "also called the Calvin cycle, happen in the stroma" },
    { id: "k8", importance: "detail", point: "RuBisCO fixes carbon dioxide; ATP and NADPH turn it into glucose", sourceQuote: "The enzyme RuBisCO fixes carbon dioxide" },
    { id: "k9", importance: "core", point: "Limiting factors: light intensity, CO2 concentration and temperature", sourceQuote: "limiting factors: light intensity, carbon dioxide concentration and temperature" },
    { id: "k10", importance: "detail", point: "Very high temperatures denature enzymes like RuBisCO, so the rate falls", sourceQuote: "at very high temperatures enzymes such as RuBisCO denature and the rate falls" },
    { id: "k11", importance: "detail", point: "Glucose is used for respiration, starch, cellulose and proteins", sourceQuote: "Plants use the glucose for respiration, to make starch for storage" },
  ],
  points: [
    { id: "k1", status: "covered", writeupQuote: "Photosynthesis makes glucose from carbon dioxide and water using light", comment: "Clear opening definition." },
    { id: "k2", status: "covered", writeupQuote: "CO2 + water -> glucose + oxygen", comment: "Equation is right." },
    { id: "k3", status: "covered", writeupQuote: "It happens in the chloroplasts which have chlorophyll", comment: "You named both the organelle and the pigment." },
    { id: "k4", status: "covered", writeupQuote: "it absorbs red and blue light and reflects green", comment: "Good detail on which colours are absorbed." },
    { id: "k5", status: "covered", writeupQuote: "Stage one is the light dependent reactions on the thylakoids", comment: "Right stage, right place." },
    { id: "k6", status: "covered", writeupQuote: "water is split (photolysis) which gives off oxygen and makes ATP and NADPH", comment: "All three products of the first stage are there." },
    { id: "k7", status: "partial", writeupQuote: "Stage two is the Calvin cycle", comment: "You named the Calvin cycle but put it in the wrong place." },
    { id: "k8", status: "covered", writeupQuote: "RuBisCO fixes CO2 using ATP and NADPH to make glucose", comment: "You linked the two stages correctly." },
    { id: "k9", status: "covered", writeupQuote: "Limiting factors are light, CO2 and temperature", comment: "All three limiting factors listed." },
    { id: "k10", status: "missed", writeupQuote: null, comment: "You didn't explain what happens at very high temperatures." },
    { id: "k11", status: "missed", writeupQuote: null, comment: "You didn't say what the plant does with the glucose." },
  ],
  issues: [
    {
      writeupQuote: "which happens in the mitochondria",
      type: "wrong",
      explanation: "Your notes put the Calvin cycle in the stroma of the chloroplast, not the mitochondria.",
      correction: "The Calvin cycle happens in the stroma of the chloroplast.",
      notesQuote: "also called the Calvin cycle, happen in the stroma",
      verified: true,
    },
  ],
  droppedIssues: 0,
  score: 82,
  studyPack: {
    advice: [
      "Draw a chloroplast and label where each stage happens: thylakoids for the light reactions, stroma for the Calvin cycle.",
      "Learn the uses of glucose as one list of four: respiration, starch, cellulose, proteins.",
      "Explain the temperature curve in one sentence: faster as it warms, then a drop when enzymes denature.",
    ],
    questions: [
      { kind: "recall", question: "Where in the chloroplast does the Calvin cycle take place?", answer: "In the stroma.", notesQuote: "also called the Calvin cycle, happen in the stroma", targets: ["k7"] },
      { kind: "why", question: "Why does the rate of photosynthesis fall at very high temperatures?", answer: "Enzymes such as RuBisCO denature, so they stop working.", notesQuote: "at very high temperatures enzymes such as RuBisCO denature and the rate falls", targets: ["k10"] },
      { kind: "recall", question: "Name four things a plant uses glucose for.", answer: "Respiration, starch for storage, cellulose for cell walls, and proteins (with nitrates).", notesQuote: "Plants use the glucose for respiration, to make starch for storage", targets: ["k11"] },
      { kind: "apply", question: "A greenhouse is heated to 45°C on a sunny day. Would raising the CO2 level speed up photosynthesis? Explain.", answer: "Probably not: at that temperature enzymes are denaturing, so temperature, not CO2, limits the rate.", notesQuote: "at very high temperatures enzymes such as RuBisCO denature and the rate falls", targets: ["k9", "k10"] },
    ],
  },
};
