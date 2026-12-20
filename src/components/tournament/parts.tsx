"use client";

import { ArrowDownLeft, ArrowUpRight, Flag, Goal, MessageSquare, Repeat, Square, Timer, Whistle } from "lucide-react";
import { TeamBadge } from "@/components/ui/TeamBadge";
import { cn } from "@/lib/format";
import type { Team } from "@/lib/types";
import {
  elapsedSec,
  eventMinuteLabel,
  minuteLabel,
  mmss,
  statusLabel,
  TIER_STYLE,
  type Match,
  type MatchEvent,
} from "@/lib/tournament";

export function TierChip({ tier, className }: { tier: string; className?: string }) {
  const key = (tier || "").trim().toUpperCase();
  const s = TIER_STYLE[key];
  return (
    <span className={cn("chip min-w-[1.9rem] justify-center px-1.5", s?.cls, className)} title={s?.label ?? "Tier"}>
      {key || "—"}
    </span>
  );
}

export function TeamLine({
  team,
  fallback,
  size = 28,
  className,
  reverse,
  nameClass,
}: {
  team: Team | null | undefined;
  fallback?: string;
  size?: number;
  className?: string;
  reverse?: boolean;
  nameClass?: string;
}) {
  return (
    <span className={cn("flex min-w-0 items-center gap-2", reverse && "flex-row-reverse text-right", className)}>
      {team ? (
        <TeamBadge team={team} size={size} />
      ) : (
        <span
          className="inline-flex shrink-0 items-center justify-center rounded-[22%] border border-dashed border-steel-500/60 text-[10px] font-bold text-steel-400"
          style={{ width: size, height: size }}
        >
          ?
        </span>
      )}
      <span className={cn("min-w-0 truncate font-semibold", team ? "text-white" : "italic text-steel-400", nameClass)}>
        {team?.name ?? fallback ?? "TBD"}
      </span>
    </span>
  );
}

export function StatusPill({ match, className }: { match: Match; className?: string }) {
  const live = match.status === "live";
  const brk = match.status === "break";
  const done = match.status === "finished";
  return (
    <span
      className={cn(
        "chip",
        live && "border-live/50 bg-live/15 text-green-200",
        brk && "border-amber-400/50 bg-amber-400/10 text-amber-200",
        done && "border-steel-500/50 bg-steel-600/30 text-steel-200",
        match.status === "postponed" && "border-danger/50 bg-danger/10 text-rose-200",
        className,
      )}
    >
      {live && <span className="live-dot h-1.5 w-1.5 rounded-full bg-live" />}
      {live ? "Live" : statusLabel(match)}
    </span>
  );
}

