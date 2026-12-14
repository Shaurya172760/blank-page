import { test } from "node:test";
import assert from "node:assert/strict";
import { splitMath, hasMath } from "../src/lib/text/math";
import { safeName } from "../src/lib/room/room";
import { assembleClassmate } from "../src/lib/game/classmate";
import { FEEDBACK_VOICE } from "../src/lib/ai/voice";

test("maths in $...$ is found, prices are left alone", () => {
  assert.deepEqual(splitMath("The area is $\\pi r^2$ here."), [
    { kind: "text", text: "The area is " }, { kind: "math", tex: "\\pi r^2", display: false }, { kind: "text", text: " here." },
  ]);
  assert.equal(hasMath("It costs $5 and $10 now."), false);
  assert.equal(hasMath("$$\\int_0^1 x\\,dx$$"), true);
  assert.equal(splitMath("$$x^2$$")[0].kind === "math" && (splitMath("$$x^2$$")[0] as { display: boolean }).display, true);
});

test("room names lose contact details", () => {
  assert.equal(safeName("Asha", "Player 1"), "Asha");
  assert.equal(safeName("Asha asha@mail.com", "Player 1"), "Asha");
  assert.equal(safeName("Ravi +91 98765 43210", "Player 1"), "Ravi");
  assert.equal(safeName("insta @ravi.k", "P"), "insta");
  assert.equal(safeName("https://evil.example", "Player 2"), "Player 2");
  assert.equal(safeName("Zoe   from   class 9", "P"), "Zoe from class 9");
});

const NOTES = `Photosynthesis takes place in chloroplasts. Chlorophyll absorbs red and blue light and reflects green light. The light-dependent reactions split water and release oxygen. The Calvin cycle happens in the stroma. Glucose is used for respiration and to make starch.`;

test("a simulated classmate keeps only lines backed by the notes and places the bluff", () => {
  const q = (s: string) => s;
  const c = assembleClassmate({
    right: [
      { text: "Chloroplasts are where it happens", quote: q("Photosynthesis takes place in chloroplasts.") },
      { text: "Water gets split and oxygen comes out", quote: q("The light-dependent reactions split water and release oxygen.") },
      { text: "Calvin cycle is in the stroma bit", quote: q("The Calvin cycle happens in the stroma.") },
      { text: "Made-up line with an invented quote", quote: q("Plants photosynthesise with their roots at night time only.") },
    ],
    mistake: { text: "Chlorophyll absorbs green light, that's why leaves are green", quote: "Chlorophyll absorbs red and blue light and reflects green light." },
    bluff: { text: "Glucose is turned straight into cellulose only", quote: "Glucose is used for respiration and to make starch." },
  }, NOTES);
  assert.ok(c);
  assert.equal(c.claims.length, 5); // the line with an invented quote is dropped
  assert.equal(c.claims[c.bluffIndex], "Glucose is turned straight into cellulose only");
  assert.equal(c.claims[c.misconceptionIndex], "Chlorophyll absorbs green light, that's why leaves are green");
  assert.equal(assembleClassmate({ right: [], mistake: { text: "x".repeat(10), quote: "nope nope nope nope" }, bluff: { text: "y".repeat(10), quote: "nope nope nope" } } as never, NOTES), null);
});

test("a classmate line copied word for word from the notes is dropped", () => {
  const s = "The Calvin cycle happens in the stroma.";
  const c = assembleClassmate({
    right: [{ text: "The Calvin cycle happens in the stroma", quote: s }, { text: "a", quote: s }, { text: "b", quote: s }],
    mistake: { text: "m", quote: s }, bluff: { text: "b", quote: s },
  } as never, NOTES);
  assert.equal(c, null);
});

test("AI feedback is never written as a person talking", () => {
  assert.match(FEEDBACK_VOICE, /Never write in the first person/);
});
