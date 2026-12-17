import { Eye } from "lucide-react";

/** "N watching" chip, hidden until the live presence count is known. */
export function ViewerCount({ count }: { count: number | null }) {
  if (count === null) return null;
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-steel-500/40 bg-navy-800/60 px-2.5 py-1 text-[11px] font-bold tracking-wider text-steel-200"
      title={`${count} ${count === 1 ? "person is" : "people are"} watching live right now`}
    >
      <Eye size={13} className="text-cyan-accent" />
      <span className="num">{count.toLocaleString()}</span>
      <span className="hidden sm:inline">watching</span>
    </span>
  );
}
