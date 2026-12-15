// The section links beside a long page (sources, privacy). Hidden on phones, where the page is
// one short column and the links would only push the content down.
export function OnThisPage({ items }: { items: { id: string; label: string }[] }) {
  return (
    <nav aria-label="On this page" className="border-l border-rule pl-5">
      <p className="text-sm font-semibold text-ink">On this page</p>
      <ul className="mt-3 grid gap-2 text-sm">
        {items.map((it) => (
          <li key={it.id}><a href={`#${it.id}`} className="text-ink-2 underline-offset-4 hover:text-ink hover:underline">{it.label}</a></li>
        ))}
      </ul>
    </nav>
  );
}
