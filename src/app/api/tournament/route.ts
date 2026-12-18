import { adminRoute, check, HttpError, readJson } from "@/lib/api";
import { getAdminSupabase } from "@/lib/supabase-admin";
import {
  elapsedSec,
  GOAL_TYPES,
  periodBounds,
  restFriendlyOrder,
  roundRobin,
  STAGES,
  type Match,
  type MatchEventType,
} from "@/lib/tournament";

/**
 * Match Centre admin API (one endpoint, `action` switch).
 * Reuses the auction's admin session: adminRoute() rejects anyone not logged in at /admin.
 */

type Body = Record<string, unknown> & { action?: string };

const db = () => getAdminSupabase();

function str(v: unknown, max = 200): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}
function int(v: unknown, fallback: number | null = null): number | null {
  if (v === null || v === undefined || v === "") return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n) : fallback;
}
function id(v: unknown, what = "id"): string {
  const s = str(v, 64);
  if (!/^[0-9a-f-]{32,36}$/i.test(s)) throw new HttpError(400, `Missing or invalid ${what}.`);
  return s;
}
function optId(v: unknown): string | null {
  return v ? id(v) : null;
}

async function getMatch(matchId: string): Promise<Match> {
  const m = check(await db().from("matches").select("*").eq("id", matchId).maybeSingle()) as Match | null;
  if (!m) throw new HttpError(404, "Match not found.");
  return m;
}

async function squad(teamId: string | null): Promise<Map<string, string>> {
  if (!teamId) return new Map();
  const rows = check(
    await db().from("players").select("id,name").eq("team_id", teamId).eq("status", "sold"),
  ) as { id: string; name: string }[];
  return new Map(rows.map((r) => [r.id, r.name]));
}

async function patchMatch(matchId: string, patch: Partial<Match>) {
  check(await db().from("matches").update(patch).eq("id", matchId));
}

/** Clock position for an event: now, or a manual minute override. */
function stamp(m: Match, minute: number | null) {
  if (minute && minute > 0) return { period: m.period, minute, second: (minute - 1) * 60 };
  if (m.period === 0 || m.status === "scheduled") return { period: 0, minute: null, second: null };
  const s = elapsedSec(m);
  return { period: m.period, minute: Math.floor(s / 60) + 1, second: s };
}

async function addEvent(
  m: Match,
  type: MatchEventType,
  fields: {
    team_id?: string | null;
    player_id?: string | null;
    player_name?: string | null;
    related_player_id?: string | null;
    related_player_name?: string | null;
    note?: string;
    minute?: number | null;
  } = {},
) {
  const { minute, ...rest } = fields;
  check(await db().from("match_events").insert({ match_id: m.id, type, ...stamp(m, minute ?? null), ...rest }));
}

async function recalcScore(matchId: string) {
  const m = await getMatch(matchId);
  const rows = check(
    await db().from("match_events").select("team_id,type").eq("match_id", matchId).in("type", GOAL_TYPES),
  ) as { team_id: string | null }[];
  const home = rows.filter((r) => r.team_id && r.team_id === m.home_team_id).length;
  const away = rows.filter((r) => r.team_id && r.team_id === m.away_team_id).length;
  await patchMatch(matchId, { home_score: home, away_score: away });
}

function sideOf(m: Match, teamId: string): "home" | "away" {
  if (teamId === m.home_team_id) return "home";
  if (teamId === m.away_team_id) return "away";
  throw new HttpError(400, "That team is not playing in this match.");
}

// ───────────────────────────── actions ─────────────────────────────

