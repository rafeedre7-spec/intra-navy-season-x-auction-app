"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Search, X } from "lucide-react";
import type { Player, PlayerStatus, Team } from "@/lib/types";
import { cn, pts } from "@/lib/format";
import { PlayerAvatar } from "@/components/ui/PlayerAvatar";
import { StatusChip } from "@/components/ui/Chips";
import { TeamBadge } from "@/components/ui/TeamBadge";

/** Sortable columns. Deliberately NO draw-order / round / timestamp sort, to avoid revealing sequence. */
type SortKey = "name" | "base_price" | "position" | "category" | "age" | "status" | "sold_price";

const STATUSES: Array<{ value: PlayerStatus | ""; label: string }> = [
  { value: "", label: "All statuses" },
  { value: "available", label: "In Pool" },
  { value: "drawn", label: "On Stage" },
  { value: "sold", label: "Sold" },
  { value: "unsold", label: "Unsold" },
];

function uniq(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

export function PlayersDirectory({
  players,
  teamById,
  renderActions,
}: {
  players: Player[];
  teamById: Map<string, Team>;
  /** Optional per-row admin actions (used by the admin panel). */
  renderActions?: (p: Player) => React.ReactNode;
}) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<PlayerStatus | "">("");
  const [category, setCategory] = useState("");
  const [position, setPosition] = useState("");
  const [foot, setFoot] = useState("");
  const [team, setTeam] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "name", dir: 1 });

  const categories = useMemo(() => uniq(players.map((p) => p.category)), [players]);
  const positions = useMemo(() => uniq(players.map((p) => p.position)), [players]);
  const feet = useMemo(() => uniq(players.map((p) => p.preferred_foot)), [players]);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const filtered = players.filter(
      (p) =>
        (!needle || p.name.toLowerCase().includes(needle)) &&
        (!status || p.status === status) &&
        (!category || p.category === category) &&
        (!position || p.position === position) &&
        (!foot || p.preferred_foot === foot) &&
        (!team || p.team_id === team),
    );
    const { key, dir } = sort;
    return filtered.sort((a, b) => {
      const av = a[key];
      const bv = b[key];
      let c: number;
      if (typeof av === "number" || typeof bv === "number") {
        c = ((av as number | null) ?? -1) - ((bv as number | null) ?? -1);
      } else {
        c = String(av ?? "").localeCompare(String(bv ?? ""), undefined, { sensitivity: "base" });
      }
      return c * dir || a.name.localeCompare(b.name);
    });
  }, [players, q, status, category, position, foot, team, sort]);

  const filtersActive = q || status || category || position || foot || team;

  // Plain render helper (not a component) so it isn't re-created as a component each render.
  const th = (k: SortKey, label: string, className?: string) => {
    const active = sort.key === k;
    return (
      <th key={k} className={cn("px-3 py-2 font-semibold", className)}>
        <button
          className={cn("inline-flex items-center gap-1 uppercase tracking-wider", active ? "text-cyan-accent" : "hover:text-white")}
          onClick={() => setSort((s) => ({ key: k, dir: s.key === k ? (s.dir === 1 ? -1 : 1) : 1 }))}
        >
          {label}
          {active && (sort.dir === 1 ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
        </button>
      </th>
    );
  };

  return (
    <div>
      <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-7">
        <div className="relative col-span-2 md:col-span-4 xl:col-span-2">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-steel-400" />
          <input
            className="input pl-9"
            placeholder="Search players by name…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search players"
          />
        </div>
        <select className="input" value={status} onChange={(e) => setStatus(e.target.value as PlayerStatus | "")} aria-label="Status">
          {STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <select className="input" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select className="input" value={position} onChange={(e) => setPosition(e.target.value)} aria-label="Position">
          <option value="">All positions</option>
          {positions.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select className="input" value={foot} onChange={(e) => setFoot(e.target.value)} aria-label="Preferred foot">
          <option value="">Any foot</option>
          {feet.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select className="input" value={team} onChange={(e) => setTeam(e.target.value)} aria-label="Team">
          <option value="">All teams</option>
          {[...teamById.values()].map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </div>

      <div className="mb-2 flex items-center justify-between text-xs text-steel-400">
        <span>
          Showing <span className="num font-semibold text-steel-200">{rows.length}</span> of{" "}
          <span className="num">{players.length}</span> players
        </span>
        {filtersActive && (
          <button
            className="inline-flex items-center gap-1 text-cyan-accent hover:underline"
            onClick={() => {
              setQ("");
              setStatus("");
              setCategory("");
              setPosition("");
              setFoot("");
              setTeam("");
            }}
          >
            <X size={12} /> Clear filters
          </button>
        )}
      </div>

      {players.length === 0 ? (
        <p className="rounded-lg border border-dashed border-steel-600/50 py-10 text-center text-steel-400">
          No players have been added yet.
        </p>
      ) : (
        <>
          {/* Mobile: cards */}
          <ul className="space-y-2 md:hidden">
            {rows.map((p) => {
              const t = p.team_id ? teamById.get(p.team_id) : undefined;
              return (
                <li key={p.id} className="flex items-center gap-3 rounded-lg border border-steel-600/30 bg-navy-950/40 p-2.5">
                  <PlayerAvatar name={p.name} photoUrl={p.photo_url} size={44} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-semibold text-white">{p.name}</span>
                    </div>
                    <div className="truncate text-xs text-steel-400">
                      {p.position} · {p.category} · {p.preferred_foot || "—"} · {p.age ?? "—"}y
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <StatusChip status={p.status} />
                      {t && (
                        <span className="flex items-center gap-1 text-xs text-steel-300">
                          <TeamBadge team={t} size={14} /> {t.short_code}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="display num text-base font-bold text-white">
                      {p.status === "sold" ? pts(p.sold_price) : pts(p.base_price)}
                    </div>
                    <div className="text-[11px] uppercase tracking-wider text-steel-400">{p.status === "sold" ? "Sold" : "Base"}</div>
                    {renderActions && <div className="mt-1">{renderActions(p)}</div>}
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Desktop: table */}
          <div className="scroll-thin hidden overflow-x-auto rounded-lg border border-steel-600/30 md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-navy-950/70 text-[11px] text-steel-400">
                <tr>
                  {th("name", "Player")}
                  {th("position", "Position")}
                  <th className="px-3 py-2 font-semibold uppercase tracking-wider">Foot</th>
                  {th("age", "Age", "text-right")}
                  {th("category", "Category")}
                  {th("base_price", "Base", "text-right")}
                  {th("status", "Status")}
                  <th className="px-3 py-2 font-semibold uppercase tracking-wider">Team</th>
                  {th("sold_price", "Sold For", "text-right")}
                  {renderActions && <th className="px-3 py-2" />}
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => {
                  const t = p.team_id ? teamById.get(p.team_id) : undefined;
                  return (
                    <tr key={p.id} className="border-t border-steel-600/20 hover:bg-navy-800/40">
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2.5">
                          <PlayerAvatar name={p.name} photoUrl={p.photo_url} size={32} />
                          <span className="font-semibold text-white">{p.name}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2">{p.position}</td>
                      <td className="px-3 py-2">{p.preferred_foot || "—"}</td>
                      <td className="num px-3 py-2 text-right">{p.age ?? "—"}</td>
                      <td className="px-3 py-2">{p.category}</td>
                      <td className="num px-3 py-2 text-right">{pts(p.base_price)}</td>
                      <td className="px-3 py-2">
                        <StatusChip status={p.status} />
                      </td>
                      <td className="px-3 py-2">
                        {t ? (
                          <span className="flex items-center gap-1.5">
                            <TeamBadge team={t} size={18} /> {t.name}
                          </span>
                        ) : (
                          <span className="text-steel-500">—</span>
                        )}
                      </td>
                      <td className="num px-3 py-2 text-right font-semibold text-gold-accent">
                        {p.status === "sold" ? pts(p.sold_price) : ""}
                      </td>
                      {renderActions && <td className="px-3 py-2 text-right">{renderActions(p)}</td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
