"use client";

import * as XLSX from "xlsx";
import type { Player, Team } from "./types";
import { PLAYER_COLUMNS } from "./validate";
import { DEFAULT_RULES, teamLimit, type SquadRules } from "./rules";

/** Downloads a template .xlsx with the exact headers and a few example rows. */
export function downloadTemplate() {
  const rows = [
    { Name: "Arif Rahman", "Base Price": 1000, Position: "Forward", "Preferred Foot": "Right", Age: 24, Category: "A" },
    { Name: "Tanvir Hossain", "Base Price": 500, Position: "Midfielder", "Preferred Foot": "Left", Age: 21, Category: "B" },
    { Name: "Sabbir Ahmed", "Base Price": 2000, Position: "Goalkeeper", "Preferred Foot": "Both", Age: 28, Category: "Icon" },
  ];
  const ws = XLSX.utils.json_to_sheet(rows, { header: [...PLAYER_COLUMNS] });
  ws["!cols"] = [{ wch: 24 }, { wch: 12 }, { wch: 14 }, { wch: 15 }, { wch: 8 }, { wch: 12 }];
  const notes = XLSX.utils.aoa_to_sheet([
    ["How to fill this template"],
    ["Name — required"],
    ["Base Price — required, whole number (e.g. 500, 1000, 2000)"],
    ["Position — required (e.g. Forward, Midfielder, Defender, Goalkeeper)"],
    ["Preferred Foot — Right / Left / Both"],
    ["Age — whole number (optional)"],
    ["Category — required (e.g. Icon, A, B, C)"],
    ["Keep the header row exactly as is. Delete the example rows before uploading."],
  ]);
  notes["!cols"] = [{ wch: 80 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Players");
  XLSX.utils.book_append_sheet(wb, notes, "Instructions");
  XLSX.writeFile(wb, "intra-navy-season-x-players-template.xlsx");
}

export interface RawRow {
  name?: unknown;
  base_price?: unknown;
  position?: unknown;
  preferred_foot?: unknown;
  age?: unknown;
  category?: unknown;
}

const HEADER_MAP: Record<string, keyof RawRow> = {
  name: "name",
  playername: "name",
  player: "name",
  baseprice: "base_price",
  base: "base_price",
  price: "base_price",
  position: "position",
  pos: "position",
  preferredfoot: "preferred_foot",
  foot: "preferred_foot",
  age: "age",
  category: "category",
  cat: "category",
};

/** Parses .xlsx / .xls / .csv (first sheet) into raw rows, mapping headers case-insensitively. */
export async function parsePlayersFile(file: File): Promise<RawRow[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array" });
  const sheetName = wb.SheetNames.find((n) => n.toLowerCase() === "players") ?? wb.SheetNames[0];
  if (!sheetName) return [];
  const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[sheetName], { defval: "", raw: true });
  return json
    .map((r) => {
      const out: RawRow = {};
      for (const [k, v] of Object.entries(r)) {
        const key = HEADER_MAP[k.toLowerCase().replace(/[^a-z]/g, "")];
        if (key) out[key] = v;
      }
      return out;
    })
    .filter((r) => Object.values(r).some((v) => String(v ?? "").trim() !== ""));
}

/** Exports final results: Summary, Team Squads, Sold Players, Unsold Players. */
export function exportResults(teams: Team[], players: Player[], round: number, rules: SquadRules = DEFAULT_RULES) {
  const teamName = new Map(teams.map((t) => [t.id, t.name]));
  const sold = players.filter((p) => p.status === "sold");
  const wb = XLSX.utils.book_new();

  const summary = [
    ["Intra Navy Season X — Auction Results"],
    ["Exported", new Date().toLocaleString()],
    ["Current round", round],
    ["Total players", players.length],
    ["Sold", sold.length],
    ["Unsold", players.filter((p) => p.status === "unsold").length],
    ["Still in pool", players.filter((p) => p.status === "available" || p.status === "drawn").length],
    ["Total spent", sold.reduce((s, p) => s + (p.sold_price ?? 0), 0)],
    [],
    [`Squad rules: ${rules.minSquad}–${rules.maxSquad} players, minimum bid ${rules.minBid}`],
    [],
    ["Team", "Purse", "Spent", "Remaining", "Players", "Still needed", "Max bid now", "% Spent", "Most expensive"],
    ...teams.map((t) => {
      const squad = sold.filter((p) => p.team_id === t.id).sort((a, b) => (b.sold_price ?? 0) - (a.sold_price ?? 0));
      const limit = teamLimit(t.budget_remaining, squad.length, rules);
      return [
        t.name,
        t.purse,
        t.budget_spent,
        t.budget_remaining,
        squad.length,
        limit.needed,
        limit.full ? "Squad full" : limit.maxBid,
        t.purse ? Math.round((t.budget_spent / t.purse) * 1000) / 10 : 0,
        squad[0] ? `${squad[0].name} (${squad[0].sold_price})` : "",
      ];
    }),
  ];
  const ws1 = XLSX.utils.aoa_to_sheet(summary);
  ws1["!cols"] = [{ wch: 22 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 12 }, { wch: 13 }, { wch: 10 }, { wch: 30 }];
  XLSX.utils.book_append_sheet(wb, ws1, "Summary");

  const squads: unknown[][] = [["Team", "Player", "Position", "Category", "Preferred Foot", "Age", "Base Price", "Sold Price", "Round"]];
  for (const t of teams) {
    const squad = sold.filter((p) => p.team_id === t.id).sort((a, b) => (b.sold_price ?? 0) - (a.sold_price ?? 0));
    for (const p of squad) {
      squads.push([t.name, p.name, p.position, p.category, p.preferred_foot, p.age ?? "", p.base_price, p.sold_price, p.round_drawn ?? ""]);
    }
    if (squad.length === 0) squads.push([t.name, "(no players)"]);
    squads.push([]);
  }
  const ws2 = XLSX.utils.aoa_to_sheet(squads);
  ws2["!cols"] = [{ wch: 18 }, { wch: 24 }, { wch: 14 }, { wch: 12 }, { wch: 14 }, { wch: 6 }, { wch: 11 }, { wch: 11 }, { wch: 7 }];
  XLSX.utils.book_append_sheet(wb, ws2, "Team Squads");

  const ws3 = XLSX.utils.json_to_sheet(
    sold
      .sort((a, b) => (b.sold_price ?? 0) - (a.sold_price ?? 0))
      .map((p) => ({
        Name: p.name,
        Team: teamName.get(p.team_id ?? "") ?? "",
        "Sold Price": p.sold_price,
        "Base Price": p.base_price,
        Position: p.position,
        Category: p.category,
        "Preferred Foot": p.preferred_foot,
        Age: p.age ?? "",
        Round: p.round_drawn ?? "",
        "Sold At": p.sold_at ? new Date(p.sold_at).toLocaleString() : "",
      })),
  );
  XLSX.utils.book_append_sheet(wb, ws3, "Sold Players");

  const ws4 = XLSX.utils.json_to_sheet(
    players
      .filter((p) => p.status !== "sold")
      .map((p) => ({
        Name: p.name,
        Status: p.status === "unsold" ? "Unsold" : p.status === "drawn" ? "On stage" : "Not yet drawn",
        "Base Price": p.base_price,
        Position: p.position,
        Category: p.category,
        "Preferred Foot": p.preferred_foot,
        Age: p.age ?? "",
      })),
  );
  XLSX.utils.book_append_sheet(wb, ws4, "Unsold Players");

  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
  XLSX.writeFile(wb, `intra-navy-season-x-results-${stamp}.xlsx`);
}
