import type { AuctionState, Player, Team } from "./types";

/** Squad rules. Defaults match supabase/schema.sql; live values come from auction_state. */
export interface SquadRules {
  minSquad: number;
  maxSquad: number;
  minBid: number;
}

export const DEFAULT_RULES: SquadRules = { minSquad: 12, maxSquad: 14, minBid: 500 };

export function rulesFrom(state: AuctionState | null | undefined): SquadRules {
  return {
    minSquad: state?.min_squad ?? DEFAULT_RULES.minSquad,
    maxSquad: state?.max_squad ?? DEFAULT_RULES.maxSquad,
    minBid: state?.min_bid ?? DEFAULT_RULES.minBid,
  };
}

export interface TeamLimit {
  squad: number;
  /** Players still required to reach the minimum squad. */
  needed: number;
  /** Purse that must be kept back for compulsory slots after the next purchase. */
  reserved: number;
  /** Highest legal bid right now (0 = cannot buy). */
  maxBid: number;
  full: boolean;
  canBid: boolean;
}

/**
 * Max bid = remaining purse − minBid × (compulsory slots still to fill AFTER this purchase).
 * A full squad (maxSquad players) cannot bid. Mirrors public.team_max_bid() in the database.
 */
export function teamLimit(remaining: number, squad: number, rules: SquadRules): TeamLimit {
  const full = squad >= rules.maxSquad;
  const needed = Math.max(0, rules.minSquad - squad);
  const reserved = rules.minBid * Math.max(0, rules.minSquad - (squad + 1));
  const maxBid = full ? 0 : Math.max(0, remaining - reserved);
  return { squad, needed, reserved, maxBid, full, canBid: !full && maxBid >= rules.minBid };
}

export function teamLimits(teams: Team[], players: Player[], rules: SquadRules): Map<string, TeamLimit> {
  const counts = new Map<string, number>();
  for (const p of players) if (p.status === "sold" && p.team_id) counts.set(p.team_id, (counts.get(p.team_id) ?? 0) + 1);
  return new Map(teams.map((t) => [t.id, teamLimit(t.budget_remaining, counts.get(t.id) ?? 0, rules)]));
}
