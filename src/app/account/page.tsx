import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountPanel } from "@/components/site/AccountPanel";
import { AccountSkeleton } from "@/components/site/Loading";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";

export const metadata: Metadata = { title: "Account | Blank Page" };

export default function AccountPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <Breadcrumbs trail={[{ label: "Home", href: "/" }, { label: "Account" }]} />
      <h1 className="mt-3 text-[length:var(--text-display-s)] leading-none">Account</h1>
      <div className="mt-8">
        <Suspense fallback={<AccountSkeleton />}><AccountPanel /></Suspense>
      </div>
    </div>
  );
}
