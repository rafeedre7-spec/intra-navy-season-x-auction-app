"use client";

import { useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Goal, MapPin, Square } from "lucide-react";
import { TeamBadge } from "@/components/ui/TeamBadge";
import { cn } from "@/lib/format";
import type { Player, Team } from "@/lib/types";
import { isGoalkeeper, sideName, squadOf, tierRank, type Match, type MatchEvent } from "@/lib/tournament";
import type { TournamentStats } from "@/hooks/useTournamentData";
import { EventMinute, EventText, eventMeta, kickoffDay, kickoffTime, MatchClock, ScoreBox, TierChip } from "./parts";

interface Props {
  match: Match;
  players: Player[];
  stats: Pick<TournamentStats, "teamById" | "eventsByMatch">;
  now: number;
  /** "hero" = big public card, "detail" = inside a modal */
  variant?: "hero" | "detail";
}

export function MatchCentre({ match, players, stats, now, variant = "hero" }: Props) {
  const [tab, setTab] = useState<"timeline" | "lineups">("timeline");
  const home = match.home_team_id ? stats.teamById.get(match.home_team_id) : undefined;
  const away = match.away_team_id ? stats.teamById.get(match.away_team_id) : undefined;
  const events = useMemo(() => stats.eventsByMatch.get(match.id) ?? [], [stats.eventsByMatch, match.id]);
  const hero = variant === "hero";

  return (
    <div className={cn(hero && "panel relative overflow-hidden")}>
      {hero && (
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background: `radial-gradient(500px 220px at 10% 0%, ${home?.fill ?? "#22d3ee"}33, transparent 70%), radial-gradient(500px 220px at 90% 0%, ${away?.fill ?? "#fbbf24"}33, transparent 70%)`,
          }}
        />
      )}
      <div className={cn("relative", hero && "p-4 sm:p-6")}>
        <div className="mb-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-steel-400">
          <span className="text-gold-accent">Match {match.match_no}</span>
          <span>{match.stage === "Group" ? match.round_label || "Group stage" : match.stage}</span>
          <span>
            {kickoffDay(match.kickoff_at)} · {kickoffTime(match.kickoff_at)}
          </span>
          {match.venue && (
            <span className="inline-flex items-center gap-1">
              <MapPin size={11} />
              {match.venue}
            </span>
          )}
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 sm:gap-6">
          <SideHeader team={home} name={sideName(match, "home", stats.teamById)} events={events} match={match} side="home" hero={hero} />
          <div className="flex min-w-[6.5rem] flex-col items-center gap-3 pt-2 sm:min-w-[7.5rem]">
            <ScoreBox match={match} size={hero ? "xl" : "md"} />
            <MatchClock match={match} now={now} big={hero} />
          </div>
          <SideHeader team={away} name={sideName(match, "away", stats.teamById)} events={events} match={match} side="away" hero={hero} />
        </div>

        <div className="mt-5 flex justify-center gap-1 rounded-lg border border-steel-600/40 bg-abyss/40 p-1 text-sm sm:mx-auto sm:max-w-xs">
          {(["timeline", "lineups"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn(
                "flex-1 rounded-md px-3 py-1.5 font-semibold capitalize transition-colors",
                tab === t ? "bg-cyan-accent/15 text-cyan-200" : "text-steel-400 hover:text-white",
              )}
            >
              {t === "lineups" ? "Line-ups & subs" : "Timeline"}
            </button>
          ))}
        </div>

        <div className="mt-4">
          {tab === "timeline" ? (
            <Timeline match={match} events={events} />
          ) : (
            <Lineups match={match} players={players} events={events} home={home} away={away} />
          )}
        </div>
      </div>
    </div>
  );
}

