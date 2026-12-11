-- HaxBall 5v5 Community Schema for Supabase (PostgreSQL)
-- Synchronized with codehaxballfinal.js (Elo 1200, 7 Positions, 15 Star-Shop Effects, Clan Divisions)

create extension if not exists "pgcrypto";

-- 1. Live room telemetry (updated every 5-10s by VPS host)
create table if not exists public.room_status (
  id text primary key default 'main',
  room_name text not null,
  room_url text,
  mode text not null default 'pick',
  stadium text not null default '5v5',
  is_playing boolean not null default false,
  red_score integer not null default 0,
  blue_score integer not null default 0,
  elapsed_seconds integer not null default 0,
  active_players integer not null default 0,
  spectators integer not null default 0,
  afk_players integer not null default 0,
  red_avg_elo integer not null default 1200,
  blue_avg_elo integer not null default 1200,
  updated_at timestamptz not null default now()
);

-- 2. Player profiles, Elo (no monthly reset), Star currency, and 6-stat card cache
create table if not exists public.players (
  auth text primary key,
  name text not null,
  elo integer not null default 1200 check (elo >= 100),
  peak_elo integer not null default 1200,
  stars integer not null default 0 check (stars >= 0),
  owned_effects integer[] not null default '{}',
  equipped_effect integer,
  custom_role text,
  custom_color text,
  clan_tag text,
  primary_pos text not null default 'CM' check (primary_pos in ('GK', 'CB', 'CDM', 'CM', 'CAM', 'CF', 'ST')),
  top_style text not null default 'Toàn Diện',
  card_ovr integer not null default 60 check (card_ovr between 50 and 99),
  stat_sho integer not null default 60 check (stat_sho between 50 and 99),
  stat_pas integer not null default 60 check (stat_pas between 50 and 99),
  stat_act integer not null default 60 check (stat_act between 50 and 99),
  stat_def integer not null default 60 check (stat_def between 50 and 99),
  stat_imp integer not null default 60 check (stat_imp between 50 and 99),
  stat_clu integer not null default 60 check (stat_clu between 50 and 99),
  games_5v5 integer not null default 0,
  wins integer not null default 0,
  goals integer not null default 0,
  assists integer not null default 0,
  clean_sheets integer not null default 0,
  motms integer not null default 0,
  winstreak integer not null default 0,
  avg_rating numeric(3,1) not null default 6.0,
  avatar_bg text not null default '#b91c1c',
  avatar_text text not null default '#facc15',
  avatar_number text not null default '10',
  updated_at timestamptz not null default now()
);

-- 3. Clan clubs & divisions (no Lv.1-Lv.5 hard level)
create table if not exists public.clans (
  tag text primary key,
  name text not null,
  icon text,
  color_hex text not null default '#facc15',
  division text not null default 'Open' check (division in ('Open', 'Challenger', 'Premier', 'Elite')),
  elo integer not null default 1000,
  legacy_stars integer not null default 0,
  leader_auth text not null,
  member_count integer not null default 1,
  rivals text[] not null default '{}',
  trophies jsonb not null default '[]'::jsonb,
  slogan text,
  updated_at timestamptz not null default now()
);

-- 4. Completed 5v5 matches (linked to .hbr2 replay and match_meta.json)
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  played_at timestamptz not null default now(),
  stadium text not null default '5v5',
  red_score integer not null,
  blue_score integer not null,
  winner integer not null check (winner in (1, 2)),
  duration_seconds integer not null default 0,
  is_clan_war boolean not null default false,
  red_clan_tag text,
  blue_clan_tag text,
  red_avg_elo integer not null default 1200,
  blue_avg_elo integer not null default 1200,
  motm_auth text,
  replay_url text,
  match_meta jsonb
);

-- 5. Per-player stats within each 5v5 match (populated from Tier 1 host or Tier 2 60 FPS .hbr2 analyzer)
create table if not exists public.match_player_stats (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  auth text not null,
  player_name text not null,
  team integer not null check (team in (1, 2)),
  position text not null check (position in ('GK', 'CB', 'CDM', 'CM', 'CAM', 'CF', 'ST')),
  main_zone text not null,
  playstyle text not null,
  rating numeric(3,1) not null,
  stars_earned integer not null default 0,
  elo_before integer not null,
  elo_delta integer not null,
  elo_after integer not null,
  goals integer not null default 0,
  assists integer not null default 0,
  pre_assists integer not null default 0,
  passes integer not null default 0,
  progressive_passes integer not null default 0,
  stopped_shots integer not null default 0,
  interceptions integer not null default 0,
  clearances integer not null default 0,
  touches integer not null default 0,
  heatmap jsonb
);

create index if not exists idx_players_elo on public.players (elo desc);
create index if not exists idx_players_ovr on public.players (card_ovr desc);
create index if not exists idx_players_pos on public.players (primary_pos);
create index if not exists idx_clans_elo on public.clans (elo desc);
create index if not exists idx_matches_played_at on public.matches (played_at desc);
create index if not exists idx_match_stats_match on public.match_player_stats (match_id);
create index if not exists idx_match_stats_auth on public.match_player_stats (auth);

-- Enable Row Level Security: public read, server service_role write
alter table public.room_status enable row level security;
alter table public.players enable row level security;
alter table public.clans enable row level security;
alter table public.matches enable row level security;
alter table public.match_player_stats enable row level security;

create policy "Public read room_status" on public.room_status for select using (true);
create policy "Public read players" on public.players for select using (true);
create policy "Public read clans" on public.clans for select using (true);
create policy "Public read matches" on public.matches for select using (true);
create policy "Public read match_player_stats" on public.match_player_stats for select using (true);
