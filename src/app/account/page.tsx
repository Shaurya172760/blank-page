import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountPanel } from "@/components/site/AccountPanel";
import { BackLink } from "@/components/site/BackLink";
import { AccountSkeleton } from "@/components/site/Loading";

export const metadata: Metadata = { title: "Account | Blank Page" };

export default function AccountPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <BackLink />
      <h1 className="mt-6 text-[length:var(--text-display-s)] leading-none">Account</h1>
      <div className="mt-8">
        <Suspense fallback={<AccountSkeleton />}><AccountPanel /></Suspense>
      </div>
    </div>
  );
}
