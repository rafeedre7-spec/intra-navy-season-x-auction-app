-- =====================================================================
--  Intra Navy Season X — Supabase schema
--  Run this whole file once in Supabase Dashboard → SQL Editor → New query.
--  It is idempotent: safe to re-run (it will not wipe existing data).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------
create table if not exists public.teams (
  id           uuid primary key default gen_random_uuid(),
  name         text not null unique,
  short_code   text not null,
  color        text not null,
  sort_order   int  not null default 0,
  purse        integer not null default 100000 check (purse >= 0),
  budget_spent integer not null default 0 check (budget_spent >= 0),
  budget_remaining integer generated always as (purse - budget_spent) stored,
  created_at   timestamptz not null default now(),
  constraint teams_budget_ok check (budget_spent <= purse)
);

create table if not exists public.players (
  id             uuid primary key default gen_random_uuid(),
  name           text not null check (length(trim(name)) > 0),
  base_price     integer not null check (base_price >= 0),
  position       text not null default '',
  preferred_foot text not null default '',
  age            integer check (age is null or (age > 0 and age < 100)),
  category       text not null default '',
  photo_url      text,
  status         text not null default 'available'
                 check (status in ('available','drawn','sold','unsold')),
  round_drawn    integer,
  sold_price     integer check (sold_price is null or sold_price >= 0),
  team_id        uuid references public.teams(id) on delete set null,
  sold_at        timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists players_status_idx on public.players(status);
create index if not exists players_team_idx   on public.players(team_id);

-- Single-row table holding live auction state.
create table if not exists public.auction_state (
  id                int primary key default 1 check (id = 1),
  current_player_id uuid references public.players(id) on delete set null,
  current_bid       integer,
  current_round     integer not null default 1,
  is_complete       boolean not null default false,
  default_purse     integer not null default 100000,
  updated_at        timestamptz not null default now()
);

-- Squad rules (added in v1.1; ALTERs keep re-runs safe on existing projects).
-- Every team must finish with min_squad..max_squad players; every sale is >= min_bid.
alter table public.auction_state add column if not exists min_squad integer not null default 12;
alter table public.auction_state add column if not exists max_squad integer not null default 14;
alter table public.auction_state add column if not exists min_bid   integer not null default 500;

create table if not exists public.activity_logs (
  id          bigint generated always as identity primary key,
  type        text not null,          -- DRAWN, SOLD, UNSOLD, RETURNED, ROUND_STARTED, SALE_UNDONE, ...
  message     text not null,
  player_id   uuid references public.players(id) on delete set null,
  player_name text,
  team_id     uuid references public.teams(id) on delete set null,
  team_name   text,
  price       integer,
  round       integer,
  undone      boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists activity_created_idx on public.activity_logs(created_at desc);

-- ---------------------------------------------------------------------
-- Seed: 5 teams + state row
-- ---------------------------------------------------------------------
insert into public.teams (name, short_code, color, sort_order, purse) values
  ('Tiger Sharks',  'TS', '#050505', 1, 100000),
  ('Sea Wolves',    'SW', '#16A34A', 2, 100000),
  ('Thunder Fleet', 'TF', '#F8FAFC', 3, 100000),
  ('Royal Armada',  'RA', '#2563EB', 4, 100000),
  ('Sea Raptors',   'SR', '#DC2626', 5, 100000)
on conflict (name) do nothing;

-- Official team colours (v1.2). The app also applies these by team name, so this only keeps
-- the database (and anything reading it directly) consistent. Safe to re-run.
update public.teams set color = v.color
  from (values ('Tiger Sharks', '#050505'), ('Sea Wolves', '#16A34A'), ('Sea Raptors', '#DC2626'),
               ('Royal Armada', '#2563EB'), ('Thunder Fleet', '#F8FAFC')) as v(name, color)
 where teams.name = v.name and teams.color is distinct from v.color;

insert into public.auction_state (id) values (1) on conflict (id) do nothing;

-- Full row images in realtime UPDATE payloads.
alter table public.teams         replica identity full;
alter table public.players       replica identity full;
alter table public.auction_state replica identity full;
alter table public.activity_logs replica identity full;

-- ---------------------------------------------------------------------
-- Row Level Security: public read-only. Writes happen only through the
-- service role (server API routes), which bypasses RLS. No insert/update/
-- delete policies exist, so the anon key cannot write anything.
-- ---------------------------------------------------------------------
alter table public.teams         enable row level security;
alter table public.players       enable row level security;
alter table public.auction_state enable row level security;
alter table public.activity_logs enable row level security;

drop policy if exists "public read teams"    on public.teams;
drop policy if exists "public read players"  on public.players;
drop policy if exists "public read state"    on public.auction_state;
drop policy if exists "public read activity" on public.activity_logs;
create policy "public read teams"    on public.teams         for select to anon, authenticated using (true);
create policy "public read players"  on public.players       for select to anon, authenticated using (true);
create policy "public read state"    on public.auction_state for select to anon, authenticated using (true);
create policy "public read activity" on public.activity_logs for select to anon, authenticated using (true);

grant usage on schema public to anon, authenticated;
grant select on public.teams, public.players, public.auction_state, public.activity_logs
  to anon, authenticated;

-- The server (service role) needs full access; Supabase grants this by default,
-- but it is stated explicitly here so the schema does not depend on defaults.
grant usage on schema public to service_role;
grant all on public.teams, public.players, public.auction_state, public.activity_logs to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Defence in depth: strip write privileges from client roles entirely.
revoke insert, update, delete, truncate on public.teams, public.players,
  public.auction_state, public.activity_logs from anon, authenticated;

-- ---------------------------------------------------------------------
-- Realtime publication
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['teams','players','auction_state','activity_logs'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------
-- Formats points with thousands separators for activity messages (13500 → 13,500).
create or replace function public.fmt_pts(v integer) returns text
language sql immutable as $$ select to_char(v, 'FM999,999,999,990') $$;

-- Maximum a team may bid right now: the purse left after reserving min_bid for every
-- compulsory slot still to fill (to reach min_squad) after this purchase.
-- 0 when the squad is full. p_exclude_player lets edit_sale ignore the sale being edited.
create or replace function public.team_max_bid(p_team_id uuid, p_exclude_player uuid default null)
returns integer language plpgsql stable security definer set search_path = public as $$
declare st public.auction_state; remaining int; squad int;
begin
  select * into st from auction_state where id = 1;
  select t.budget_remaining + coalesce((select sold_price from players
           where id = p_exclude_player and status = 'sold' and team_id = t.id), 0)
    into remaining from teams t where t.id = p_team_id;
  select count(*) into squad from players
   where team_id = p_team_id and status = 'sold' and id is distinct from p_exclude_player;
  if squad >= st.max_squad then return 0; end if;
  return greatest(0, remaining - st.min_bid * greatest(0, st.min_squad - (squad + 1)));
end $$;

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;

drop trigger if exists players_touch on public.players;
create trigger players_touch before update on public.players
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Atomic auction operations (SECURITY DEFINER, executable by service_role only)
-- ---------------------------------------------------------------------

-- Draw a uniformly random player from the active pool. The draw happens
-- here, at the moment of the request: no order exists beforehand.
-- gen_random_uuid() is backed by the server's cryptographic RNG.
create or replace function public.draw_next_player()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  st public.auction_state;
  n_available int;
  n_unsold int;
  picked public.players;
begin
  select * into st from auction_state where id = 1 for update;
  if st.current_player_id is not null then
    raise exception 'A player is already on stage. Resolve them first.';
  end if;

  select count(*) into n_available from players where status = 'available';
  if n_available = 0 then
    select count(*) into n_unsold from players where status = 'unsold';
    if n_unsold = 0 then
      update auction_state set is_complete = true, updated_at = now() where id = 1;
      return jsonb_build_object('result', 'complete');
    end if;
    -- Start the next re-draw round with every unsold player.
    st.current_round := st.current_round + 1;
    update players set status = 'available' where status = 'unsold';
    update auction_state set current_round = st.current_round, updated_at = now() where id = 1;
    insert into activity_logs (type, message, round)
      values ('ROUND_STARTED',
              format('Round %s — Unsold Re-Draw started (%s players)', st.current_round, n_unsold),
              st.current_round);
  end if;

  select * into picked from players where status = 'available'
    order by gen_random_uuid() limit 1 for update;

  update players set status = 'drawn', round_drawn = st.current_round where id = picked.id;
  update auction_state
     set current_player_id = picked.id, current_bid = picked.base_price,
         is_complete = false, updated_at = now()
   where id = 1;
  insert into activity_logs (type, message, player_id, player_name, price, round)
    values ('DRAWN', format('%s drawn (base %s)', picked.name, fmt_pts(picked.base_price)),
            picked.id, picked.name, picked.base_price, st.current_round);

  return jsonb_build_object('result', 'drawn', 'player_id', picked.id, 'round', st.current_round);
end $$;

create or replace function public.set_current_bid(p_bid integer)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_bid is null or p_bid < 0 then raise exception 'Invalid bid'; end if;
  update auction_state set current_bid = p_bid, updated_at = now()
   where id = 1 and current_player_id is not null;
end $$;

create or replace function public.sell_player(p_player_id uuid, p_team_id uuid, p_price integer)
returns void language plpgsql security definer set search_path = public as $$
declare st public.auction_state; pl public.players; tm public.teams; max_bid int;
begin
  select * into st from auction_state where id = 1 for update;
  if st.current_player_id is distinct from p_player_id then
    raise exception 'That player is not on stage.';
  end if;
  select * into pl from players where id = p_player_id for update;
  if pl.status <> 'drawn' then raise exception 'Player is not in drawn state.'; end if;
  select * into tm from teams where id = p_team_id for update;
  if not found then raise exception 'Team not found.'; end if;
  if p_price is null or p_price < st.min_bid then
    raise exception 'Price must be at least the minimum bid of %.', fmt_pts(st.min_bid);
  end if;
  max_bid := team_max_bid(tm.id);
  if max_bid = 0 and (select count(*) from players where team_id = tm.id and status = 'sold') >= st.max_squad then
    raise exception '% already has the maximum of % players.', tm.name, st.max_squad;
  end if;
  if p_price > max_bid then
    raise exception '% can bid at most % (must keep % per remaining compulsory slot).',
      tm.name, fmt_pts(max_bid), fmt_pts(st.min_bid);
  end if;

  update teams set budget_spent = budget_spent + p_price where id = tm.id;
  update players set status = 'sold', sold_price = p_price, team_id = tm.id, sold_at = now()
   where id = pl.id;
  update auction_state set current_player_id = null, current_bid = null, updated_at = now() where id = 1;
  insert into activity_logs (type, message, player_id, player_name, team_id, team_name, price, round)
    values ('SOLD', format('%s sold to %s for %s', pl.name, tm.name, fmt_pts(p_price)),
            pl.id, pl.name, tm.id, tm.name, p_price, pl.round_drawn);
end $$;

create or replace function public.mark_unsold(p_player_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare st public.auction_state; pl public.players;
begin
  select * into st from auction_state where id = 1 for update;
  if st.current_player_id is distinct from p_player_id then
    raise exception 'That player is not on stage.';
  end if;
  select * into pl from players where id = p_player_id for update;
  update players set status = 'unsold' where id = pl.id;
  update auction_state set current_player_id = null, current_bid = null, updated_at = now() where id = 1;
  insert into activity_logs (type, message, player_id, player_name, price, round)
    values ('UNSOLD', format('%s went unsold', pl.name), pl.id, pl.name, pl.base_price, pl.round_drawn);
end $$;

create or replace function public.return_to_pool(p_player_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare st public.auction_state; pl public.players;
begin
  select * into st from auction_state where id = 1 for update;
  if st.current_player_id is distinct from p_player_id then
    raise exception 'That player is not on stage.';
  end if;
  select * into pl from players where id = p_player_id for update;
  update players set status = 'available', round_drawn = null where id = pl.id;
  update auction_state set current_player_id = null, current_bid = null, updated_at = now() where id = 1;
  insert into activity_logs (type, message, player_id, player_name, round)
    values ('RETURNED', format('%s returned to the pool', pl.name), pl.id, pl.name, st.current_round);
end $$;

-- Undo the most recent SOLD / UNSOLD result: refund the purse and put the
-- player back on stage so the auctioneer can record the correct outcome.
create or replace function public.undo_last_result()
returns jsonb language plpgsql security definer set search_path = public as $$
declare st public.auction_state; lg public.activity_logs; pl public.players;
begin
  select * into st from auction_state where id = 1 for update;
  if st.current_player_id is not null then
    raise exception 'Clear the stage (return the current player to the pool) before undoing.';
  end if;
  select * into lg from activity_logs
   where type in ('SOLD','UNSOLD') and undone = false
   order by id desc limit 1 for update;
  if not found then raise exception 'Nothing to undo.'; end if;

  select * into pl from players where id = lg.player_id for update;
  if not found then raise exception 'The player for that action no longer exists.'; end if;

  if lg.type = 'SOLD' then
    if pl.status <> 'sold' then raise exception 'Player has changed since that sale; edit it instead.'; end if;
    update teams set budget_spent = budget_spent - pl.sold_price where id = pl.team_id;
  else
    if pl.status <> 'unsold' then raise exception 'Player has already been re-drawn; cannot undo.'; end if;
  end if;

  update players set status = 'drawn', sold_price = null, team_id = null, sold_at = null where id = pl.id;
  update auction_state set current_player_id = pl.id, current_bid = coalesce(lg.price, pl.base_price),
         is_complete = false, updated_at = now() where id = 1;
  update activity_logs set undone = true where id = lg.id;
  insert into activity_logs (type, message, player_id, player_name, team_id, team_name, price, round)
    values (case when lg.type = 'SOLD' then 'SALE_UNDONE' else 'UNSOLD_UNDONE' end,
            case when lg.type = 'SOLD'
                 then format('Sale undone: %s (%s refunded to %s) — back on stage', pl.name, fmt_pts(lg.price), lg.team_name)
                 else format('Unsold undone: %s back on stage', pl.name) end,
            pl.id, pl.name, lg.team_id, lg.team_name, lg.price, pl.round_drawn);
  return jsonb_build_object('player_id', pl.id, 'type', lg.type);
end $$;

-- Change the team and/or price of a completed sale with purse recalculation.
create or replace function public.edit_sale(p_player_id uuid, p_team_id uuid, p_price integer)
returns void language plpgsql security definer set search_path = public as $$
declare st public.auction_state; pl public.players; old_tm public.teams; new_tm public.teams; available int;
begin
  select * into st from auction_state where id = 1 for update;
  select * into pl from players where id = p_player_id for update;
  if not found or pl.status <> 'sold' then raise exception 'Player is not sold.'; end if;
  if p_price is null or p_price < st.min_bid then
    raise exception 'Price must be at least the minimum bid of %.', fmt_pts(st.min_bid);
  end if;
  select * into old_tm from teams where id = pl.team_id for update;
  select * into new_tm from teams where id = p_team_id for update;
  if new_tm.id is null then raise exception 'Team not found.'; end if;

  -- Max bid for the target team as if this sale had not happened.
  available := team_max_bid(new_tm.id, pl.id);
  if (select count(*) from players where team_id = new_tm.id and status = 'sold' and id <> pl.id) >= st.max_squad then
    raise exception '% already has the maximum of % players.', new_tm.name, st.max_squad;
  end if;
  if p_price > available then
    raise exception '% can bid at most % for this player (must keep % per remaining compulsory slot).',
      new_tm.name, fmt_pts(available), fmt_pts(st.min_bid);
  end if;

  if old_tm.id is not null then
    update teams set budget_spent = budget_spent - pl.sold_price where id = old_tm.id;
  end if;
  update teams set budget_spent = budget_spent + p_price where id = new_tm.id;
  update players set team_id = new_tm.id, sold_price = p_price where id = pl.id;
  update activity_logs set price = p_price, team_id = new_tm.id, team_name = new_tm.name
   where id = (select id from activity_logs where type = 'SOLD' and player_id = pl.id and undone = false
               order by id desc limit 1);
  insert into activity_logs (type, message, player_id, player_name, team_id, team_name, price, round)
    values ('SALE_EDITED',
            format('Sale edited: %s → %s for %s (was %s, %s)', pl.name, new_tm.name, fmt_pts(p_price),
                   coalesce(old_tm.name, '—'), fmt_pts(pl.sold_price)),
            pl.id, pl.name, new_tm.id, new_tm.name, p_price, pl.round_drawn);
end $$;

-- Cancel a completed sale: refund and send the player to 'unsold' or 'available'.
create or replace function public.cancel_sale(p_player_id uuid, p_target text)
returns void language plpgsql security definer set search_path = public as $$
declare pl public.players; tm_name text;
begin
  if p_target not in ('unsold','available') then raise exception 'Invalid target status.'; end if;
  perform 1 from auction_state where id = 1 for update;
  select * into pl from players where id = p_player_id for update;
  if not found or pl.status <> 'sold' then raise exception 'Player is not sold.'; end if;
  select name into tm_name from teams where id = pl.team_id;
  update teams set budget_spent = budget_spent - pl.sold_price where id = pl.team_id;
  update players set status = p_target, sold_price = null, team_id = null, sold_at = null,
         round_drawn = case when p_target = 'available' then null else round_drawn end
   where id = pl.id;
  update activity_logs set undone = true
   where type = 'SOLD' and player_id = pl.id and undone = false;
  update auction_state set is_complete = false where id = 1;
  insert into activity_logs (type, message, player_id, player_name, team_name, price, round)
    values ('SALE_UNDONE',
            format('Sale cancelled: %s (%s refunded to %s), moved to %s', pl.name, fmt_pts(pl.sold_price), tm_name, p_target),
            pl.id, pl.name, tm_name, pl.sold_price, pl.round_drawn);
end $$;

-- Reset. p_clear_players = true deletes every player as well.
create or replace function public.reset_auction(p_clear_players boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform 1 from auction_state where id = 1 for update;
  update auction_state set current_player_id = null, current_bid = null, current_round = 1,
         is_complete = false, updated_at = now() where id = 1;
  update teams set budget_spent = 0 where true;
  if p_clear_players then
    delete from players where true;
  else
    update players set status = 'available', round_drawn = null, sold_price = null,
           team_id = null, sold_at = null where true;
  end if;
  delete from activity_logs where true;
  insert into activity_logs (type, message)
    values ('RESET', case when p_clear_players then 'Auction reset — all players cleared'
                          else 'Auction reset — all bids and sales cleared' end);
end $$;

-- Bulk import (rows: [{name, base_price, position, preferred_foot, age, category}])
create or replace function public.import_players(p_rows jsonb, p_replace boolean)
returns integer language plpgsql security definer set search_path = public as $$
declare inserted int;
begin
  perform 1 from auction_state where id = 1 for update;
  if p_replace then
    delete from players where status = 'available';
  end if;
  insert into players (name, base_price, position, preferred_foot, age, category)
  select trim(r->>'name'), (r->>'base_price')::int, coalesce(r->>'position',''),
         coalesce(r->>'preferred_foot',''), nullif(r->>'age','')::int, coalesce(r->>'category','')
    from jsonb_array_elements(p_rows) r;
  get diagnostics inserted = row_count;
  update auction_state set is_complete = false where id = 1 and inserted > 0;
  insert into activity_logs (type, message)
    values ('IMPORT', format('%s players imported%s', inserted,
            case when p_replace then ' (replaced undrawn pool)' else '' end));
  return inserted;
end $$;

-- Lock down: only the service role (server) may call the write functions.
do $$
declare f text;
begin
  foreach f in array array[
    'draw_next_player()', 'set_current_bid(integer)', 'team_max_bid(uuid,uuid)', 'sell_player(uuid,uuid,integer)',
    'mark_unsold(uuid)', 'return_to_pool(uuid)', 'undo_last_result()',
    'edit_sale(uuid,uuid,integer)', 'cancel_sale(uuid,text)', 'reset_auction(boolean)',
    'import_players(jsonb,boolean)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Storage bucket for player photos: public read, service-role write only.
-- (No insert/update/delete policies for anon/authenticated → only the
-- server, using the service role key, can upload or delete.)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('player-photos', 'player-photos', true, 2097152,
        array['image/webp','image/jpeg','image/png'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "public read player photos" on storage.objects;
create policy "public read player photos" on storage.objects
  for select to anon, authenticated using (bucket_id = 'player-photos');