async function generateFixtures(b: Body) {
  const start = new Date(str(b.startAt, 40));
  if (Number.isNaN(start.getTime())) throw new HttpError(400, "Pick a valid first kick-off date and time.");
  const slot = int(b.slotMinutes, 50)!;
  const perDay = Math.max(1, int(b.perDay, 6)!);
  const half = int(b.halfMinutes, 20)!;
  const onField = int(b.playersOnField, 7)!;
  if (slot < 10 || slot > 300) throw new HttpError(400, "Slot length must be 10–300 minutes.");

  const existing = check(await db().from("matches").select("id,status")) as { id: string; status: string }[];
  if (existing.length && !b.replace) {
    throw new HttpError(400, "Fixtures already exist. Tick “Replace scheduled fixtures” to regenerate them.");
  }
  if (b.replace) {
    if (existing.some((x) => x.status !== "scheduled" && x.status !== "postponed")) {
      throw new HttpError(400, "Some matches have already started. Delete or reset them individually instead.");
    }
    check(await db().from("matches").delete().in("id", existing.map((x) => x.id)));
  }

  const teams = check(await db().from("teams").select("id").order("sort_order")) as { id: string }[];
  if (teams.length < 2) throw new HttpError(400, "At least two teams are needed.");
  const order = restFriendlyOrder(roundRobin(teams.map((t) => t.id)));

  const rows: Partial<Match>[] = order.map(({ pair, round }) => ({
    stage: "Group",
    round_label: `Matchday ${round}`,
    home_team_id: pair[0],
    away_team_id: pair[1],
  }));
  if (b.includeFinal) {
    rows.push({ stage: "Final", round_label: "Final", home_label: "Group 1st", away_label: "Group 2nd" });
  }
  const venue = str(b.venue, 120);
  const out = rows.map((r, i) => {
    const day = Math.floor(i / perDay);
    const slotIdx = i % perDay;
    const ko = new Date(start.getTime() + day * 86_400_000 + slotIdx * slot * 60_000);
    return { ...r, match_no: i + 1, kickoff_at: ko.toISOString(), venue, half_minutes: half, players_on_field: onField };
  });
  check(await db().from("matches").insert(out));
  return { created: out.length };
}

async function saveMatch(b: Body) {
  const home = optId(b.home_team_id);
  const away = optId(b.away_team_id);
  if (home && away && home === away) throw new HttpError(400, "A team cannot play itself.");
  const stage = str(b.stage, 40) || "Group";
  if (!(STAGES as readonly string[]).includes(stage)) throw new HttpError(400, "Unknown stage.");
  const ko = str(b.kickoff_at, 40);
  const koDate = ko ? new Date(ko) : null;
  if (koDate && Number.isNaN(koDate.getTime())) throw new HttpError(400, "Invalid kick-off time.");
  const row: Partial<Match> = {
    match_no: int(b.match_no, 0)!,
    stage,
    round_label: str(b.round_label, 60),
    home_team_id: home,
    away_team_id: away,
    home_label: str(b.home_label, 60),
    away_label: str(b.away_label, 60),
    kickoff_at: koDate ? koDate.toISOString() : null,
    venue: str(b.venue, 120),
    half_minutes: Math.min(60, Math.max(1, int(b.half_minutes, 20)!)),
    et_minutes: Math.min(30, Math.max(1, int(b.et_minutes, 5)!)),
    players_on_field: Math.min(11, Math.max(3, int(b.players_on_field, 7)!)),
    max_subs: int(b.max_subs, null),
    notes: str(b.notes, 500),
  };
  if (b.id) {
    const matchId = id(b.id);
    const m = await getMatch(matchId);
    // Changing a team clears that side's lineup (those players no longer belong to it).
    if (m.home_team_id !== home) row.home_lineup = [];
    if (m.away_team_id !== away) row.away_lineup = [];
    await patchMatch(matchId, row);
    return { id: matchId };
  }
  if (!row.match_no) {
    const last = check(await db().from("matches").select("match_no").order("match_no", { ascending: false }).limit(1)) as {
      match_no: number;
    }[];
    row.match_no = (last[0]?.match_no ?? 0) + 1;
  }
  const created = check(await db().from("matches").insert(row).select("id").single()) as { id: string };
  return created;
}

