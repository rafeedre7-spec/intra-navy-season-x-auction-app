"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { CalendarDays, Eye, LogOut, Plus, Wand2 } from "lucide-react";
import { adminFetch } from "@/lib/admin-client";
import { cn } from "@/lib/format";
import { useNow, useTournamentData, useTournamentStats } from "@/hooks/useTournamentData";
import { isActive, sideName } from "@/lib/tournament";
import { DataError } from "@/components/ui/DataError";
import { MatchCentreHeader } from "../TournamentDashboard";
import { kickoffDay, kickoffTime, StatusPill } from "../parts";
import { MatchControl } from "./MatchControl";
import { FixtureTools, MatchForm } from "./Forms";

export type Runner = (body: Record<string, unknown>, okMsg?: string) => Promise<boolean>;

export function ControlPanel({ onLogout }: { onLogout: () => void }) {
  const data = useTournamentData();
  const stats = useTournamentStats(data);
  const now = useNow(1000);
  const { teams, players, matches, status, error } = data;
  const [selId, setSelId] = useState<string | null>(null);
  const [mode, setMode] = useState<"match" | "generator" | "new">("match");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const selected = matches.find((m) => m.id === selId) ?? stats.active[0] ?? null;

  const run: Runner = useCallback(async (body, okMsg) => {
    setBusy(true);
    try {
      const res = await adminFetch<{ id?: string } | null>("/api/tournament", { body });
      if (okMsg) setToast({ kind: "ok", text: okMsg });
      if (res && typeof res === "object" && res.id && body.action === "save_match" && !body.id) {
        setSelId(res.id);
        setMode("match");
      }
      return true;
    } catch (err) {
      setToast({ kind: "err", text: err instanceof Error ? err.message : "Something went wrong." });
      return false;
    } finally {
      setBusy(false);
      window.setTimeout(() => setToast(null), 3800);
    }
  }, []);

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST", credentials: "same-origin" }).catch(() => undefined);
    onLogout();
  }

  const days = new Map<string, typeof matches>();
  for (const m of matches) days.set(kickoffDay(m.kickoff_at), [...(days.get(kickoffDay(m.kickoff_at)) ?? []), m]);

  return (
    <div className="min-h-screen pb-16">
      <MatchCentreHeader
        status={status}
        right={
          <>
            <Link href="/tournament" className="btn" target="_blank">
              <Eye size={15} />
              <span className="hidden sm:inline">Public view</span>
            </Link>
            <button className="btn btn-ghost px-2.5" onClick={logout} title="Log out">
              <LogOut size={15} />
            </button>
          </>
        }
      />
      <main className="mx-auto grid max-w-[1600px] grid-cols-1 gap-4 px-3 pt-4 sm:px-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="space-y-3">
          <div className="panel p-3">
            <div className="panel-title mb-2 text-xs">Match control</div>
            <div className="grid grid-cols-2 gap-2">
              <button className={cn("btn text-xs", mode === "generator" && "border-cyan-accent")} onClick={() => setMode("generator")}>
                <Wand2 size={14} /> Fixtures
              </button>
              <button className={cn("btn text-xs", mode === "new" && "border-cyan-accent")} onClick={() => setMode("new")}>
                <Plus size={14} /> New match
              </button>
            </div>
          </div>
          <div className="panel scroll-thin max-h-[70vh] overflow-y-auto p-2">
            {matches.length === 0 && (
              <p className="p-3 text-sm text-steel-400">
                No fixtures yet. Use <strong>Fixtures</strong> to generate the round robin.
              </p>
            )}
            {[...days.entries()].map(([day, list]) => (
              <div key={day} className="mb-2">
                <div className="flex items-center gap-1.5 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-steel-500">
                  <CalendarDays size={11} /> {day}
                </div>
                {list.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => {
                      setSelId(m.id);
                      setMode("match");
                    }}
                    className={cn(
                      "mb-1 flex w-full flex-col gap-1 rounded-lg border px-2.5 py-2 text-left text-sm transition-colors",
                      mode === "match" && selected?.id === m.id ? "border-cyan-accent/70 bg-cyan-accent/10" : "border-transparent hover:bg-navy-800/60",
                      isActive(m) && "border-live/50",
                    )}
                  >
                    <span className="flex items-center justify-between gap-2 text-[11px] text-steel-400">
                      <span>
                        #{m.match_no} · {kickoffTime(m.kickoff_at)}
                      </span>
                      {m.status !== "scheduled" && <StatusPill match={m} className="text-[9px]" />}
                    </span>
                    <span className="truncate font-semibold text-white">
                      {sideName(m, "home", stats.teamById)}{" "}
                      <span className="num text-cyan-accent">
                        {m.status === "scheduled" ? "v" : `${m.home_score}–${m.away_score}`}
                      </span>{" "}
                      {sideName(m, "away", stats.teamById)}
                    </span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </aside>

        <section className="min-w-0 space-y-4">
          {error && <DataError message={error} />}
          {error?.toLowerCase().includes("matches") && (
            <p className="rounded-lg border border-amber-400/50 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
              Run <code>supabase/tournament.sql</code> once in the Supabase SQL Editor to create the match tables.
            </p>
          )}
          {mode === "generator" && <FixtureTools run={run} busy={busy} hasFixtures={matches.length > 0} />}
          {mode === "new" && (
            <div className="panel p-4">
              <h2 className="display mb-3 text-xl font-bold uppercase text-white">New match</h2>
              <MatchForm teams={teams} run={run} busy={busy} />
            </div>
          )}
          {mode === "match" &&
            (selected ? (
              <MatchControl key={selected.id} match={selected} players={players} teams={teams} stats={stats} now={now} run={run} busy={busy} />
            ) : (
              <div className="panel p-8 text-center text-sm text-steel-400">Pick a match on the left, or generate the fixtures.</div>
            ))}
        </section>
      </main>

      {toast && (
        <div
          role="status"
          className={cn(
            "fixed bottom-4 left-1/2 z-50 w-[min(92vw,28rem)] -translate-x-1/2 rounded-lg border px-4 py-3 text-sm shadow-xl",
            toast.kind === "ok" ? "border-live/50 bg-navy-900 text-green-200" : "border-danger/60 bg-navy-900 text-rose-200",
          )}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
