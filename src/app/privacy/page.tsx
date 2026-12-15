import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { OnThisPage } from "@/components/site/OnThisPage";
import { Split } from "@/components/site/Split";
import { Masthead } from "@/components/site/Masthead";

export const metadata: Metadata = { title: "Privacy | Blank Page" };

const SECTIONS = [
  { id: "stored", label: "What is stored" },
  { id: "processors", label: "Who processes it" },
  { id: "ai", label: "AI can be wrong" },
  { id: "choices", label: "Your choices" },
  { id: "report", label: "Report a problem" },
];

export default function Privacy() {
  return (
    <>
    <Masthead>
      <Breadcrumbs trail={[{ label: "Home", href: "/" }, { label: "Privacy and AI use" }]} />
      <h1 className="mt-3 text-[length:var(--text-display-s)] leading-none">Privacy and AI use</h1>
      <p className="measure mt-4 text-[length:var(--text-lead)]">Blank Page is a student project built for Ryze Hacks 2026. It keeps as little about you as it can.</p>
    </Masthead>
    <Split
      rail={<OnThisPage items={SECTIONS} />}
      railClassName="hidden lg:block"
      railOnPhone="after"
    >
    <article className="measure">

      <h2 id="stored" className="section-h text-xl">What is stored</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5">
        <li><b>Guests:</b> a random ID in a cookie, your age group (13 to 17, or 18 and over), and the notes you write. Guest notes are deleted after 30 days without use.</li>
        <li><b>Accounts:</b> a username you choose, your password (stored only as a salted scrypt hash), your age group, and your notes. No email, no real name.</li>
        <li><b>Games:</b> 2-player rooms keep the notes and answers for that game for 12 hours after the last move, then delete them.</li>
        <li><b>Checks:</b> the result of checking a sentence is kept for 30 days, linked only to the sentence, so the same sentence isn't checked twice.</li>
      </ul>
      <p className="mt-3">There are no ads, no analytics and no tracking cookies.</p>

      <h2 id="processors" className="section-h mt-12 text-xl">Who processes it</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5">
        <li><b>Vercel</b> hosts the site and routes AI requests through its AI Gateway, which doesn't keep prompts or answers.</li>
        <li><b>Upstash</b> stores notes, accounts and rooms (Redis, US East).</li>
        <li><b>Adaption Labs</b> runs the open models (Google's Gemma 4) that mark recall, read notes written by hand and check note sentences, and searches trusted websites for those checks. Only the single sentence being checked is sent to a search, never your name or account.</li>
        <li><b>Google Gemini</b> and <b>Parallel</b>, through Vercel, take over only if Adaption is unavailable. Paid API use isn't used to train Google's models.</li>
      </ul>

      <h2 id="ai" className="section-h mt-12 text-xl">AI can be wrong</h2>
      <p className="mt-3">Marking, reading notes written by hand, and note checks are done by AI. A note is flagged only when a source contradicts it and the quote is confirmed by code, but you decide what's right. Every flag shows where it came from.</p>

      <h2 id="choices" className="section-h mt-12 text-xl">Your choices</h2>
      <p className="mt-3">On the <Link href="/account" className="underline">Account</Link> page you can download all your notes or delete all your data at any time. Don't put personal information, like your address or health details, into notes.</p>
      <p className="mt-3">Notes and AI features are for students aged 13 and over. If you're under 18, check with a parent or guardian before using them.</p>

      <h2 id="report" className="section-h mt-12 text-xl">Report a problem</h2>
      <p className="mt-3">If a check or a mark is wrong, or anything seems unsafe, open an issue at <a href="https://github.com/Shaurya172760/blank-page/issues" className="underline" target="_blank" rel="noreferrer">github.com/Shaurya172760/blank-page/issues</a>.</p>
    </article>
    </Split>
    </>
  );
}
