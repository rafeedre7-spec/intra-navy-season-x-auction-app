import type { ConnectionStatus } from "@/hooks/useAuctionData";
import { cn } from "@/lib/format";

const LABEL: Record<ConnectionStatus, string> = {
  live: "LIVE",
  connecting: "CONNECTING",
  reconnecting: "RECONNECTING",
  offline: "OFFLINE",
  unconfigured: "NOT CONFIGURED",
};

export function LiveIndicator({ status }: { status: ConnectionStatus }) {
  const live = status === "live";
  const warn = status === "connecting" || status === "reconnecting";
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-2 rounded-full border px-2.5 py-1 text-[11px] font-bold tracking-[0.14em]",
        live && "border-live/40 bg-live/10 text-green-300",
        warn && "border-amber-400/40 bg-amber-400/10 text-amber-200",
        !live && !warn && "border-danger/40 bg-danger/10 text-rose-200",
      )}
      title={live ? "Real-time sync active" : "Real-time sync not active"}
    >
      <span
        className={cn(
          "h-2 w-2 rounded-full",
          live && "live-dot bg-live",
          warn && "bg-amber-400",
          !live && !warn && "bg-danger",
        )}
      />
      <span className={live ? "" : "sr-only sm:not-sr-only"}>{LABEL[status]}</span>
    </span>
  );
}
