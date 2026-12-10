import Link from "next/link";

export default function RoomPage() {
  return (
    <div className="mx-auto max-w-xl py-10">
      <h1 className="text-3xl font-bold">2-player rooms are on their way</h1>
      <p className="mt-3 text-ink-soft">Until then, try playing against a ready-made classmate from the home page.</p>
      <Link href="/" className="mt-6 inline-block font-bold underline">Back to home</Link>
    </div>
  );
}
