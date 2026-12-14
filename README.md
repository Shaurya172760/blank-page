# Blank Page

**Write what you remember. Find out what you missed.**

Live: https://blank-page-ruby.vercel.app · Built for Ryze Hacks 2026, theme: AI in Education.

Blank Page is a recall game for students. You hide your notes and write down everything you remember, one sentence at a time. Each sentence becomes its own numbered line. You can also hide one deliberate lie, your bluff. Then you swap pages with a friend and mark each other: true, error, or the bluff. Last, the AI checks both pages against your own notes. Every verdict quotes the notes as proof, and you get a short study pack aimed at what you missed.

## The problem

Most students revise by rereading, which feels productive but teaches little. Writing from memory works much better, but students rarely do it, for two reasons. A blank page is uncomfortable, and nobody tells you what you got wrong or left out. Asking a chatbot to mark your writing doesn't fix this, because it can mark you against things your course never taught, and you can't tell when it is guessing.

## How Blank Page answers it

- **Recall first.** You write before you see anything. The game makes the blank page the point, with a timer, a sample answer if you are stuck, voice input and a sketch pad for diagrams.
- **A friend makes it social, and the bluff makes it sharp.** To catch a bluff you have to know the topic, so marking someone else is revision too. Each of you scores for claims you got right, bluffs you spotted and mistakes you caught.
- **Marked only against your notes.** The AI never marks you against the internet. Anything your notes don't cover is shown as "not in your notes", never as wrong.
- **Come back in 48 hours.** Each finished round can go into your calendar as a re-blurt (a .ics file or Google Calendar), and it waits on the home page when it is due.

## Ways to play

| Mode | What happens |
| --- | --- |
| **Play vs. a classmate** | No sign-up and no notes needed. Pick one of three study sheets (OS virtual memory, cellular respiration, limits and continuity). A prepared classmate has written 6 claims: 4 true, 1 honest mistake and 1 bluff. You write, then mark theirs, then see the verdict. |
| **Solo blurt** | Paste notes or upload a PDF, Word or text file (up to 10 MB, about 25 pages; files are read in your browser and never uploaded). Write from memory, optionally with bluffing on, and get marked. |
| **2-player room** | Create a room, share the 4-letter code or link, and both write at the same time against one shared timer. Then you swap, mark each other and get one joint verdict. |

Scores, all computed in code:

- **Coverage:** the share of the notes' concepts you recalled, with core ideas counted double. Writing one fact several ways counts it once.
- **Lines right:** of your lines the notes can judge, how many were correct. Your bluff isn't included.
- **Marking accuracy:** flaws you caught divided by (caught + missed + false alarms). If there was nothing to catch, it says so instead of showing 0% or 100%.
- **Points (rooms and demo):** +1 per concept recalled, +3 if your bluff fooled your partner, +3 for catching theirs, +2 per real mistake caught, +1 per missed idea you named, and −1 per false alarm. Calling everything an error never pays off.

The results come in five stages: the bluff reveal, the fact check with quotes, "grading the grader" (how well each of you marked), shared blind spots (what neither of you wrote) and the study pack (fix-the-mistake, fill-in-the-blank and why-the-bluff-was-wrong drills).

## My notes

Students can write their own notes in the app, typed or handwritten, then blurt from them.

