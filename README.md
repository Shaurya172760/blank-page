# Blank Page

**Write your notes. Then prove you know them.**

Blank Page is a study app built around writing from memory. Students write their notes, which are checked for mistakes as they type. Then they hide the notes and *blurt*: write down everything they remember. AI marks every line against the student's own notes, quotes the line that proves each mark, and shows exactly which ideas were missed. Students can play alone, against a simulated classmate, or with a friend, and each of them can hide one deliberate lie (a *bluff*) for the other to catch.

**Live app:** https://blank-page-ruby.vercel.app  
**Built for:** Ryze Hacks 2026, theme *AI in Education*. Solo entry.
<!-- Demo video: add the link here before submitting -->

![The Blank Page home page: notes checked as you write, then a blurt marked against them](docs/screenshots/1-home.png)

## Try it in 60 seconds

No sign-up, no key and no waiting: the practice topics use saved verdicts.

1. Open the [live app](https://blank-page-ruby.vercel.app) and press **Try a blurt**.
2. Pick a study sheet, press **Short on time? Use a sample answer**, then **Lock in my write-up**.
3. Mark the simulated classmate's six lines (one is a bluff), press **Send my feedback**, and step through the five results stages.

Then try the other half:

4. Back on the home page, press **Try a note with two mistakes** (answer the one-time age question if asked). Watch the two wrong sentences get flagged, and open the hint, then the question, then the source.
5. For two players, open [/room](https://blank-page-ruby.vercel.app/room) in two browsers (or one normal and one private window).

## Contents

- [The problem](#the-problem)
- [How it works](#how-it-works)
- [Features](#features)
- [Where to look for each judging criterion](#where-to-look-for-each-judging-criterion)
- [How the AI is kept honest](#how-the-ai-is-kept-honest)
- [Does the marking work?](#does-the-marking-work)
- [Safety, privacy and wording](#safety-privacy-and-wording)
- [Accessibility](#accessibility)
- [Built with](#built-with)
- [Run it yourself](#run-it-yourself)
- [Limitations and what's next](#limitations-and-whats-next)
- [The research behind it](#the-research-behind-it)

## The problem

Most students revise by rereading, which feels productive but teaches little. Writing from memory ("blurting") works far better, but students rarely do it, for two reasons:

- **Nobody tells you what you got wrong or left out.** You can compare a blurt with your notes yourself, but that is slow, and it's easy to miss what you never wrote down.
- **Chatbots can't be trusted to mark it.** A general chatbot marks you against whatever it knows, not what your course teaches, and you can't tell when it is guessing.

There is a third problem underneath: **the notes themselves may be wrong.** A student who copies a mistake into their notes will revise that mistake perfectly.

Blank Page is for secondary and early university students (13 and over) revising any fact-based subject, on CBSE, IB or any other course.

## How it works

```mermaid
flowchart LR
    A["1. Write notes<br/>(typed or handwritten)"] --> B["Each sentence checked<br/>against a source,<br/>with hints not answers"]
    B --> C["2. Hide the notes<br/>and blurt"]
    C --> D["3. Give feedback on a<br/>classmate or friend,<br/>and hunt their bluff"]
    D --> E["4. AI marks every line<br/>against your notes,<br/>with a quote as proof"]
    E --> F["5. Have another go<br/>at each gap, then<br/>see the answer"]
    F --> G["6. Each idea is due again<br/>on its own schedule<br/>(1, 3, 7, 14, 30 days)"]
    G --> C
```

## Features

### 1. Notes that are checked as you write

- **Typed or handwritten.** Notes can be written on a writing pad with a pen or finger (pressure-sensitive, with palm rejection), then turned into text. The writing is read with no context, so the reader can't quietly fix the student's mistakes, and the student confirms the text before it is checked.
- **Checked against a real source.** Each finished sentence is screened, and suspect ones are checked against either a chapter the student uploads or a web search limited to trusted educational sites (NCERT, OpenStax, Khan Academy, BBC Bitesize, Britannica, LibreTexts, NASA, Wikipedia). The [/sources](https://blank-page-ruby.vercel.app/sources) page lists every site, who runs it and why it is trusted.
- **Hints, not answers.** A flag first says where to look, then asks a question, then shows the source, and only then the answer. "Show the answer" unlocks only after the student edits the sentence or waits a little. "I'm sure it's right" needs a one-line reason. Every sentence fixed after a flag becomes a practice question.
- **Maths is displayed properly.** Maths written as `$...$` or `$$...$$` is rendered with KaTeX in notes, blurts and results.
- **Saved as you type, and yours to keep.** Notes save automatically, including when you leave by a link. Guests can use everything without an account; **Sign in** in the header makes a username-and-password account (no email) so notes open on any device. A note can be shared with a friend by a 7-day code, or deleted.

### 2. Blurting

- A timer (90 seconds to 10 minutes), one numbered line per sentence, voice input and a sketch pad for diagrams.
- **"Not sure" tags.** Lines a student was sure of but got wrong are shown first in the results, because they are the most worth fixing.
- **Bluffing.** Hide one believable lie. To catch a bluff you have to know the topic, so marking someone else is revision too.

### 3. Feedback on someone else

| Mode | What happens |
| --- | --- |
| **Practice topics** | Three ready-made study sheets (OS virtual memory, cellular respiration, limits and continuity), each with a simulated classmate who wrote 4 true lines, 1 honest mistake and 1 bluff. |
| **Solo, with an optional simulated classmate** | Use your own notes (typed in the app, pasted, or a PDF, Word or text file read on your device). Tick *Add a simulated classmate* and one is written from your notes: four right lines, one honest mistake and one bluff, both built on mistakes students commonly make about that topic. |
| **Two-player rooms** | Share a 6-letter code. Both players write at the same time against one shared timer, swap, give each other feedback, and get one joint verdict. Mark against the host's notes, the guest's notes or both merged. |

![Giving feedback on a simulated classmate's blurt: true, error or the bluff for each line](docs/screenshots/3-feedback.png)

- **Feedback, not grading.** Naming the bluff means writing what's actually true, and a correct correction earns points. After the verdict each player sees their partner's read of their lines and can disagree with a reason ("My notes back it up", "They misread my line", "Too strict").
- **Different courses.** Each note records its course. When friends on different courses (say CBSE and IB) play with both sets of notes, each is marked only on ideas in their own notes. An idea that only the other person's notes cover is a bonus if recalled, never a miss.
- **Learn from each other.** "New to you" lists what your partner remembered and you didn't, with their line. "Both missed" lists shared blind spots. Either can be blurted on its own or added to your notes in one click.

### 4. Results in five stages

![Fact check: each wrong line is struck through, corrected, and backed by a quote from the notes](docs/screenshots/5-fact-check.png)

1. **Bluff reveal**: whose bluff was spotted.
2. **Fact check**: every line marked supported, contradicts the notes, or not in the notes, with the quote that proves it. Any mark can be disputed.
3. **Your feedback**: how accurately each player marked the other (mistakes caught, bluff, false alarms, corrections that were right).
4. **What you covered**: a map of every idea in the notes (got it, partly, wrong, missed, not sure). For each gap the student sees only a cue and has **another go before the answer is shown**.
5. **Study pack**: fix-the-mistake, fill-in-the-blank and why-the-bluff-was-wrong drills, aimed only at the student's gaps.

![What you covered: a map of every idea and a chance to recall each gap before seeing it](docs/screenshots/6-covered.png)

### 5. Coming back

Each idea gets its own re-blurt date (boxes of 1, 3, 7, 14 and 30 days). A missed idea comes back tomorrow, and an idea counts as learned only after recalls on different days. "Your topics" on the home page shows ideas learned, ideas due and recall over time, and "Just the N due" starts a blurt of only those. A reminder can go into Google Calendar or any calendar app (.ics).

### 6. Finding your way around

- **Always know where you are.** The header links (Blurt, My notes, Play with a friend) mark the current section, and pages below them show a small breadcrumb trail above the title, such as *My notes / Photosynthesis*.
- **Always a way out.** Every game screen has Quit, the browser's Back button leaves a game too (asking first if anything would be lost), and closing a tab with unsaved notes asks first. Missing pages and errors get their own pages with a way back.
- **Waiting is never a blank screen.** Pages that load data show placeholder lines in the shape of what's coming. While the AI marks, the screen shows what is being checked (real counts), how the marking works and how long it has taken, rather than pretending to know how far along it is.
- **Uses the width it has.** Every page lines up with the header on one grid up to 1440 px wide. On a laptop, the work you're doing (your lines, your partner's lines, a note, the results) gets the wide column, and the things you check while doing it sit beside it: the timer and bluff tag while you write, the scoring while you give feedback, the source checks while you take notes, and the re-blurt reminder on the study pack. Long pages (sources, privacy) get a list of section links.
- **Not boxed in.** Page titles, the results score, the footer and the home page's closing section sit on bands that run to both edges of the window. The home page's marked sheet runs off the right edge like a page of an exercise book, red margin line and all. On a phone, rows that would wrap (the results stages, the three reasons on the home page) scroll sideways and run off the edge, so you can see there's more.
- **Moves only to show what changed.** Buttons and chips press in, new lines fade in as you add them, each results stage fades in as it opens, the home page's marked sheet writes itself in line by line, and the home page's sections rise into place as you scroll. All of it is off when your device asks for reduced motion, and the page is complete without it.
- **Phones to big screens.** Every page and every game step was checked at 375, 768, 1024, 1280, 1440, 1920 and 2560 px wide in light and dark mode with no sideways scrolling. On a phone it all becomes one column, the reading options fold behind one button, and each blurt line's controls sit under it.

## Where to look for each judging criterion

| Criterion | Where to look |
| --- | --- |
| **Innovation** | Marking that must quote the student's own notes; bluffing and peer feedback as revision; a simulated classmate written from your own notes with misconception-based mistakes; notes checked with a hint ladder; fair marking across different courses. |
| **Impact** | Built on retrieval practice and spaced repetition (see [research](#the-research-behind-it)); works with any fact-based subject and any course; free to try with no sign-up; "have another go" before every answer; per-idea re-blurt schedule. |
| **Technical execution** | [How the AI is kept honest](#how-the-ai-is-kept-honest) and [the measured accuracy](#does-the-marking-work): quote checks in code, scores computed in code, a second check on every missed idea, 58 unit tests and a live test endpoint. |
| **Design and UX** | Hallmark design system ("Ink" theme): light mode in ink and teal, dark mode in neutral greys and periwinkle, plus dyslexia font and high contrast; [screenshots](#features); results revealed in five stages; [navigation, loading and phone layouts](#6-finding-your-way-around) designed to standard usability guidelines. |
| **Presentation** | This README, the [60-second walkthrough](#try-it-in-60-seconds) and the live app. |

## How the AI is kept honest

**The AI reads and explains. Code does the checking.**

```mermaid
flowchart TB
    N["Student's notes"] --> M["AI: list 6 to 30 key ideas,<br/>each with an exact quote"]
    M --> Q1{"Code: is each quote<br/>really in the notes?"}
    Q1 -- no --> X1["Idea dropped"]
    Q1 -- yes --> IDX["Hidden index of ideas"]
    W["Blurts and peer feedback"] --> V["AI: mark each line,<br/>quoting the notes"]
    IDX --> V
    IDX --> C["AI: for each idea, was it<br/>written, partly or not?"]
    W --> C
    V --> Q2{"Code: is the quote<br/>in the notes?"}
    Q2 -- no --> X2["Downgraded to<br/>'not in your notes'"]
    Q2 -- yes --> S["Code: scores, coverage,<br/>points, schedule"]
    C --> Q3{"Code: is the student's line<br/>really there? Left out?<br/>Check again, worded differently"}
    Q3 --> S
    S --> R["Results"]
```

1. **Notes become a hidden index.** When notes are locked, the AI turns them into 6 to 30 key ideas, each with an exact quote. An idea whose quote isn't really in the notes is dropped. The same notes always get the same list (cached by a hash of the notes for 30 days), so a re-blurt is marked against the same ideas.
2. **One structured verdict.** Both blurts, both sets of feedback and the index go to the AI in one call, which returns JSON checked against a schema.
3. **Every mark must quote the notes.** Code looks for each quote in the notes, allowing small differences in wording. If it isn't found, the mark is downgraded to "not in your notes". Drills need a real quote too.
4. **Every idea is checked on its own, twice.** A second call goes through the index and says, for each idea, whether the student wrote it, partly wrote it or left it out, copying the line that shows it. Code checks that line is really in the blurt, and a line can't earn credit if it is the student's bluff or was marked wrong. Every idea marked "left out" gets a second, differently worded look. If the two checks disagree, the idea is shown as "not sure": it isn't credited, isn't counted as missed, and the student is still asked to have another go (`src/lib/game/coverage.ts`).
5. **Scores are computed in code, never by the AI**: coverage, lines right, bluffs caught, false alarms and points (`src/lib/game/score.ts`). Calling everything an error never pays.
6. **Only what the notes decide is marked.** Anything the notes don't cover is "not in your notes", never "wrong". In notes checks, a sentence is flagged only when the source *contradicts* it and code finds the quoted line in what the source actually returned. Web results from outside the trusted list (even BBC News next to Bitesize) are thrown away in code (`src/lib/notes/sources.ts`).
7. **Junk never reaches a verdict.** Lines with fewer than three real words, or keyboard mash, are marked "too short to check" by code.
8. **Student text can't give orders.** Notes, blurts and feedback are sent inside tags, and the AI is told to treat anything inside them as material to mark, never as an instruction.
9. **The simulated classmate is checked too.** Each of its lines must name the sentence of the notes that backs it or proves it wrong, and code drops any line whose sentence isn't really there (`src/lib/game/classmate.ts`).

## Does the marking work?

All figures below come from the live deployed app and the AI it uses (Gemma 4 31B on Adaption Labs). The tests can be re-run with `npm run gate` or the `/api/gate` endpoint.

**Per-idea accuracy against hand labels.** Nine student write-ups in biology, history and economics have planted errors, ideas left out on purpose and ideas stated correctly. Every idea in every write-up (75 in all) has a hand label: covered, partly, wrong or missed (`fixtures/gate-labels.json`). Claude wrote a first pass of the labels and a person checked all 75, changing 5. Both versions of the marker were run on 14 December 2026, on concept lists frozen so the labels always refer to the same ideas (`fixtures/gate-maps.json`):

| Against the checked labels | Before the per-idea check | After (live now) |
| --- | --- | --- |
| Ideas marked exactly as labelled | 59 of 75 | 61 of 75 |
| Gaps (partly, wrong or missed) credited as fully covered | 10 of 46 | **0 of 46** |
| Covered ideas marked missed or wrong | 1 of 29 | **0 of 29** |
| Gaps the student is told about | 36 of 46 | **44 of 46** (the other 2 shown as "not sure") |

The marker never gives credit it shouldn't and never takes it away wrongly. Where it still disagrees with the labels it is mostly stricter: 10 of its 14 disagreements are ideas the labels call covered that it marks as partly there. That costs a few points but never hides a gap.

**Other live checks:**

| Test | Result |
| --- | --- |
| Planted errors in the nine write-ups | 9 of 9 caught, 0 correct lines wrongly flagged |
| Three practice topics (12 true lines, 3 honest mistakes, 6 bluffs) | All 21 marked correctly; the saved verdicts are checked by `tests/baked.test.ts` |
| Adversarial lines (keyboard mash, "idk", a prompt injection, a true fact not in the notes, one fact written three ways, a vague topic-only line, real errors, a bluff that is accidentally true) | 12 of 12 as expected; the repeated fact counted once and the vague line earned no credit |
| Simulated classmates for the three test topics, written and then marked by the live AI | First run: every planted mistake and bluff (6 of 6) marked wrong and 11 of 12 right lines marked supported; one loosely worded line was marked "not in your notes", so classmates now keep the notes' key terms. Run after that change: 18 of 18 lines marked as planted |
| Notes checks (`/api/gate?notes=web\|source\|read\|merge`) | 6 of 6 test sentences as expected, citing OpenStax and Britannica; notes written by hand read word for word; a "2 ATP vs 4 ATP" disagreement between two sets of notes settled by a Khan Academy page |
| "Have another go" marking | Right, partly, wrong and blank answers all marked correctly |

Results vary a little between runs because the AI isn't fully deterministic.

**Cost.** A typical round cost about 1 to 1.5 US cents of AI usage on Gemini 2.5 Flash. The practice topics cost nothing because their verdicts are saved in the app.

## Safety, privacy and wording

- **Age.** A one-time age question comes before any AI notes feature. Under-13s are turned away from notes and AI checks.
- **No email needed.** Every visitor gets a guest session; guest notes last 30 days. An account needs only a username and password. On the Account page, students can download all their notes or delete all their data in one step, and each note can be deleted on its own.
- **AI is disclosed on every screen**, and the privacy page lists every service that processes data.
- **AI feedback is worded as feedback, not as a person.** Every AI prompt that writes student-facing text forbids first-person wording ("I think", "we") and personas (`src/lib/ai/voice.ts`), following the UK Department for Education's generative AI product safety standards. Simulated classmates are labelled as simulated wherever they appear.
- **Rooms.** Codes are 6 letters (about 190 million combinations), and each address can try only 60 codes an hour, so rooms can't be found by guessing. Email addresses, links, handles and phone numbers are removed from player names. Rooms are deleted 12 hours after the last move.
- **Limits on every AI route**, per person or per address, so nobody can run up the AI bill.
- **Disputes are anonymous.** A "Disagree" report is stored without the student's name, so marking mistakes can be counted, and it never changes a score.

## Accessibility

- A reading options bar on every screen: **dyslexia font** (OpenDyslexic with wider spacing), **high contrast** and **dark mode** (follows the device until changed, with no white flash on load).
- Claims can be typed, spoken (Web Speech API) or drawn.
- Every colour state also has a word, so nothing relies on colour alone.
- Every control works by keyboard with a visible focus ring, a "Skip to main content" link comes first, and reduced-motion settings are respected.
- The header marks the current section, and every page below it shows a breadcrumb trail back to its parent; the browser's Back button leaves a game the same way, asking first if anything would be lost.

## Built with

| Area | Tools |
| --- | --- |
| App | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, Zod |
| AI | **Gemma 4 31B** (open-weight) on **Adaption Labs** for marking, notes checks, merging, reading notes written by hand, and classmates. Fallbacks: Gemini 2.5 Flash through the Vercel AI Gateway, then direct Gemini, then Anthropic Claude |
| Web search | Adaption web search limited to trusted sites (the AI-written summary is ignored; only page excerpts count), with the AI Gateway's Parallel search as a fallback |
| Data | Upstash Redis for rooms, notes, accounts, caches and rate limits (`@upstash/ratelimit`) |
| Reading files and drawing | unpdf and mammoth (PDF and Word, read in the browser), perfect-freehand (writing pad), Canvas API (sketches), KaTeX (maths) |
| Hosting | Vercel |
| Design | Hallmark design system, theme "Ink"; fonts Epilogue, IBM Plex Mono and OpenDyslexic |
| Development | Built with Claude (Anthropic) as a coding assistant |

## Run it yourself

```bash
git clone https://github.com/Shaurya172760/blank-page.git
cd blank-page
npm install
echo "GEMINI_API_KEY=your-key" > .env.local   # a free key from Google AI Studio
npm run dev                                    # http://localhost:3000
```

With no key at all, the practice topics still run end to end on their saved verdicts.

<details>
<summary>Settings</summary>

| Setting | Purpose |
| --- | --- |
| `ADAPTION_API_KEY` | Adaption Labs (first choice when set) |
| `ADAPTION_MODELS`, `ADAPTION_FAST_MODELS`, `ADAPTION_VISION_MODELS` | Adaption models in order; defaults `gemma-4-31b-it,qwen3.8-27b`, `gemma-4-26b-a4b-it,qwen3.8-27b`, `gemma-4-31b-it,qwen3.5-397b` |
| `AI_PROVIDER` | `adaption`, `gateway`, `gemini` or `anthropic` (first choice; the others are fallbacks) |
| `WEB_SEARCH` | `adaption` to search with Adaption (falls back to the gateway's Parallel search); default `gateway` |
| `GEMINI_API_KEY` | Direct Gemini access |
| `GATEWAY_MODELS` | AI Gateway models, default `google/gemini-2.5-flash,google/gemini-2.5-flash-lite` |
| `ANTHROPIC_API_KEY` | Claude as a fallback |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Upstash Redis. Without them, rooms and notes live in memory, which is fine for one local server |
| `GATE_TOKEN` | Turns on `/api/health` and `/api/gate` (the live tests) on a deployed site |

</details>

**Tests**

```bash
npm test          # 58 unit tests: quote matching, scoring, per-idea marking, schedule, courses,
                  # hand labels, room names, maths, classmates, file reading, saved verdicts
npm run gate      # live accuracy test against the AI (needs a key); GATE_LEGACY=1 for the old marker
npx tsc --noEmit  # type check
```

**Project map**

```
src/app/                   pages (home, /notes, /room, /account, /sources, /privacy, not found, error, loading) and API routes
src/components/game/       blurt editor, sketch pad, feedback panel, results, concept map
src/components/notes/      notes editor, writing pad, checks, comparison
src/components/site/       header, breadcrumbs, account, loading states
src/lib/ai/                AI providers with fallbacks, and the wording rule for AI text
src/lib/engine/verify.ts   quote checking
src/lib/game/              concept index, marking, per-idea check, scores, schedule, classmates
src/lib/notes/             notes storage, checks against sources, merging, courses, limits
src/lib/room/              rooms (Redis or memory)
fixtures/                  accuracy-test write-ups, frozen concept lists and hand labels
tests/                     unit tests
```

## Limitations and what's next

**Known limits**

- Marking is still imperfect: on the hand-labelled test it agrees exactly on 61 of 75 ideas, and it is sometimes stricter than a person would be. Uncertain ideas are shown as "not sure" rather than guessed, and every mark can be disputed.
- Maths is displayed but not checked: working and calculations are treated as "can't be checked" rather than marked.
- Rooms are for two players.
- The AI isn't fully deterministic, so the same blurt can get slightly different marks on different runs.

**Next**

- A small pilot with real students, comparing what they recall on a first blurt with a re-blurt two days later.
- Read-aloud feedback, and a full WCAG 2.2 accessibility pass.
- Rooms for 3 to 4 players, and "beat my blurt" challenge links.
- A teacher view.

## The research behind it

- **Writing from memory beats rereading.** Practising recall produced more learning than elaborative study with concept maps (Karpicke & Blunt, 2011, *Science*).
- **Spacing matters.** The testing effect is larger when the final test comes a day or more later (Rowland, 2014, *Psychological Bulletin*), which is why each idea comes back on its own schedule.
- **Confident mistakes are worth fixing first.** Errors made with high confidence are corrected more readily once feedback is given (the hypercorrection effect; Butterfield & Metcalfe, 2001).
- **Marking others helps the marker.** A meta-analysis of 54 studies found peer assessment improves performance (g = 0.31; Double, McGrane & Hopfenbeck, 2020, *Educational Psychology Review*).
- **Recall alone first, then together.** Recalling on your own before working with others avoids "collaborative inhibition" and keeps the benefits of group recall (Wei et al., 2025).
