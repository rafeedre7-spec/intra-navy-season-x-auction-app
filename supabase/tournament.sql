-- =====================================================================
--  Intra Navy Season X — Match Centre add-on (fixtures, live scores, subs)
--  Run this whole file once in Supabase Dashboard → SQL Editor → New query,
--  AFTER supabase/schema.sql. It only ADDS two tables; it never touches the
--  auction tables or data. Idempotent: safe to re-run.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Matches: one row per fixture. The live clock is stored as
--   clock_base_sec   = match seconds accumulated before the current run
--   clock_started_at = server time the clock was last started (null when paused)
-- so every device computes the same running time locally, with no polling.
-- ---------------------------------------------------------------------
create table if not exists public.matches (
  id                uuid primary key default gen_random_uuid(),
  match_no          integer not null default 0,
  stage             text not null default 'Group',          -- Group | Semi-final | 3rd Place | Final | Friendly
  round_label       text not null default '',               -- e.g. "Matchday 1"
  home_team_id      uuid references public.teams(id) on delete set null,
  away_team_id      uuid references public.teams(id) on delete set null,
  home_label        text not null default '',               -- placeholder while a team is TBD (e.g. "Group 1st")
  away_label        text not null default '',
  kickoff_at        timestamptz,
  venue             text not null default '',
  status            text not null default 'scheduled'
                    check (status in ('scheduled','live','break','finished','postponed')),
  period            integer not null default 0 check (period between 0 and 5),  -- 0 not started · 1/2 halves · 3/4 extra time · 5 penalties
  half_minutes      integer not null default 20 check (half_minutes between 1 and 60),
  et_minutes        integer not null default 5  check (et_minutes between 1 and 30),
  clock_running     boolean not null default false,
  clock_started_at  timestamptz,
  clock_base_sec    integer not null default 0 check (clock_base_sec >= 0),
  added_minutes     integer not null default 0 check (added_minutes between 0 and 30),
  home_score        integer not null default 0 check (home_score >= 0),
  away_score        integer not null default 0 check (away_score >= 0),
  home_pens         integer check (home_pens is null or home_pens >= 0),
  away_pens         integer check (away_pens is null or away_pens >= 0),
  players_on_field  integer not null default 7 check (players_on_field between 3 and 11),
  max_subs          integer check (max_subs is null or max_subs >= 0),   -- null = rolling / unlimited
  home_lineup       uuid[] not null default '{}',            -- players currently on the pitch
  away_lineup       uuid[] not null default '{}',
  notes             text not null default '',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists matches_kickoff_idx on public.matches(kickoff_at);

create table if not exists public.match_events (
  id                  bigint generated always as identity primary key,
  match_id            uuid not null references public.matches(id) on delete cascade,
  type                text not null
                      check (type in ('GOAL','PENALTY_GOAL','OWN_GOAL','YELLOW','RED','SUB',
                                      'KICKOFF','PERIOD_END','PERIOD_START','FULL_TIME','NOTE','PENALTIES')),
  team_id             uuid references public.teams(id) on delete set null,  -- for goals: the team the goal counts for
  period              integer not null default 0,
  minute              integer,                       -- absolute match minute (1-based)
  second              integer,                       -- absolute match second (for ordering)
  player_id           uuid references public.players(id) on delete set null,   -- scorer / booked player / player ON
  player_name         text,
  related_player_id   uuid references public.players(id) on delete set null,   -- assist / player OFF
  related_player_name text,
  note                text not null default '',
  created_at          timestamptz not null default now()
);
create index if not exists match_events_match_idx on public.match_events(match_id, id);

create or replace function public.matches_touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists matches_touch on public.matches;
create trigger matches_touch before update on public.matches
  for each row execute function public.matches_touch_updated_at();

alter table public.matches      replica identity full;
alter table public.match_events replica identity full;

-- ---------------------------------------------------------------------
-- Public read-only (same model as the auction tables). Writes happen only
-- through /api/tournament with the service role after the admin login check.
-- ---------------------------------------------------------------------
alter table public.matches      enable row level security;
alter table public.match_events enable row level security;

drop policy if exists "public read matches"      on public.matches;
drop policy if exists "public read match events" on public.match_events;
create policy "public read matches"      on public.matches      for select to anon, authenticated using (true);
create policy "public read match events" on public.match_events for select to anon, authenticated using (true);

grant select on public.matches, public.match_events to anon, authenticated;
grant all    on public.matches, public.match_events to service_role;
grant usage, select on all sequences in schema public to service_role;
revoke insert, update, delete, truncate on public.matches, public.match_events from anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['matches','match_events'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