async function clock(b: Body) {
  const m = await getMatch(id(b.matchId, "match"));
  const now = new Date().toISOString();
  const el = elapsedSec(m);
  const op = str(b.op, 20);
  switch (op) {
    case "start": {
      if (m.status !== "scheduled" && m.status !== "postponed") throw new HttpError(400, "This match has already kicked off.");
      if (!m.home_team_id || !m.away_team_id) throw new HttpError(400, "Set both teams before kick-off.");
      await patchMatch(m.id, {
        status: "live",
        period: 1,
        clock_base_sec: 0,
        clock_running: true,
        clock_started_at: now,
        added_minutes: 0,
      });
      await addEvent({ ...m, status: "live", period: 1, clock_base_sec: 0, clock_running: false }, "KICKOFF", { note: "Kick-off" });
      return;
    }
    case "pause":
      await patchMatch(m.id, { clock_base_sec: el, clock_running: false, clock_started_at: null });
      return;
    case "resume":
      if (m.status !== "live") throw new HttpError(400, "The match is not live.");
      await patchMatch(m.id, { clock_running: true, clock_started_at: now });
      return;
    case "end_period": {
      if (m.status !== "live" || m.period < 1 || m.period > 4) throw new HttpError(400, "No period is running.");
      await patchMatch(m.id, { status: "break", clock_base_sec: el, clock_running: false, clock_started_at: null, added_minutes: 0 });
      await addEvent(m, "PERIOD_END", { note: m.period === 1 ? "Half-time" : m.period === 2 ? "End of normal time" : `End of extra time ${m.period - 2}` });
      return;
    }
    case "next_period": {
      if (m.status !== "break" || m.period >= 4) throw new HttpError(400, "Start the next period from a break.");
      const period = m.period + 1;
      const base = periodBounds(m, period).start;
      await patchMatch(m.id, { status: "live", period, clock_base_sec: base, clock_running: true, clock_started_at: now, added_minutes: 0 });
      await addEvent({ ...m, period, clock_base_sec: base, clock_running: false }, "PERIOD_START", {
        note: period === 2 ? "Second half underway" : `Extra time ${period - 2} underway`,
      });
      return;
    }
    case "penalties":
      if (m.status !== "break") throw new HttpError(400, "End the period first.");
      await patchMatch(m.id, { status: "live", period: 5, clock_running: false, clock_started_at: null, home_pens: m.home_pens ?? 0, away_pens: m.away_pens ?? 0 });
      await addEvent({ ...m, period: 5, clock_running: false, clock_base_sec: el }, "PENALTIES", { note: "Penalty shoot-out" });
      return;
    case "full_time":
      if (m.status !== "live" && m.status !== "break") throw new HttpError(400, "The match is not in progress.");
      await patchMatch(m.id, { status: "finished", clock_base_sec: el, clock_running: false, clock_started_at: null, added_minutes: 0 });
      await addEvent({ ...m, clock_running: false, clock_base_sec: el }, "FULL_TIME", { note: "Full-time" });
      return;
    case "reopen":
      if (m.status !== "finished") throw new HttpError(400, "Only a finished match can be reopened.");
      await patchMatch(m.id, { status: "break" });
      check(await db().from("match_events").delete().eq("match_id", m.id).eq("type", "FULL_TIME"));
      return;
    case "adjust": {
      const delta = int(b.delta, 0)!;
      const base = Math.max(0, el + delta);
      await patchMatch(m.id, { clock_base_sec: base, clock_started_at: m.clock_running ? now : null });
      return;
    }
    case "added":
      await patchMatch(m.id, { added_minutes: Math.min(30, Math.max(0, int(b.minutes, 0)!)) });
      return;
    case "postpone":
      if (m.status !== "scheduled") throw new HttpError(400, "Only a scheduled match can be postponed.");
      await patchMatch(m.id, { status: "postponed" });
      return;
    case "reschedule":
      if (m.status !== "postponed") throw new HttpError(400, "This match is not postponed.");
      await patchMatch(m.id, { status: "scheduled" });
      return;
    case "reset":
      check(await db().from("match_events").delete().eq("match_id", m.id));
      await patchMatch(m.id, {
        status: "scheduled",
        period: 0,
        clock_base_sec: 0,
        clock_running: false,
        clock_started_at: null,
        added_minutes: 0,
        home_score: 0,
        away_score: 0,
        home_pens: null,
        away_pens: null,
      });
      return;
    default:
      throw new HttpError(400, "Unknown clock action.");
  }
}