/** Running match clock: big mm:ss plus football minute (e.g. 20+2'). */
export function MatchClock({ match, now, big }: { match: Match; now: number; big?: boolean }) {
  if (match.status === "scheduled" || match.status === "postponed") return null;
  const sec = now ? elapsedSec(match, now) : match.clock_base_sec;
  const penalties = match.period === 5;
  return (
    <div className="flex flex-col items-center gap-1">
      {!penalties && (
        <div
          className={cn(
            "num display font-bold tracking-wider",
            big ? "text-3xl sm:text-4xl" : "text-xl",
            match.clock_running ? "text-cyan-accent" : "text-steel-300",
          )}
          aria-live="off"
        >
          {mmss(sec)}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <StatusPill match={match} />
        {match.status === "live" && !penalties && (
          <span className="chip border-cyan-accent/40 bg-cyan-accent/10 text-cyan-200">
            <Timer size={11} /> {minuteLabel(match, match.period, sec)}
          </span>
        )}
        {match.status === "live" && !match.clock_running && !penalties && (
          <span className="chip border-amber-400/50 text-amber-200">Clock paused</span>
        )}
        {match.added_minutes > 0 && match.status === "live" && (
          <span className="chip border-gold-accent/60 bg-gold-accent/15 text-amber-200">+{match.added_minutes} added</span>
        )}
      </div>
    </div>
  );
}

export function Countdown({ to, now }: { to: string; now: number }) {
  if (!now) return <span className="num">--:--:--</span>;
  const diff = Math.floor((new Date(to).getTime() - now) / 1000);
  if (diff <= 0) return <span className="text-amber-200">Kick-off due</span>;
  const d = Math.floor(diff / 86400);
  const h = Math.floor((diff % 86400) / 3600);
  const m = Math.floor((diff % 3600) / 60);
  const s = diff % 60;
  const cell = (v: number, l: string) => (
    <span className="flex flex-col items-center">
      <span className="num display text-3xl font-bold text-white sm:text-4xl">{String(v).padStart(2, "0")}</span>
      <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-steel-400">{l}</span>
    </span>
  );
  return (
    <span className="flex items-start gap-3 sm:gap-5">
      {d > 0 && cell(d, "days")}
      {cell(h, "hrs")}
      {cell(m, "min")}
      {cell(s, "sec")}
    </span>
  );
}

export function ScoreBox({ match, size = "md" }: { match: Match; size?: "sm" | "md" | "xl" }) {
  const played = match.status !== "scheduled" && match.status !== "postponed";
  const pens = match.home_pens != null && match.away_pens != null && (match.period === 5 || match.status === "finished");
  const cls = size === "xl" ? "text-6xl sm:text-7xl" : size === "md" ? "text-3xl" : "text-lg";
  return (
    <div className="flex flex-col items-center">
      <div className={cn("num display flex items-center gap-2 font-extrabold leading-none text-white", cls)}>
        {played ? (
          <>
            <span>{match.home_score}</span>
            <span className="text-steel-500">–</span>
            <span>{match.away_score}</span>
          </>
        ) : (
          <span className="text-steel-400" style={{ fontSize: "0.6em" }}>
            VS
          </span>
        )}
      </div>
      {pens && (
        <div className="num mt-1 text-xs font-semibold text-amber-200">
          ({match.home_pens} – {match.away_pens} pens)
        </div>
      )}
    </div>
  );
}

const EVENT_META: Record<string, { label: string; icon: React.ReactNode; tone: string }> = {
  GOAL: { label: "Goal", icon: <Goal size={14} />, tone: "text-green-300" },
  PENALTY_GOAL: { label: "Penalty goal", icon: <Goal size={14} />, tone: "text-green-300" },
  OWN_GOAL: { label: "Own goal", icon: <Goal size={14} />, tone: "text-rose-300" },
  YELLOW: { label: "Yellow card", icon: <Square size={13} fill="#facc15" stroke="#facc15" />, tone: "text-yellow-300" },
  RED: { label: "Red card", icon: <Square size={13} fill="#ef4444" stroke="#ef4444" />, tone: "text-rose-300" },
  SUB: { label: "Substitution", icon: <Repeat size={14} />, tone: "text-cyan-200" },
  KICKOFF: { label: "Kick-off", icon: <Whistle size={14} />, tone: "text-steel-300" },
  PERIOD_END: { label: "Whistle", icon: <Whistle size={14} />, tone: "text-steel-300" },
  PERIOD_START: { label: "Whistle", icon: <Whistle size={14} />, tone: "text-steel-300" },
  FULL_TIME: { label: "Full-time", icon: <Flag size={14} />, tone: "text-white" },
  PENALTIES: { label: "Penalties", icon: <Goal size={14} />, tone: "text-amber-200" },
  NOTE: { label: "Update", icon: <MessageSquare size={14} />, tone: "text-steel-200" },
};

export function eventMeta(type: string) {
  return EVENT_META[type] ?? EVENT_META.NOTE;
}

/** One line describing an event (used in timelines and feeds). */
export function EventText({ e }: { e: MatchEvent }) {
  if (e.type === "SUB") {
    return (
      <span className="min-w-0">
        <span className="inline-flex items-center gap-0.5 text-green-300">
          <ArrowUpRight size={12} />
          {e.player_name}
        </span>{" "}
        <span className="inline-flex items-center gap-0.5 text-rose-300/90">
          <ArrowDownLeft size={12} />
          {e.related_player_name}
        </span>
      </span>
    );
  }
  if (e.type === "GOAL" || e.type === "PENALTY_GOAL" || e.type === "OWN_GOAL") {
    return (
      <span className="min-w-0">
        <span className="font-semibold text-white">{e.player_name ?? "Goal"}</span>
        {e.type === "PENALTY_GOAL" && <span className="text-steel-400"> (pen)</span>}
        {e.type === "OWN_GOAL" && <span className="text-rose-300"> (o.g.)</span>}
        {e.related_player_name && <span className="text-steel-400"> · assist {e.related_player_name}</span>}
        {e.note && <span className="text-steel-400"> · {e.note}</span>}
      </span>
    );
  }
  if (e.type === "YELLOW" || e.type === "RED") {
    return (
      <span className="min-w-0">
        <span className="font-semibold text-white">{e.player_name}</span>
        {e.note && <span className="text-steel-400"> · {e.note}</span>}
      </span>
    );
  }
  return <span className="min-w-0 text-steel-200">{e.note || eventMeta(e.type).label}</span>;
}

export function EventMinute({ match, e, className }: { match: Match; e: MatchEvent; className?: string }) {
  const label = eventMinuteLabel(match, e);
  if (!label) return null;
  return <span className={cn("num shrink-0 text-xs font-bold text-cyan-accent", className)}>{label}</span>;
}

export function kickoffDay(iso: string | null): string {
  if (!iso) return "Date to be confirmed";
  return new Date(iso).toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" });
}

export function kickoffTime(iso: string | null): string {
  if (!iso) return "TBC";
  return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}
