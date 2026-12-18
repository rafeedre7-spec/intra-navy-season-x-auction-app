"use client";
/* eslint-disable @next/next/no-img-element -- static brand logo */

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { Activity, CalendarDays, Crown, Gavel, ListOrdered, Lock, Radio, Shirt, Trophy } from "lucide-react";
import { LiveIndicator } from "@/components/ui/LiveIndicator";
import { SoundToggle } from "@/components/ui/SoundToggle";
import { TeamBadge } from "@/components/ui/TeamBadge";
import { Modal } from "@/components/ui/Modal";
import { DataError } from "@/components/ui/DataError";
import { SetupNotice } from "@/components/public/SetupNotice";
import { PoweredBy } from "@/components/public/Brand";
import { TOURNAMENT_LOGO } from "@/lib/brand";
import { cn } from "@/lib/format";
import type { ConnectionStatus } from "@/hooks/useAuctionData";
import { useNow, useTournamentData, useTournamentStats, type TournamentStats } from "@/hooks/useTournamentData";
import { sideName, type Match } from "@/lib/tournament";
import type { Team } from "@/lib/types";
import { MatchCentre } from "./MatchCentre";
import { FixtureList, SquadBoard, StandingsTable, TopScorers, UpdatesFeed } from "./Boards";
import { Countdown, kickoffDay, kickoffTime, TeamLine } from "./parts";
import { GoalFlash } from "./GoalFlash";

export function MatchCentreHeader({ status, right }: { status: ConnectionStatus; right?: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b border-steel-600/30 bg-abyss/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2 px-3 py-3 sm:px-6">
        <Link href="/tournament" className="flex min-w-0 items-center gap-3">
          <img src={TOURNAMENT_LOGO} alt="Intra Navy Season X logo" width={44} height={44} className="shrink-0 rounded-lg" style={{ width: 44, height: 44 }} />
          <div className="hidden leading-none sm:block">
            <div className="display text-[11px] font-semibold uppercase tracking-[0.32em] text-cyan-accent">Match Centre</div>
            <div className="display whitespace-nowrap text-2xl font-extrabold uppercase tracking-wide text-white">
              Intra Navy <span className="text-gold-accent">Season X</span>
            </div>
          </div>
        </Link>
        <div className="flex items-center gap-2">
          <LiveIndicator status={status} />
          {right}
        </div>
      </div>
    </header>
  );
}

const NAV = [
  { id: "live", label: "Live", icon: <Radio size={14} /> },
  { id: "fixtures", label: "Fixtures", icon: <CalendarDays size={14} /> },
  { id: "table", label: "Table", icon: <ListOrdered size={14} /> },
  { id: "squads", label: "Squads", icon: <Shirt size={14} /> },
];

