"use client";

import { useState } from "react";
import { Loader2, Pencil, Save, Undo2 } from "lucide-react";
import type { AuctionData, AuctionStats } from "@/hooks/useAuctionData";
import type { Player } from "@/lib/types";
import { adminFetch } from "@/lib/admin-client";
import { cn, dateTimeOf, pts } from "@/lib/format";
import { isOnLadder } from "@/lib/ladder";
import { rulesFrom, teamLimit } from "@/lib/rules";
import { Modal } from "@/components/ui/Modal";
import { PlayerAvatar } from "@/components/ui/PlayerAvatar";
import { TeamBadge } from "@/components/ui/TeamBadge";
import type { Notify } from "./Toasts";

export function SalesManager({ data, stats, notify }: { data: AuctionData; stats: AuctionStats; notify: Notify }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const editing = editingId ? data.players.find((p) => p.id === editingId && p.status === "sold") ?? null : null;
  const sold = [...stats.sold].sort((a, b) => (b.sold_at ?? "").localeCompare(a.sold_at ?? ""));
  const lastResult = data.logs.find((l) => (l.type === "SOLD" || l.type === "UNSOLD") && !l.undone);

  async function undo() {
    setBusy(true);
    try {
      await adminFetch("/api/admin/undo");
      notify("ok", "Undone — the player is back on stage. Record the correct result in Auction Control.");
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Undo failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="panel flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="display text-2xl font-bold uppercase text-white">Undo last action</h2>
          <p className="text-sm text-steel-400">
            {lastResult ? (
              <>
                Last result: <span className="text-white">{lastResult.message}</span>. Undo refunds the purse and puts the
                player back on stage.
              </>
            ) : (
              "Nothing to undo yet."
            )}
          </p>
        </div>
        <button className="btn btn-danger" onClick={undo} disabled={busy || !lastResult || Boolean(stats.current)}>
          {busy ? <Loader2 className="animate-spin" size={16} /> : <Undo2 size={16} />} Undo last result
        </button>
        {stats.current && lastResult && (
          <p className="w-full text-xs text-amber-200">A player is on stage — mark them or return them to the pool before undoing.</p>
        )}
      </div>

      <div className="panel p-3 sm:p-4">
        <h2 className="display mb-3 text-2xl font-bold uppercase text-white">Completed sales ({sold.length})</h2>
        {sold.length === 0 ? (
          <p className="py-6 text-center text-steel-400">No sales yet.</p>
        ) : (
          <ul className="divide-y divide-steel-600/20">
            {sold.map((p) => {
              const t = stats.teamById.get(p.team_id ?? "");
              return (
                <li key={p.id} className="flex items-center gap-3 py-2.5">
                  <PlayerAvatar name={p.name} photoUrl={p.photo_url} size={40} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold text-white">{p.name}</div>
                    <div className="flex items-center gap-1.5 truncate text-xs text-steel-400">
                      <TeamBadge team={t} size={14} /> {t?.name ?? "—"} · R{p.round_drawn ?? 1} ·{" "}
                      {p.sold_at ? dateTimeOf(p.sold_at) : ""}
                    </div>
                  </div>
                  <span className="display num text-lg font-bold text-gold-accent">{pts(p.sold_price)}</span>
                  <button className="btn px-2.5 py-1 text-xs" onClick={() => setEditingId(p.id)}>
                    <Pencil size={13} /> Edit
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <Modal open={Boolean(editing)} onClose={() => setEditingId(null)} title="Edit completed sale">
        {editing && <EditSale key={editing.id} player={editing} data={data} notify={notify} onClose={() => setEditingId(null)} />}
      </Modal>
    </div>
  );
}

function EditSale({ player, data, notify, onClose }: { player: Player; data: AuctionData; notify: Notify; onClose: () => void }) {
  const [teamId, setTeamId] = useState(player.team_id ?? "");
  const [price, setPrice] = useState(String(player.sold_price ?? ""));
  const [busy, setBusy] = useState<string | null>(null);
  const value = Number(price.replace(/[,\s]/g, ""));
  const validPrice = Number.isInteger(value) && value >= rulesFrom(data.state).minBid;

  const rules = rulesFrom(data.state);
  // Same as public.team_max_bid(team, player): treat this sale as if it had not happened.
  const limitFor = (tid: string) => {
    const t = data.teams.find((x) => x.id === tid);
    if (!t) return null;
    const remaining = t.budget_remaining + (tid === player.team_id ? player.sold_price ?? 0 : 0);
    const squad = data.players.filter((p) => p.status === "sold" && p.team_id === tid && p.id !== player.id).length;
    return teamLimit(remaining, squad, rules);
  };
  const available = (tid: string) => limitFor(tid)?.maxBid ?? 0;
  const overBudget = validPrice && teamId && value > available(teamId);

  async function act(label: string, body: unknown, msg: string) {
    setBusy(label);
    try {
      await adminFetch("/api/admin/sale", { body });
      notify("ok", msg);
      onClose();
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <PlayerAvatar name={player.name} photoUrl={player.photo_url} size={56} rounded="lg" />
        <div>
          <div className="text-lg font-semibold text-white">{player.name}</div>
          <div className="text-sm text-steel-400">
            Currently {pts(player.sold_price)} · base {pts(player.base_price)}
          </div>
        </div>
      </div>
      <div>
        <span className="label">Team</span>
        <div className="grid gap-1.5">
          {data.teams.map((t) => {
            const avail = available(t.id);
            const ok = !limitFor(t.id)?.full && (!validPrice || value <= avail);
            return (
              <label
                key={t.id}
                className={cn(
                  "flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2",
                  teamId === t.id ? "border-cyan-accent bg-cyan-accent/10" : "border-steel-600/40",
                  !ok && "opacity-50",
                )}
              >
                <input type="radio" name="team" checked={teamId === t.id} onChange={() => setTeamId(t.id)} className="accent-cyan-400" disabled={!ok} />
                <TeamBadge team={t} size={22} />
                <span className="flex-1 text-white">{t.name}</span>
                <span className="num text-xs text-steel-300">
                  {limitFor(t.id)?.full ? "squad full" : `max bid ${pts(avail)}`}
                </span>
              </label>
            );
          })}
        </div>
      </div>
      <div>
        <label className="label" htmlFor="sp">Sold price</label>
        <input id="sp" className="input num" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} />
        {validPrice && !isOnLadder(value) && <p className="mt-1 text-xs text-amber-200">Note: {pts(value)} is off the increment ladder.</p>}
        {overBudget && <p className="mt-1 text-xs text-rose-300">{pts(value)} is above this team&apos;s max bid.</p>}
        {price !== "" && Number.isInteger(value) && value > 0 && !validPrice && (
          <p className="mt-1 text-xs text-rose-300">Minimum bid is {pts(rules.minBid)}.</p>
        )}
      </div>
      <button
        className="btn btn-primary w-full"
        disabled={!validPrice || !teamId || Boolean(overBudget) || busy !== null}
        onClick={() => act("save", { action: "edit", playerId: player.id, teamId, price: value }, "Sale updated and purses recalculated.")}
      >
        {busy === "save" ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />} Save sale changes
      </button>
      <div className="rounded-lg border border-danger/40 p-3">
        <p className="mb-2 text-sm text-steel-300">Cancel this sale entirely (refunds {pts(player.sold_price)}):</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <button
            className="btn btn-danger"
            disabled={busy !== null}
            onClick={() => act("unsold", { action: "cancel", playerId: player.id, target: "unsold" }, `${player.name} moved to Unsold.`)}
          >
            Cancel → Unsold pool
          </button>
          <button
            className="btn btn-danger"
            disabled={busy !== null}
            onClick={() => act("pool", { action: "cancel", playerId: player.id, target: "available" }, `${player.name} returned to the draw pool.`)}
          >
            Cancel → Draw pool
          </button>
        </div>
      </div>
    </div>
  );
}
