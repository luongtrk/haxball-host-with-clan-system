"use client";

import { useMemo, useState } from "react";
import { ELO_RANKS, POSITIONS } from "@/lib/game-data";
import type { PlayerRow } from "@/lib/supabase";

interface Props {
  players: PlayerRow[];
  isSupabaseConfigured: boolean;
}

export function LeaderboardView({ players, isSupabaseConfigured }: Props) {
  const [activePos, setActivePos] = useState<string>("ALL");

  const filteredPlayers = useMemo(() => {
    if (activePos === "ALL") return players;
    return players.filter((p) => p.primary_pos === activePos);
  }, [players, activePos]);

  return (
    <>
      <section className="page-header">
        <div className="container page-header__inner">
          <h1>Bảng xếp hạng Elo</h1>
          <p className="lead">
            Xếp hạng liên tục trên sân 5v5 từ mốc 1200 Elo.
          </p>
          <div className="pill-row">
            <button
              type="button"
              onClick={() => setActivePos("ALL")}
              className="pill-btn"
              aria-pressed={activePos === "ALL"}
            >
              Tất cả
            </button>
            {POSITIONS.map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => setActivePos(item.code)}
                className="pill-btn"
                aria-pressed={activePos === item.code}
              >
                {item.code}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          {filteredPlayers.length > 0 ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Hạng</th>
                    <th>Cầu thủ</th>
                    <th>Clan</th>
                    <th>Vị trí</th>
                    <th className="num">Elo</th>
                    <th className="num">OVR</th>
                    <th className="num">Trận 5v5</th>
                    <th className="num">Kho Sao</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPlayers.map((player, index) => (
                    <tr key={player.auth}>
                      <td className="num">{index + 1}</td>
                      <td style={{ fontWeight: 600 }}>{player.name}</td>
                      <td>{player.clan_tag ? `[${player.clan_tag}]` : "Tự do"}</td>
                      <td>{player.primary_pos}</td>
                      <td className="num" style={{ fontWeight: 600 }}>{player.elo}</td>
                      <td className="num">{player.card_ovr}</td>
                      <td className="num">{player.games_5v5}</td>
                      <td className="num">{`${player.stars}★`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-notice">
              <h3>Chưa có dữ liệu cầu thủ từ Supabase</h3>
              <p className="muted">
                {isSupabaseConfigured
                  ? activePos === "ALL"
                    ? "Kết nối Supabase đã sẵn sàng. Dữ liệu sẽ tự cập nhật ngay sau khi trận 5v5 đầu tiên đồng bộ lên hệ thống."
                    : `Chưa có cầu thủ nào ở vị trí ${activePos}.`
                  : "Hãy cấu hình NEXT_PUBLIC_SUPABASE_URL và NEXT_PUBLIC_SUPABASE_ANON_KEY trong Vercel để hiển thị bảng xếp hạng thực tế."}
              </p>
            </div>
          )}
        </div>
      </section>

      <section className="section section--paper2">
        <div className="container">
          <div className="section__head">
            <h2>Mốc Rank và đặc quyền !role</h2>
          </div>
          <div className="rows-list">
            {ELO_RANKS.map((rank) => (
              <div key={rank.name} className="row-item">
                <span className="row-item__title">{rank.name}</span>
                <span className="num">{`${rank.minElo} Elo`}</span>
                <span className="muted">{rank.roleReward}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