async function recordEvent(b: Body) {
  const m = await getMatch(id(b.matchId, "match"));
  const type = str(b.type, 20) as MatchEventType;
  if (!["GOAL", "PENALTY_GOAL", "OWN_GOAL", "YELLOW", "RED", "NOTE"].includes(type)) throw new HttpError(400, "Unknown event type.");
  const teamId = optId(b.teamId);
  const minute = int(b.minute, null);
  const note = str(b.note, 200);
  if (type === "NOTE") {
    if (!note) throw new HttpError(400, "Write the update first.");
    await addEvent(m, "NOTE", { team_id: teamId, note, minute });
    return;
  }
  if (!teamId) throw new HttpError(400, "Pick a team.");
  const side = sideOf(m, teamId);
  const opponent = side === "home" ? m.away_team_id : m.home_team_id;
  // Own goal: the team the goal counts FOR is teamId; the player comes from the opponent.
  const playerSquad = await squad(type === "OWN_GOAL" ? opponent : teamId);
  const playerId = optId(b.playerId);
  if (type !== "GOAL" && type !== "PENALTY_GOAL" && !playerId) throw new HttpError(400, "Pick the player.");
  if (playerId && !playerSquad.has(playerId)) throw new HttpError(400, "That player is not in the right squad.");
  let relatedId: string | null = null;
  let relatedName: string | null = null;
  if (b.assistId && (type === "GOAL" || type === "PENALTY_GOAL")) {
    relatedId = id(b.assistId, "assist");
    const own = await squad(teamId);
    if (!own.has(relatedId)) throw new HttpError(400, "The assist must come from the scoring team.");
    if (relatedId === playerId) throw new HttpError(400, "A player cannot assist their own goal.");
    relatedName = own.get(relatedId) ?? null;
  }
  await addEvent(m, type, {
    team_id: teamId,
    player_id: playerId,
    player_name: playerId ? playerSquad.get(playerId) ?? null : null,
    related_player_id: relatedId,
    related_player_name: relatedName,
    note,
    minute,
  });
  if (type === "RED" && playerId) {
    const key = side === "home" ? "home_lineup" : "away_lineup";
    await patchMatch(m.id, { [key]: (m[key] ?? []).filter((x) => x !== playerId) });
  }
  if (GOAL_TYPES.includes(type)) await recalcScore(m.id);
}

async function deleteEvent(b: Body) {
  const eventId = int(b.eventId, null);
  if (!eventId) throw new HttpError(400, "Missing event.");
  const ev = check(await db().from("match_events").select("*").eq("id", eventId).maybeSingle()) as
    | { id: number; match_id: string; type: string; team_id: string | null; player_id: string | null; related_player_id: string | null }
    | null;
  if (!ev) throw new HttpError(404, "Event not found.");
  const m = await getMatch(ev.match_id);
  // Undoing a substitution swaps the players back if the lineup still allows it.
  if (ev.type === "SUB" && ev.team_id && ev.player_id && ev.related_player_id) {
    const key = sideOf(m, ev.team_id) === "home" ? "home_lineup" : "away_lineup";
    const lineup = m[key] ?? [];
    if (lineup.includes(ev.player_id) && !lineup.includes(ev.related_player_id)) {
      await patchMatch(m.id, { [key]: lineup.map((x) => (x === ev.player_id ? ev.related_player_id! : x)) });
    }
  }
  check(await db().from("match_events").delete().eq("id", eventId));
  if ((GOAL_TYPES as string[]).includes(ev.type)) await recalcScore(m.id);
}

