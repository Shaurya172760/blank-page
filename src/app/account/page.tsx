import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AccountPanel } from "@/components/site/AccountPanel";
import { AccountSkeleton } from "@/components/site/Loading";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { Split } from "@/components/site/Split";
import { Masthead } from "@/components/site/Masthead";

export const metadata: Metadata = { title: "Account | Blank Page" };

export default function AccountPage() {
  return (
    <>
    <Masthead>
      <Breadcrumbs trail={[{ label: "Home", href: "/" }, { label: "Account" }]} />
      <h1 className="mt-3 text-[length:var(--text-display-s)] leading-none">Account</h1>
    </Masthead>
    <Split
      rail={
        <div className="border-l border-rule pl-5 text-sm text-ink-2">
          <h2 className="text-sm font-semibold text-ink">What an account keeps</h2>
          <ul className="mt-3 grid gap-2">
            <li>A username you choose. No email and no real name.</li>
            <li>Your password, stored only as a salted hash.</li>
            <li>Your age group and your notes.</li>
          </ul>
          <p className="mt-4">Without an account, notes stay on this device and are deleted after 30 days without use.</p>
          <Link href="/privacy" className="mt-4 inline-block font-semibold underline">Privacy and AI use</Link>
        </div>
      }
      railOnPhone="after"
      stickyRail={false}
    >
      <Suspense fallback={<AccountSkeleton />}><AccountPanel /></Suspense>
    </Split>
    </>
  );
}
