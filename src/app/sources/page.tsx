import type { Metadata } from "next";
import Link from "next/link";
import { TRUSTED_SITES } from "@/lib/notes/sources";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { OnThisPage } from "@/components/site/OnThisPage";
import { Split } from "@/components/site/Split";
import { Masthead } from "@/components/site/Masthead";

export const metadata: Metadata = { title: "Sources we check against | Blank Page" };

// Real citations from the live checks run while building (December 2026).
const EXAMPLES = [
  {
    sentence: "Glycolysis happens in the mitochondria.",
    site: "OpenStax, Biology 2e, 7.2 Glycolysis",
    url: "https://openstax.org/books/biology-2e/pages/7-2-glycolysis",
    quote: "Glycolysis takes place in the cytoplasm of both prokaryotic and eukaryotic cells.",
  },
  {
    sentence: "In animals, anaerobic respiration turns pyruvate into ethanol and carbon dioxide.",
    site: "BBC Bitesize, National 5 Biology: Fermentation",
    url: "https://www.bbc.co.uk/bitesize/guides/zs3jrwx/revision/4",
    quote: "If oxygen is not available to animal cells then pyruvate is converted into lactate",
  },
  {
    sentence: "The French Revolution began in 1889.",
    site: "Britannica Kids: French Revolution",
    url: "https://kids.britannica.com/kids/article/French-Revolution/353712",
    quote: "In 1789 the people of France began the French Revolution.",
  },
];

const SECTIONS = [
  { id: "own-chapter", label: "Your own chapter" },
  { id: "sites", label: "The trusted websites" },
  { id: "chosen", label: "How sites were chosen" },
  { id: "safeguards", label: "Why wrong flags are rare" },
  { id: "courses", label: "CBSE, IB and other courses" },
  { id: "examples", label: "Real examples" },
];

export default function Sources() {
  return (
    <>
    <Masthead>
      <Breadcrumbs trail={[{ label: "Home", href: "/" }, { label: "Sources we check against" }]} />
      <h1 className="mt-3 text-[length:var(--text-display-s)] leading-none">Sources we check against</h1>
      <p className="measure mt-4 text-[length:var(--text-lead)]">
        When you write notes, each sentence can be checked against one of two things: a chapter you upload yourself,
        or the trusted websites below. You choose which in the notes editor.
      </p>
    </Masthead>
    <Split
      rail={<OnThisPage items={SECTIONS} />}
      railClassName="hidden lg:block"
      railOnPhone="after"
    >
    <article className="measure">

      <h2 id="own-chapter" className="section-h text-xl">Your own chapter (PDF, Word or text)</h2>
      <p className="mt-3">
        Upload a chapter from your own textbook and every check uses only that file. This is the most accurate choice,
        because it is exactly what your course teaches. Blank Page doesn't come with any textbooks or PDFs of its own.
      </p>
      <p className="mt-3">
        The three practice topics on the home page use short notes written for this demo. They aren't copied from a real textbook.
      </p>

      <h2 id="sites" className="section-h mt-12 text-xl">The trusted websites</h2>
      <p className="mt-3">The web search is limited to these sites. Any result from anywhere else is thrown away before the check is judged.</p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-ink">
              <th scope="col" className="py-2 pr-4 font-semibold">Site</th>
              <th scope="col" className="py-2 pr-4 font-semibold">Run by</th>
              <th scope="col" className="py-2 font-semibold">Why it's on the list</th>
            </tr>
          </thead>
          <tbody>
            {TRUSTED_SITES.map((s) => (
              <tr key={s.domain} className="border-b border-rule align-top">
                <th scope="row" className="py-3 pr-4 font-semibold text-ink">
                  {s.name}
                  <span className="block font-normal text-muted">{s.domain}</span>
                </th>
                <td className="py-3 pr-4">{s.publisher}</td>
                <td className="py-3">
                  {s.why}
                  {s.caution && <span className="mt-1 block text-muted">Watch out: {s.caution}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 id="chosen" className="section-h mt-12 text-xl">How these sites were chosen</h2>
      <p className="mt-3">
        The list was picked by the person who built Blank Page for Ryze Hacks 2026. It is a judgement, not an outside audit.
        A site made the list only if it meets all four of these:
      </p>
      <ol className="mt-3 list-decimal space-y-2 pl-5">
        <li><b>Checked before it's published.</b> Written by subject experts or professional editors, or by an official curriculum body. Wikipedia is the one exception, and it's marked above.</li>
        <li><b>Written for students.</b> Pitched at school or first-year university level, so it matches what notes cover.</li>
        <li><b>Free to read.</b> No paywall or sign-in, so you can open the page a flag cites and read it yourself.</li>
        <li><b>Used by schools.</b> Sites that teachers already set as reading.</li>
      </ol>

      <h2 id="safeguards" className="section-h mt-12 text-xl">Why a wrong source can't easily cause a wrong flag</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5">
        <li>A sentence is flagged only when a page <b>contradicts</b> it. If the page simply doesn't mention it, nothing is flagged.</li>
        <li>The AI must copy the exact sentence from the page that proves it. Code then checks that this sentence really is on the page. If it isn't, the flag is dropped.</li>
        <li>Only real page text counts. The search service also writes its own AI summary of each page, and that summary is ignored.</li>
        <li>Every flag links to the page and shows the quoted sentence, so you can judge it yourself. If you're sure you're right, you can dismiss it.</li>
      </ul>

      <h2 id="courses" className="section-h mt-12 text-xl">CBSE, IB and other courses</h2>
      <p className="mt-3">
        NCERT is on the list because CBSE schools teach from its textbooks. The IB doesn't publish free textbooks online,
        so IB notes are checked against the general sites, or better, against a chapter you upload from your own course book.
        Set your course on each note, and when you play a friend on a different course, neither of you is marked down
        for an idea only the other's course covers.
      </p>

      <h2 id="examples" className="section-h mt-12 text-xl">Real examples from testing</h2>
      <ul className="ruled mt-3">
        {EXAMPLES.map((e) => (
          <li key={e.url} className="py-4">
            <p className="text-ink"><span className="line-through decoration-2">{e.sentence}</span></p>
            <p className="from-notes mt-2 text-sm">
              <a href={e.url} target="_blank" rel="noreferrer" className="font-semibold underline">{e.site}</a>: “{e.quote}”
            </p>
          </li>
        ))}
      </ul>

      <p className="mt-10 text-sm text-muted">
        The list lives in one file in the code (<code>src/lib/notes/sources.ts</code>). See also <Link href="/privacy" className="underline">Privacy and AI use</Link>.
      </p>
    </article>
    </Split>
    </>
  );
}
