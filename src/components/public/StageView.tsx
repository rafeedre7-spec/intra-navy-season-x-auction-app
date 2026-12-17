"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Maximize, Minimize } from "lucide-react";
import { useAuctionData, useAuctionStats } from "@/hooks/useAuctionData";
import { LiveIndicator } from "@/components/ui/LiveIndicator";
import { TeamBadge } from "@/components/ui/TeamBadge";
import { cn, pts } from "@/lib/format";
import { accentBorder, fillStyle } from "@/lib/brand";
import { Logo } from "./Header";
import { StageCard } from "./StageCard";
import { PoweredBy } from "./Brand";
import { Celebration } from "./Celebration";
import { useAuctionEvents, useViewerCount } from "@/hooks/useLiveExtras";
import { ViewerCount } from "@/components/ui/ViewerCount";
import { SoundToggle } from "@/components/ui/SoundToggle";
import { KpiCards } from "./KpiCards";
import { SetupNotice } from "./SetupNotice";

/** Clean 16:9 projector layout: current player, live teams bar, top stats. */
export function StageView() {
  const data = useAuctionData();
  const stats = useAuctionStats(data);
  const { teams, players, state, status, logs, loading } = data;
  const viewers = useViewerCount();
  const { event, dismiss } = useAuctionEvents(logs, players, !loading);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.();
  };

  const squadCount = (teamId: string) => players.filter((p) => p.status === "sold" && p.team_id === teamId).length;

  return (
    <div className="flex min-h-screen flex-col gap-4 p-3 sm:p-4 lg:h-screen lg:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-6">
          <Logo />
          <div className="hidden xl:block">
            <PoweredBy size={32} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <LiveIndicator status={status} />
          <ViewerCount count={viewers} />
          <SoundToggle />
          <button className="btn btn-ghost px-2" onClick={toggleFullscreen} title="Toggle fullscreen">
            {fullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
          </button>
          {!fullscreen && (
            <Link href="/" className="btn btn-ghost px-2" title="Back to dashboard">
              <ArrowLeft size={18} />
            </Link>
          )}
        </div>
      </div>

      {status === "unconfigured" && <SetupNotice />}

      <div className="flex min-h-0 flex-1 flex-col">
        <StageCard
          big
          className="flex-1"
          player={stats.current}
          currentBid={state?.current_bid ?? null}
          round={stats.round}
          poolCount={stats.available.length}
          unsoldCount={stats.unsold.length}
          nextIsRedraw={stats.nextIsRedraw}
          allResolved={stats.allResolved}
          hasPlayers={players.length > 0}
        />
      </div>

      <KpiCards stats={stats} totalPlayers={players.length} big />

      {/* Live teams bar */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {teams.map((t) => {
          const pct = t.purse > 0 ? (t.budget_spent / t.purse) * 100 : 0;
          const limit = stats.limits.get(t.id);
          const leader = stats.maxRemainingTeams.length < teams.length && stats.maxRemainingTeams.some((x) => x.id === t.id);
          return (
            <div
              key={t.id}
              className={cn("panel p-3", leader && "ring-1 ring-cyan-accent/60")}
              style={accentBorder(t)}
            >
              <div className="flex items-center gap-2">
                <TeamBadge team={t} size={36} />
                <div className="min-w-0">
                  <div className="display truncate text-lg font-bold uppercase text-white">{t.name}</div>
                  <div className="num text-xs text-steel-300">
                    {squadCount(t.id)} / {stats.rules.maxSquad} players
                  </div>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
                <div>
                  <div className="text-[11px] uppercase tracking-widest text-steel-400">Max bid</div>
                  {limit?.canBid ? (
                    <div className="display num text-3xl font-extrabold leading-none" style={{ color: t.color }}>
                      {pts(limit.maxBid)}
                    </div>
                  ) : (
                    <div className="display text-2xl font-extrabold uppercase leading-none text-rose-300">
                      {limit?.full ? "Full" : "—"}
                    </div>
                  )}
                </div>
                <div className="num text-right text-xs text-steel-400">
                  purse left
                  <br />
                  <span className="text-sm font-semibold text-white">{pts(t.budget_remaining)}</span>
                </div>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-navy-950">
                <div className="h-full transition-all duration-700" style={{ width: `${pct}%`, ...fillStyle(t) }} />
              </div>
            </div>
          );
        })}
      </div>
      <Celebration event={event} onDone={dismiss} players={players} teamById={stats.teamById} />
    </div>
  );
}
