"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, animate, motion, useReducedMotion } from "framer-motion";
import { Crown, RotateCcw } from "lucide-react";
import confetti from "canvas-confetti";
import type { AuctionEvent } from "@/hooks/useLiveExtras";
import type { Player, Team } from "@/lib/types";
import { pts } from "@/lib/format";
import { playRecord, playSold, playUnsold } from "@/lib/sounds";
import { PlayerAvatar } from "@/components/ui/PlayerAvatar";
import { TeamBadge } from "@/components/ui/TeamBadge";

const DURATION = { sold: 5200, record: 7500, unsold: 3800 } as const;

function CountUp({ value, run }: { value: number; run: boolean }) {
  const [shown, setShown] = useState(run ? 0 : value);
  useEffect(() => {
    if (!run) return;
    const controls = animate(0, value, { duration: 1.1, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => setShown(Math.round(v)) });
    return () => controls.stop();
  }, [value, run]);
  return <>{pts(shown)}</>;
}

/** Fires confetti; returns a stop() that cancels pending bursts and clears the canvas. */
function burst(colors: string[], record: boolean): () => void {
  const base = { colors, disableForReducedMotion: true, zIndex: 90, ticks: 260 };
  confetti({ ...base, particleCount: 90, angle: 60, spread: 70, startVelocity: 55, origin: { x: 0, y: 0.75 } });
  confetti({ ...base, particleCount: 90, angle: 120, spread: 70, startVelocity: 55, origin: { x: 1, y: 0.75 } });
  const stop = () => {
    window.clearInterval(id);
    confetti.reset();
  };
  let id = 0;
  if (!record) return stop;
  const gold = ["#fbbf24", "#fde68a", "#f59e0b", "#ffffff", ...colors];
  let n = 0;
  id = window.setInterval(() => {
    confetti({
      ...base,
      colors: gold,
      particleCount: 60,
      spread: 360,
      startVelocity: 32,
      gravity: 0.9,
      scalar: 1.1,
      origin: { x: 0.15 + Math.random() * 0.7, y: 0.15 + Math.random() * 0.35 },
    });
    if (++n >= 6) window.clearInterval(id);
  }, 380);
  return stop;
}

