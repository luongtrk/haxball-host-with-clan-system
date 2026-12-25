"use client";

import { useMemo, useState } from "react";
import { POSITIONS, STAR_RANKS } from "@/lib/game-data";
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
          <h1>BXH Sao (★)</h1>
          <p className="lead">
            Xếp hạng toàn thời gian 5v5 theo Sao và Rating Core 8.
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
                    <th className="num">Sao (★)</th>
                    <th className="num">OVR</th>
                    <th className="num">Thắng / Trận</th>
                    <th className="num">Bàn / KT</th>
                    <th className="num">Rating TB</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPlayers.map((player, index) => (
                    <tr key={player.auth}>
                      <td className="num">{index + 1}</td>
                      <td style={{ fontWeight: 600 }}>{player.name}</td>
                      <td>{player.clan_tag ? `[${player.clan_tag}]` : "Tự do"}</td>
                      <td>{player.primary_pos}</td>
                      <td className="num" style={{ fontWeight: 600 }}>{`${player.stars}★`}</td>
                      <td className="num">{player.card_ovr}</td>
                      <td className="num">{`${player.wins} / ${player.games_5v5}`}</td>
                      <td className="num">{`${player.goals} / ${player.assists}`}</td>
                      <td className="num">{`${Number(player.avg_rating || 6).toFixed(1)}/10`}</td>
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
                    ? "Chưa có cầu thủ nào được đồng bộ từ host."
                    : `Chưa có cầu thủ ở vị trí ${activePos}.`
                  : "Cấu hình Supabase trong Vercel để hiển thị BXH thực tế."}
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
            {STAR_RANKS.map((rank) => (
              <div key={rank.name} className="row-item">
                <span className="row-item__title">{rank.name}</span>
                <span className="num">{`${rank.minStars}★`}</span>
                <span className="muted">{rank.roleReward}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
