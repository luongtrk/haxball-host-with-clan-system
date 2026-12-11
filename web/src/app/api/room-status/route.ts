import { NextResponse } from "next/server";
import { fetchLiveRoom, getSupabaseServiceClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  const room = await fetchLiveRoom();
  const fallbackRoomUrl = process.env.NEXT_PUBLIC_HAXBALL_ROOM_URL || null;
  return NextResponse.json({
    connected: Boolean(room),
    room: room
      ? {
          ...room,
          room_url: room.room_url || fallbackRoomUrl,
        }
      : null,
    fallbackRoomUrl,
  });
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

  const payload = {
    id: "main",
    room_name: String(body.room_name || "Auto Room (RANK & CLAN) | LỎ NHẤT VN"),
    room_url: body.room_url ? String(body.room_url) : null,
    mode: String(body.mode || "pick"),
    stadium: String(body.stadium || "5v5"),
    is_playing: Boolean(body.is_playing),
    red_score: Number(body.red_score || 0),
    blue_score: Number(body.blue_score || 0),
    elapsed_seconds: Number(body.elapsed_seconds || 0),
    active_players: Number(body.active_players || 0),
    spectators: Number(body.spectators || 0),
    afk_players: Number(body.afk_players || 0),
    red_avg_elo: Number(body.red_avg_elo || 1200),
    blue_avg_elo: Number(body.blue_avg_elo || 1200),
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase.from("room_status").upsert(payload, { onConflict: "id" });
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, updated_at: payload.updated_at });
}
