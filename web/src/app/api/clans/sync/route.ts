import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSupabaseServiceClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const VALID_DIVISIONS = new Set(["Open", "Challenger", "Premier", "Elite"]);

interface IncomingClan {
  tag: string;
  name: string;
  icon?: string | null;
  color_hex?: string;
  division?: string;
  elo?: number;
  legacy_stars?: number;
  leader_auth?: string | null;
  member_count?: number;
  rivals?: string[];
  trophies?: string[];
  slogan?: string | null;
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

  let body: { clans?: IncomingClan[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const rawClans = Array.isArray(body.clans) ? body.clans : [];
  if (rawClans.length === 0) {
    return NextResponse.json({ ok: true, count: 0 });
  }

  const now = new Date().toISOString();
  const rows = rawClans
    .filter((c) => c && typeof c.tag === "string" && c.tag.trim().length > 0)
    .map((c) => ({
      tag: c.tag.trim().toUpperCase(),
      name: String(c.name || c.tag).trim(),
      icon: c.icon ? String(c.icon) : "🔰",
      color_hex: c.color_hex && /^#[0-9a-fA-F]{6}$/.test(c.color_hex) ? c.color_hex : "#facc15",
      division: c.division && VALID_DIVISIONS.has(c.division) ? c.division : "Open",
      elo: Math.round(Number(c.elo ?? 1000)),
      legacy_stars: Math.max(0, Math.round(Number(c.legacy_stars ?? 0))),
      leader_auth: c.leader_auth ? String(c.leader_auth) : "system",
      member_count: Math.max(0, Math.round(Number(c.member_count ?? 1))),
      rivals: Array.isArray(c.rivals) ? c.rivals.map(String) : [],
      trophies: Array.isArray(c.trophies) ? c.trophies.map(String) : [],
      slogan: c.slogan ? String(c.slogan) : null,
      updated_at: now,
    }));

  if (rows.length > 0) {
    const { error } = await supabase.from("clans").upsert(rows, { onConflict: "tag" });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
  }

  revalidatePath("/clans");
  revalidatePath("/");

  return NextResponse.json({ ok: true, count: rows.length });
}
