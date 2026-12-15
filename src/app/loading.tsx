import { Bar, LoadingLabel, RuledSkeleton } from "@/components/site/Loading";
import { Masthead } from "@/components/site/Masthead";

// Shown while the next page's content is on its way: a heading and ruled lines, in the page's own paper.
export default function Loading() {
  return (
    <div>
      <Masthead>
        <Bar w={18} h="sm" />
        <div className="mt-4"><Bar w={45} h="xl" /></div>
        <div className="mt-4 grid max-w-[46ch] gap-2"><Bar w={100} /><Bar w={72} /></div>
      </Masthead>
      <LoadingLabel>Loading…</LoadingLabel>
      <RuledSkeleton rows={5} />
    </div>
  );
}
