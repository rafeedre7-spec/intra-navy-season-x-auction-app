"use client";

import { useState } from "react";
import { AlertTriangle, FileDown, Loader2, RotateCcw, Trash2 } from "lucide-react";
import type { AuctionData, AuctionStats } from "@/hooks/useAuctionData";
import { adminFetch } from "@/lib/admin-client";
import { exportResults } from "@/lib/excel";
import { Modal } from "@/components/ui/Modal";
import type { Notify } from "./Toasts";

type Mode = "sales" | "all";

export function SettingsPanel({ data, stats, notify }: { data: AuctionData; stats: AuctionStats; notify: Notify }) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);

  async function reset() {
    if (!mode) return;
    setBusy(true);
    try {
      await adminFetch("/api/admin/reset", { body: { mode, confirm: typed } });
      notify("ok", mode === "all" ? "Auction reset and all players cleared." : "All bids and sales reset.");
      setMode(null);
      setTyped("");
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Reset failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="panel p-4">
        <h2 className="display text-2xl font-bold uppercase text-white">Export final results</h2>
        <p className="mb-3 text-sm text-steel-400">
          Downloads an .xlsx workbook with sheets: Summary, Team Squads, Sold Players, Unsold Players.
        </p>
        <button
          className="btn btn-primary"
          disabled={data.players.length === 0}
          onClick={() => exportResults(data.teams, data.players, stats.round, stats.rules)}
        >
          <FileDown size={16} /> Export results (.xlsx)
        </button>
      </div>

      <div className="panel border-danger/50 p-4">
        <h2 className="display flex items-center gap-2 text-2xl font-bold uppercase text-rose-300">
          <AlertTriangle size={20} /> Danger zone
        </h2>
        <p className="mb-3 text-sm text-steel-400">These actions cannot be undone. Export results first if you need them.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-danger/40 p-3">
            <h3 className="font-semibold text-white">Reset bids / sales only</h3>
            <p className="mb-3 text-xs text-steel-400">
              Refunds every team to their full purse, returns all players to the draw pool, sets Round 1 and clears the activity log.
              Players and photos are kept.
            </p>
            <button className="btn btn-danger w-full" onClick={() => setMode("sales")}>
              <RotateCcw size={16} /> Reset auction progress
            </button>
          </div>
          <div className="rounded-lg border border-danger/40 p-3">
            <h3 className="font-semibold text-white">Clear all players too</h3>
            <p className="mb-3 text-xs text-steel-400">
              Everything above, plus deletes every player and their uploaded photos. Teams are kept.
            </p>
            <button className="btn btn-danger w-full" onClick={() => setMode("all")}>
              <Trash2 size={16} /> Reset &amp; delete all players
            </button>
          </div>
        </div>
      </div>

      <Modal
        open={mode !== null}
        onClose={() => {
          setMode(null);
          setTyped("");
        }}
        title={mode === "all" ? "Reset & delete all players" : "Reset auction progress"}
        footer={
          <>
            <button className="btn" onClick={() => { setMode(null); setTyped(""); }}>
              Cancel
            </button>
            <button className="btn btn-danger" disabled={typed !== "RESET" || busy} onClick={reset}>
              {busy ? <Loader2 className="animate-spin" size={16} /> : <AlertTriangle size={16} />} Confirm reset
            </button>
          </>
        }
      >
        <p className="text-sm text-steel-300">
          {mode === "all"
            ? `This permanently deletes all ${data.players.length} players, their photos, every sale and the activity log.`
            : `This cancels ${stats.sold.length} sales, refunds all purses and returns every player to the draw pool.`}
        </p>
        <label className="label mt-4" htmlFor="confirm">
          Type <span className="text-rose-300">RESET</span> to confirm
        </label>
        <input id="confirm" className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
      </Modal>
    </div>
  );
}
