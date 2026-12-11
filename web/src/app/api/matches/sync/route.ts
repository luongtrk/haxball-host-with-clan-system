import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSupabaseServiceClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

interface IncomingPlayerMeta {
  auth: string;
  name: string;
  team: number;
  clan?: string | null;
  eloBefore?: number;
  eloDelta?: number;
  eloAfter?: number;
  position?: string;
  mainZone?: string;
  playstyle?: string;
  rating?: number;
  starsEarned?: number;
  totalStars?: number;
  card?: {
    ovr?: number;
    primaryPos?: string;
    topStyle?: string;
    stats?: { SHO?: number; PAS?: number; ACT?: number; DEF?: number; IMP?: number; CLU?: number };
  };
  stats?: {
    goals?: number;
    assists?: number;
    preAssists?: number;
    passes?: number;
    progressivePasses?: number;
    stoppedShots?: number;
    interceptions?: number;
    clearances?: number;
    touches?: number;
  };
}

export async function POST(request: Request) {
  const syncKey = process.env.SYNC_API_KEY;
  if (!syncKey || request.headers.get("x-sync-key") !== syncKey) {
    return NextResponse.json({ error: "Unauthorized sync request" }, { status: 401 });
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase service client is not configured" }, { status: 503 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const scoreStr = String(body.score || "0-0");
  const [redRaw, blueRaw] = scoreStr.split("-").map((v) => parseInt(v, 10) || 0);
  const teamClans = (body.teamClans as Record<string, string | null> | undefined) || {};
  const teamAvgElos = (body.teamAvgElos as Record<string, number> | undefined) || {};

  const { data: insertedMatch, error: matchErr } = await supabase
    .from("matches")
    .insert({
      played_at: body.timestamp ? String(body.timestamp) : new Date().toISOString(),
      stadium: String(body.stadium || "5v5"),
      red_score: redRaw,
      blue_score: blueRaw,
      winner: Number(body.winner || 1),
      duration_seconds: Math.round(Number(body.matchTime || 0)),
      is_clan_war: Boolean(body.isClanWar),
      red_clan_tag: teamClans["1"] || null,
      blue_clan_tag: teamClans["2"] || null,
      red_avg_elo: Math.round(Number(teamAvgElos["1"] || 1200)),
      blue_avg_elo: Math.round(Number(teamAvgElos["2"] || 1200)),
      motm_auth: body.motmAuth ? String(body.motmAuth) : null,
      replay_url: body.replayUrl ? String(body.replayUrl) : null,
      match_meta: body,
    })
    .select("id")
    .single();

  if (matchErr || !insertedMatch) {
    return NextResponse.json({ error: matchErr?.message || "Failed to insert match" }, { status: 500 });
  }

  const players = Array.isArray(body.players) ? (body.players as IncomingPlayerMeta[]) : [];
  if (players.length > 0) {
    const matchStatRows = players.map((p) => ({
      match_id: insertedMatch.id,
      auth: p.auth,
      player_name: p.name,
      team: p.team,
      position: p.position || "CM",
      main_zone: p.mainZone || "Giữa sân",
      playstyle: p.playstyle || "Toàn Diện",
      rating: Number(p.rating || 6.0),
      stars_earned: Number(p.starsEarned || 0),
      elo_before: Number(p.eloBefore || 1200),
      elo_delta: Number(p.eloDelta || 0),
      elo_after: Number(p.eloAfter || 1200),
      goals: Number(p.stats?.goals || 0),
      assists: Number(p.stats?.assists || 0),
      pre_assists: Number(p.stats?.preAssists || 0),
      passes: Number(p.stats?.passes || 0),
      progressive_passes: Number(p.stats?.progressivePasses || 0),
      stopped_shots: Number(p.stats?.stoppedShots || 0),
      interceptions: Number(p.stats?.interceptions || 0),
      clearances: Number(p.stats?.clearances || 0),
      touches: Number(p.stats?.touches || 0),
    }));

    await supabase.from("match_player_stats").insert(matchStatRows);

    const playerUpserts = players.map((p) => ({
      auth: p.auth,
      name: p.name,
      elo: Number(p.eloAfter || 1200),
      clan_tag: p.clan || null,
      primary_pos: p.card?.primaryPos || p.position || "CM",
      top_style: p.card?.topStyle || p.playstyle || "Toàn Diện",
      card_ovr: Number(p.card?.ovr || 60),
      stat_sho: Number(p.card?.stats?.SHO || 60),
      stat_pas: Number(p.card?.stats?.PAS || 60),
      stat_act: Number(p.card?.stats?.ACT || 60),
      stat_def: Number(p.card?.stats?.DEF || 60),
      stat_imp: Number(p.card?.stats?.IMP || 60),
      stat_clu: Number(p.card?.stats?.CLU || 60),
      stars: typeof p.totalStars === "number" ? p.totalStars : undefined,
      updated_at: new Date().toISOString(),
    }));

    await supabase.from("players").upsert(playerUpserts, { onConflict: "auth" });
  }

  revalidatePath("/");
  revalidatePath("/leaderboard");
  revalidatePath("/cards");
  revalidatePath("/clans");
  revalidatePath("/matches");

  return NextResponse.json({ ok: true, matchId: insertedMatch.id });
}
