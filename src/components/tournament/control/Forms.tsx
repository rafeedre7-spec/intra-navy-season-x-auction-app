"use client";

import { useState } from "react";
import { Save, Trash2, Wand2 } from "lucide-react";
import type { Team } from "@/lib/types";
import { STAGES, type Match } from "@/lib/tournament";
import type { Runner } from "./ControlPanel";

/** ISO → value for <input type="datetime-local"> in the device's time zone. */
export function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalInput(v: string): string {
  return v ? new Date(v).toISOString() : "";
}

export function FixtureTools({ run, busy, hasFixtures }: { run: Runner; busy: boolean; hasFixtures: boolean }) {
  const [startAt, setStartAt] = useState("2026-12-25T09:00");
  const [slot, setSlot] = useState(50);
  const [perDay, setPerDay] = useState(6);
  const [half, setHalf] = useState(20);
  const [onField, setOnField] = useState(7);
  const [venue, setVenue] = useState("");
  const [includeFinal, setIncludeFinal] = useState(true);
  const [replace, setReplace] = useState(false);

  return (
    <div className="panel space-y-4 p-4 sm:p-5">
      <div>
        <h2 className="display text-xl font-bold uppercase text-white">Generate fixtures</h2>
        <p className="text-sm text-steel-400">
          Creates a single round robin (every team plays every other team once: 10 matches for 5 teams), ordered so no team plays
          two matches back-to-back, plus an optional Final (Group 1st v Group 2nd). You can edit any match afterwards.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="First kick-off">
          <input type="datetime-local" className="input" value={startAt} onChange={(e) => setStartAt(e.target.value)} />
        </Field>
        <Field label="Slot per match (min)" hint="Kick-off to next kick-off">
          <input type="number" className="input" min={10} max={300} value={slot} onChange={(e) => setSlot(+e.target.value)} />
        </Field>
        <Field label="Matches per day" hint="The rest roll to the next day, same start time">
          <input type="number" className="input" min={1} max={20} value={perDay} onChange={(e) => setPerDay(+e.target.value)} />
        </Field>
        <Field label="Half length (min)">
          <input type="number" className="input" min={1} max={60} value={half} onChange={(e) => setHalf(+e.target.value)} />
        </Field>
        <Field label="Players on the pitch">
          <input type="number" className="input" min={3} max={11} value={onField} onChange={(e) => setOnField(+e.target.value)} />
        </Field>
        <Field label="Venue">
          <input className="input" value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="e.g. Navy Ground" />
        </Field>
      </div>
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={includeFinal} onChange={(e) => setIncludeFinal(e.target.checked)} /> Add a Final
        </label>
        {hasFixtures && (
          <label className="flex items-center gap-2 text-amber-200">
            <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} /> Replace scheduled fixtures
          </label>
        )}
      </div>
      <button
        className="btn btn-primary"
        disabled={busy || (hasFixtures && !replace)}
        onClick={() =>
          run(
            {
              action: "generate_fixtures",
              startAt: fromLocalInput(startAt),
              slotMinutes: slot,
              perDay,
              halfMinutes: half,
              playersOnField: onField,
              venue,
              includeFinal,
              replace,
            },
            "Fixtures generated.",
          )
        }
      >
        <Wand2 size={16} /> Generate fixtures
      </button>
    </div>
  );
}