function Section({ id, icon, title, children, right }: { id?: string; icon: ReactNode; title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-28">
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

export function TournamentDashboard() {
  const data = useTournamentData();
  const stats = useTournamentStats(data);
  const now = useNow(1000);
  const { teams, players, matches, events, status, loading, error } = data;
  const [openId, setOpenId] = useState<string | null>(null);
  const [liveSel, setLiveSel] = useState<string | null>(null);
  const openMatch = openId ? matches.find((m) => m.id === openId) ?? null : null;

  const featured = useMemo(() => {
    if (stats.active.length) return stats.active.find((m) => m.id === liveSel) ?? stats.active[0];
    return null;
  }, [stats.active, liveSel]);

  const played = stats.finished.length;

  return (
    <div className="min-h-screen pb-16">
      <MatchCentreHeader
        status={status}
        right={
          <>
            <SoundToggle />
            <Link href="/" className="btn hidden sm:inline-flex" title="Back to the auction board">
              <Gavel size={15} /> Auction board
            </Link>
            <Link href="/tournament/control" className="btn btn-ghost px-2.5 text-steel-400" title="Match control (admin)">
              <Lock size={15} />
              <span className="hidden text-xs md:inline">Control</span>
            </Link>
          </>
        }
      />
      <nav className="sticky top-[69px] z-20 border-b border-steel-600/20 bg-abyss/70 backdrop-blur-md">
        <div className="scroll-thin mx-auto flex max-w-[1600px] gap-1 overflow-x-auto px-3 py-2 sm:px-6">
          {NAV.map((n) => (
            <a key={n.id} href={`#${n.id}`} className="chip gap-1.5 px-3 py-1 text-[11px] hover:border-cyan-accent/60 hover:text-cyan-200">
              {n.icon}
              {n.label}
            </a>
          ))}
          <Link href="/" className="chip gap-1.5 px-3 py-1 text-[11px] sm:hidden">
            <Gavel size={14} /> Auction
          </Link>
        </div>
      </nav>

      <main className="mx-auto max-w-[1600px] space-y-8 px-3 pt-4 sm:px-6 sm:pt-6">
        {status === "unconfigured" && <SetupNotice />}
        {error && <DataError message={error} />}

        <section id="live" className="scroll-mt-28 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0 space-y-3">
            {stats.active.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {stats.active.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setLiveSel(m.id)}
                    className={cn("chip gap-2 px-3 py-1 normal-case tracking-normal", featured?.id === m.id && "border-live/60 bg-live/10 text-green-200")}
                  >
                    <span className="live-dot h-1.5 w-1.5 rounded-full bg-live" />
                    {sideName(m, "home", stats.teamById)} {m.home_score}–{m.away_score} {sideName(m, "away", stats.teamById)}
                  </button>
                ))}
              </div>
            )}
            {loading ? (
              <div className="panel h-[380px] animate-pulse" />
            ) : featured ? (
              <MatchCentre match={featured} players={players} stats={stats} now={now} />
            ) : (
              <NextUp matches={matches} stats={stats} now={now} onOpen={(m) => setOpenId(m.id)} />
            )}
            <KpiStrip played={played} total={matches.length} stats={stats} />
          </div>
          <div className="panel flex max-h-[640px] min-h-[320px] flex-col p-4">
            <h2 className="mb-3 flex items-center gap-2 text-cyan-accent">
              <Activity size={16} />
              <span className="panel-title text-sm">Live updates</span>
            </h2>
            <UpdatesFeed events={events} matches={matches} stats={stats} className="min-h-0 flex-1" />
          </div>
        </section>

        <Section id="fixtures" icon={<CalendarDays size={16} />} title="Fixtures, schedule & results">
          <FixtureList matches={matches} teams={teams} stats={stats} now={now} onOpen={(m) => setOpenId(m.id)} />
        </Section>

        <div id="table" className="grid scroll-mt-28 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <Section icon={<ListOrdered size={16} />} title="Points table">
            <StandingsTable rows={stats.standings} />
          </Section>
          <Section icon={<Trophy size={16} />} title="Golden boot">
            <div className="panel p-3">
              <TopScorers stats={stats} />
            </div>
          </Section>
        </div>

        <Section id="squads" icon={<Shirt size={16} />} title="Squads & player tiers">
          <SquadBoard teams={teams} players={players} stats={stats} />
        </Section>

        <footer className="flex flex-col items-center gap-2 pt-4 text-center text-xs text-steel-500">
          <PoweredBy className="mt-2" />
          <p>Intra Navy Season X · Match Centre · Scores and timers update live, no refresh needed.</p>
        </footer>
      </main>

      <Modal open={Boolean(openMatch)} onClose={() => setOpenId(null)} title={openMatch ? `Match ${openMatch.match_no}` : ""} wide>
        {openMatch && <MatchCentre match={openMatch} players={players} stats={stats} now={now} variant="detail" />}
      </Modal>
      <GoalFlash events={events} matches={matches} teamById={stats.teamById} ready={!loading} />
    </div>
  );
}

function KpiStrip({ played, total, stats }: { played: number; total: number; stats: TournamentStats }) {
  const top = stats.topScorers[0];
  const cells: { label: string; value: ReactNode; sub?: ReactNode }[] = [
    { label: "Matches played", value: `${played}/${total || "—"}` },
    { label: "Goals scored", value: stats.totalGoals, sub: played ? `${(stats.totalGoals / Math.max(1, played + stats.active.length)).toFixed(1)} per match` : undefined },
    { label: "Live now", value: stats.active.length, sub: stats.active.length ? "Tap a fixture for details" : "No match in progress" },
    { label: "Top scorer", value: top ? top.goals : "—", sub: top?.name ?? "No goals yet" },
  ];
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {cells.map((c) => (
        <div key={c.label} className="panel p-3">
          <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-steel-400">{c.label}</div>
          <div className="num display mt-1 text-2xl font-bold text-white">{c.value}</div>
          {c.sub && <div className="truncate text-[11px] text-steel-400">{c.sub}</div>}
        </div>
      ))}
    </div>
  );
}

