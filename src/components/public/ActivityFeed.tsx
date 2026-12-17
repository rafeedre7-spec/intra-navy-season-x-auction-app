"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { ActivityLog, Team } from "@/lib/types";
import { cn, pts, timeOf } from "@/lib/format";
import { TeamBadge } from "@/components/ui/TeamBadge";

const TYPE_STYLE: Record<string, { label: string; cls: string }> = {
  SOLD: { label: "SOLD", cls: "border-live/50 bg-live/15 text-green-200" },
  UNSOLD: { label: "UNSOLD", cls: "border-amber-400/50 bg-amber-400/10 text-amber-200" },
  DRAWN: { label: "DRAWN", cls: "border-cyan-accent/50 bg-cyan-accent/10 text-cyan-200" },
  RETURNED: { label: "RETURNED", cls: "border-steel-400/50 text-steel-200" },
  ROUND_STARTED: { label: "NEW ROUND", cls: "border-gold-accent/60 bg-gold-accent/15 text-amber-200" },
  SALE_UNDONE: { label: "SALE UNDONE", cls: "border-danger/50 bg-danger/10 text-rose-200" },
  UNSOLD_UNDONE: { label: "UNDO", cls: "border-danger/50 bg-danger/10 text-rose-200" },
  SALE_EDITED: { label: "SALE EDITED", cls: "border-violet-400/50 bg-violet-400/10 text-violet-200" },
  IMPORT: { label: "IMPORT", cls: "border-steel-400/50 text-steel-200" },
  RESET: { label: "RESET", cls: "border-danger/50 bg-danger/10 text-rose-200" },
};

export function ActivityFeed({
  logs,
  teamById,
  limit = 40,
  className,
}: {
  logs: ActivityLog[];
  teamById: Map<string, Team>;
  limit?: number;
  className?: string;
}) {
  const shown = logs.slice(0, limit);
  return (
    <div className={cn("scroll-thin overflow-y-auto", className)}>
      {shown.length === 0 ? (
        <p className="px-1 py-6 text-center text-sm text-steel-400">No activity yet.</p>
      ) : (
        <ul className="space-y-1.5">
          <AnimatePresence initial={false}>
            {shown.map((l) => {
              const style = TYPE_STYLE[l.type] ?? { label: l.type, cls: "" };
              const team = l.team_id ? teamById.get(l.team_id) : undefined;
              return (
                <motion.li
                  key={l.id}
                  layout
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  className={cn(
                    "flex items-start gap-2.5 rounded-lg border border-steel-600/25 bg-navy-950/40 px-3 py-2",
                    l.undone && "opacity-50",
                  )}
                >
                  <span className={cn("chip mt-0.5", style.cls)}>{style.label}</span>
                  <div className="min-w-0 flex-1">
                    <p className={cn("text-sm leading-snug text-steel-200", l.undone && "line-through")}>{l.message}</p>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-steel-400">
                      <span className="num">{timeOf(l.created_at)}</span>
                      {l.round ? <span>· R{l.round}</span> : null}
                      {team && (
                        <span className="flex items-center gap-1">
                          · <TeamBadge team={team} size={14} /> {team.short_code}
                        </span>
                      )}
                    </div>
                  </div>
                  {l.price !== null && (l.type === "SOLD" || l.type === "SALE_EDITED") && (
                    <span className="display num text-base font-bold text-gold-accent">{pts(l.price)}</span>
                  )}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}
