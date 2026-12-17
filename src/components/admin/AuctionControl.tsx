"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Dices,
  Gavel,
  Loader2,
  RotateCcw,
  Trophy,
  Undo2,
  XCircle,
} from "lucide-react";
import type { AuctionData, AuctionStats } from "@/hooks/useAuctionData";
import type { Player, Team } from "@/lib/types";
import { adminFetch } from "@/lib/admin-client";
import { buildLadder, isOnLadder, ladderFrom, nextBid, prevBid } from "@/lib/ladder";
import { cn, pts } from "@/lib/format";
import { PlayerAvatar } from "@/components/ui/PlayerAvatar";
import { RoundBadge } from "@/components/ui/Chips";
import { TeamBadge } from "@/components/ui/TeamBadge";
import { Modal } from "@/components/ui/Modal";
import type { Notify } from "./Toasts";
import type { SquadRules, TeamLimit } from "@/lib/rules";

interface Props {
  data: AuctionData;
  stats: AuctionStats;
  notify: Notify;
}

export function AuctionControl({ data, stats, notify }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const { players, teams, state, logs } = data;

  async function run(label: string, fn: () => Promise<unknown>, success?: string) {
    setBusy(label);
    try {
      await fn();
      if (success) notify("ok", success);
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(null);
    }
  }

  async function draw() {
    await run("draw", async () => {
      const res = await adminFetch<{ result: string; round?: number }>("/api/admin/draw");
      if (res?.result === "complete") notify("ok", "All players are resolved — auction complete.");
    });
  }

  const lastResult = logs.find((l) => (l.type === "SOLD" || l.type === "UNSOLD") && !l.undone);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-4">
        {/* Status strip */}
        <div className="panel flex flex-wrap items-center gap-3 p-3">
          <RoundBadge round={stats.round} />
          <Stat label="In pool" value={stats.available.length} cls="text-cyan-accent" />
          <Stat label="Unsold" value={stats.unsold.length} cls="text-amber-300" />
          <Stat label="Sold" value={stats.sold.length} cls="text-green-300" />
          <Stat label="Total" value={players.length} cls="text-white" />
        </div>

        {stats.current ? (
          <OnStage
            key={stats.current.id}
            player={stats.current}
            teams={teams}
            limits={stats.limits}
            rules={stats.rules}
            initialBid={state?.current_bid ?? stats.current.base_price}
            busy={busy}
            run={run}
          />
        ) : (
          <div className="panel flex flex-col items-center gap-4 px-4 py-12 text-center">
            {stats.allResolved ? (
              <>
                <Trophy size={48} className="text-gold-accent" />
                <h2 className="display text-3xl font-bold uppercase text-white">All players resolved</h2>
                <p className="max-w-md text-steel-300">
                  Every player is sold. Export the results from the <em>Export &amp; Reset</em> tab.
                </p>
              </>
            ) : players.length === 0 ? (
              <>
                <Dices size={48} className="text-steel-400" />
                <h2 className="display text-3xl font-bold uppercase text-white">No players yet</h2>
                <p className="text-steel-300">Import players from Excel or add them manually first.</p>
              </>
            ) : (
              <>
                <p className="panel-title">Stage is empty</p>
                {stats.nextIsRedraw && (
                  <p className="flex items-center gap-2 rounded-lg border border-gold-accent/50 bg-gold-accent/10 px-3 py-2 text-sm text-amber-100">
                    <AlertTriangle size={16} />
                    Round {stats.round} pool is empty. The next draw starts{" "}
                    <strong>
                      Round {stats.round + 1} — Unsold Re-Draw
                    </strong>{" "}
                    with {stats.unsold.length} unsold player{stats.unsold.length === 1 ? "" : "s"}.
                  </p>
                )}
                <button className="btn btn-gold px-8 py-4 text-lg" onClick={draw} disabled={busy !== null}>
                  {busy === "draw" ? <Loader2 className="animate-spin" /> : <Dices />}
                  Draw Next Player
                </button>
                <p className="text-xs text-steel-400">
                  The player is picked at random by the database at the moment you press the button.
                </p>
              </>
            )}
          </div>
        )}
      </div>

      {/* Side column */}
      <aside className="min-w-0 space-y-4">
        <div className="panel p-4">
          <h3 className="panel-title mb-2">Undo last result</h3>
          {lastResult ? (
            <>
              <p className="mb-3 text-sm text-steel-300">
                Last: <span className="text-white">{lastResult.message}</span>
              </p>
              <button
                className="btn btn-danger w-full"
                disabled={busy !== null || Boolean(stats.current)}
                title={stats.current ? "Clear the stage first" : undefined}
                onClick={() =>
                  run("undo", () => adminFetch("/api/admin/undo"), "Undone — player is back on stage.")
                }
              >
                {busy === "undo" ? <Loader2 className="animate-spin" size={16} /> : <Undo2 size={16} />}
                Undo &amp; put back on stage
              </button>
              {stats.current && <p className="mt-2 text-xs text-steel-400">Resolve or return the current player first.</p>}
            </>
          ) : (
            <p className="text-sm text-steel-400">Nothing to undo yet.</p>
          )}
        </div>

        <div className="panel p-4">
          <h3 className="panel-title mb-1">Captains&apos; max bid</h3>
          <p className="mb-3 text-[11px] text-steel-400">
            Purse left − {pts(stats.rules.minBid)} × compulsory slots after this player (squad {stats.rules.minSquad}–
            {stats.rules.maxSquad}).
          </p>
          <ul className="space-y-2">
            {teams.map((t) => {
              const l = stats.limits.get(t.id);
              return (
                <li key={t.id} className="flex items-center gap-2">
                  <TeamBadge team={t} size={26} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm text-white">{t.name}</div>
                    <div className="num text-[11px] text-steel-400">
                      {l?.squad ?? 0}/{stats.rules.maxSquad} players · {pts(t.budget_remaining)} left
                    </div>
                  </div>
                  {l?.canBid ? (
                    <span className="display num text-lg font-bold" style={{ color: t.color }}>
                      {pts(l.maxBid)}
                    </span>
                  ) : (
                    <span className="text-xs font-bold uppercase text-rose-300">{l?.full ? "Full" : "Can't bid"}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </aside>
    </div>
  );
}

function Stat({ label, value, cls }: { label: string; value: number; cls: string }) {
  return (
    <div className="flex items-baseline gap-1.5 rounded-md bg-navy-950/50 px-2.5 py-1">
      <span className={cn("display num text-xl font-bold", cls)}>{value}</span>
      <span className="text-[11px] uppercase tracking-widest text-steel-400">{label}</span>
    </div>
  );
}

function OnStage({
  player,
  teams,
  limits,
  rules,
  initialBid,
  busy,
  run,
}: {
  player: Player;
  teams: Team[];
  limits: Map<string, TeamLimit>;
  rules: SquadRules;
  initialBid: number;
  busy: string | null;
  run: (label: string, fn: () => Promise<unknown>, success?: string) => Promise<void>;
}) {
  // No sale may go below the minimum bid, even for a player with a lower base price.
  const floor = Math.max(player.base_price, rules.minBid);
  const [bid, setBid] = useState(Math.max(initialBid, floor));
  const [manual, setManual] = useState("");
  const [teamId, setTeamId] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const firstSync = useRef(true);

  const maxPurse = Math.max(100000, ...teams.map((t) => t.purse));
  const maxAffordable = Math.max(0, ...teams.map((t) => limits.get(t.id)?.maxBid ?? 0));
  const ladder = useMemo(() => buildLadder(maxPurse), [maxPurse]);
  const options = useMemo(() => {
    const list = ladderFrom(floor, maxPurse, ladder);
    return list.includes(bid) ? list : [...list, bid].sort((a, b) => a - b);
  }, [floor, maxPurse, ladder, bid]);

  const offLadder = !isOnLadder(bid, ladder) && bid !== player.base_price;
  const canAfford = (t: Team) => {
    const l = limits.get(t.id);
    return Boolean(l?.canBid) && bid <= (l?.maxBid ?? 0);
  };
  // A team that can no longer afford the current bid is automatically deselected.
  const pickedTeam = teams.find((t) => t.id === teamId) ?? null;
  const selectedTeam = pickedTeam && canAfford(pickedTeam) ? pickedTeam : null;
  const affordableCount = teams.filter(canAfford).length;

  // Push the bid to the public stage (debounced). Skip the initial value.
  useEffect(() => {
    if (firstSync.current) {
      firstSync.current = false;
      return;
    }
    const t = setTimeout(() => {
      adminFetch("/api/admin/bid", { body: { bid }, quiet: true }).catch(() => {
        /* non-critical: the sale itself carries the price */
      });
    }, 250);
    return () => clearTimeout(t);
  }, [bid]);

  function applyManual() {
    const v = Number(manual.replace(/[,\s]/g, ""));
    if (!Number.isInteger(v) || v < rules.minBid) return;
    setBid(v);
    setManual("");
  }

  const manualValue = Number(manual.replace(/[,\s]/g, ""));
  const manualOff = manual !== "" && Number.isInteger(manualValue) && manualValue > 0 && !isOnLadder(manualValue, ladder);

  return (
    <div className="space-y-4">
      <div className="panel p-4">
        <div className="flex flex-col gap-4 sm:flex-row">
          <PlayerAvatar name={player.name} photoUrl={player.photo_url} size={132} rounded="lg" className="mx-auto sm:mx-0" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="chip border-cyan-accent/60 bg-cyan-accent/15 text-cyan-200">On stage</span>
              {player.round_drawn && <RoundBadge round={player.round_drawn} />}
            </div>
            <h2 className="display mt-1 break-words text-3xl font-extrabold uppercase leading-tight text-white sm:text-4xl">
              {player.name}
            </h2>
            <p className="text-sm text-steel-300">
              {player.position} · {player.preferred_foot || "—"} foot · Age {player.age ?? "—"} · Category {player.category}
            </p>
            <p className="mt-2 text-sm text-steel-400">
              Base price <span className="display num text-xl font-bold text-white">{pts(player.base_price)}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Bid ladder */}
      <div className="panel p-4">
        <h3 className="panel-title mb-3">Final hammer price</h3>
        <div className="flex items-stretch gap-2 [&>.btn]:px-3 sm:[&>.btn]:px-4">
          <button
            className="btn px-4 text-base"
            onClick={() => setBid((b) => prevBid(b, floor, ladder))}
            disabled={bid <= floor}
            aria-label="Previous bid"
          >
            <ChevronDown size={20} /> Prev
          </button>
          <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-gold-accent/60 bg-gold-accent/10 py-2">
            <span className="display num text-4xl font-extrabold text-gold-accent sm:text-5xl">{pts(bid)}</span>
            {offLadder && (
              <span className="flex items-center gap-1 text-xs text-amber-200">
                <AlertTriangle size={12} /> Off-ladder price
              </span>
            )}
          </div>
          <button
            className="btn btn-primary px-4 text-base"
            onClick={() => setBid((b) => nextBid(b, ladder))}
            disabled={nextBid(bid, ladder) === bid}
            aria-label="Next bid"
          >
            <ChevronUp size={20} /> Next
          </button>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="quick">
              Quick select (ladder)
            </label>
            <select id="quick" className="input num" value={bid} onChange={(e) => setBid(Number(e.target.value))}>
              {options.map((v) => (
                <option key={v} value={v} disabled={v > maxAffordable}>
                  {pts(v)}
                  {v === player.base_price ? " (base)" : ""}
                  {!isOnLadder(v, ladder) && v !== player.base_price ? " (custom)" : ""}
                  {v > maxAffordable ? " — above every max bid" : ""}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="manual">
              Manual price override
            </label>
            <div className="flex gap-2">
              <input
                id="manual"
                className="input num"
                inputMode="numeric"
                placeholder="e.g. 13500"
                value={manual}
                onChange={(e) => setManual(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && applyManual()}
              />
              <button className="btn" onClick={applyManual} disabled={!manual}>
                Set
              </button>
            </div>
            {manual !== "" && Number.isInteger(manualValue) && manualValue > 0 && manualValue < rules.minBid && (
              <p className="mt-1 flex items-center gap-1 text-xs text-rose-300">
                <AlertTriangle size={12} /> Minimum bid is {pts(rules.minBid)}.
              </p>
            )}
            {manualOff && (
              <p className="mt-1 flex items-center gap-1 text-xs text-amber-200">
                <AlertTriangle size={12} /> {pts(manualValue)} is not on the increment ladder.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Team selector */}
      <div className="panel p-4">
        <h3 className="panel-title mb-3">Winning team</h3>
        {affordableCount === 0 && (
          <p className="mb-3 flex items-center gap-2 rounded-md border border-danger/50 bg-danger/10 px-3 py-2 text-sm text-rose-200">
            <AlertTriangle size={16} /> {pts(bid)} is above every team&apos;s max bid. Lower the price or mark the player unsold.
          </p>
        )}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {teams.map((t) => {
            const ok = canAfford(t);
            const selected = selectedTeam?.id === t.id;
            return (
              <button
                key={t.id}
                disabled={!ok}
                onClick={() => setTeamId(t.id)}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all",
                  selected ? "bg-navy-700" : "border-steel-600/40 bg-navy-950/40 hover:bg-navy-800",
                  !ok && "cursor-not-allowed opacity-40",
                )}
                style={selected ? { borderColor: t.dark ? "#e2e8f0" : (t.fill ?? t.color), boxShadow: `0 0 0 1px ${t.dark ? "#e2e8f0" : (t.fill ?? t.color)}` } : undefined}
                aria-pressed={selected}
              >
                <TeamBadge team={t} size={32} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-white">{t.name}</div>
                  <div className="num text-xs text-steel-300">
                    max {limits.get(t.id)?.canBid ? pts(limits.get(t.id)?.maxBid) : "—"} ·{" "}
                    {limits.get(t.id)?.squad ?? 0}/{rules.maxSquad} players
                    {!ok && (
                      <span className="text-rose-300">
                        {" "}
                        · {limits.get(t.id)?.full ? "squad full" : "over max bid"}
                      </span>
                    )}
                  </div>
                </div>
                {selected && <Check size={18} style={{ color: t.color }} />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Actions */}
      <div className="panel grid gap-2 p-4 sm:grid-cols-3">
        <button
          className="btn btn-success py-3 text-base sm:col-span-3"
          disabled={!selectedTeam || busy !== null}
          onClick={() => setConfirmOpen(true)}
        >
          <Gavel size={18} />
          {selectedTeam ? `Mark as Sold — ${selectedTeam.name} for ${pts(bid)}` : "Select a winning team to sell"}
        </button>
        <button
          className="btn sm:col-span-2"
          disabled={busy !== null}
          onClick={() => run("unsold", () => adminFetch("/api/admin/unsold", { body: { playerId: player.id } }), `${player.name} marked unsold.`)}
        >
          {busy === "unsold" ? <Loader2 className="animate-spin" size={16} /> : <XCircle size={16} />} Mark as Unsold
        </button>
        <button
          className="btn btn-ghost border-steel-600/40"
          disabled={busy !== null}
          onClick={() => run("return", () => adminFetch("/api/admin/return", { body: { playerId: player.id } }), `${player.name} returned to the pool.`)}
          title="Use if the player was drawn by accident"
        >
          {busy === "return" ? <Loader2 className="animate-spin" size={16} /> : <RotateCcw size={16} />} Return to Pool
        </button>
      </div>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirm sale"
        footer={
          <>
            <button className="btn" onClick={() => setConfirmOpen(false)}>
              Cancel
            </button>
            <button
              className="btn btn-success"
              disabled={!selectedTeam || busy !== null}
              onClick={async () => {
                if (!selectedTeam) return;
                await run(
                  "sell",
                  () => adminFetch("/api/admin/sell", { body: { playerId: player.id, teamId: selectedTeam.id, price: bid } }),
                  `SOLD: ${player.name} → ${selectedTeam.name} for ${pts(bid)}`,
                );
                setConfirmOpen(false);
              }}
            >
              {busy === "sell" ? <Loader2 className="animate-spin" size={16} /> : <Gavel size={16} />} Confirm sale
            </button>
          </>
        }
      >
        {selectedTeam && (
          <div className="flex items-center gap-4">
            <PlayerAvatar name={player.name} photoUrl={player.photo_url} size={64} rounded="lg" />
            <div>
              <p className="text-lg font-semibold text-white">{player.name}</p>
              <p className="flex items-center gap-1.5 text-steel-300">
                to <TeamBadge team={selectedTeam} size={20} /> <strong className="text-white">{selectedTeam.name}</strong>
              </p>
              <p className="display num text-3xl font-extrabold text-gold-accent">{pts(bid)}</p>
              <p className="num text-xs text-steel-400">
                Purse after sale: {pts(selectedTeam.budget_remaining - bid)}
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
