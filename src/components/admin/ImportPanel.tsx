"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Loader2, Upload, X } from "lucide-react";
import type { AuctionData } from "@/hooks/useAuctionData";
import { adminFetch } from "@/lib/admin-client";
import { downloadTemplate, parsePlayersFile } from "@/lib/excel";
import { validatePlayer } from "@/lib/validate";
import { cn, pts } from "@/lib/format";
import type { Notify } from "./Toasts";

type Mode = "append" | "replace";

export function ImportPanel({ data, notify, onDone }: { data: AuctionData; notify: Notify; onDone: () => void }) {
  const [fileName, setFileName] = useState<string | null>(null);
  const [rows, setRows] = useState<ReturnType<typeof validatePlayer>[]>([]);
  const [mode, setMode] = useState<Mode>("append");
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const valid = useMemo(() => rows.filter((r) => r.errors.length === 0), [rows]);
  const invalid = rows.length - valid.length;
  const undrawn = data.players.filter((p) => p.status === "available").length;

  const duplicateNames = useMemo(() => {
    const existing = new Set(
      (mode === "replace" ? data.players.filter((p) => p.status !== "available") : data.players).map((p) =>
        p.name.trim().toLowerCase(),
      ),
    );
    const seen = new Set<string>();
    const dupes = new Set<string>();
    for (const r of valid) {
      const n = r.value.name.toLowerCase();
      if (existing.has(n) || seen.has(n)) dupes.add(n);
      seen.add(n);
    }
    return dupes;
  }, [valid, data.players, mode]);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setParsing(true);
    setParseError(null);
    try {
      const raw = await parsePlayersFile(file);
      if (raw.length === 0) throw new Error("No player rows found. Check that the first row contains the column headers.");
      setRows(raw.map((r) => validatePlayer(r as Record<string, unknown>)));
      setFileName(file.name);
    } catch (err) {
      setRows([]);
      setFileName(null);
      setParseError(err instanceof Error ? err.message : "Could not read this file.");
    } finally {
      setParsing(false);
    }
  }

  async function commit() {
    setImporting(true);
    try {
      const res = await adminFetch<{ inserted: number }>("/api/admin/import", {
        body: { rows: valid.map((r) => r.value), replace: mode === "replace" },
      });
      notify("ok", `${res.inserted} players imported${invalid ? ` (${invalid} invalid rows skipped)` : ""}.`);
      setRows([]);
      setFileName(null);
      onDone();
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Import failed");
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="panel p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="display text-2xl font-bold uppercase text-white">Bulk import from Excel</h2>
            <p className="text-sm text-steel-400">
              Accepts <code>.xlsx</code>, <code>.xls</code> and <code>.csv</code>. Columns: Name, Base Price, Position,
              Preferred Foot, Age, Category.
            </p>
          </div>
          <button className="btn" onClick={downloadTemplate}>
            <Download size={16} /> Download Sample Excel File
          </button>
        </div>

        <label
          className={cn(
            "mt-4 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-steel-500/50 bg-navy-950/40 px-4 py-8 text-center hover:border-cyan-accent/60",
            parsing && "pointer-events-none opacity-60",
          )}
        >
          {parsing ? <Loader2 className="animate-spin text-cyan-accent" size={28} /> : <Upload className="text-cyan-accent" size={28} />}
          <span className="font-semibold text-white">{fileName ?? "Choose a spreadsheet to preview"}</span>
          <span className="text-xs text-steel-400">Nothing is saved until you confirm the import.</span>
          <input
            type="file"
            className="hidden"
            accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
            onChange={onFile}
          />
        </label>
        {parseError && <p className="mt-2 text-sm text-rose-300">{parseError}</p>}
      </div>

      {rows.length > 0 && (
        <div className="panel p-4">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <FileSpreadsheet className="text-cyan-accent" size={18} />
            <span className="font-semibold text-white">Preview</span>
            <span className="chip border-live/50 text-green-200">
              <CheckCircle2 size={12} /> {valid.length} valid
            </span>
            {invalid > 0 && (
              <span className="chip border-danger/50 text-rose-200">
                <AlertTriangle size={12} /> {invalid} with errors (will be skipped)
              </span>
            )}
            {duplicateNames.size > 0 && (
              <span className="chip border-amber-400/50 text-amber-200" title="Names already in the pool or repeated in the file">
                {duplicateNames.size} possible duplicate name{duplicateNames.size === 1 ? "" : "s"}
              </span>
            )}
            <button className="btn btn-ghost ml-auto px-2 text-xs" onClick={() => { setRows([]); setFileName(null); }}>
              <X size={14} /> Discard
            </button>
          </div>

          <div className="scroll-thin max-h-[420px] overflow-auto rounded-lg border border-steel-600/30">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-navy-950 text-[11px] uppercase tracking-wider text-steel-400">
                <tr>
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">Name</th>
                  <th className="px-3 py-2 text-right">Base Price</th>
                  <th className="px-3 py-2">Position</th>
                  <th className="px-3 py-2">Foot</th>
                  <th className="px-3 py-2 text-right">Age</th>
                  <th className="px-3 py-2">Category</th>
                  <th className="px-3 py-2">Issues</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const bad = r.errors.length > 0;
                  const dupe = !bad && duplicateNames.has(r.value.name.toLowerCase());
                  return (
                    <tr key={i} className={cn("border-t border-steel-600/20", bad && "bg-danger/10", dupe && "bg-amber-400/5")}>
                      <td className="num px-3 py-1.5 text-steel-400">{i + 2}</td>
                      <td className={cn("px-3 py-1.5", !r.value.name && "text-rose-300")}>{r.value.name || "(missing)"}</td>
                      <td className="num px-3 py-1.5 text-right">{pts(r.value.base_price)}</td>
                      <td className="px-3 py-1.5">{r.value.position}</td>
                      <td className="px-3 py-1.5">{r.value.preferred_foot}</td>
                      <td className="num px-3 py-1.5 text-right">{r.value.age ?? ""}</td>
                      <td className="px-3 py-1.5">{r.value.category}</td>
                      <td className="px-3 py-1.5 text-xs">
                        {bad ? (
                          <span className="text-rose-300">{r.errors.join("; ")}</span>
                        ) : dupe ? (
                          <span className="text-amber-200">Duplicate name</span>
                        ) : (
                          <span className="text-green-300">OK</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-1 text-xs text-steel-500"># = spreadsheet row number</p>

          <fieldset className="mt-4 grid gap-2 sm:grid-cols-2">
            <legend className="label">Import mode</legend>
            {(
              [
                ["append", "Append to existing pool", `Keep all ${data.players.length} current players and add these.`],
                [
                  "replace",
                  "Replace all undrawn players",
                  `Delete the ${undrawn} player${undrawn === 1 ? "" : "s"} not yet drawn, then add these. Sold, unsold and on-stage players are kept.`,
                ],
              ] as const
            ).map(([value, label, help]) => (
              <label
                key={value}
                className={cn(
                  "flex cursor-pointer gap-3 rounded-lg border px-3 py-2.5",
                  mode === value ? "border-cyan-accent bg-cyan-accent/10" : "border-steel-600/40 bg-navy-950/40",
                )}
              >
                <input type="radio" name="mode" checked={mode === value} onChange={() => setMode(value)} className="mt-1 accent-cyan-400" />
                <span>
                  <span className="block font-semibold text-white">{label}</span>
                  <span className="text-xs text-steel-400">{help}</span>
                </span>
              </label>
            ))}
          </fieldset>

          <div className="mt-4 flex justify-end">
            <button className="btn btn-primary" onClick={commit} disabled={importing || valid.length === 0}>
              {importing ? <Loader2 className="animate-spin" size={16} /> : <Upload size={16} />}
              Import {valid.length} player{valid.length === 1 ? "" : "s"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
