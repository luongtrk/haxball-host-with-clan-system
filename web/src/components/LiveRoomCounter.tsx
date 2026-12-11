"use client";

import { useEffect, useState } from "react";
import { Radio, RefreshCw } from "lucide-react";
import type { RoomStatusRow } from "@/lib/supabase";
import { ROOM_CONFIG } from "@/lib/game-data";

interface Props {
  initialRoom: RoomStatusRow | null;
  fallbackRoomUrl: string | null;
}

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function LiveRoomCounter({ initialRoom, fallbackRoomUrl }: Props) {
  const [room, setRoom] = useState<RoomStatusRow | null>(initialRoom);
  const [refreshing, setRefreshing] = useState(false);

  async function refresh() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/room-status", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        if (json.room) setRoom(json.room);
      }
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    const id = setInterval(refresh, 15000);
    return () => clearInterval(id);
  }, []);

  const roomUrl = room?.room_url || fallbackRoomUrl;
  const totalInRoom = room ? room.active_players + room.spectators : null;

  return (
    <div className="counter-panel">
      <div className="counter-panel__top">
        <span className="counter-panel__title">{room?.room_name || ROOM_CONFIG.title}</span>
        <span
          role="status"
          className={`counter-panel__state ${room?.is_playing ? "counter-panel__state--live" : ""}`}
        >
          <Radio size={16} aria-hidden="true" />
          <span>{room ? (room.is_playing ? "Đang thi đấu" : "Đang chờ trận") : "Chờ đồng bộ VPS"}</span>
        </span>
      </div>

      <div className="counter-panel__pitch">
        <div className="counter-panel__pitch-midline" aria-hidden="true" />
        <div className="counter-panel__pitch-circle" aria-hidden="true" />
        <div className="counter-panel__goal-bar counter-panel__goal-bar--red" aria-hidden="true" />
        <div className="counter-panel__goal-bar counter-panel__goal-bar--blue" aria-hidden="true" />

        <div className="counter-panel__score">
          <div className="counter-panel__team">
            <span className="counter-panel__disc counter-panel__disc--red" aria-hidden="true">
              R
            </span>
            <span className="counter-panel__team-label">Đội Đỏ</span>
            <span className="counter-panel__digits">{room ? room.red_score : "0"}</span>
            <span className="counter-panel__team-label num">
              {room ? `TB ${room.red_avg_elo} Elo` : `Mốc ${ROOM_CONFIG.defaultElo} Elo`}
            </span>
          </div>

          <div className="counter-panel__vs">
            <div>{room ? formatClock(room.elapsed_seconds) : `${ROOM_CONFIG.matchMinutes}:00`}</div>
            <div>{room ? room.stadium : ROOM_CONFIG.eloMap}</div>
          </div>

          <div className="counter-panel__team">
            <span className="counter-panel__disc counter-panel__disc--blue" aria-hidden="true">
              B
            </span>
            <span className="counter-panel__team-label">Đội Xanh</span>
            <span className="counter-panel__digits">{room ? room.blue_score : "0"}</span>
            <span className="counter-panel__team-label num">
              {room ? `TB ${room.blue_avg_elo} Elo` : `Mốc ${ROOM_CONFIG.defaultElo} Elo`}
            </span>
          </div>
        </div>
      </div>

      <div className="counter-panel__meta">
        <div className="counter-panel__stat">
          <span className="counter-panel__stat-val">
            {totalInRoom !== null ? `${room?.active_players} / 10` : `0 / 10`}
          </span>
          <span className="counter-panel__stat-label">Đang trên sân</span>
        </div>
        <div className="counter-panel__stat">
          <span className="counter-panel__stat-val">{room ? room.spectators : "0"}</span>
          <span className="counter-panel__stat-label">Khán giả dự bị</span>
        </div>
        <div className="counter-panel__stat">
          <span className="counter-panel__stat-val">{`K = ${ROOM_CONFIG.kFactor}`}</span>
          <span className="counter-panel__stat-label">Hệ số Elo 5v5</span>
        </div>
      </div>

      <div className="counter-panel__foot">
        {roomUrl ? (
          <span className="counter-panel__url">{roomUrl}</span>
        ) : (
          <span className="fill" data-fill="room-url">
            Cần cấu hình NEXT_PUBLIC_HAXBALL_ROOM_URL từ VPS
          </span>
        )}
        <button
          type="button"
          className="btn btn--quiet btn--sm"
          onClick={refresh}
          disabled={refreshing}
          aria-busy={refreshing}
        >
          <RefreshCw size={16} aria-hidden="true" />
          <span>{refreshing ? "Đang cập nhật…" : "Làm mới"}</span>
        </button>
      </div>
    </div>
  );
}
