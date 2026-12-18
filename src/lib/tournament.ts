/**
 * Match Centre add-on: shared types and pure helpers (clock, standings, tiers, fixtures).
 * Safe to import from both client components and server route handlers.
 */
import type { Player, Team } from "./types";

export type MatchStatus = "scheduled" | "live" | "break" | "finished" | "postponed";

export interface Match {
  id: string;
  match_no: number;
  stage: string;
  round_label: string;
  home_team_id: string | null;
  away_team_id: string | null;
  home_label: string;
  away_label: string;
  kickoff_at: string | null;
  venue: string;
  status: MatchStatus;
  period: number;
  half_minutes: number;
  et_minutes: number;
  clock_running: boolean;
  clock_started_at: string | null;
  clock_base_sec: number;
  added_minutes: number;
  home_score: number;
  away_score: number;
  home_pens: number | null;
  away_pens: number | null;
  players_on_field: number;
  max_subs: number | null;
  home_lineup: string[];
  away_lineup: string[];
  notes: string;
  created_at: string;
  updated_at: string;
}

export type MatchEventType =
  | "GOAL"
  | "PENALTY_GOAL"
  | "OWN_GOAL"
  | "YELLOW"
  | "RED"
  | "SUB"
  | "KICKOFF"
  | "PERIOD_END"
  | "PERIOD_START"
  | "FULL_TIME"
  | "NOTE"
  | "PENALTIES";

export interface MatchEvent {
  id: number;
  match_id: string;
  type: MatchEventType;
  team_id: string | null;
  period: number;
  minute: number | null;
  second: number | null;
  player_id: string | null;
  player_name: string | null;
  related_player_id: string | null;
  related_player_name: string | null;
  note: string;
  created_at: string;
}

export const GOAL_TYPES: MatchEventType[] = ["GOAL", "PENALTY_GOAL", "OWN_GOAL"];
export const STAGES = ["Group", "Semi-final", "3rd Place", "Final", "Friendly"] as const;

// ───────────────────────────── Clock ─────────────────────────────

/** Seconds at which each period starts / regulation ends. */
export function periodBounds(m: Pick<Match, "half_minutes" | "et_minutes">, period: number) {
  const H = m.half_minutes * 60;
  const E = m.et_minutes * 60;
  switch (period) {
    case 1:
      return { start: 0, end: H };
    case 2:
      return { start: H, end: 2 * H };
    case 3:
      return { start: 2 * H, end: 2 * H + E };
    case 4:
      return { start: 2 * H + E, end: 2 * H + 2 * E };
    default:
      return { start: 0, end: 2 * H };
  }
}

/** Elapsed match seconds right now. `skewMs` = serverNow − clientNow, if known. */
export function elapsedSec(
  m: Pick<Match, "clock_running" | "clock_started_at" | "clock_base_sec">,
  now = Date.now(),
): number {
  if (!m.clock_running || !m.clock_started_at) return m.clock_base_sec;
  const run = Math.max(0, Math.floor((now - new Date(m.clock_started_at).getTime()) / 1000));
  return m.clock_base_sec + run;
}

export function mmss(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
}

/** Football-style minute, e.g. 14' or 20+2'. */
export function minuteLabel(m: Pick<Match, "half_minutes" | "et_minutes">, period: number, sec: number): string {
  if (period < 1 || period > 4) return `${Math.floor(sec / 60) + 1}'`;
  const { end } = periodBounds(m, period);
  if (sec >= end) return `${end / 60}+${Math.floor((sec - end) / 60) + 1}'`;
  return `${Math.floor(sec / 60) + 1}'`;
}

export function eventMinuteLabel(m: Pick<Match, "half_minutes" | "et_minutes">, e: MatchEvent): string {
  if (e.second == null) return e.minute != null ? `${e.minute}'` : "";
  return minuteLabel(m, e.period, e.second);
}

export function periodName(period: number, short = false): string {
  switch (period) {
    case 1:
      return short ? "1H" : "1st Half";
    case 2:
      return short ? "2H" : "2nd Half";
    case 3:
      return short ? "ET1" : "Extra Time · 1st";
    case 4:
      return short ? "ET2" : "Extra Time · 2nd";
    case 5:
      return short ? "PENS" : "Penalties";
    default:
      return short ? "—" : "Not started";
  }
}

/** Human label for the match state ("Half-time", "Full-time", "LIVE · 2nd Half"…). */
export function statusLabel(m: Match): string {
  switch (m.status) {
    case "scheduled":
      return "Scheduled";
    case "postponed":
      return "Postponed";
    case "finished":
      return m.home_pens != null && m.away_pens != null ? "Full-time · Pens" : m.period >= 3 ? "Full-time · AET" : "Full-time";
    case "break":
      if (m.period === 1) return "Half-time";
      if (m.period === 2) return "End of normal time";
      if (m.period === 3) return "Extra-time break";
      if (m.period === 4) return "End of extra time";
      return "Break";
    case "live":
      return m.period === 5 ? "Penalty shoot-out" : periodName(m.period);
  }
}

export const isActive = (m: Match) => m.status === "live" || m.status === "break";

// ───────────────────────────── Teams / tiers ─────────────────────────────

export const TIER_ORDER = ["S", "A", "B", "C"];

