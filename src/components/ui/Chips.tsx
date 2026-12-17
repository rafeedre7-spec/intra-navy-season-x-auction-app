import type { PlayerStatus } from "@/lib/types";
import { cn } from "@/lib/format";

const STATUS_STYLE: Record<PlayerStatus, string> = {
  available: "border-steel-500/50 bg-steel-600/20 text-steel-200",
  drawn: "border-cyan-accent/60 bg-cyan-accent/15 text-cyan-200",
  sold: "border-live/50 bg-live/15 text-green-200",
  unsold: "border-amber-400/50 bg-amber-400/10 text-amber-200",
};

const STATUS_LABEL: Record<PlayerStatus, string> = {
  available: "In Pool",
  drawn: "On Stage",
  sold: "Sold",
  unsold: "Unsold",
};

export function StatusChip({ status }: { status: PlayerStatus }) {
  return <span className={cn("chip", STATUS_STYLE[status])}>{STATUS_LABEL[status]}</span>;
}

export function RoundBadge({ round, className }: { round: number; className?: string }) {
  return (
    <span
      className={cn(
        "chip",
        round > 1 ? "border-gold-accent/60 bg-gold-accent/15 text-amber-200" : "border-cyan-accent/50 bg-cyan-accent/10 text-cyan-200",
        className,
      )}
    >
      {round > 1 ? `Round ${round} · Unsold Re-Draw` : "Round 1"}
    </span>
  );
}
