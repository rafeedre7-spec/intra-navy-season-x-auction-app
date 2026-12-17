import { Crown, PiggyBank, TrendingUp, ListChecks } from "lucide-react";
import type { ReactNode } from "react";
import type { AuctionStats } from "@/hooks/useAuctionData";
import type { Team } from "@/lib/types";
import { pts, cn } from "@/lib/format";
import { PlayerAvatar } from "@/components/ui/PlayerAvatar";
import { TeamBadge } from "@/components/ui/TeamBadge";

function Card({ icon, title, children, big }: { icon: ReactNode; title: string; children: ReactNode; big?: boolean }) {
  return (
    <div className={cn("panel flex min-w-0 flex-col", big ? "p-5" : "p-4")}>
      <div className="mb-3 flex items-center gap-2">
        <span className="text-cyan-accent">{icon}</span>
        <h3 className={cn("panel-title", big && "text-base")}>{title}</h3>
      </div>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function TeamList({ teams, tieLabel }: { teams: Team[]; tieLabel: string }) {
  if (teams.length === 0) return <p className="text-sm text-steel-400">—</p>;
  if (teams.length > 2) {
    return (
      <p className="text-sm text-steel-300">
        {teams.length === 5 ? "All teams level" : `${teams.length}-way ${tieLabel}`}:{" "}
        <span className="text-steel-200">{teams.map((t) => t.short_code).join(" · ")}</span>
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      {teams.length > 1 && <span className="text-[11px] font-bold uppercase tracking-widest text-amber-300">Tie</span>}
      {teams.map((t) => (
        <div key={t.id} className="flex min-w-0 items-center gap-2">
          <TeamBadge team={t} size={22} />
          <span className="truncate text-sm font-semibold text-white">{t.name}</span>
        </div>
      ))}
    </div>
  );
}

export function KpiCards({ stats, totalPlayers, big }: { stats: AuctionStats; totalPlayers: number; big?: boolean }) {
  const top = stats.topSold;
  const topPrice = top[0]?.sold_price ?? null;
  const valueCls = cn("display num font-extrabold leading-none", big ? "text-5xl" : "text-3xl");

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Card icon={<Crown size={18} />} title="Highest Sold Player" big={big}>
        {top.length === 0 ? (
          <p className="text-sm text-steel-400">No sales yet.</p>
        ) : (
          <div className="flex min-w-0 items-center gap-3">
            <PlayerAvatar name={top[0].name} photoUrl={top[0].photo_url} size={big ? 64 : 48} rounded="lg" />
            <div className="min-w-0">
              <div className={cn(valueCls, "text-gold-accent")}>{pts(topPrice)}</div>
              <div className="truncate font-semibold text-white">
                {top[0].name}
                {top.length > 1 && <span className="text-steel-400"> +{top.length - 1} tied</span>}
              </div>
              <div className="flex items-center gap-1.5 truncate text-xs text-steel-300">
                <TeamBadge team={stats.teamById.get(top[0].team_id ?? "")} size={16} />
                {stats.teamById.get(top[0].team_id ?? "")?.name ?? "—"}
              </div>
            </div>
          </div>
        )}
      </Card>

      <Card icon={<PiggyBank size={18} />} title="Max Remaining Budget" big={big}>
        <div className={cn(valueCls, "mb-2 text-cyan-accent")}>{pts(stats.maxRemaining)}</div>
        <TeamList teams={stats.maxRemainingTeams} tieLabel="tie" />
      </Card>

      <Card icon={<TrendingUp size={18} />} title="Highest Spending Team" big={big}>
        {stats.maxSpentTeams.length === 0 ? (
          <p className="text-sm text-steel-400">No spending yet.</p>
        ) : (
          <>
            <div className={cn(valueCls, "mb-2 text-white")}>{pts(stats.maxSpent)}</div>
            <TeamList teams={stats.maxSpentTeams} tieLabel="tie" />
          </>
        )}
      </Card>

      <Card icon={<ListChecks size={18} />} title="Auction Progress" big={big}>
        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            { label: "Sold", value: stats.sold.length, cls: "text-green-300" },
            { label: "Unsold", value: stats.unsold.length, cls: "text-amber-300" },
            { label: "In Pool", value: stats.available.length, cls: "text-cyan-accent" },
          ].map((x) => (
            <div key={x.label} className="rounded-lg border border-steel-600/40 bg-navy-950/50 py-2">
              <div className={cn("display num font-extrabold", big ? "text-4xl" : "text-2xl", x.cls)}>{x.value}</div>
              <div className="text-[11px] uppercase tracking-widest text-steel-400">{x.label}</div>
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-between text-xs text-steel-300">
          <span>
            Round <span className="num font-bold text-white">{stats.round}</span>
            {stats.round > 1 && <span className="text-amber-300"> · Re-Draw</span>}
          </span>
          <span className="num">{totalPlayers} players total</span>
        </div>
        {totalPlayers > 0 && (
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-navy-950">
            <div
              className="h-full bg-gradient-to-r from-cyan-accent to-live transition-all duration-700"
              style={{ width: `${(stats.sold.length / totalPlayers) * 100}%` }}
            />
          </div>
        )}
      </Card>
    </div>
  );
}