- **No sign-up needed.** Every visitor gets a guest session automatically, and guest notes stay for 30 days. An account needs only a username and password, no email. Notes written as a guest move into the account when you create it.
- **Handwriting.** Draw with a pen or your finger (pressure-sensitive, with palm rejection once a pen is used), then press *Convert to text*. The handwriting is read with no context, so the reader can't quietly fix your mistakes. You confirm the text, and only then is it checked.
- **Checked as you write, with hints, not answers.** Each finished sentence gets a quick screen. Only suspect sentences are checked against your uploaded chapter or a web search limited to trusted sites (NCERT, OpenStax, Khan Academy, BBC Bitesize, Britannica, LibreTexts, NASA, Wikipedia). The `/sources` page lists every site, who runs it, why it's on the list and what to watch out for; results from anywhere else (even BBC News, next to Bitesize) are filtered out in code (`src/lib/notes/sources.ts`). A sentence is flagged only when the source **contradicts** it and code finds the quoted line in what the source actually returned. The flag offers a hint, then a question, then the source, and only then the answer. You can always say "I'm sure it's right".
- **Notes as an answer key.** Sentences still flagged are left out when your notes are used for marking, so nobody is marked against a mistake.
- **With a friend: whose notes?** Share a note with a 6-character code. In a room, mark both of you against *my notes*, *my friend's notes* or *both, merged*. Merging groups the two sets of notes idea by idea, and code compares the numbers in matching sentences. Where the notes disagree, both sides are checked against sources and the contradicted one is dropped; anything still unsettled is shown as disputed and isn't marked.
- **Different courses (CBSE, IB, ...).** Each note records its course. When two friends on different courses play with both sets of notes, each is marked only on the ideas in their own notes; an idea only in the other's notes counts as a bonus if recalled, never as a miss. A friend joining a room is told how the two courses affect marking.
- **Comparison.** After a both-notes game, a table shows every idea against who wrote it down and who recalled it ("You both wrote it down, but neither of you recalled it").
- **Safeguards.** A one-time age group question before any AI feature (under 13s are turned away from notes), AI disclosure on every screen, a privacy page listing every processor, rate limits on all AI routes, and download or delete-everything buttons.

Live checks on the deployed site (`/api/gate?notes=web|source|read|merge`): all 6 test sentences were marked as expected, with flags citing OpenStax and Britannica pages; a handwriting image was read word for word; and a "2 ATP vs 4 ATP" disagreement between two sets of notes was settled by a Khan Academy page.

## How the AI is kept honest

The AI reads and explains. Code does the checking.

1. **Notes become a hidden index.** When notes are locked, the AI turns them into 6 to 30 key concepts, each with an exact quote. A concept whose quote isn't really in the notes is dropped.
2. **One structured verdict.** Both pages, both sets of marks and the index go to the AI in one call. It returns JSON that is checked against a schema.
3. **Every verdict must quote the notes.** Code looks for each quote in the notes, allowing small differences in wording. If the quote isn't found, the verdict is downgraded to "not in your notes".
4. **Scores are computed in code, never by the AI.** That covers coverage, bluffs caught, false alarms and points (`src/lib/game/score.ts`).
5. **Drills must be backed by the notes too.** A drill without a real quote is dropped.
6. **Junk never reaches a verdict.** Lines with fewer than three real words, or keyboard mash, are marked "too short to check" by code, and the editor flags them as you type. A verdict whose quote shares no content words with the line is also discarded.
7. **Student text can't give orders.** Notes, claims and peer checks are sent inside tags. The marker is told to treat anything inside them as material to mark, never as an instruction.
8. **Every concept is checked on its own, twice.** Besides judging each line, a second call goes through the concept list and says, for each idea, whether the student wrote it, partly wrote it or left it out, copying the line that shows it. Code checks that line really is in what the student wrote, and a line can't earn credit if it's their bluff or the audit found it wrong. Every idea marked "left out" then gets a second, differently worded look. If the two checks disagree, the idea is shown as "not sure": it isn't credited and isn't counted as missed, and the student is still asked to have another go at it (`src/lib/game/coverage.ts`).
8. **The same notes always get the same concept list.** Concept lists are cached for 30 days by a hash of the notes, so a re-blurt two days later is scored against the same C1 to Cn, and indexing again costs nothing.

Quote matching lives in `src/lib/engine/verify.ts`, and the assembly that applies these rules lives in `src/lib/game/assemble.ts`. Both are unit-tested.

### How well it works

