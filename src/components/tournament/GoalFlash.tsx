"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { TeamBadge } from "@/components/ui/TeamBadge";
import { playRecord } from "@/lib/sounds";
import type { Team } from "@/lib/types";
import { eventMinuteLabel, type Match, type MatchEvent } from "@/lib/tournament";

const GOALS = new Set(["GOAL", "PENALTY_GOAL", "OWN_GOAL"]);
const MAX_AGE_MS = 3 * 60 * 1000;

/** Full-width "GOAL!" moment when a new goal arrives after the page loaded (never replays old ones). */
export function GoalFlash({
  events,
  matches,
  teamById,
  ready,
}: {
  events: MatchEvent[];
  matches: Match[];
  teamById: Map<string, Team>;
  ready: boolean;
}) {
  const [goal, setGoal] = useState<MatchEvent | null>(null);
  const lastSeen = useRef<number | null>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!ready) return;
    const maxId = events.reduce((m, e) => Math.max(m, e.id), 0);
    if (lastSeen.current === null) {
      lastSeen.current = maxId;
      return;
    }
    const fresh = events.filter((e) => e.id > (lastSeen.current ?? 0) && GOALS.has(e.type));
    lastSeen.current = Math.max(lastSeen.current, maxId);
    const latest = fresh[fresh.length - 1];
    if (!latest || Date.now() - new Date(latest.created_at).getTime() > MAX_AGE_MS) return;
    setGoal(latest);
    playRecord();
  }, [events, ready]);

  useEffect(() => {
    if (!goal) return;
    const t = window.setTimeout(() => setGoal(null), 5200);
    return () => window.clearTimeout(t);
  }, [goal]);

  const match = goal ? matches.find((m) => m.id === goal.match_id) : undefined;
  const team = goal?.team_id ? teamById.get(goal.team_id) : undefined;
  const home = match?.home_team_id ? teamById.get(match.home_team_id) : undefined;
  const away = match?.away_team_id ? teamById.get(match.away_team_id) : undefined;

  return (
    <AnimatePresence>
      {goal && match && (
        <motion.div
          className="fixed inset-x-0 top-16 z-50 flex justify-center px-3"
          initial={{ opacity: 0, y: reduce ? 0 : -30, scale: reduce ? 1 : 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: reduce ? 0 : -20 }}
          onClick={() => setGoal(null)}
          role="status"
        >
          <div
            className="panel flex w-full max-w-xl items-center gap-4 overflow-hidden border-live/60 p-4 sm:p-5"
            style={{ boxShadow: `0 0 0 1px ${team?.fill ?? "#22c55e"}66, 0 20px 60px -10px ${team?.fill ?? "#22c55e"}55` }}
          >
            {team && <TeamBadge team={team} size={64} />}
            <div className="min-w-0 flex-1">
              <div className="display text-4xl font-extrabold uppercase italic leading-none tracking-wide text-green-300 sm:text-5xl">Goal!</div>
              <div className="mt-1 truncate text-base font-semibold text-white">
                {goal.player_name ?? team?.name}
                {goal.type === "OWN_GOAL" && <span className="text-rose-300"> (o.g.)</span>}
                {goal.type === "PENALTY_GOAL" && <span className="text-steel-300"> (pen)</span>}
                <span className="ml-2 text-sm text-cyan-accent">{eventMinuteLabel(match, goal)}</span>
              </div>
              <div className="num mt-1 flex items-center gap-2 text-sm text-steel-300">
                {home && <TeamBadge team={home} size={16} />}
                <span>{home?.short_code}</span>
                <span className="display text-xl font-bold text-white">
                  {match.home_score} – {match.away_score}
                </span>
                <span>{away?.short_code}</span>
                {away && <TeamBadge team={away} size={16} />}
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
