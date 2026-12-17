"use client";

import { DataError } from "@/components/ui/DataError";
import Link from "next/link";
import { Activity, BarChart3, Gavel, MonitorPlay, Shield, Users } from "lucide-react";
import type { ReactNode } from "react";
import { useAuctionData, useAuctionStats } from "@/hooks/useAuctionData";
import { Header } from "./Header";
import { StageCard } from "./StageCard";
import { KpiCards } from "./KpiCards";
import { TeamCards } from "./TeamCards";
import { SpendingChart } from "./SpendingChart";
import { ActivityFeed } from "./ActivityFeed";
import { PlayersDirectory } from "./PlayersDirectory";
import { SetupNotice } from "./SetupNotice";
import { MaxBidBoard } from "./MaxBidBoard";
import { Banner, PoweredBy } from "./Brand";
import { Celebration } from "./Celebration";
import { useAuctionEvents, useViewerCount } from "@/hooks/useLiveExtras";

function Section({ icon, title, children, right }: { icon: ReactNode; title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-cyan-accent">
          {icon}
          <span className="panel-title text-sm">{title}</span>
        </h2>
        {right}
      </div>
      {children}
    </section>
  );
}

export function Dashboard() {
  const data = useAuctionData();
  const stats = useAuctionStats(data);
  const { teams, players, state, logs, status, loading, error } = data;
  const viewers = useViewerCount();
  const { event, dismiss } = useAuctionEvents(logs, players, !loading);

  return (
    <div className="min-h-screen pb-16">
      <Header status={status} viewers={viewers} />
      <main className="mx-auto max-w-[1600px] space-y-6 px-3 pt-4 sm:px-6 sm:pt-6">
        {status === "unconfigured" && <SetupNotice />}
        {error && <DataError message={error} />}

        <Banner className="lg:hidden" />

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
          {loading ? (
            <div className="panel h-[340px] animate-pulse" />
          ) : (
            <StageCard
              player={stats.current}
              currentBid={state?.current_bid ?? null}
              round={stats.round}
              poolCount={stats.available.length}
              unsoldCount={stats.unsold.length}
              nextIsRedraw={stats.nextIsRedraw}
              allResolved={stats.allResolved}
              hasPlayers={players.length > 0}
            />
          )}
          <div className="flex min-w-0 flex-col gap-4">
          <Banner className="hidden lg:block" />
          <div className="panel flex max-h-[420px] min-h-0 flex-1 flex-col p-4 lg:max-h-none">
            <h2 className="mb-3 flex items-center gap-2 text-cyan-accent">
              <Activity size={16} />
              <span className="panel-title text-sm">Recent Activity</span>
            </h2>
            <ActivityFeed logs={logs} teamById={stats.teamById} limit={30} className="min-h-0 flex-1 lg:max-h-[300px]" />
          </div>
          </div>
        </div>

        <KpiCards stats={stats} totalPlayers={players.length} />

        <Section icon={<Gavel size={16} />} title="Captains' Max Bid">
          <MaxBidBoard teams={teams} stats={stats} />
        </Section>

        <Section icon={<Shield size={16} />} title="Teams">
          <TeamCards teams={teams} players={players} stats={stats} />
        </Section>

        <Section icon={<BarChart3 size={16} />} title="Team Spending — Spent vs Remaining">
          <div className="panel p-4">
            <SpendingChart teams={teams} />
          </div>
        </Section>

        <Section icon={<Users size={16} />} title="Players Directory">
          <div className="panel p-3 sm:p-4">
            <PlayersDirectory players={players} teamById={stats.teamById} />
          </div>
        </Section>

        <footer className="flex flex-col items-center gap-2 pt-4 text-center text-xs text-steel-500">
          <Link href="/stage" className="btn sm:hidden">
            <MonitorPlay size={16} /> Stage Mode
          </Link>
          <PoweredBy className="mt-2" />
          <p>Intra Navy Season X · Live auction board · Updates in real time — no refresh needed.</p>
        </footer>
      </main>
      <Celebration event={event} onDone={dismiss} players={players} teamById={stats.teamById} />
    </div>
  );
}
