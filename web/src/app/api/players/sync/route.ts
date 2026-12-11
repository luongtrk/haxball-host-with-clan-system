import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSupabaseServiceClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const VALID_POSITIONS = new Set(["GK", "CB", "CDM", "CM", "CAM", "CF", "ST"]);

interface IncomingPlayerSync {
  auth: string;
  name: string;
  elo?: number;
  peak_elo?: number;
  stars?: number;
  owned_effects?: number[];
  equipped_effect?: number | null;
  clan_tag?: string | null;
  primary_pos?: string;
  top_style?: string;
  card_ovr?: number;
  stat_sho?: number;
  stat_pas?: number;
  stat_act?: number;
  stat_def?: number;
  stat_imp?: number;
  stat_clu?: number;
  games_5v5?: number;
  wins?: number;
  goals?: number;
  assists?: number;
  clean_sheets?: number;
  motms?: number;
  winstreak?: number;
  avg_rating?: number;
}

const clampStat = (val: unknown, fallback = 60) =>
  Math.max(50, Math.min(99, Math.round(Number(val ?? fallback))));

export async function POST(request: Request) {
  const syncKey = process.env.SYNC_API_KEY;
  if (!syncKey || request.headers.get("x-sync-key") !== syncKey) {
    return NextResponse.json({ error: "Unauthorized sync request" }, { status: 401 });
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase service client is not configured" }, { status: 503 });
  }

  let body: { players?: IncomingPlayerSync[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const rawPlayers = Array.isArray(body.players) ? body.players : [];
  if (rawPlayers.length === 0) {
    return NextResponse.json({ ok: true, count: 0 });
  }

  const now = new Date().toISOString();
  const rows = rawPlayers
    .filter((p) => p && typeof p.auth === "string" && p.auth.trim().length > 0 && p.name)
    .map((p) => ({
      auth: p.auth.trim(),
      name: String(p.name).trim(),
      elo: Math.max(100, Math.round(Number(p.elo ?? 1200))),
      peak_elo: Math.max(100, Math.round(Number(p.peak_elo ?? p.elo ?? 1200))),
      stars: Math.max(0, Math.round(Number(p.stars ?? 0))),
      owned_effects: Array.isArray(p.owned_effects) ? p.owned_effects.map(Number) : [],
      equipped_effect:
        typeof p.equipped_effect === "number" ? p.equipped_effect : null,
      clan_tag: p.clan_tag ? String(p.clan_tag).trim().toUpperCase() : null,
      primary_pos: p.primary_pos && VALID_POSITIONS.has(p.primary_pos) ? p.primary_pos : "CM",
      top_style: String(p.top_style || "Toàn Diện"),
      card_ovr: clampStat(p.card_ovr, 60),
      stat_sho: clampStat(p.stat_sho, 60),
      stat_pas: clampStat(p.stat_pas, 60),
      stat_act: clampStat(p.stat_act, 60),
      stat_def: clampStat(p.stat_def, 60),
      stat_imp: clampStat(p.stat_imp, 60),
      stat_clu: clampStat(p.stat_clu, 60),
      games_5v5: Math.max(0, Math.round(Number(p.games_5v5 ?? 0))),
      wins: Math.max(0, Math.round(Number(p.wins ?? 0))),
      goals: Math.max(0, Math.round(Number(p.goals ?? 0))),
      assists: Math.max(0, Math.round(Number(p.assists ?? 0))),
      clean_sheets: Math.max(0, Math.round(Number(p.clean_sheets ?? 0))),
      motms: Math.max(0, Math.round(Number(p.motms ?? 0))),
      winstreak: Math.max(0, Math.round(Number(p.winstreak ?? 0))),
      avg_rating: Number(Math.max(1, Math.min(10, Number(p.avg_rating ?? 6.0))).toFixed(1)),
      updated_at: now,
    }));

  for (let i = 0; i < rows.length; i += 100) {
    const chunk = rows.slice(i, i + 100);
    const { error } = await supabase.from("players").upsert(chunk, { onConflict: "auth" });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
  }

  revalidatePath("/leaderboard");
  revalidatePath("/cards");
  revalidatePath("/");

  return NextResponse.json({ ok: true, count: rows.length });
}
