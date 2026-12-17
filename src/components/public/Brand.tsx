/* eslint-disable @next/next/no-img-element -- static, pre-optimised brand images */
import { BANNER, ORGANIZER_LOGO, ORGANIZER_NAME } from "@/lib/brand";
import { cn } from "@/lib/format";

export function Banner({ className }: { className?: string }) {
  return (
    <img
      src={BANNER}
      alt="Intra Navy Season X — Five crests. One crown. 25–26 December."
      width={1600}
      height={800}
      className={cn("aspect-[2/1] w-full rounded-xl border border-steel-600/30 object-cover", className)}
    />
  );
}

export function PoweredBy({ className, size = 36 }: { className?: string; size?: number }) {
  return (
    <div className={cn("inline-flex items-center gap-2 text-steel-400", className)}>
      <span className="text-[11px] font-semibold uppercase tracking-[0.2em]">Powered by</span>
      <img src={ORGANIZER_LOGO} alt="" width={size} height={size} className="rounded-md" style={{ width: size, height: size }} />
      <span className="text-xs font-semibold text-steel-200">{ORGANIZER_NAME}</span>
    </div>
  );
}
