"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Anchor, Gavel, Trophy } from "lucide-react";
import type { Player } from "@/lib/types";
import { cn, pts } from "@/lib/format";
import { PlayerAvatar } from "@/components/ui/PlayerAvatar";
import { RoundBadge } from "@/components/ui/Chips";
import { Banner } from "./Brand";

interface Props {
  player: Player | null;
  currentBid: number | null;
  round: number;
  poolCount: number;
  unsoldCount: number;
  nextIsRedraw: boolean;
  allResolved: boolean;
  hasPlayers: boolean;
  big?: boolean;
  className?: string;
}

function Field({ label, value, big }: { label: string; value: string; big?: boolean }) {
  return (
    <div className="rounded-lg border border-steel-600/40 bg-navy-950/60 px-3 py-2">
      <div className={cn("uppercase tracking-[0.14em] text-steel-400", big ? "text-[11px] lg:text-xs" : "text-[11px]")}>{label}</div>
      <div className={cn("display truncate font-bold text-white", big ? "text-xl lg:text-3xl" : "text-lg")}>{value || "—"}</div>
    </div>
  );
}

export function StageCard({
  player,
  currentBid,
  round,
  poolCount,
  unsoldCount,
  nextIsRedraw,
  allResolved,
  hasPlayers,
  big,
  className,
}: Props) {
  return (
    <section className={cn("panel sweep relative flex flex-col overflow-hidden", big ? "flex flex-col justify-center p-4 sm:p-6 lg:p-8" : "p-4 sm:p-6", className)}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Gavel className="text-gold-accent" size={big ? 26 : 18} />
          <h2 className={cn("display font-bold uppercase tracking-[0.18em] text-gold-accent", big ? "text-2xl" : "text-sm")}>
            Now Auctioning
          </h2>
        </div>
        <RoundBadge round={round} className={big ? "text-sm" : undefined} />
      </div>

      <div className="flex flex-1 flex-col justify-center">
      <AnimatePresence mode="wait">
        {player ? (
          <motion.div
            key={player.id}
            initial={{ opacity: 0, rotateX: -35, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, rotateX: 0, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 140, damping: 18 }}
            style={{ transformPerspective: 900 }}
            className={cn("grid items-center gap-5", big ? "grid-cols-1 md:grid-cols-[auto_1fr] lg:gap-10" : "sm:grid-cols-[auto_1fr]")}
          >
            <motion.div
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.15, type: "spring", stiffness: 160, damping: 16 }}
              className="relative mx-auto"
            >
              <div className="absolute -inset-2 rounded-2xl bg-gradient-to-b from-cyan-accent/40 to-gold-accent/30 blur-md" />
              <PlayerAvatar
                name={player.name}
                photoUrl={player.photo_url}
                size={big ? 340 : 168}
                rounded="lg"
                className={cn(
                  "relative border border-cyan-accent/50",
                  big ? "!h-[min(340px,60vw,38vh)] !w-[min(340px,60vw,38vh)]" : "!h-[min(168px,45vw)] !w-[min(168px,45vw)]",
                )}
              />
            </motion.div>

            <div className="min-w-0">
              <motion.h3
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.25 }}
                className={cn(
                  "display break-words font-extrabold uppercase leading-[0.95] text-white",
                  big ? "text-4xl sm:text-5xl lg:text-7xl" : "text-3xl sm:text-5xl",
                )}
              >
                {player.name}
              </motion.h3>
              <div className={cn("mt-2 flex flex-wrap gap-2", big && "mt-4")}>
                <span className={cn("chip border-cyan-accent/50 text-cyan-200", big && "text-sm")}>{player.category || "—"}</span>
                <span className={cn("chip", big && "text-sm")}>{player.position || "—"}</span>
              </div>

              <div className={cn("mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4", big && "lg:mt-6 lg:gap-4")}>
                <Field label="Position" value={player.position} big={big} />
                <Field label="Foot" value={player.preferred_foot} big={big} />
                <Field label="Age" value={player.age ? String(player.age) : ""} big={big} />
                <Field label="Category" value={player.category} big={big} />
              </div>

              <div className={cn("mt-4 grid grid-cols-2 gap-2 sm:gap-3", big && "lg:mt-6 lg:gap-5")}>
                <div className="rounded-xl border border-steel-500/50 bg-navy-950/70 px-4 py-3">
                  <div className={cn("uppercase tracking-[0.14em] text-steel-400", big ? "text-sm" : "text-[11px]")}>
                    Base Price
                  </div>
                  <div className={cn("display num font-bold text-white", big ? "text-3xl lg:text-5xl" : "text-2xl sm:text-3xl")}>
                    {pts(player.base_price)}
                  </div>
                </div>
                <div className="rounded-xl border border-gold-accent/60 bg-gold-accent/10 px-4 py-3">
                  <div className={cn("uppercase tracking-[0.14em] text-amber-200/80", big ? "text-sm" : "text-[11px]")}>
                    Current Bid
                  </div>
                  <motion.div
                    key={currentBid ?? 0}
                    initial={{ scale: 1.15, color: "#fff7d6" }}
                    animate={{ scale: 1, color: "#fbbf24" }}
                    className={cn("display num origin-left font-extrabold", big ? "text-4xl lg:text-6xl" : "text-2xl sm:text-3xl")}
                  >
                    {pts(currentBid ?? player.base_price)}
                  </motion.div>
                </div>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="idle"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={cn("flex flex-col items-center justify-center text-center", big ? "py-24" : "py-10")}
          >
            {allResolved ? (
              <>
                <Trophy className="mb-3 text-gold-accent" size={big ? 72 : 44} />
                <p className={cn("display font-bold uppercase tracking-wider text-white", big ? "text-5xl" : "text-2xl")}>
                  Auction Complete
                </p>
                <p className="mt-2 text-steel-300">Every player has been resolved.</p>
              </>
            ) : (
              <>
                {big ? (
                  <Banner className="mb-5 !h-[min(36vh,40vw)] !w-auto max-w-full object-contain" />
                ) : (
                  <Anchor className="mb-3 text-cyan-accent/70" size={44} />
                )}
                <p className={cn("display font-bold uppercase tracking-wider text-white", big ? "text-5xl" : "text-2xl")}>
                  {hasPlayers ? "Waiting for next draw…" : "Player pool not loaded yet"}
                </p>
                {hasPlayers && (
                  <p className={cn("mt-2 text-steel-300", big && "text-2xl")}>
                    {nextIsRedraw ? (
                      <>
                        Round {round} pool is empty — next draw starts{" "}
                        <span className="font-semibold text-gold-accent">Round {round + 1} · Unsold Re-Draw</span> (
                        <span className="num">{unsoldCount}</span> players)
                      </>
                    ) : (
                      <>
                        <span className="num font-semibold text-cyan-accent">{poolCount}</span> player
                        {poolCount === 1 ? "" : "s"} remaining in the draw pool
                      </>
                    )}
                  </p>
                )}
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      </div>
    </section>
  );
}
