"use client";

import { useEffect, useRef, useState } from "react";
import { getBrowserSupabase } from "@/lib/supabase-browser";
import type { ActivityLog, Player } from "@/lib/types";

/**
 * Live viewer count via Supabase Realtime Presence. Every open page (public, stage or admin)
 * counts once. Uses the same socket as the data sync, so it adds no extra connection.
 * Returns null until the presence channel has synced.
 */
export function useViewerCount(): number | null {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    const sb = getBrowserSupabase();
    if (!sb) return;
    const key = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Math.random());
    const channel = sb.channel("viewers", { config: { presence: { key, enabled: true } } });
    channel
      .on("presence", { event: "sync" }, () => setCount(Object.keys(channel.presenceState()).length))
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void channel.track({ joined_at: new Date().toISOString() });
      });
    return () => {
      void channel.untrack();
      void sb.removeChannel(channel);
    };
  }, []);

  return count;
}

export type AuctionEventKind = "sold" | "unsold" | "record";

export interface AuctionEvent {
  id: number;
  kind: AuctionEventKind;
  playerId: string | null;
  playerName: string;
  teamId: string | null;
  price: number | null;
  previousRecord: number;
}

/** How old a result may be and still be celebrated (covers clock skew and slow phones). */
const MAX_AGE_MS = 5 * 60 * 1000;

/**
 * Emits an event when a NEW sold/unsold result arrives after the page has loaded.
 * A sale above the previous highest sale (with at least one earlier sale) is a "record".
 */
export function useAuctionEvents(logs: ActivityLog[], players: Player[], ready: boolean) {
  const [event, setEvent] = useState<AuctionEvent | null>(null);
  const lastSeen = useRef<number | null>(null);
  const playersRef = useRef(players);

  useEffect(() => {
    playersRef.current = players;
  }, [players]);

  useEffect(() => {
    if (!ready) return;
    const maxId = logs.reduce((m, l) => Math.max(m, l.id), 0);
    if (lastSeen.current === null) {
      lastSeen.current = maxId; // baseline: never replay what was there on page load
      return;
    }
    const fresh = logs.filter(
      (l) => l.id > (lastSeen.current ?? 0) && (l.type === "SOLD" || l.type === "UNSOLD") && !l.undone,
    );
    lastSeen.current = Math.max(lastSeen.current, maxId);
    if (fresh.length === 0) return;

    const latest = fresh.reduce((a, b) => (b.id > a.id ? b : a));
    if (Date.now() - new Date(latest.created_at).getTime() > MAX_AGE_MS) return;

    const previousRecord = playersRef.current
      .filter((p) => p.status === "sold" && p.id !== latest.player_id)
      .reduce((m, p) => Math.max(m, p.sold_price ?? 0), 0);
    const price = latest.price;
    const kind: AuctionEventKind =
      latest.type === "UNSOLD" ? "unsold" : previousRecord > 0 && (price ?? 0) > previousRecord ? "record" : "sold";

    setEvent({
      id: latest.id,
      kind,
      playerId: latest.player_id,
      playerName: latest.player_name ?? "Player",
      teamId: latest.team_id,
      price,
      previousRecord,
    });
  }, [logs, ready]);

  return { event, dismiss: () => setEvent(null) };
}
