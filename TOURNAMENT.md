# Match Centre add-on — fixtures, live scores, timer, subs, squads & tiers

This add-on sits **beside** the auction app. It adds new files only; no existing file is changed,
so the auction (`/`, `/stage`, `/admin`) keeps working exactly as before.

| Route | Who | What |
|-------|-----|------|
| `/tournament` | Everyone | Live match centre (score, running clock, timeline, line-ups & subs), next-match countdown, live updates feed, fixtures & schedule, points table, Golden Boot, squads with S/A/B/C tiers |
| `/tournament/control` | Organisers | Generate fixtures, edit matches, kick-off / pause / half-time / full-time, goals, cards, substitutions, line-ups, penalties, live notes, undo |

Squads and tiers come straight from the auction database (sold players, their `category` = tier,
position, foot, age and price), so they always match the auction results export.

## Setup (one time)

1. **Supabase → SQL Editor → New query**: paste all of `supabase/tournament.sql` and click **Run**.
   It creates two tables, `matches` and `match_events`, with public read-only access and realtime.
   It does not touch the auction tables. Safe to re-run.
2. Push to GitHub. Vercel redeploys automatically. No new environment variables are needed.
3. Open `/tournament/control`, log in with the **same admin username and password** as `/admin`,
   click **Fixtures**, check the first kick-off time, slot length and venue, and click **Generate fixtures**.

## Files added

```
supabase/tournament.sql                         ← matches + match_events tables, RLS, realtime
src/lib/tournament.ts                           ← types, clock maths, standings, tiers, round-robin generator
src/hooks/useTournamentData.ts                  ← live data (Supabase Realtime) + derived stats + ticking clock
src/app/api/tournament/route.ts                 ← admin-only API (reuses the auction's admin session)
src/app/tournament/page.tsx                     ← public Match Centre
src/app/tournament/control/page.tsx             ← organiser control panel
src/components/tournament/*.tsx                 ← dashboard UI
src/components/tournament/control/*.tsx         ← control-panel UI
```

## Running a match (control panel)

- **Before kick-off:** pick the match → **Edit line-up** for each team (tick the starting players; the
  limit is "players on the pitch", 7 by default, changeable per match in *Match settings*).
- **Kick off** starts the clock. Every phone computes the time from the server's start stamp, so all
  screens show the same clock without refreshing.
- **Pause / Resume**, **−1m / −10s / +10s / +1m** to correct the clock, **Added time** shows a "+N" board.
- **Half-time → Start 2nd half → Full-time.** After the 2nd half you can also start extra time or a
  penalty shoot-out (enter the shoot-out score; it shows as "(4 – 3 pens)").
- **Goal / Penalty / Own goal / Yellow / Red:** choose the type, the player (players on the pitch are
  marked ●), an optional assist, and leave *Minute* blank to use the live clock.
  A red card removes the player from the pitch.
- **Substitution:** pick the player going off and the player coming on. Subs are rolling (unlimited)
  unless you set *Max subs* for the match. A sent-off player cannot come back.
- **Mistake?** Delete the entry in the *Match log*. Deleting a goal recalculates the score;
  deleting a sub swaps the players back. *Reopen match* undoes full-time. *Reset match* (in settings)
  wipes the match back to scheduled.
- **Post a live update** for anything else ("Kick-off delayed 10 minutes").

## Format assumptions (all editable)

- Single round robin: 5 teams → 10 group matches, ordered so no team plays two in a row, plus an
  optional Final (Group 1st v Group 2nd; set the real teams in *Match settings* when known).
- 20-minute halves, 5-minute extra-time halves, 7 players on the pitch.
- Points: win 3, draw 1. Ties: goal difference, then goals scored.