/** Full-screen SOLD / UNSOLD / NEW RECORD moment with sound. */
export function Celebration({
  event,
  onDone,
  players,
  teamById,
}: {
  event: AuctionEvent | null;
  onDone: () => void;
  players: Player[];
  teamById: Map<string, Team>;
}) {
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!event) return;
    const team = event.teamId ? teamById.get(event.teamId) : undefined;
    if (event.kind === "record") playRecord();
    else if (event.kind === "sold") playSold();
    else playUnsold();
    const stopConfetti =
      event.kind !== "unsold" && !reduce
        ? burst(team?.confetti ?? ["#22d3ee", "#fbbf24", "#ffffff"], event.kind === "record")
        : () => confetti.reset();
    const t = window.setTimeout(onDone, DURATION[event.kind]);
    return () => {
      window.clearTimeout(t);
      stopConfetti();
    };
    // Run once per event.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event?.id]);

  const player = event?.playerId ? players.find((p) => p.id === event.playerId) : undefined;
  const team = event?.teamId ? teamById.get(event.teamId) : undefined;
  const sold = event?.kind === "sold" || event?.kind === "record";
  const record = event?.kind === "record";

  return (
    <AnimatePresence>
      {event && (
        <motion.div
          key={event.id}
          role="alertdialog"
          aria-live="assertive"
          aria-label={
            sold ? `${event.playerName} sold to ${team?.name ?? ""} for ${pts(event.price)}` : `${event.playerName} unsold`
          }
          className="fixed inset-0 z-[80] flex cursor-pointer items-center justify-center overflow-hidden bg-black/75 p-4 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.35 } }}
          onClick={onDone}
        >
          {/* light sweep / glow */}
          <motion.div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background: sold
                ? `radial-gradient(60% 50% at 50% 45%, ${record ? "rgba(251,191,36,0.35)" : `${team?.dark ? "rgba(226,232,240,0.18)" : (team?.fill ?? "#22d3ee") + "55"}`}, transparent 70%)`
                : "radial-gradient(60% 50% at 50% 45%, rgba(244,63,94,0.18), transparent 70%)",
            }}
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.6 }}
          />

          <div className="relative flex w-full max-w-3xl flex-col items-center text-center">
            {record && (
              <motion.div
                initial={reduce ? { opacity: 0 } : { y: -30, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.15 }}
                className="mb-3 inline-flex items-center gap-2 rounded-full border border-gold-accent/70 bg-gold-accent/15 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.2em] text-amber-200 sm:text-sm"
              >
                <Crown size={18} className="text-gold-accent" /> New record · Highest bid of the auction
              </motion.div>
            )}

            {/* Stamp */}
            <motion.div
              initial={reduce ? { opacity: 0 } : { scale: 2.6, rotate: -16, opacity: 0 }}
              animate={reduce ? { opacity: 1 } : sold ? { scale: 1, rotate: -6, opacity: 1 } : { scale: 1, rotate: -4, opacity: 1, x: [0, -10, 10, -6, 6, 0] }}
              transition={reduce ? { duration: 0.3 } : { type: "spring", stiffness: 420, damping: 18, x: { delay: 0.35, duration: 0.45 } }}
              className="display select-none rounded-2xl border-4 px-6 py-1 text-6xl font-extrabold uppercase leading-none tracking-wider sm:text-8xl lg:text-9xl"
              style={
                sold
                  ? {
                      color: record ? "#fbbf24" : "#4ade80",
                      borderColor: record ? "#fbbf24" : "#4ade80",
                      textShadow: `0 0 40px ${record ? "rgba(251,191,36,0.6)" : "rgba(74,222,128,0.5)"}`,
                    }
                  : { color: "#fda4af", borderColor: "#fb7185", textShadow: "0 0 30px rgba(244,63,94,0.45)" }
              }
            >
              {sold ? "Sold!" : "Unsold"}
            </motion.div>

            <motion.div
              initial={reduce ? { opacity: 0 } : { y: 30, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: reduce ? 0 : 0.35, duration: 0.45 }}
              className="mt-6 flex w-full flex-col items-center gap-5 sm:flex-row sm:justify-center sm:gap-8"
            >
              <div className={sold ? "" : "grayscale"}>
                <PlayerAvatar
                  name={event.playerName}
                  photoUrl={player?.photo_url}
                  size={200}
                  rounded="lg"
                  className="!h-[min(200px,42vw)] !w-[min(200px,42vw)] border-2 border-white/20 shadow-2xl"
                />
              </div>

              <div className="min-w-0 sm:text-left">
                <div className="display break-words text-3xl font-extrabold uppercase leading-tight text-white sm:text-5xl">
                  {event.playerName}
                </div>
                {player && (
                  <div className="mt-1 text-sm text-steel-300 sm:text-base">
                    {player.position} · {player.category}
                  </div>
                )}

                {sold && team ? (
                  <>
                    <div className="mt-3 flex items-center justify-center gap-3 sm:justify-start">
                      <span className="text-steel-300">to</span>
                      <TeamBadge team={team} size={56} />
                      <span className="display text-2xl font-bold uppercase sm:text-3xl" style={{ color: team.color }}>
                        {team.name}
                      </span>
                    </div>
                    <div
                      className="display num mt-3 text-5xl font-extrabold sm:text-7xl"
                      style={{ color: record ? "#fbbf24" : "#ffffff" }}
                    >
                      <CountUp value={event.price ?? 0} run={!reduce} />
                    </div>
                    {record && event.previousRecord > 0 && (
                      <div className="num mt-1 text-sm text-amber-200/90">
                        Previous highest: {pts(event.previousRecord)}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="mt-3 inline-flex items-center gap-2 text-steel-300">
                    <RotateCcw size={16} /> Returns in the next unsold re-draw round
                  </div>
                )}
              </div>
            </motion.div>

            <div className="mt-8 text-xs text-steel-400">Tap anywhere to close</div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
