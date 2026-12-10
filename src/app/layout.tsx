import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Blank Page: write what you remember, see what you missed",
  description:
    "Write everything you remember about a topic. Blank Page checks it against your own notes, shows what you missed and what's wrong, and lets friends mark each other first.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
