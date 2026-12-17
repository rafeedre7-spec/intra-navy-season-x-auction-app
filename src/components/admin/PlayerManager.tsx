"use client";

import { useMemo, useState } from "react";
import { Pencil, UserPlus } from "lucide-react";
import type { AuctionData, AuctionStats } from "@/hooks/useAuctionData";
import { PlayersDirectory } from "@/components/public/PlayersDirectory";
import { PlayerEditModal } from "./PlayerEditModal";
import type { Notify } from "./Toasts";

export function PlayerManager({ data, stats, notify }: { data: AuctionData; stats: AuctionStats; notify: Notify }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  // Look the player up live so realtime updates (e.g. new photo) show inside the open modal.
  const editing = editingId ? data.players.find((p) => p.id === editingId) ?? null : null;

  const suggestions = useMemo(
    () => ({
      categories: [...new Set(data.players.map((p) => p.category).filter(Boolean))].sort(),
      positions: [...new Set(data.players.map((p) => p.position).filter(Boolean))].sort(),
    }),
    [data.players],
  );

  return (
    <div className="panel p-3 sm:p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="display text-2xl font-bold uppercase text-white">Player pool</h2>
          <p className="text-sm text-steel-400">Edit any card to change details or upload, crop and replace photos.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setCreating(true)}>
          <UserPlus size={16} /> Add player
        </button>
      </div>

      <PlayersDirectory
        players={data.players}
        teamById={stats.teamById}
        renderActions={(p) => (
          <button className="btn px-2.5 py-1 text-xs" onClick={() => setEditingId(p.id)}>
            <Pencil size={13} /> Edit
          </button>
        )}
      />

      <PlayerEditModal
        open={creating || Boolean(editing)}
        player={creating ? null : editing}
        onClose={() => {
          setCreating(false);
          setEditingId(null);
        }}
        notify={notify}
        suggestions={suggestions}
      />
    </div>
  );
}
