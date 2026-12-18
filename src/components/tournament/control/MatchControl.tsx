"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Flag,
  Goal,
  Megaphone,
  Pause,
  Play,
  RotateCcw,
  Save,
  Settings2,
  SkipForward,
  Square,
  Trash2,
  Users,
} from "lucide-react";
import { TeamBadge } from "@/components/ui/TeamBadge";
import { cn } from "@/lib/format";
import type { Player, Team } from "@/lib/types";
import { isGoalkeeper, sideName, squadOf, tierRank, type Match, type MatchEvent } from "@/lib/tournament";
import type { TournamentStats } from "@/hooks/useTournamentData";
import { EventMinute, EventText, eventMeta, MatchClock, ScoreBox, TierChip } from "../parts";
import { Field, MatchForm } from "./Forms";
import type { Runner } from "./ControlPanel";

interface Props {
  match: Match;
  players: Player[];
  teams: Team[];
  stats: TournamentStats;
  now: number;
  run: Runner;
  busy: boolean;
}

export function MatchControl({ match, players, teams, stats, now, run, busy }: Props) {
  const events = useMemo(() => stats.eventsByMatch.get(match.id) ?? [], [stats.eventsByMatch, match.id]);
  const home = match.home_team_id ? stats.teamById.get(match.home_team_id) : undefined;
  const away = match.away_team_id ? stats.teamById.get(match.away_team_id) : undefined;
  const [showSettings, setShowSettings] = useState(false);
  const [note, setNote] = useState("");
  const clock = (op: string, extra: Record<string, unknown> = {}, msg?: string) => run({ action: "clock", matchId: match.id, op, ...extra }, msg);

  return (
    <div className="space-y-4">
      {/* Scoreboard + clock controls */}
      <div className="panel p-4 sm:p-5">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <SideTitle team={home} name={sideName(match, "home", stats.teamById)} />
          <div className="flex flex-col items-center gap-2">
            <ScoreBox match={match} size="md" />
            <MatchClock match={match} now={now} />
          </div>
          <SideTitle team={away} name={sideName(match, "away", stats.teamById)} />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 border-t border-steel-600/30 pt-4">
          {(match.status === "scheduled" || match.status === "postponed") && (
            <>
              <button className="btn btn-success" disabled={busy || match.status === "postponed"} onClick={() => clock("start", {}, "Kick-off! Clock running.")}>
                <Play size={16} /> Kick off
              </button>
              {match.status === "scheduled" ? (
                <button className="btn" disabled={busy} onClick={() => clock("postpone", {}, "Match postponed.")}>
                  Postpone
                </button>
              ) : (
                <button className="btn" disabled={busy} onClick={() => clock("reschedule", {}, "Back on the schedule.")}>
                  Back to scheduled
                </button>
              )}
            </>
          )}

          {match.status === "live" && match.period >= 1 && match.period <= 4 && (
            <>
              {match.clock_running ? (
                <button className="btn btn-gold" disabled={busy} onClick={() => clock("pause")}>
                  <Pause size={16} /> Pause clock
                </button>
              ) : (
                <button className="btn btn-success" disabled={busy} onClick={() => clock("resume")}>
                  <Play size={16} /> Resume clock
                </button>
              )}
              <button className="btn" disabled={busy} onClick={() => clock("end_period", {}, "Whistle: period ended.")}>
                <Flag size={15} /> {match.period === 1 ? "Half-time" : match.period === 2 ? "End of 2nd half" : `End ET ${match.period - 2}`}
              </button>
              <div className="flex items-center gap-1">
                {[
                  [-60, "−1m"],
                  [-10, "−10s"],
                  [10, "+10s"],
                  [60, "+1m"],
                ].map(([d, l]) => (
                  <button key={l} className="btn px-2 text-xs" disabled={busy} onClick={() => clock("adjust", { delta: d })} title="Correct the clock">
                    {l}
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-1.5 text-xs text-steel-300">
                Added time
                <select
                  className="input w-16 py-1"
                  value={match.added_minutes}
                  onChange={(e) => clock("added", { minutes: +e.target.value }, e.target.value === "0" ? undefined : `+${e.target.value} min shown`)}
                >
                  {Array.from({ length: 11 }, (_, i) => (
                    <option key={i} value={i}>
                      {i ? `+${i}` : "—"}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}

          {match.status === "break" && (
            <>
              {match.period < 4 && (
                <button className="btn btn-success" disabled={busy} onClick={() => clock("next_period", {}, "Play restarted.")}>
                  <SkipForward size={16} />
                  {match.period === 1 ? "Start 2nd half" : match.period === 2 ? "Start extra time" : "Start ET 2nd half"}
                </button>
              )}
              {(match.period === 2 || match.period === 4) && (
                <button className="btn btn-gold" disabled={busy} onClick={() => clock("penalties", {}, "Penalty shoot-out.")}>
                  <Goal size={16} /> Penalty shoot-out
                </button>
              )}
            </>
          )}

          {(match.status === "live" || match.status === "break") && (
            <button className="btn btn-danger" disabled={busy} onClick={() => clock("full_time", {}, "Full-time. Result saved.")}>
              <Flag size={15} /> Full-time
            </button>
          )}

          {match.status === "finished" && (
            <button className="btn" disabled={busy} onClick={() => clock("reopen", {}, "Match reopened.")}>
              <RotateCcw size={15} /> Reopen match
            </button>
          )}
        </div>

        {(match.period === 5 || match.home_pens != null) && <PensEditor match={match} run={run} busy={busy} />}
      </div>

      {/* Per-team actions */}
      <div className="grid gap-4 xl:grid-cols-2">
        <TeamDesk side="home" team={home} match={match} players={players} events={events} run={run} busy={busy} opponent={away} />
        <TeamDesk side="away" team={away} match={match} players={players} events={events} run={run} busy={busy} opponent={home} />
      </div>

      {/* Announcement + event log */}
      <div className="panel p-4">
        <div className="mb-3 flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1">
            <span className="label">Post a live update</span>
            <input className="input" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Drinks break · Kick-off delayed 10 minutes" />
          </div>
          <button
            className="btn btn-primary"
            disabled={busy || !note.trim()}
            onClick={async () => (await run({ action: "event", matchId: match.id, type: "NOTE", note }, "Update posted.")) && setNote("")}
          >
            <Megaphone size={15} /> Post
          </button>
        </div>
        <div className="panel-title mb-2 text-xs">Match log · newest first · delete to undo</div>
        {events.length === 0 ? (
          <p className="text-sm text-steel-400">Nothing recorded yet.</p>
        ) : (
          <ol className="space-y-1">
            {[...events].reverse().map((e) => (
              <EventRow key={e.id} e={e} match={match} teamById={stats.teamById} run={run} busy={busy} />
            ))}
          </ol>
        )}
      </div>

      <div className="panel p-4">
        <button className="flex w-full items-center gap-2 text-left" onClick={() => setShowSettings((v) => !v)}>
          <Settings2 size={16} className="text-cyan-accent" />
          <span className="panel-title text-sm">Match settings · teams, time, venue, format</span>
        </button>
        {showSettings && (
          <div className="mt-4 space-y-4">
            <MatchForm match={match} teams={teams} run={run} busy={busy} />
            {match.status !== "scheduled" && <ResetMatch onReset={() => clock("reset", {}, "Match reset to scheduled.")} busy={busy} />}
          </div>
        )}
      </div>
    </div>
  );
}

function SideTitle({ team, name }: { team: Team | undefined; name: string }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-1 text-center">
      {team ? <TeamBadge team={team} size={48} /> : <span className="h-12 w-12 rounded-[22%] border border-dashed border-steel-500/60" />}
      <span className={cn("display truncate text-lg font-bold uppercase", team ? "text-white" : "italic text-steel-400")}>{name}</span>
    </div>
  );
}

function PensEditor({ match, run, busy }: { match: Match; run: Runner; busy: boolean }) {
  const [h, setH] = useState(match.home_pens ?? 0);
  const [a, setA] = useState(match.away_pens ?? 0);
  return (
    <div className="mt-4 flex flex-wrap items-end justify-center gap-2 border-t border-steel-600/30 pt-4">
      <Field label="Home pens">
        <input type="number" min={0} className="input w-20" value={h} onChange={(e) => setH(+e.target.value)} />
      </Field>
      <Field label="Away pens">
        <input type="number" min={0} className="input w-20" value={a} onChange={(e) => setA(+e.target.value)} />
      </Field>
      <button className="btn btn-primary" disabled={busy} onClick={() => run({ action: "pens", matchId: match.id, homePens: h, awayPens: a }, "Shoot-out score updated.")}>
        <Save size={15} /> Update shoot-out
      </button>
    </div>
  );
}

function ResetMatch({ onReset, busy }: { onReset: () => void; busy: boolean }) {
  const [sure, setSure] = useState(false);
  return (
    <div className="rounded-lg border border-danger/40 bg-danger/5 p-3 text-sm">
      <p className="mb-2 text-rose-200">Reset puts the match back to “scheduled”: score 0–0, clock cleared and every event deleted.</p>
      {sure ? (
        <div className="flex gap-2">
          <button className="btn btn-danger" disabled={busy} onClick={onReset}>
            Yes, reset
          </button>
          <button className="btn btn-ghost" onClick={() => setSure(false)}>
            Cancel
          </button>
        </div>
      ) : (
        <button className="btn btn-danger" onClick={() => setSure(true)}>
          <RotateCcw size={15} /> Reset match
        </button>
      )}
    </div>
  );
}

function EventRow({ e, match, teamById, run, busy }: { e: MatchEvent; match: Match; teamById: Map<string, Team>; run: Runner; busy: boolean }) {
  const meta = eventMeta(e.type);
  const team = e.team_id ? teamById.get(e.team_id) : undefined;
  const deletable = !["KICKOFF", "PERIOD_START", "PERIOD_END", "FULL_TIME", "PENALTIES"].includes(e.type);
  return (
    <li className="flex items-center gap-2 rounded-md bg-navy-950/40 px-2.5 py-1.5 text-sm">
      <EventMinute match={match} e={e} className="w-11" />
      <span className={cn("shrink-0", meta.tone)}>{meta.icon}</span>
      {team && <TeamBadge team={team} size={16} />}
      <span className="min-w-0 flex-1 truncate">
        <span className="mr-1.5 text-[11px] uppercase tracking-wider text-steel-500">{meta.label}</span>
        <EventText e={e} />
      </span>
      {deletable && (
        <button className="btn btn-ghost px-2 text-rose-300" disabled={busy} onClick={() => run({ action: "delete_event", eventId: e.id }, `${meta.label} removed.`)} title="Delete (undo)">
          <Trash2 size={14} />
        </button>
      )}
    </li>
  );
}

type Kind = "GOAL" | "PENALTY_GOAL" | "OWN_GOAL" | "YELLOW" | "RED";
const KINDS: { kind: Kind; label: string; icon: React.ReactNode; cls: string }[] = [
  { kind: "GOAL", label: "Goal", icon: <Goal size={15} />, cls: "btn-success" },
  { kind: "PENALTY_GOAL", label: "Penalty", icon: <Goal size={15} />, cls: "" },
  { kind: "OWN_GOAL", label: "Own goal", icon: <Goal size={15} />, cls: "" },
  { kind: "YELLOW", label: "Yellow", icon: <Square size={13} fill="#facc15" stroke="#facc15" />, cls: "" },
  { kind: "RED", label: "Red", icon: <Square size={13} fill="#ef4444" stroke="#ef4444" />, cls: "" },
];

function TeamDesk({
  side,
  team,
  opponent,
  match,
  players,
  events,
  run,
  busy,
}: {
  side: "home" | "away";
  team: Team | undefined;
  opponent: Team | undefined;
  match: Match;
  players: Player[];
  events: MatchEvent[];
  run: Runner;
  busy: boolean;
}) {
  const squad = useMemo(() => squadOf(players, team?.id), [players, team?.id]);
  const oppSquad = useMemo(() => squadOf(players, opponent?.id), [players, opponent?.id]);
  const lineup = side === "home" ? match.home_lineup : match.away_lineup;
  const oppLineup = side === "home" ? match.away_lineup : match.home_lineup;
  const onField = new Set(lineup);
  const sentOff = new Set(events.filter((e) => e.type === "RED" && e.team_id === team?.id).map((e) => e.player_id));

  const [kind, setKind] = useState<Kind | null>(null);
  const [playerId, setPlayerId] = useState("");
  const [assistId, setAssistId] = useState("");
  const [minute, setMinute] = useState("");
  const [outId, setOutId] = useState("");
  const [inId, setInId] = useState("");
  const [editLineup, setEditLineup] = useState(false);
  const [draft, setDraft] = useState<string[]>(lineup);

  if (!team) {
    return <div className="panel p-6 text-center text-sm text-steel-400">Set the {side} team in Match settings.</div>;
  }

  const order = (a: Player, b: Player) =>
    Number(onField.has(b.id)) - Number(onField.has(a.id)) || Number(isGoalkeeper(b)) - Number(isGoalkeeper(a)) || tierRank(a.category) - tierRank(b.category);
  const options = (list: Player[], fieldIds: string[]) => {
    const f = new Set(fieldIds);
    return [...list]
      .sort((a, b) => Number(f.has(b.id)) - Number(f.has(a.id)) || a.name.localeCompare(b.name))
      .map((p) => (
        <option key={p.id} value={p.id}>
          {f.has(p.id) ? "● " : ""}
          {p.name} ({p.category} · {p.position})
        </option>
      ));
  };
  const pickList = kind === "OWN_GOAL" ? oppSquad : squad;
  const pickField = kind === "OWN_GOAL" ? oppLineup : lineup;
  const goalish = kind === "GOAL" || kind === "PENALTY_GOAL";
  const subsUsed = events.filter((e) => e.type === "SUB" && e.team_id === team.id).length;
  const bench = squad.filter((p) => !onField.has(p.id) && !sentOff.has(p.id));

  async function submitEvent() {
    if (!kind) return;
    const ok = await run(
      { action: "event", matchId: match.id, type: kind, teamId: team!.id, playerId: playerId || null, assistId: goalish ? assistId || null : null, minute: minute || null },
      kind === "YELLOW" || kind === "RED" ? "Card recorded." : `Goal for ${team!.name}!`,
    );
    if (ok) {
      setKind(null);
      setPlayerId("");
      setAssistId("");
      setMinute("");
    }
  }

  async function submitSub() {
    const ok = await run({ action: "sub", matchId: match.id, teamId: team!.id, outId, inId }, "Substitution made.");
    if (ok) {
      setOutId("");
      setInId("");
    }
  }

  return (
    <div className="panel overflow-hidden" style={{ borderTop: `3px solid ${team.dark ? "#cbd6e8" : team.fill}` }}>
      <div className="flex items-center gap-2 border-b border-steel-600/30 px-4 py-3">
        <TeamBadge team={team} size={30} />
        <span className="display min-w-0 flex-1 truncate text-lg font-bold uppercase text-white">{team.name}</span>
        <span className="chip">{side}</span>
      </div>

      <div className="space-y-4 p-4">
        {/* Event recorder */}
        <div>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {KINDS.map((k) => (
              <button
                key={k.kind}
                className={cn("btn px-2.5 text-xs", k.cls, kind === k.kind && "ring-2 ring-cyan-accent")}
                onClick={() => {
                  setKind(kind === k.kind ? null : k.kind);
                  setPlayerId("");
                  setAssistId("");
                }}
              >
                {k.icon} {k.label}
              </button>
            ))}
          </div>
          {kind && (
            <div className="grid gap-2 rounded-lg border border-steel-600/40 bg-abyss/40 p-3 sm:grid-cols-2">
              <Field label={kind === "OWN_GOAL" ? `Player (${opponent?.name ?? "opponent"})` : goalish ? "Scorer" : "Player"}>
                <select className="input" value={playerId} onChange={(e) => setPlayerId(e.target.value)}>
                  <option value="">{goalish ? "— Unknown scorer —" : "— Pick player —"}</option>
                  {options(pickList, pickField)}
                </select>
              </Field>
              {goalish && (
                <Field label="Assist (optional)">
                  <select className="input" value={assistId} onChange={(e) => setAssistId(e.target.value)}>
                    <option value="">— None —</option>
                    {options(squad.filter((p) => p.id !== playerId), lineup)}
                  </select>
                </Field>
              )}
              <Field label="Minute" hint="Blank = live clock">
                <input type="number" min={1} max={150} className="input" value={minute} onChange={(e) => setMinute(e.target.value)} />
              </Field>
              <div className="flex items-end">
                <button className="btn btn-primary w-full" disabled={busy || (!goalish && !playerId)} onClick={submitEvent}>
                  <Save size={15} /> Record {KINDS.find((k) => k.kind === kind)?.label.toLowerCase()}
                </button>
              </div>
              {kind === "OWN_GOAL" && <p className="text-[11px] text-steel-400 sm:col-span-2">Counts for {team.name}; pick the opposing player who put it in.</p>}
            </div>
          )}
        </div>

        {/* Substitution */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="panel-title text-xs">Substitution</span>
            <span className="text-[11px] text-steel-400">
              Used {subsUsed}
              {match.max_subs != null ? ` of ${match.max_subs}` : " · rolling"}
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <select className="input" value={outId} onChange={(e) => setOutId(e.target.value)} aria-label="Player off">
              <option value="">↓ Off (on pitch)</option>
              {squad
                .filter((p) => onField.has(p.id))
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.category})
                  </option>
                ))}
            </select>
            <select className="input" value={inId} onChange={(e) => setInId(e.target.value)} aria-label="Player on">
              <option value="">↑ On (bench)</option>
              {bench.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.category} · {p.position})
                </option>
              ))}
            </select>
            <button className="btn btn-gold" disabled={busy || !outId || !inId} onClick={submitSub}>
              <ArrowUpRight size={14} />
              <ArrowDownLeft size={14} className="-ml-2" /> Sub
            </button>
          </div>
          {lineup.length === 0 && <p className="mt-1 text-[11px] text-amber-200">Set the starting line-up first.</p>}
        </div>

        {/* Line-up */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="panel-title flex items-center gap-1.5 text-xs">
              <Users size={13} /> On the pitch {lineup.length}/{match.players_on_field}
            </span>
            {editLineup ? (
              <span className="flex gap-1.5">
                <button className="btn btn-ghost px-2 text-xs" onClick={() => setEditLineup(false)}>
                  Cancel
                </button>
                <button
                  className="btn btn-primary px-2.5 text-xs"
                  disabled={busy || draft.length > match.players_on_field}
                  onClick={async () => (await run({ action: "lineup", matchId: match.id, side, playerIds: draft }, "Line-up saved.")) && setEditLineup(false)}
                >
                  <Save size={13} /> Save {draft.length}/{match.players_on_field}
                </button>
              </span>
            ) : (
              <button
                className="btn px-2.5 text-xs"
                onClick={() => {
                  setDraft(lineup);
                  setEditLineup(true);
                }}
              >
                Edit line-up
              </button>
            )}
          </div>
          <ul className="grid gap-1 sm:grid-cols-2">
            {[...squad].sort(order).map((p) => {
              const checked = editLineup ? draft.includes(p.id) : onField.has(p.id);
              const off = sentOff.has(p.id);
              return (
                <li key={p.id}>
                  <label
                    className={cn(
                      "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm",
                      checked ? "bg-cyan-accent/10 text-white" : "text-steel-400",
                      editLineup && "cursor-pointer hover:bg-navy-800/60",
                      off && "line-through opacity-60",
                    )}
                  >
                    {editLineup && (
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={off}
                        onChange={(e) => setDraft((d) => (e.target.checked ? [...d, p.id] : d.filter((x) => x !== p.id)))}
                      />
                    )}
                    <TierChip tier={p.category} />
                    <span className="min-w-0 flex-1 truncate">{p.name}</span>
                    <span className="shrink-0 text-[11px] text-steel-500">{p.position}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