function SideHeader({
  team,
  name,
  events,
  match,
  side,
  hero,
}: {
  team: Team | undefined;
  name: string;
  events: MatchEvent[];
  match: Match;
  side: "home" | "away";
  hero: boolean;
}) {
  const teamId = side === "home" ? match.home_team_id : match.away_team_id;
  const goals = events.filter((e) => e.team_id === teamId && (e.type === "GOAL" || e.type === "PENALTY_GOAL" || e.type === "OWN_GOAL"));
  const reds = events.filter((e) => e.team_id === teamId && e.type === "RED").length;
  return (
    <div className={cn("flex min-w-0 flex-col items-center gap-2 text-center")}>
      {team ? (
        <TeamBadge team={team} size={hero ? 76 : 52} />
      ) : (
        <span
          className="inline-flex items-center justify-center rounded-[22%] border border-dashed border-steel-500/60 text-steel-400"
          style={{ width: hero ? 76 : 52, height: hero ? 76 : 52 }}
        >
          ?
        </span>
      )}
      <div className={cn("display font-bold uppercase leading-tight tracking-wide", hero ? "text-lg sm:text-2xl" : "text-base", team ? "text-white" : "italic text-steel-400")}>
        {name}
        {reds > 0 && (
          <span className="ml-1.5 inline-flex translate-y-[-2px] gap-0.5 align-middle" title={`${reds} red card${reds > 1 ? "s" : ""}`}>
            {Array.from({ length: reds }).map((_, i) => (
              <Square key={i} size={10} fill="#ef4444" stroke="#ef4444" />
            ))}
          </span>
        )}
      </div>
      {goals.length > 0 && (
        <ul className="w-full min-w-0 space-y-0.5 text-[11px] text-steel-300 sm:text-xs">
          {goals.map((g) => (
            <li key={g.id} className="flex min-w-0 items-center justify-center gap-1">
              <Goal size={11} className="hidden shrink-0 text-green-300 sm:block" />
              <span className="min-w-0 truncate">{g.player_name ?? "Goal"}</span>
              {g.type === "PENALTY_GOAL" && <span className="text-steel-500">(p)</span>}
              {g.type === "OWN_GOAL" && <span className="text-rose-300">(og)</span>}
              <EventMinute match={match} e={g} className="text-[11px]" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Timeline({ match, events }: { match: Match; events: MatchEvent[] }) {
  if (events.length === 0) {
    return <p className="py-6 text-center text-sm text-steel-400">No events yet. Updates appear here the moment they happen.</p>;
  }
  const list = [...events].reverse();
  return (
    <ol className="scroll-thin max-h-[360px] space-y-1.5 overflow-y-auto pr-1">
      {list.map((e) => {
        const meta = eventMeta(e.type);
        const isHome = e.team_id && e.team_id === match.home_team_id;
        const isAway = e.team_id && e.team_id === match.away_team_id;
        const neutral = !isHome && !isAway;
        return (
          <li
            key={e.id}
            className={cn(
              "flex items-center gap-2 rounded-lg border border-steel-600/25 bg-navy-950/50 px-3 py-2 text-sm",
              neutral && "justify-center border-dashed bg-transparent text-xs",
              isAway && "flex-row-reverse text-right",
            )}
          >
            <EventMinute match={match} e={e} className="w-11" />
            <span className={cn("shrink-0", meta.tone)}>{meta.icon}</span>
            <EventText e={e} />
          </li>
        );
      })}
    </ol>
  );
}

function Lineups({
  match,
  players,
  events,
  home,
  away,
}: {
  match: Match;
  players: Player[];
  events: MatchEvent[];
  home: Team | undefined;
  away: Team | undefined;
}) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <LineupColumn match={match} team={home} lineup={match.home_lineup} players={players} events={events} />
      <LineupColumn match={match} team={away} lineup={match.away_lineup} players={players} events={events} />
    </div>
  );
}

export function LineupColumn({
  match,
  team,
  lineup,
  players,
  events,
}: {
  match: Match;
  team: Team | undefined;
  lineup: string[];
  players: Player[];
  events: MatchEvent[];
}) {
  const squad = squadOf(players, team?.id);
  if (!team) return <div className="rounded-lg border border-dashed border-steel-600/40 p-4 text-center text-sm text-steel-400">Team to be decided</div>;
  const onField = new Set(lineup);
  const order = (a: Player, b: Player) =>
    Number(isGoalkeeper(b)) - Number(isGoalkeeper(a)) || tierRank(a.category) - tierRank(b.category) || a.name.localeCompare(b.name);
  const pitch = squad.filter((p) => onField.has(p.id)).sort(order);
  const bench = squad.filter((p) => !onField.has(p.id)).sort(order);
  const teamEvents = events.filter((e) => e.team_id === team.id || (e.type === "OWN_GOAL" && e.team_id !== team.id));
  const subsUsed = events.filter((e) => e.type === "SUB" && e.team_id === team.id).length;

  const marks = (p: Player) => {
    const mine = teamEvents.filter((e) => e.player_id === p.id || e.related_player_id === p.id);
    const goals = mine.filter((e) => (e.type === "GOAL" || e.type === "PENALTY_GOAL") && e.player_id === p.id).length;
    const yellow = mine.some((e) => e.type === "YELLOW" && e.player_id === p.id);
    const red = mine.some((e) => e.type === "RED" && e.player_id === p.id);
    const cameOn = mine.some((e) => e.type === "SUB" && e.player_id === p.id);
    const wentOff = mine.some((e) => e.type === "SUB" && e.related_player_id === p.id);
    return (
      <span className="flex shrink-0 items-center gap-1">
        {Array.from({ length: goals }).map((_, i) => (
          <Goal key={i} size={12} className="text-green-300" />
        ))}
        {yellow && <Square size={11} fill="#facc15" stroke="#facc15" />}
        {red && <Square size={11} fill="#ef4444" stroke="#ef4444" />}
        {cameOn && <ArrowUpRight size={13} className="text-green-300" />}
        {wentOff && <ArrowDownLeft size={13} className="text-rose-300" />}
      </span>
    );
  };

  const row = (p: Player, dim?: boolean) => (
    <li key={p.id} className={cn("flex items-center gap-2 rounded-md px-2 py-1.5 text-sm", dim ? "text-steel-400" : "bg-navy-950/50 text-white")}>
      <TierChip tier={p.category} />
      <span className="min-w-0 flex-1 truncate">{p.name}</span>
      <span className="hidden shrink-0 text-[11px] text-steel-400 sm:inline">{p.position}</span>
      {marks(p)}
    </li>
  );

  return (
    <div className="rounded-xl border border-steel-600/30 bg-abyss/30 p-3" style={{ borderTop: `3px solid ${team.dark ? "#cbd6e8" : team.fill}` }}>
      <div className="mb-2 flex items-center gap-2">
        <TeamBadge team={team} size={24} />
        <span className="display min-w-0 flex-1 truncate text-base font-bold uppercase tracking-wide text-white">{team.name}</span>
        <span className="chip">
          Subs {subsUsed}
          {match.max_subs != null ? `/${match.max_subs}` : ""}
        </span>
      </div>
      <div className="panel-title mb-1 text-[11px]">
        On the pitch · {pitch.length}/{match.players_on_field}
      </div>
      {pitch.length ? (
        <ul className="space-y-1">{pitch.map((p) => row(p))}</ul>
      ) : (
        <p className="px-2 py-2 text-xs text-steel-500">Line-up not announced yet.</p>
      )}
      <div className="panel-title mb-1 mt-3 text-[11px]">Bench · {bench.length}</div>
      <ul className="space-y-0.5">{bench.map((p) => row(p, true))}</ul>
    </div>
  );
}