function NextUp({ matches, stats, now, onOpen }: { matches: Match[]; stats: TournamentStats; now: number; onOpen: (m: Match) => void }) {
  const next = stats.upcoming.find((m) => m.kickoff_at) ?? stats.upcoming[0];
  const later = stats.upcoming.filter((m) => m.id !== next?.id).slice(0, 3);

  if (!matches.length) {
    return (
      <div className="panel flex min-h-[300px] flex-col items-center justify-center gap-3 p-8 text-center">
        <CalendarDays className="text-cyan-accent" size={32} />
        <div className="display text-2xl font-bold uppercase text-white">Fixtures coming soon</div>
        <p className="max-w-md text-sm text-steel-400">The schedule will appear here as soon as the organisers publish it. Squads and tiers from the auction are below.</p>
      </div>
    );
  }

  if (!next) {
    const final = [...stats.finished].reverse().find((m) => m.stage === "Final");
    const champion = final ? championOf(final, stats.teamById) : stats.standings[0]?.team;
    return (
      <div className="panel flex min-h-[300px] flex-col items-center justify-center gap-3 p-8 text-center">
        <Crown className="text-gold-accent" size={36} />
        <div className="text-xs font-semibold uppercase tracking-[0.3em] text-steel-400">{final ? "Champions" : "Group leaders"}</div>
        {champion && <TeamBadge team={champion} size={96} />}
        <div className="display text-3xl font-extrabold uppercase text-white">{champion?.name ?? "—"}</div>
        <p className="text-sm text-steel-400">All {matches.length} matches completed.</p>
      </div>
    );
  }

  const home = next.home_team_id ? stats.teamById.get(next.home_team_id) : undefined;
  const away = next.away_team_id ? stats.teamById.get(next.away_team_id) : undefined;
  return (
    <div className="panel overflow-hidden">
      <button onClick={() => onOpen(next)} className="block w-full p-5 text-left sm:p-7">
        <div className="mb-4 text-center text-[11px] font-semibold uppercase tracking-[0.2em] text-steel-400">
          <span className="text-gold-accent">Up next · Match {next.match_no}</span> · {next.stage === "Group" ? next.round_label : next.stage} ·{" "}
          {kickoffDay(next.kickoff_at)} · {kickoffTime(next.kickoff_at)}
          {next.venue ? ` · ${next.venue}` : ""}
        </div>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <TeamCol team={home} label={next.home_label} />
          <div className="flex flex-col items-center gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.3em] text-steel-400">Kick-off in</span>
            {next.kickoff_at ? <Countdown to={next.kickoff_at} now={now} /> : <span className="text-steel-400">Time TBC</span>}
          </div>
          <TeamCol team={away} label={next.away_label} />
        </div>
      </button>
      {later.length > 0 && (
        <ul className="divide-y divide-steel-600/20 border-t border-steel-600/30 bg-navy-950/30">
          {later.map((m) => (
            <li key={m.id}>
              <button onClick={() => onOpen(m)} className="grid w-full grid-cols-[5rem_1fr_auto_1fr] items-center gap-2 px-4 py-2 text-left text-sm hover:bg-navy-800/40">
                <span className="text-xs text-steel-400">{kickoffTime(m.kickoff_at)}</span>
                <TeamLine team={m.home_team_id ? stats.teamById.get(m.home_team_id) : undefined} fallback={m.home_label} size={20} reverse nameClass="text-sm" />
                <span className="text-xs text-steel-500">vs</span>
                <TeamLine team={m.away_team_id ? stats.teamById.get(m.away_team_id) : undefined} fallback={m.away_label} size={20} nameClass="text-sm" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function TeamCol({ team, label }: { team: Team | undefined; label: string }) {
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      {team ? <TeamBadge team={team} size={72} /> : <span className="flex h-[72px] w-[72px] items-center justify-center rounded-[22%] border border-dashed border-steel-500/60 text-steel-400">?</span>}
      <span className={cn("display text-lg font-bold uppercase leading-tight sm:text-2xl", team ? "text-white" : "italic text-steel-400")}>{team?.name ?? (label || "TBD")}</span>
    </div>
  );
}

function championOf(m: Match, teamById: Map<string, Team>): Team | undefined {
  let homeWins = m.home_score > m.away_score;
  if (m.home_score === m.away_score && m.home_pens != null && m.away_pens != null) homeWins = m.home_pens > m.away_pens;
  const id = homeWins ? m.home_team_id : m.away_team_id;
  return id ? teamById.get(id) : undefined;
}

