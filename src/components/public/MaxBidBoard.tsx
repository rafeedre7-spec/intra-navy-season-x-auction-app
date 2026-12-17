import { Ban, CheckCircle2 } from "lucide-react";
import type { AuctionStats } from "@/hooks/useAuctionData";
import type { Team } from "@/lib/types";
import { cn, pts } from "@/lib/format";
import { TeamBadge } from "@/components/ui/TeamBadge";
import { fillStyle } from "@/lib/brand";

/**
 * Each captain's maximum legal bid, recalculated live after every sale and round:
 *   max bid = remaining purse − min bid × (compulsory slots still to fill after this purchase)
 */
export function MaxBidBoard({ teams, stats }: { teams: Team[]; stats: AuctionStats }) {
  const { rules, limits } = stats;
  const topMax = Math.max(0, ...teams.map((t) => limits.get(t.id)?.maxBid ?? 0));
  const allEqual = new Set(teams.map((t) => limits.get(t.id)?.maxBid ?? 0)).size <= 1;

  return (
    <div className="panel p-3 sm:p-4">
      <p className="mb-3 text-xs text-steel-400">
        Squads must have <span className="num font-semibold text-steel-200">{rules.minSquad}</span>–
        <span className="num font-semibold text-steel-200">{rules.maxSquad}</span> players. Each captain must keep{" "}
        <span className="num font-semibold text-steel-200">{pts(rules.minBid)}</span> (the minimum bid) for every compulsory
        player still to buy, so{" "}
        <span className="text-steel-200">max bid = remaining purse − {pts(rules.minBid)} × compulsory slots left after this player</span>.
        Updated live after every sale · Round <span className="num">{stats.round}</span>.
      </p>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {teams.map((t) => {
          const l = limits.get(t.id);
          if (!l) return null;
          // Highlight the top max bid only when it actually stands out.
          const leader = l.maxBid > 0 && l.maxBid === topMax && !allEqual;
          const squadPct = Math.min(100, (l.squad / rules.maxSquad) * 100);
          const minPct = (rules.minSquad / rules.maxSquad) * 100;
          return (
            <div
              key={t.id}
              className={cn(
                "rounded-xl border bg-navy-950/50 p-3",
                leader ? "border-cyan-accent/60" : "border-steel-600/40",
                !l.canBid && "opacity-80",
              )}
            >
              <div className="flex items-center gap-2">
                <TeamBadge team={t} size={28} />
                <span className="display min-w-0 flex-1 truncate text-lg font-bold uppercase text-white">{t.name}</span>
              </div>

              <div className="mt-2 text-[11px] uppercase tracking-widest text-steel-400">Max bid</div>
              {l.canBid ? (
                <div className="display num text-3xl font-extrabold leading-none" style={{ color: t.color }}>
                  {pts(l.maxBid)}
                </div>
              ) : (
                <div className="display flex items-center gap-1.5 text-2xl font-extrabold uppercase leading-none text-rose-300">
                  <Ban size={18} /> {l.full ? "Squad full" : "Can't bid"}
                </div>
              )}

              <div className="mt-3 flex items-baseline justify-between text-xs">
                <span className="text-steel-400">Squad</span>
                <span className="num font-semibold text-white">
                  {l.squad}
                  <span className="text-steel-400"> / {rules.maxSquad}</span>
                </span>
              </div>
              <div className="relative mt-1 h-1.5 rounded-full bg-navy-900">
                <div className="h-full rounded-full transition-all duration-700" style={{ width: `${squadPct}%`, ...fillStyle(t) }} />
                <div
                  className="absolute -top-0.5 h-2.5 w-0.5 bg-steel-200/70"
                  style={{ left: `${minPct}%` }}
                  title={`Minimum ${rules.minSquad}`}
                />
              </div>

              <dl className="mt-2 space-y-0.5 text-xs">
                <div className="flex justify-between">
                  <dt className="text-steel-400">Purse left</dt>
                  <dd className="num text-steel-200">{pts(t.budget_remaining)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-steel-400">Kept for min. squad</dt>
                  <dd className="num text-steel-200">{pts(l.full ? 0 : l.reserved)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-steel-400">Still needed</dt>
                  <dd className="num">
                    {l.needed > 0 ? (
                      <span className="text-amber-200">
                        {l.needed} more (min {rules.minSquad})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-green-300">
                        <CheckCircle2 size={12} /> Minimum met
                      </span>
                    )}
                  </dd>
                </div>
              </dl>
            </div>
          );
        })}
      </div>
    </div>
  );
}
