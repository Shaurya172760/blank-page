# Blank Page

**Write what you remember. See what you missed.**

Blank Page is a study tool for Ryze Hacks 2026 (AI in Education). You add your notes, hide them, and write everything you can remember about the topic on a blank page. Blank Page then marks your page against **your own notes**: what you got, what you half-remembered, what you missed and what you got wrong. You finish with a short study pack aimed at your gaps.

Coming next: **play with friends.** Everyone writes on their own first, then you swap and mark each other's pages (optionally hiding one deliberate "bluff" for your friend to catch) before the AI checks both and shows who caught what.

## Why it works

- Writing down everything you remember (free recall, or "blurting") produced more learning than studying with concept maps in a randomised study published in *Science* (Karpicke & Blunt, 2011).
- Recall only helps if you find out what you got wrong. Blank Page does that part, quoting your notes as evidence.
- Peer assessment improves performance (meta-analysis of 54 studies, g = 0.31; Double, McGrane & Hopfenbeck, 2020), and recalling individually before collaborating avoids "collaborative inhibition" while keeping the later benefits of group recall (Wei et al., 2025).

## How the AI is kept honest

The AI only reads and explains. Code checks it:

1. Key points are extracted from your notes, each with a quote. Points whose quote isn't really in your notes are thrown away.
2. Every tick on your page must point at words you actually wrote. Every "wrong" must quote both your page and the line in your notes that contradicts it. If either quote can't be found, the issue is hidden (and counted).
3. Things that aren't in your notes are never marked wrong, only flagged as "not in your notes".
4. Practice questions are kept only if their answer is backed by a quote from your notes.

Quote matching lives in `src/lib/engine/verify.ts` and is unit-tested.

## Run it

```bash
npm install
echo "GEMINI_API_KEY=your-key" > .env.local   # free key from Google AI Studio
npm run dev
```

No key? Click **Try it with sample notes** for a full demo with no API calls.

- `npm test` runs the unit tests.
- `npm run gate` runs the accuracy test: 9 sample write-ups across biology, history and economics with planted mistakes and omissions, measuring how many the AI catches and how many problems it invents.

Optional settings: `AI_PROVIDER=gemini|anthropic`, `GEMINI_MODEL`, `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, and `GATE_TOKEN` (enables `/api/gate?token=…&topic=0` on a deployed site).

## Built with

Next.js, React, TypeScript, Tailwind CSS, Zod, unpdf (PDF text), mammoth (Word text), Google Gemini API (or Claude API), Atkinson Hyperlegible and Caveat fonts. Built with Claude (Anthropic) as an AI coding assistant during the hackathon window.