async function substitute(b: Body) {
  const m = await getMatch(id(b.matchId, "match"));
  const teamId = id(b.teamId, "team");
  const side = sideOf(m, teamId);
  const outId = id(b.outId, "player off");
  const inId = id(b.inId, "player on");
  const key = side === "home" ? "home_lineup" : "away_lineup";
  const lineup = m[key] ?? [];
  if (!lineup.includes(outId)) throw new HttpError(400, "The player coming off is not on the pitch.");
  if (lineup.includes(inId)) throw new HttpError(400, "The player coming on is already on the pitch.");
  const sq = await squad(teamId);
  if (!sq.has(inId) || !sq.has(outId)) throw new HttpError(400, "Both players must be in this team's squad.");
  const sentOff = check(
    await db().from("match_events").select("id").eq("match_id", m.id).eq("type", "RED").eq("player_id", inId),
  ) as unknown[];
  if (sentOff.length) throw new HttpError(400, "A sent-off player cannot come back on.");
  if (m.max_subs != null) {
    const used = check(
      await db().from("match_events").select("id").eq("match_id", m.id).eq("type", "SUB").eq("team_id", teamId),
    ) as unknown[];
    if (used.length >= m.max_subs) throw new HttpError(400, `Substitution limit reached (${m.max_subs}).`);
  }
  await patchMatch(m.id, { [key]: lineup.map((x) => (x === outId ? inId : x)) });
  await addEvent(m, "SUB", {
    team_id: teamId,
    player_id: inId,
    player_name: sq.get(inId) ?? null,
    related_player_id: outId,
    related_player_name: sq.get(outId) ?? null,
    minute: int(b.minute, null),
  });
}

async function setLineup(b: Body) {
  const m = await getMatch(id(b.matchId, "match"));
  const side = str(b.side, 8);
  if (side !== "home" && side !== "away") throw new HttpError(400, "Invalid side.");
  const teamId = side === "home" ? m.home_team_id : m.away_team_id;
  if (!teamId) throw new HttpError(400, "Set the team first.");
  const ids = Array.isArray(b.playerIds) ? [...new Set(b.playerIds.map((x) => id(x, "player")))] : [];
  if (ids.length > m.players_on_field) throw new HttpError(400, `At most ${m.players_on_field} players can be on the pitch.`);
  const sq = await squad(teamId);
  if (ids.some((x) => !sq.has(x))) throw new HttpError(400, "Every player must belong to this squad.");
  await patchMatch(m.id, { [side === "home" ? "home_lineup" : "away_lineup"]: ids });
}

async function setPens(b: Body) {
  const m = await getMatch(id(b.matchId, "match"));
  const hp = int(b.homePens, null);
  const ap = int(b.awayPens, null);
  if ((hp != null && hp < 0) || (ap != null && ap < 0)) throw new HttpError(400, "Invalid penalty score.");
  await patchMatch(m.id, { home_pens: hp, away_pens: ap });
}

export const POST = adminRoute(async (req) => {
  const b = await readJson<Body>(req);
  switch (b.action) {
    case "generate_fixtures":
      return generateFixtures(b);
    case "save_match":
      return saveMatch(b);
    case "delete_match":
      check(await db().from("matches").delete().eq("id", id(b.matchId, "match")));
      return;
    case "clock":
      return clock(b);
    case "event":
      return recordEvent(b);
    case "delete_event":
      return deleteEvent(b);
    case "sub":
      return substitute(b);
    case "lineup":
      return setLineup(b);
    case "pens":
      return setPens(b);
    default:
      throw new HttpError(400, "Unknown action.");
  }
});