export function MatchForm({ match, teams, run, busy }: { match?: Match; teams: Team[]; run: Runner; busy: boolean }) {
  const [f, setF] = useState(() => ({
    match_no: match?.match_no ?? 0,
    stage: match?.stage ?? "Group",
    round_label: match?.round_label ?? "",
    home_team_id: match?.home_team_id ?? "",
    away_team_id: match?.away_team_id ?? "",
    home_label: match?.home_label ?? "",
    away_label: match?.away_label ?? "",
    kickoff_at: toLocalInput(match?.kickoff_at ?? null),
    venue: match?.venue ?? "",
    half_minutes: match?.half_minutes ?? 20,
    et_minutes: match?.et_minutes ?? 5,
    players_on_field: match?.players_on_field ?? 7,
    max_subs: match?.max_subs == null ? "" : String(match.max_subs),
    notes: match?.notes ?? "",
  }));
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const [confirmDelete, setConfirmDelete] = useState(false);

  const teamSelect = (k: "home_team_id" | "away_team_id") => (
    <select className="input" value={f[k]} onChange={(e) => set(k, e.target.value)}>
      <option value="">— TBD —</option>
      {teams.map((t) => (
        <option key={t.id} value={t.id}>
          {t.name}
        </option>
      ))}
    </select>
  );

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Home team">{teamSelect("home_team_id")}</Field>
        <Field label="Away team">{teamSelect("away_team_id")}</Field>
        <Field label="Home placeholder" hint="Shown while TBD">
          <input className="input" value={f.home_label} onChange={(e) => set("home_label", e.target.value)} placeholder="Group 1st" />
        </Field>
        <Field label="Away placeholder" hint="Shown while TBD">
          <input className="input" value={f.away_label} onChange={(e) => set("away_label", e.target.value)} placeholder="Group 2nd" />
        </Field>
        <Field label="Kick-off">
          <input type="datetime-local" className="input" value={f.kickoff_at} onChange={(e) => set("kickoff_at", e.target.value)} />
        </Field>
        <Field label="Venue">
          <input className="input" value={f.venue} onChange={(e) => set("venue", e.target.value)} />
        </Field>
        <Field label="Stage">
          <select className="input" value={f.stage} onChange={(e) => set("stage", e.target.value)}>
            {STAGES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <Field label="Round label">
          <input className="input" value={f.round_label} onChange={(e) => set("round_label", e.target.value)} placeholder="Matchday 1" />
        </Field>
        <Field label="Match no.">
          <input type="number" className="input" value={f.match_no} onChange={(e) => set("match_no", +e.target.value)} />
        </Field>
        <Field label="Half length (min)">
          <input type="number" className="input" min={1} max={60} value={f.half_minutes} onChange={(e) => set("half_minutes", +e.target.value)} />
        </Field>
        <Field label="Extra-time half (min)">
          <input type="number" className="input" min={1} max={30} value={f.et_minutes} onChange={(e) => set("et_minutes", +e.target.value)} />
        </Field>
        <Field label="Players on pitch">
          <input type="number" className="input" min={3} max={11} value={f.players_on_field} onChange={(e) => set("players_on_field", +e.target.value)} />
        </Field>
        <Field label="Max subs" hint="Blank = rolling subs">
          <input type="number" className="input" min={0} value={f.max_subs} onChange={(e) => set("max_subs", e.target.value)} />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          className="btn btn-primary"
          disabled={busy}
          onClick={() =>
            run(
              { action: "save_match", id: match?.id, ...f, kickoff_at: fromLocalInput(f.kickoff_at), max_subs: f.max_subs === "" ? null : +f.max_subs },
              match ? "Match updated." : "Match created.",
            )
          }
        >
          <Save size={16} /> {match ? "Save changes" : "Create match"}
        </button>
        {match &&
          (confirmDelete ? (
            <>
              <span className="text-sm text-rose-200">Delete this match and all its events?</span>
              <button className="btn btn-danger" disabled={busy} onClick={() => run({ action: "delete_match", matchId: match.id }, "Match deleted.")}>
                Yes, delete
              </button>
              <button className="btn btn-ghost" onClick={() => setConfirmDelete(false)}>
                Cancel
              </button>
            </>
          ) : (
            <button className="btn btn-danger" onClick={() => setConfirmDelete(true)}>
              <Trash2 size={15} /> Delete match
            </button>
          ))}
      </div>
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-0.5 block text-[11px] text-steel-500">{hint}</span>}
    </label>
  );
}