export const TIER_STYLE: Record<string, { label: string; cls: string; dot: string }> = {
  S: { label: "S Tier", cls: "border-gold-accent/70 bg-gold-accent/15 text-amber-200", dot: "#fbbf24" },
  A: { label: "A Tier", cls: "border-cyan-accent/60 bg-cyan-accent/12 text-cyan-200", dot: "#22d3ee" },
  B: { label: "B Tier", cls: "border-violet-400/60 bg-violet-400/12 text-violet-200", dot: "#a78bfa" },
  C: { label: "C Tier", cls: "border-steel-400/60 bg-steel-500/20 text-steel-200", dot: "#9fb0cc" },
};

export function tierRank(cat: string): number {
  const i = TIER_ORDER.indexOf((cat || "").trim().toUpperCase());
  return i === -1 ? TIER_ORDER.length : i;
}

export function sortSquad(a: Player, b: Player): number {
  return tierRank(a.category) - tierRank(b.category) || (b.sold_price ?? 0) - (a.sold_price ?? 0) || a.name.localeCompare(b.name);
}

export function squadOf(players: Player[], teamId: string | null | undefined): Player[] {
  if (!teamId) return [];
  return players.filter((p) => p.status === "sold" && p.team_id === teamId).sort(sortSquad);
}

export function isGoalkeeper(p: Pick<Player, "position">): boolean {
  return /(^|\/)\s*GK\s*($|\/)/i.test(p.position);
}

export function sideName(m: Match, side: "home" | "away", teamById: Map<string, Team>): string {
  const id = side === "home" ? m.home_team_id : m.away_team_id;
  const label = side === "home" ? m.home_label : m.away_label;
  return (id && teamById.get(id)?.name) || label || "TBD";
}

// ───────────────────────────── Standings ─────────────────────────────

export interface StandingRow {
  team: Team;
  p: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  gd: number;
  pts: number;
  form: ("W" | "D" | "L")[];
  live: boolean;
}

/** Group table from finished Group-stage matches. Ties: points, goal difference, goals for, name. */
export function computeStandings(teams: Team[], matches: Match[]): StandingRow[] {
  const rows = new Map<string, StandingRow>(
    teams.map((t) => [t.id, { team: t, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0, form: [], live: false }]),
  );
  const ordered = matches
    .filter((m) => m.stage === "Group")
    .sort((a, b) => (a.kickoff_at ?? "").localeCompare(b.kickoff_at ?? "") || a.match_no - b.match_no);
  for (const m of ordered) {
    if (!m.home_team_id || !m.away_team_id) continue;
    const h = rows.get(m.home_team_id);
    const a = rows.get(m.away_team_id);
    if (!h || !a) continue;
    if (isActive(m)) {
      h.live = true;
      a.live = true;
    }
    if (m.status !== "finished") continue;
    h.p++;
    a.p++;
    h.gf += m.home_score;
    h.ga += m.away_score;
    a.gf += m.away_score;
    a.ga += m.home_score;
    const record = (r: StandingRow, res: "W" | "D" | "L") => {
      if (res === "W") {
        r.w++;
        r.pts += 3;
      } else if (res === "D") {
        r.d++;
        r.pts += 1;
      } else {
        r.l++;
      }
      r.form.push(res);
    };
    const diff = m.home_score - m.away_score;
    record(h, diff > 0 ? "W" : diff < 0 ? "L" : "D");
    record(a, diff < 0 ? "W" : diff > 0 ? "L" : "D");
  }
  return [...rows.values()]
    .map((r) => ({ ...r, gd: r.gf - r.ga, form: r.form.slice(-5) }))
    .sort((x, y) => y.pts - x.pts || y.gd - x.gd || y.gf - x.gf || x.team.name.localeCompare(y.team.name));
}

// ───────────────────────────── Fixture generator ─────────────────────────────

/** Single round robin (circle method). Returns [home, away] pairs grouped by round. */
export function roundRobin(ids: string[]): [string, string][][] {
  const list: (string | null)[] = [...ids];
  if (list.length % 2) list.push(null);
  const n = list.length;
  const rounds: [string, string][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const pairs: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      if (a && b) pairs.push(r % 2 === 0 ? [a, b] : [b, a]);
    }
    rounds.push(pairs);
    list.splice(1, 0, list.pop() as string | null);
  }
  return rounds;
}

/**
 * Orders matches so no team plays two in a row where possible (gives every team rest),
 * keeping matchday order as a tie-breaker. Small inputs only (backtracking).
 */
export function restFriendlyOrder(rounds: [string, string][][]): { pair: [string, string]; round: number }[] {
  const all = rounds.flatMap((pairs, r) => pairs.map((pair) => ({ pair, round: r + 1 })));
  const used = new Array(all.length).fill(false);
  const out: typeof all = [];
  const clash = (x: [string, string], y: [string, string]) => x.some((t) => y.includes(t));
  const go = (): boolean => {
    if (out.length === all.length) return true;
    for (let i = 0; i < all.length; i++) {
      if (used[i]) continue;
      const prev = out[out.length - 1];
      if (prev && clash(prev.pair, all[i].pair)) continue;
      used[i] = true;
      out.push(all[i]);
      if (go()) return true;
      out.pop();
      used[i] = false;
    }
    return false;
  };
  return all.length <= 30 && go() ? out : all;
}