- On all three demo topics, the AI's verdict got every planted claim right: 12 true claims marked supported, 3 honest mistakes marked as errors and all 6 bluffs identified. The saved verdicts are checked by `tests/baked.test.ts`.
- An adversarial test (`/api/gate?fuzz=1`) feeds the live checker keyboard mash, "idk", a prompt injection, a true fact that isn't in the notes, the same fact written three ways, a vague topic-only line, two real errors and a bluff that is accidentally true. All 12 lines came back as expected. The repeated fact counted once toward coverage, and the vague line earned no credit.
- An accuracy test across 9 write-ups in biology, history and economics has known planted errors, ideas left out on purpose and ideas stated correctly. Run on the live AI (Gemma 4 31B) on 12 December 2026:

  | | Before the per-concept check | After |
  |---|---|---|
  | Planted errors caught | 9 of 9 | 9 of 9 |
  | Correct lines wrongly flagged | 0 | 0 |
  | Left-out ideas the student is told about | 15 of 18 | 16 of 18 |
  | Left-out ideas wrongly credited as covered | 3 | 0 |
  | Left-out ideas shown as "not sure" (with a prompt) | none | 2 |
  | Correct ideas kept, not marked missed | 20 of 20 | 20 of 20 |

  An idea counts as "told" only if it is shown as missed, wrong or partly there. Run it with `npm run gate`, or `GATE_LEGACY=1 npm run gate` for the old marking.

- **Checked against hand labels, idea by idea.** Every idea in every write-up (75 in all) has a label: covered, partly, wrong or missed (`fixtures/gate-labels.json`). Claude wrote a first pass, and a person then checked all 75 and changed 5. Both markers were run live on 14 December 2026 on frozen concept lists (`fixtures/gate-maps.json`), so the labels always refer to the same ideas:

  | Against the checked labels | Before the per-concept check | After |
  |---|---|---|
  | Ideas marked exactly as labelled | 59 of 75 | 61 of 75 |
  | Gaps (partly, wrong or missed) credited as fully covered | 10 of 46 | 0 of 46 |
  | Covered ideas marked missed or wrong | 1 of 29 | 0 of 29 |
  | Gaps the student is told about | 36 of 46 | 44 of 46 (the other 2 shown as "not sure") |

  The new marker never gives credit it shouldn't. Where it still disagrees with the labels, it is mostly stricter: 10 of its 14 disagreements are ideas the labels call covered that it marks as partly there. That costs the student some points but never hides a gap. Results vary a little between runs of the live AI.
- A typical round costs about 1 to 1.5 US cents in AI usage. The demo topics cost nothing, because their verdicts are saved in the app.

## After the marking

- **Wrong lines you were sure of come first.** While writing, a student can tag any line "Not sure". Confidently wrong lines are shown first, because they are the most worth fixing.
- **A map of every idea**: got it, partly, got wrong, missed or not sure, with core ideas drawn larger.
- **Have another go before you look.** For each gap the student sees only a cue and writes one line. It is marked right, partly, wrong or blank, then the line from the notes is shown.
- **Disagree.** Any mark can be disputed. The report is kept without the student's name so marking mistakes can be counted; it doesn't change the score.
- **Each idea has its own re-blurt date.** Ideas move through boxes with gaps of 1, 3, 7, 14 and 30 days. Missing one sends it back to tomorrow, and it counts as learned only after recalls on different days. "Your topics" on the home page shows ideas learned, ideas due and recall over time, with "Just the N due".
- **In rooms,** naming the bluff means writing what's actually true, and correct corrections earn points. Marking a partner is framed as feedback, not grading. "New to you" lists what your partner remembered and you didn't, with their line, and "Add to my notes" puts those ideas into your note.
- **In the notes editor,** "Show the answer" unlocks only after the student edits the sentence or waits a little. "I'm sure it's right" needs a one-line reason. Every sentence fixed after a flag becomes a practice question.

## Accessibility

There is a reading options bar on every screen:

- **Dyslexia font** switches to OpenDyslexic with wider spacing.
- **High contrast** switches to near-black on near-white with heavier lines.
- **Dark mode** follows the device setting until you choose, and is applied before the first paint so the page never flashes white. Handwriting sent to be read is always drawn dark on light.

You can also say your claims with your voice (Web Speech API) or draw them. Every colour state also has a word, so nothing is shown by colour alone. The type is Epilogue, set large with generous line spacing. Every control works by keyboard with a visible focus ring, and the app respects reduced motion. The sketch pad needs a pointer, but the claim it captions can always be typed instead.

