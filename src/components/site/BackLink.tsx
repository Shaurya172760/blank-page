"use client";

import { useRouter } from "next/navigation";

/**
 * A "Back" control at the top of a page. It goes back in the browser's history when the visitor
 * came from another page of this site, so it lands them where they were; otherwise (a link from
 * outside, or a fresh tab) it goes to `fallback`.
 */
export function BackLink({ fallback = "/", label = "Back", className = "" }: { fallback?: string; label?: string; className?: string }) {
  const router = useRouter();
  const go = () => {
    let sameSite = false;
    try { sameSite = !!document.referrer && new URL(document.referrer).origin === window.location.origin; } catch {}
    if (sameSite && window.history.length > 1) router.back();
    else router.push(fallback);
  };
  return <button type="button" onClick={go} className={`btn btn-sm ${className}`}>{label}</button>;
}
