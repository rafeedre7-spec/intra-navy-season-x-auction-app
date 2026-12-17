"use client";

import { useState } from "react";
import { ChevronDown, Users } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import type { Player, Team } from "@/lib/types";
import type { SquadRules, TeamLimit } from "@/lib/rules";
import { accentBorder, fillStyle } from "@/lib/brand";
import type { AuctionStats } from "@/hooks/useAuctionData";
import { cn, pts } from "@/lib/format";
import { TeamBadge } from "@/components/ui/TeamBadge";
import { PlayerAvatar } from "@/components/ui/PlayerAvatar";

export function TeamCard({
  team,
  squad,
  limit,
  rules,
  defaultOpen,
}: {
  team: Team;
  squad: Player[];
  limit?: TeamLimit;
  rules: SquadRules;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(Boolean(defaultOpen));
  const pct = team.purse > 0 ? Math.min(100, (team.budget_spent / team.purse) * 100) : 0;
  const broke = team.budget_remaining <= 0;

  return (
    <div className="panel overflow-hidden" style={accentBorder(team)}>
      <div className="p-4">
        <div className="flex items-center gap-3">
          <TeamBadge team={team} size={44} />
          <div className="min-w-0 flex-1">
            <h3 className="display truncate text-xl font-bold uppercase tracking-wide text-white">{team.name}</h3>
            <div className="flex items-center gap-1.5 text-xs text-steel-300">
              <Users size={12} /> <span className="num">{squad.length}</span> / <span className="num">{rules.maxSquad}</span> players

              {broke && <span className="chip ml-1 border-danger/50 text-rose-200">Purse exhausted</span>}
            </div>
            <div className="text-[11px] text-amber-200/90">
              {limit && limit.needed > 0 ? `Needs ${limit.needed} more to reach ${rules.minSquad}` : <span className="text-green-300">Minimum squad met</span>}
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <div>
            <div className="text-[11px] uppercase tracking-widest text-steel-400">Remaining</div>
            <div className="display num text-2xl font-extrabold" style={{ color: team.color }}>
              {pts(team.budget_remaining)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[11px] uppercase tracking-widest text-steel-400">Spent</div>
            <div className="display num text-2xl font-extrabold text-white">{pts(team.budget_spent)}</div>
          </div>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-navy-950" title={`${pct.toFixed(1)}% of purse spent`}>
          <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, ...fillStyle(team) }} />
        </div>
        <div className="mt-1 flex justify-between text-[11px] text-steel-400">
          <span className="num">{pct.toFixed(1)}% spent</span>
          <span className="num">Purse {pts(team.purse)}</span>
        </div>
        {limit && (
          <div className="mt-3 flex items-center justify-between rounded-lg border border-steel-600/40 bg-navy-950/50 px-3 py-1.5">
            <span className="text-[11px] uppercase tracking-widest text-steel-400">Max bid now</span>
            {limit.canBid ? (
              <span className="display num text-xl font-extrabold text-white">{pts(limit.maxBid)}</span>
            ) : (
              <span className="display text-lg font-bold uppercase text-rose-300">{limit.full ? "Squad full" : "Can't bid"}</span>
            )}
          </div>
        )}
      </div>

      <button
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 w-full items-center justify-between border-t border-steel-600/30 px-4 py-2.5 text-xs font-semibold uppercase tracking-widest text-steel-300 hover:bg-navy-800/60"
        aria-expanded={open}
      >
        Squad list
        <ChevronDown size={16} className={cn("transition-transform", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            {squad.length === 0 ? (
              <li className="px-4 py-3 text-sm text-steel-400">No players acquired yet.</li>
            ) : (
              squad.map((p) => (
                <li key={p.id} className="flex items-center gap-3 border-t border-steel-600/20 px-4 py-2">
                  <PlayerAvatar name={p.name} photoUrl={p.photo_url} size={34} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-white">{p.name}</div>
                    <div className="truncate text-[11px] text-steel-400">
                      {p.position} · {p.category}
                    </div>
                  </div>
                  <div className="display num text-base font-bold text-gold-accent">{pts(p.sold_price)}</div>
                </li>
              ))
            )}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

export function TeamCards({ teams, players, stats }: { teams: Team[]; players: Player[]; stats: AuctionStats }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {teams.map((t) => (
        <TeamCard
          key={t.id}
          team={t}
          limit={stats.limits.get(t.id)}
          rules={stats.rules}
          squad={players
            .filter((p) => p.status === "sold" && p.team_id === t.id)
            .sort((a, b) => (b.sold_price ?? 0) - (a.sold_price ?? 0))}
        />
      ))}
    </div>
  );
}