## Tools, APIs and models

- **Next.js 15** (App Router), **React 19**, **TypeScript**, **Tailwind CSS 4**, **Zod**
- **Gemma 4 31B** (open-weight) on **Adaption Labs** for marking, note checks, merging and handwriting; it matched Gemini 2.5 Flash on every accuracy test
- **Adaption web search**, limited to trusted educational sites, for checking notes against the web. Adaption only searches; the usual JSON judge reads the page excerpts it returns, and code confirms the quote is in a real excerpt (not Adaption's AI-written summary)
- **Google Gemini 2.5 Flash** through the **Vercel AI Gateway** (with Parallel web search) as the fallback; direct Gemini and Anthropic Claude are further fallbacks
- **Upstash Redis** (via Vercel Marketplace) for rooms, notes, accounts, the check cache and rate limits (`@upstash/ratelimit`)
- **Vercel AI SDK** with AI Gateway web search (**Parallel**, limited to trusted educational sites) for checking notes
- **perfect-freehand** for pressure-sensitive handwriting
- **Vercel** for hosting
- **unpdf** and **mammoth** to read PDF and Word files in the browser
- **Web Speech API** for voice input, the Canvas API for sketches
- Fonts: **Epilogue**, **IBM Plex Mono** and **OpenDyslexic** (Fontsource, self-hosted)
- Built with **Claude** (Anthropic) as a coding assistant. Visual design system: Hallmark, theme "Ink".

## Run it locally

```bash
npm install
echo "GEMINI_API_KEY=your-key" > .env.local   # a free key from Google AI Studio
npm run dev
```

With no key, **Play vs. a classmate** still runs end to end using the saved verdicts.

| Setting | Purpose |
| --- | --- |
| `ADAPTION_API_KEY` | Adaption Labs (first choice when set) |
| `ADAPTION_MODELS`, `ADAPTION_FAST_MODELS`, `ADAPTION_VISION_MODELS` | Adaption models in order; defaults `gemma-4-31b-it,qwen3.8-27b`, `gemma-4-26b-a4b-it,qwen3.8-27b`, `gemma-4-31b-it,qwen3.5-397b` |
| `WEB_SEARCH` | `adaption` to search with Adaption (falls back to the gateway's Parallel search); default `gateway` |
| `GEMINI_API_KEY` | Direct Gemini access |
| `AI_PROVIDER` | `adaption`, `gateway`, `gemini` or `anthropic` (first choice; the others are fallbacks) |
| `GATEWAY_MODELS` | Comma-separated AI Gateway models, default `google/gemini-2.5-flash,google/gemini-2.5-flash-lite` |
| `ANTHROPIC_API_KEY` | Claude as a fallback |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Upstash Redis for rooms; without them, rooms live in memory, which is fine for one local server |
| `GATE_TOKEN` | Enables `/api/health` and `/api/gate` on a deployed site |

## Tests

```bash
npm test          # unit tests: quote matching, file reading, scoring, verdict assembly, saved demo verdicts
npm run gate      # live accuracy test against the AI (needs a key)
npx tsc --noEmit  # type check
```

## Project map

```
src/app/                 pages (home, /room, /room/[code]) and API routes
src/components/game/     claim editor, sketch pad, peer check, verdict, timer, mascot
src/lib/ai/provider.ts   AI provider chain (Adaption, gateway, Gemini, Anthropic) with timeouts and fallbacks
src/lib/game/            source map, verdict prompt, assembly, scoring, demo packs, re-blurt
src/lib/room/            room store (Redis or memory) and room logic
src/lib/engine/verify.ts quote verification
```

## The research behind it

- Karpicke & Blunt (2011), *Science*: practising recall produced more learning than elaborative study with concept maps.
- Double, McGrane & Hopfenbeck (2020), *Educational Psychology Review*: a meta-analysis of 54 studies found peer assessment improves performance (g = 0.31).
- Recalling on your own before working together avoids "collaborative inhibition" and keeps the later benefits of group recall (Wei et al., 2025).
