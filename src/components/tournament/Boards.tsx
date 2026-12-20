"use client";

import { useMemo, useState } from "react";
import { MapPin } from "lucide-react";
import { TeamBadge } from "@/components/ui/TeamBadge";
import { cn, pts } from "@/lib/format";
import type { Player, Team } from "@/lib/types";
import { isActive, squadOf, TIER_ORDER, TIER_STYLE, type Match, type MatchEvent, type StandingRow } from "@/lib/tournament";
import type { TournamentStats } from "@/hooks/useTournamentData";
import { EventMinute, EventText, eventMeta, kickoffDay, kickoffTime, MatchClock, ScoreBox, StatusPill, TeamLine, TierChip } from "./parts";

// ───────────────────────────── Fixtures & schedule ─────────────────────────────

export function FixtureList({
  matches,
  teams,
  stats,
  now,
  onOpen,
}: {
  matches: Match[];
  teams: Team[];
  stats: Pick<TournamentStats, "teamById">;
  now: number;
  onOpen: (m: Match) => void;
}) {
  const [teamFilter, setTeamFilter] = useState<string>("");
  const [view, setView] = useState<"all" | "upcoming" | "results">("all");

  const days = useMemo(() => {
    const list = matches.filter(
      (m) =>
        (!teamFilter || m.home_team_id === teamFilter || m.away_team_id === teamFilter) &&
        (view === "all" || (view === "results" ? m.status === "finished" : m.status !== "finished")),
    );
    const map = new Map<string, Match[]>();
    for (const m of list) {
      const k = kickoffDay(m.kickoff_at);
      map.set(k, [...(map.get(k) ?? []), m]);
    }
    return [...map.entries()];
  }, [matches, teamFilter, view]);

  if (matches.length === 0) {
    return <p className="panel p-6 text-center text-sm text-steel-400">The fixture list hasn’t been published yet.</p>;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-lg border border-steel-600/40 bg-abyss/40 p-1 text-xs">
          {(["all", "upcoming", "results"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={cn("rounded-md px-2.5 py-1 font-semibold capitalize", view === v ? "bg-cyan-accent/15 text-cyan-200" : "text-steel-400 hover:text-white")}
            >
              {v}
            </button>
          ))}
        </div>
        <div className="scroll-thin flex gap-1.5 overflow-x-auto">
          <button onClick={() => setTeamFilter("")} className={cn("chip", !teamFilter && "border-cyan-accent/60 text-cyan-200")}>
            All teams
          </button>
          {teams.map((t) => (
            <button
              key={t.id}
              onClick={() => setTeamFilter(teamFilter === t.id ? "" : t.id)}
              className={cn("chip gap-1.5 normal-case tracking-normal", teamFilter === t.id && "border-cyan-accent/60 text-cyan-200")}
            >
              <TeamBadge team={t} size={14} />
              {t.short_code}
            </button>
          ))}
        </div>
      </div>

      {days.length === 0 && <p className="text-sm text-steel-400">No matches for this filter.</p>}
      {days.map(([day, list]) => (
        <div key={day} className="panel overflow-hidden">
          <div className="border-b border-steel-600/30 bg-navy-950/40 px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-steel-300">{day}</div>
          <ul className="divide-y divide-steel-600/20">
            {list.map((m) => (
              <li key={m.id}>
                <button
                  onClick={() => onOpen(m)}
                  className={cn(
                    "grid w-full grid-cols-[3.6rem_1fr_auto_1fr] items-center gap-2 px-3 py-3 text-left transition-colors hover:bg-navy-800/50 sm:grid-cols-[5.5rem_1fr_7rem_1fr_7rem] sm:px-4",
                    isActive(m) && "bg-live/5",
                  )}
                >
                  <div className="flex flex-col text-xs leading-tight">
                    <span className="num font-semibold text-white">{kickoffTime(m.kickoff_at)}</span>
                    <span className="text-steel-500">#{m.match_no}</span>
                  </div>
                  <TeamLine team={m.home_team_id ? stats.teamById.get(m.home_team_id) : undefined} fallback={m.home_label} size={24} reverse nameClass="text-sm" />
                  <div className="flex flex-col items-center gap-1">
                    <ScoreBox match={m} size="sm" />
                    {isActive(m) ? <MatchClockMini match={m} now={now} /> : m.status !== "scheduled" && <StatusPill match={m} className="text-[9px]" />}
                  </div>
                  <TeamLine team={m.away_team_id ? stats.teamById.get(m.away_team_id) : undefined} fallback={m.away_label} size={24} nameClass="text-sm" />
                  <div className="hidden flex-col items-end text-[11px] text-steel-400 sm:flex">
                    <span className={cn("chip text-[9px]", m.stage !== "Group" && "border-gold-accent/60 text-amber-200")}>
                      {m.stage === "Group" ? m.round_label || "Group" : m.stage}
                    </span>
                    {m.venue && (
                      <span className="mt-1 inline-flex items-center gap-1 truncate">
                        <MapPin size={10} />
                        {m.venue}
                      </span>
                    )}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function MatchClockMini({ match, now }: { match: Match; now: number }) {
  return (
    <div className="scale-90">
      <MatchClock match={match} now={now} />
    </div>
  );
}

// ───────────────────────────── Standings ─────────────────────────────

export function StandingsTable({ rows }: { rows: StandingRow[] }) {
  return (
    <div className="panel overflow-x-auto">
      <table className="w-full min-w-[520px] text-sm">
        <thead>
          <tr className="border-b border-steel-600/30 text-[11px] uppercase tracking-wider text-steel-400">
            <th className="w-8 px-3 py-2 text-left">#</th>
            <th className="px-2 py-2 text-left">Team</th>
            {["P", "W", "D", "L", "GF", "GA", "GD"].map((h) => (
              <th key={h} className="px-2 py-2 text-center">
                {h}
              </th>
            ))}
            <th className="px-2 py-2 text-center text-white">Pts</th>
            <th className="px-3 py-2 text-left">Form</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.team.id} className={cn("border-b border-steel-600/15 last:border-0", i < 2 && "bg-cyan-accent/[0.04]")}>
              <td className="px-3 py-2.5">
                <span className={cn("num font-bold", i === 0 ? "text-gold-accent" : i < 2 ? "text-cyan-accent" : "text-steel-400")}>{i + 1}</span>
              </td>
              <td className="px-2 py-2.5">
                <span className="flex items-center gap-2">
                  <TeamLine team={r.team} size={24} />
                  {r.live && (
                    <span className="chip border-live/50 bg-live/15 px-1.5 text-[9px] text-green-200">
                      <span className="live-dot h-1.5 w-1.5 rounded-full bg-live" />
                      Live
                    </span>
                  )}
                </span>
              </td>
              {[r.p, r.w, r.d, r.l, r.gf, r.ga].map((v, j) => (
                <td key={j} className="num px-2 py-2.5 text-center text-steel-200">
                  {v}
                </td>
              ))}
              <td className={cn("num px-2 py-2.5 text-center", r.gd > 0 ? "text-green-300" : r.gd < 0 ? "text-rose-300" : "text-steel-300")}>
                {r.gd > 0 ? `+${r.gd}` : r.gd}
              </td>
              <td className="num px-2 py-2.5 text-center text-base font-extrabold text-white">{r.pts}</td>
              <td className="px-3 py-2.5">
                <span className="flex gap-1">
                  {r.form.length === 0 && <span className="text-xs text-steel-500">—</span>}
                  {r.form.map((f, j) => (
                    <span
                      key={j}
                      className={cn(
                        "inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold",
                        f === "W" && "bg-live/80 text-white",
                        f === "D" && "bg-steel-500 text-white",
                        f === "L" && "bg-danger/80 text-white",
                      )}
                    >
                      {f}
                    </span>
                  ))}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="border-t border-steel-600/20 px-4 py-2 text-[11px] text-steel-500">
        Win 3 · Draw 1 · Loss 0. Ties split by goal difference, then goals scored. Top two highlighted. Counts finished group matches only.
      </p>
    </div>
  );
}

// ───────────────────────────── Squads & tiers ─────────────────────────────

export function SquadBoard({ teams, players, stats }: { teams: Team[]; players: Player[]; stats: Pick<TournamentStats, "topScorers"> }) {
  const [sel, setSel] = useState<string>("");
  const teamId = sel || teams[0]?.id || "";
  const team = teams.find((t) => t.id === teamId);
  const squad = squadOf(players, teamId);
  const goalsBy = new Map(stats.topScorers.map((s) => [s.id, s.goals]));

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {teams.map((t) => {
          const sq = squadOf(players, t.id);
          const value = sq.reduce((s, p) => s + (p.sold_price ?? 0), 0);
          const active = t.id === teamId;
          return (
            <button
              key={t.id}
              onClick={() => setSel(t.id)}
              className={cn(
                "panel flex flex-col gap-2 p-3 text-left transition-colors",
                active ? "ring-2 ring-cyan-accent/70" : "hover:bg-navy-800/60",
              )}
            >
              <span className="flex items-center gap-2">
                <TeamBadge team={t} size={30} />
                <span className="display min-w-0 truncate text-base font-bold uppercase leading-tight text-white">{t.name}</span>
              </span>
              <TierBar squad={sq} />
              <span className="flex justify-between text-[11px] text-steel-400">
                <span>{sq.length} players</span>
                <span className="num">{pts(value)} pts</span>
              </span>
            </button>
          );
        })}
      </div>

      {team && (
        <div className="panel overflow-hidden" style={{ borderTop: `3px solid ${team.dark ? "#cbd6e8" : team.fill}` }}>
          <div className="flex flex-wrap items-center gap-3 border-b border-steel-600/30 px-4 py-3">
            <TeamBadge team={team} size={36} />
            <div className="min-w-0 flex-1">
              <div className="display text-xl font-bold uppercase tracking-wide text-white">{team.name}</div>
              <div className="text-xs text-steel-400">Squad from the auction · sorted by tier</div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {TIER_ORDER.map((tier) => {
                const n = squad.filter((p) => p.category.toUpperCase() === tier).length;
                return (
                  <span key={tier} className={cn("chip", TIER_STYLE[tier].cls)}>
                    {tier} × {n}
                  </span>
                );
              })}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-steel-400">
                  <th className="px-4 py-2 text-left">Tier</th>
                  <th className="px-2 py-2 text-left">Player</th>
                  <th className="px-2 py-2 text-left">Position</th>
                  <th className="px-2 py-2 text-left">Foot</th>
                  <th className="px-2 py-2 text-right">Age</th>
                  <th className="px-2 py-2 text-right">Bought for</th>
                  <th className="px-4 py-2 text-right">Goals</th>
                </tr>
              </thead>
              <tbody>
                {squad.map((p) => (
                  <tr key={p.id} className="border-t border-steel-600/15">
                    <td className="px-4 py-2">
                      <TierChip tier={p.category} />
                    </td>
                    <td className="px-2 py-2 font-medium text-white">{p.name}</td>
                    <td className="px-2 py-2 text-steel-300">{p.position || "—"}</td>
                    <td className="px-2 py-2 text-steel-300">{p.preferred_foot || "—"}</td>
                    <td className="num px-2 py-2 text-right text-steel-300">{p.age ?? "—"}</td>
                    <td className="num px-2 py-2 text-right text-steel-200">{pts(p.sold_price)}</td>
                    <td className="num px-4 py-2 text-right font-semibold text-green-300">{goalsBy.get(p.id) || ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {squad.length === 0 && <p className="p-4 text-sm text-steel-400">No players in this squad yet.</p>}
        </div>
      )}
    </div>
  );
}

function TierBar({ squad }: { squad: Player[] }) {
  const total = squad.length || 1;
  return (
    <span className="flex h-1.5 w-full overflow-hidden rounded-full bg-abyss/60">
      {TIER_ORDER.map((tier) => {
        const n = squad.filter((p) => p.category.toUpperCase() === tier).length;
        return n ? <span key={tier} style={{ width: `${(n / total) * 100}%`, background: TIER_STYLE[tier].dot }} title={`${tier}: ${n}`} /> : null;
      })}
    </span>
  );
}

// ───────────────────────────── Live updates feed ─────────────────────────────

const FEED_TYPES = new Set(["GOAL", "PENALTY_GOAL", "OWN_GOAL", "YELLOW", "RED", "SUB", "KICKOFF", "PERIOD_END", "PERIOD_START", "FULL_TIME", "NOTE", "PENALTIES"]);

export function UpdatesFeed({
  events,
  matches,
  stats,
  limit = 40,
  className,
}: {
  events: MatchEvent[];
  matches: Match[];
  stats: Pick<TournamentStats, "teamById">;
  limit?: number;
  className?: string;
}) {
  const byId = useMemo(() => new Map(matches.map((m) => [m.id, m])), [matches]);
  const list = useMemo(() => events.filter((e) => FEED_TYPES.has(e.type)).slice(-limit).reverse(), [events, limit]);
  if (list.length === 0) return <p className="py-6 text-center text-sm text-steel-400">Live updates will appear here once matches begin.</p>;
  return (
    <ol className={cn("scroll-thin space-y-1.5 overflow-y-auto pr-1", className)}>
      {list.map((e) => {
        const m = byId.get(e.match_id);
        if (!m) return null;
        const meta = eventMeta(e.type);
        const team = e.team_id ? stats.teamById.get(e.team_id) : undefined;
        const h = m.home_team_id ? stats.teamById.get(m.home_team_id) : undefined;
        const a = m.away_team_id ? stats.teamById.get(m.away_team_id) : undefined;
        const goal = e.type === "GOAL" || e.type === "PENALTY_GOAL" || e.type === "OWN_GOAL";
        return (
          <li key={e.id} className={cn("rounded-lg border px-3 py-2 text-sm", goal ? "border-live/40 bg-live/[0.07]" : "border-steel-600/25 bg-navy-950/40")}>
            <div className="mb-0.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-steel-500">
              <span>
                {h?.short_code ?? m.home_label ?? "TBD"} v {a?.short_code ?? m.away_label ?? "TBD"}
              </span>
              <span>·</span>
              <span className="normal-case tracking-normal">{new Date(e.created_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span>
            </div>
            <div className="flex items-center gap-2">
              <EventMinute match={m} e={e} className="w-10" />
              <span className={cn("shrink-0", meta.tone)}>{meta.icon}</span>
              {team && <TeamBadge team={team} size={16} />}
              <span className="min-w-0 flex-1">
                {goal && <span className="mr-1 font-bold uppercase text-green-300">Goal!</span>}
                <EventText e={e} />
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

// ───────────────────────────── Top scorers ─────────────────────────────

export function TopScorers({ stats }: { stats: Pick<TournamentStats, "topScorers" | "teamById"> }) {
  const list = stats.topScorers.slice(0, 8);
  if (list.length === 0) return <p className="py-4 text-center text-sm text-steel-400">No goals yet.</p>;
  return (
    <ol className="space-y-1">
      {list.map((s, i) => {
        const team = s.teamId ? stats.teamById.get(s.teamId) : undefined;
        return (
          <li key={s.id} className="flex items-center gap-2 rounded-md bg-navy-950/40 px-2.5 py-1.5 text-sm">
            <span className={cn("num w-5 text-center font-bold", i === 0 ? "text-gold-accent" : "text-steel-400")}>{i + 1}</span>
            {team && <TeamBadge team={team} size={18} />}
            <span className="min-w-0 flex-1 truncate text-white">{s.name}</span>
            <span className="num font-extrabold text-green-300">{s.goals}</span>
          </li>
        );
      })}
    </ol>
  );
}
