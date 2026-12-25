import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { PositionCode } from "./game-data";

export interface RoomStatusRow {
  id: string;
  room_name: string;
  room_url: string | null;
  mode: string;
  stadium: string;
  is_playing: boolean;
  red_score: number;
  blue_score: number;
  elapsed_seconds: number;
  active_players: number;
  spectators: number;
  afk_players: number;
  red_avg_elo: number;
  blue_avg_elo: number;
  updated_at: string;
}

export interface PlayerRow {
  auth: string;
  name: string;
  elo: number;
  peak_elo: number;
  stars: number;
  owned_effects: number[];
  equipped_effect: number | null;
  custom_role: string | null;
  custom_color: string | null;
  clan_tag: string | null;
  primary_pos: PositionCode;
  top_style: string;
  card_ovr: number;
  stat_sho: number;
  stat_pas: number;
  stat_act: number;
  stat_def: number;
  stat_imp: number;
  stat_clu: number;
  games_5v5: number;
  wins: number;
  goals: number;
  assists: number;
  clean_sheets: number;
  motms: number;
  winstreak: number;
  avg_rating: number;
  avatar_bg: string;
  avatar_text: string;
  avatar_number: string;
  updated_at: string;
}

export interface ClanRow {
  tag: string;
  name: string;
  icon: string | null;
  color_hex: string;
  division: "Open" | "Challenger" | "Premier" | "Elite";
  elo: number;
  legacy_stars: number;
  leader_auth: string;
  member_count: number;
  rivals: string[];
  trophies: string[];
  slogan: string | null;
  updated_at: string;
}

export interface MatchRow {
  id: string;
  played_at: string;
  stadium: string;
  red_score: number;
  blue_score: number;
  winner: number;
  duration_seconds: number;
  is_clan_war: boolean;
  red_clan_tag: string | null;
  blue_clan_tag: string | null;
  red_avg_elo: number;
  blue_avg_elo: number;
  motm_auth: string | null;
  replay_url: string | null;
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes("your-project-ref") &&
    !supabaseAnonKey.includes("your-anon-key")
);

let cachedPublicClient: SupabaseClient | null = null;

export function getSupabasePublicClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!cachedPublicClient) {
    cachedPublicClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false },
    });
  }
  return cachedPublicClient;
}

export function getSupabaseServiceClient(): SupabaseClient | null {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!supabaseUrl || !serviceKey || supabaseUrl.includes("your-project-ref")) {
    return null;
  }
  return createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false },
  });
}

export async function fetchLiveRoom(): Promise<RoomStatusRow | null> {
  const client = getSupabasePublicClient();
  if (!client) return null;
  const { data, error } = await client
    .from("room_status")
    .select("*")
    .eq("id", "main")
    .maybeSingle();
  if (error || !data) return null;
  return data as RoomStatusRow;
}

export async function fetchLeaderboard(posFilter?: string): Promise<PlayerRow[]> {
  const client = getSupabasePublicClient();
  if (!client) return [];
  let query = client
    .from("players")
    .select("*")
    .order("stars", { ascending: false })
    .order("wins", { ascending: false })
    .limit(100);
  if (posFilter && posFilter !== "ALL") {
    query = query.eq("primary_pos", posFilter);
  }
  const { data, error } = await query;
  if (error || !data) return [];
  return data as PlayerRow[];
}

export async function fetchClans(): Promise<ClanRow[]> {
  const client = getSupabasePublicClient();
  if (!client) return [];
  const { data, error } = await client
    .from("clans")
    .select("*")
    .order("elo", { ascending: false })
    .order("legacy_stars", { ascending: false })
    .limit(50);
  if (error || !data) return [];
  return data as ClanRow[];
}

export async function fetchMatches(): Promise<MatchRow[]> {
  const client = getSupabasePublicClient();
  if (!client) return [];
  const { data, error } = await client
    .from("matches")
    .select("id, played_at, stadium, red_score, blue_score, winner, duration_seconds, is_clan_war, red_clan_tag, blue_clan_tag, red_avg_elo, blue_avg_elo, motm_auth, replay_url")
    .order("played_at", { ascending: false })
    .limit(30);
  if (error || !data) return [];
  return data as MatchRow[];
}

export async function fetchPlayersByQuery(queryText = "", limit = 100): Promise<PlayerRow[]> {
  const client = getSupabasePublicClient();
  if (!client) return [];
  let query = client.from("players").select("*").order("card_ovr", { ascending: false }).limit(limit);
  if (queryText.trim()) {
    query = query.ilike("name", `%${queryText.trim()}%`);
  }
  const { data, error } = await query;
  if (error || !data) return [];
  return data as PlayerRow[];
}
