"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { getBrowserSupabase } from "@/lib/supabase-browser";
import type { ActivityLog, AuctionState, Player, Team } from "@/lib/types";
import { byName } from "@/lib/format";
import { rulesFrom, teamLimits } from "@/lib/rules";
import { brandTeam } from "@/lib/brand";

export type ConnectionStatus = "connecting" | "live" | "reconnecting" | "offline" | "unconfigured";

export interface AuctionData {
  teams: Team[];
  players: Player[];
  state: AuctionState | null;
  logs: ActivityLog[];
  status: ConnectionStatus;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

const LOG_LIMIT = 120;

function upsert<T extends { id: string | number }>(list: T[], row: T): T[] {
  const i = list.findIndex((x) => x.id === row.id);
  if (i === -1) return [...list, row];
  const next = list.slice();
  next[i] = row;
  return next;
}

function remove<T extends { id: string | number }>(list: T[], id: unknown): T[] {
  return list.filter((x) => x.id !== id);
}

function applyChange<T extends { id: string | number }>(
  list: T[],
  payload: RealtimePostgresChangesPayload<Record<string, unknown>>,
): T[] {
  if (payload.eventType === "DELETE") return remove(list, (payload.old as { id?: unknown }).id);
  return upsert(list, payload.new as unknown as T);
}

/**
 * Loads teams / players / auction state / activity using the public (anon, read-only) key
 * and keeps them in sync via Supabase Realtime Postgres Changes.
 *
 * Players are always kept sorted alphabetically: the client never receives any draw order,
 * because no draw order exists until the server picks a player at random.
 */
export function useAuctionData(): AuctionData {
  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [state, setState] = useState<AuctionState | null>(null);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const wasLive = useRef(false);

  const refresh = useCallback(async () => {
    const sb = getBrowserSupabase();
    if (!sb) return;
    const [t, p, s, l] = await Promise.all([
      sb.from("teams").select("*").order("sort_order"),
      sb.from("players").select("*").order("name"),
      sb.from("auction_state").select("*").eq("id", 1).maybeSingle(),
      sb.from("activity_logs").select("*").order("id", { ascending: false }).limit(LOG_LIMIT),
    ]);
    const firstError = t.error ?? p.error ?? s.error ?? l.error;
    if (firstError) {
      setError(firstError.message);
    } else {
      setError(null);
      setTeams(((t.data ?? []) as Team[]).map(brandTeam));
      setPlayers((p.data ?? []) as Player[]);
      setState((s.data ?? null) as AuctionState | null);
      setLogs((l.data ?? []) as ActivityLog[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const sb = getBrowserSupabase();
    if (!sb) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time config check
      setStatus("unconfigured");
      setLoading(false);
      return;
    }

    void refresh();

    const channel = sb
      .channel("auction-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "teams" }, (payload) =>
        setTeams((prev) =>
          applyChange<Team>(prev, payload)
            .map(brandTeam)
            .sort((a, b) => a.sort_order - b.sort_order),
        ),
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "players" }, (payload) =>
        setPlayers((prev) => applyChange<Player>(prev, payload).sort(byName)),
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "auction_state" }, (payload) => {
        if (payload.eventType !== "DELETE") setState(payload.new as unknown as AuctionState);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "activity_logs" }, (payload) =>
        setLogs((prev) =>
          applyChange<ActivityLog>(prev, payload)
            .sort((a, b) => b.id - a.id)
            .slice(0, LOG_LIMIT),
        ),
      )
      .subscribe((s) => {
        if (s === "SUBSCRIBED") {
          // After a reconnect, re-fetch to pick up anything missed while offline.
          if (wasLive.current) void refresh();
          wasLive.current = true;
          setStatus("live");
        } else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT") {
          setStatus("reconnecting");
        } else if (s === "CLOSED") {
          setStatus("offline");
        }
      });

    // Phones suspend sockets in the background — resync when the tab becomes visible again.
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const onOnline = () => void refresh();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    // Admin actions refetch immediately so the auctioneer never waits on the realtime echo.
    window.addEventListener("inx-admin-mutated", onOnline);

    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("inx-admin-mutated", onOnline);
      void sb.removeChannel(channel);
    };
  }, [refresh]);

  return { teams, players, state, logs, status, loading, error, refresh };
}

/** Derived numbers shared by the dashboard, stage view and admin panel. */
export function useAuctionStats(data: Pick<AuctionData, "teams" | "players" | "state">) {
  const { teams, players, state } = data;
  return useMemo(() => {
    const teamById = new Map(teams.map((t) => [t.id, t]));
    const current = state?.current_player_id ? players.find((p) => p.id === state.current_player_id) ?? null : null;
    const sold = players.filter((p) => p.status === "sold");
    const unsold = players.filter((p) => p.status === "unsold");
    const available = players.filter((p) => p.status === "available");
    const totalSpent = teams.reduce((s, t) => s + t.budget_spent, 0);

    let topSold: Player[] = [];
    for (const p of sold) {
      const price = p.sold_price ?? 0;
      const best = topSold[0]?.sold_price ?? -1;
      if (price > best) topSold = [p];
      else if (price === best) topSold.push(p);
    }

    const maxRemaining = teams.length ? Math.max(...teams.map((t) => t.budget_remaining)) : 0;
    const maxSpent = teams.length ? Math.max(...teams.map((t) => t.budget_spent)) : 0;

    // Players that a draw can still produce: the available pool, plus unsold players
    // (they return in the next re-draw round once the available pool is empty).
    const allResolved = players.length > 0 && available.length === 0 && unsold.length === 0 && !current;

    const rules = rulesFrom(state);
    const limits = teamLimits(teams, players, rules);

    return {
      rules,
      limits,
      teamById,
      current,
      sold,
      unsold,
      available,
      totalSpent,
      topSold: topSold.sort(byName),
      maxRemaining,
      maxRemainingTeams: teams.filter((t) => t.budget_remaining === maxRemaining),
      maxSpent,
      maxSpentTeams: maxSpent > 0 ? teams.filter((t) => t.budget_spent === maxSpent) : [],
      round: state?.current_round ?? 1,
      allResolved,
      nextIsRedraw: available.length === 0 && unsold.length > 0 && !current,
    };
  }, [teams, players, state]);
}

export type AuctionStats = ReturnType<typeof useAuctionStats>;
