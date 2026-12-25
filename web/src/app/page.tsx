import Link from "next/link";
import { Play } from "lucide-react";
import { LiveRoomCounter } from "@/components/LiveRoomCounter";
import { PositionCardSwitcher } from "@/components/PositionCardSwitcher";
import {
  CLAN_LEVELS,
  GOAL_EFFECTS,
  MATCH_SCHEDULE_ROWS,
  ROOM_CONFIG,
  STAR_REWARD_RULES,
} from "@/lib/game-data";
import { fetchLiveRoom } from "@/lib/supabase";

export const revalidate = 15;

export default async function HomePage() {
  const room = await fetchLiveRoom();
  const fallbackRoomUrl = process.env.NEXT_PUBLIC_HAXBALL_ROOM_URL || null;
  const joinHref = room?.room_url || fallbackRoomUrl || "#join-room";
  const featuredEffects = GOAL_EFFECTS.filter((e) => [11, 0, 3, 9, 15, 22].includes(e.id));

  return (
    <>
      <section className="hero" aria-labelledby="hero-heading">
        <div className="container hero__grid">
          <div className="hero__copy">
            <h1 id="hero-heading">Đá 5v5, cày Sao, dựng Clan.</h1>
            <p className="lead">
              Phòng 5v5 chấm Core 8 (3.0–10.0), xG trực tiếp và Clan 10+ cấp.
            </p>
            <div className="hero__actions">
              <a
                href={joinHref}
                target={joinHref.startsWith("http") ? "_blank" : undefined}
                rel={joinHref.startsWith("http") ? "noreferrer" : undefined}
                className="btn btn--primary"
              >
                <Play size={18} aria-hidden="true" />
                <span>Vào phòng đá ngay</span>
              </a>
              <Link href="/leaderboard" className="btn btn--quiet">
                Xem BXH Sao
              </Link>
            </div>
            <div className="hero__facts">
              <div className="hero__fact">
                <span className="hero__fact-val">{ROOM_CONFIG.ratingScale}</span>
                <span className="hero__fact-label">Thang Core 8 + xG</span>
              </div>
              <div className="hero__fact">
                <span className="hero__fact-val star-figure">30 hiệu ứng</span>
                <span className="hero__fact-label">+4 tân thủ mở theo Sao</span>
              </div>
              <div className="hero__fact">
                <span className="hero__fact-val">10+ cấp</span>
                <span className="hero__fact-label">Clan Elo {ROOM_CONFIG.clanDefaultElo}</span>
              </div>
            </div>
          </div>

          <div
            className="hero__slot"
            data-slot="hero"
            data-kind="product"
            data-alt="Bảng tỉ số và trạng thái sân HaxBall 5v5 trực tiếp"
          >
            <LiveRoomCounter initialRoom={room} fallbackRoomUrl={fallbackRoomUrl} />
          </div>
        </div>
      </section>

      <section id="join-room" className="section section--paper2" aria-labelledby="schedule-heading">
        <div className="container">
          <div className="section__head section__head--split">
            <h2 id="schedule-heading">Lịch vận hành</h2>
            <p className="lead">
              Đầu tháng chỉ reset BXH tháng, giữ nguyên Sao toàn thời gian và Elo Clan {ROOM_CONFIG.clanDefaultElo}.
            </p>
          </div>

          <div className="schedule-wrap">
            <div className="rows-list">
              {MATCH_SCHEDULE_ROWS.map((row) => (
                <div key={row.slot} className="row-item">
                  <span className="row-item__title">{row.slot}</span>
                  <span>{row.detail}</span>
                  <span className="muted">{row.note}</span>
                </div>
              ))}
            </div>

            <aside className="schedule-side">
              <h3>Tham gia phòng</h3>
              <p className="muted">
                Vào sảnh chờ để hệ thống tự chia đội hoặc đội trưởng Pick khi đủ người.
              </p>
              <div className="cmd-strip">
                <span className="cmd-chip">!stat</span>
                <span className="cmd-chip">!rank</span>
                <span className="cmd-chip">!rankcard</span>
                <span className="cmd-chip">!clan</span>
              </div>
              <Link href="/matches" className="btn btn--quiet">
                Xem trận vừa đá
              </Link>
            </aside>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="positions-heading">
        <div className="container">
          <div className="section__head section__head--split">
            <h2 id="positions-heading">7 vị trí trên Rank Card</h2>
            <p className="lead">
              Xác định vị trí và lối chơi theo tọa độ thực tế mỗi trận 5v5.
            </p>
          </div>

          <PositionCardSwitcher />
        </div>
      </section>

      <section className="section section--paper2" aria-labelledby="effects-heading">
        <div className="container">
          <div className="section__head section__head--split">
            <h2 id="effects-heading">30 hiệu ứng bàn thắng</h2>
            <p className="lead">
              Đủ mốc Sao tự mở vĩnh viễn, đổi bằng lệnh !seteffect.
            </p>
          </div>

          <div className="effects-grid">
            {featuredEffects.map((effect) => (
              <article key={effect.id} className="effect-tile">
                <div className="effect-tile__head">
                  <h3>{effect.name}</h3>
                  <span className="effect-tile__price">{`${effect.minStars}★`}</span>
                </div>
                <p className="muted">Bậc {effect.tier}</p>
              </article>
            ))}
          </div>

          <div className="table-wrap" style={{ marginTop: "var(--space-2xl)" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Trường hợp</th>
                  <th>Điều kiện</th>
                  <th className="num">Sao</th>
                </tr>
              </thead>
              <tbody>
                {STAR_REWARD_RULES.slice(0, 6).map((rule) => (
                  <tr key={rule.condition}>
                    <td style={{ fontWeight: 600 }}>{rule.condition}</td>
                    <td>{rule.note}</td>
                    <td className="num star-figure">{rule.stars}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ marginTop: "var(--space-xl)" }}>
            <Link href="/shop" className="btn btn--quiet">
              Xem đủ 30 hiệu ứng &amp; Core 8
            </Link>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="clans-heading">
        <div className="container">
          <div className="section__head section__head--split">
            <h2 id="clans-heading">Clan 10+ cấp</h2>
            <p className="lead">
              Elo Clan khởi đầu {ROOM_CONFIG.clanDefaultElo}. Đủ {ROOM_CONFIG.clanAutoCreateStars}★ tự tạo ngay bằng !clan tao.
            </p>
          </div>

          <div className="rows-list">
            {CLAN_LEVELS.slice(0, 5).map((lv) => (
              <div key={lv.level} className="row-item">
                <div>
                  <span className="row-item__title">{`Level ${lv.level}`}</span>
                  <p className="muted">{`${lv.exp} EXP, tối đa ${lv.maxMembers} TV`}</p>
                </div>
                <span>{lv.unlock}</span>
                <span className="muted">{`${lv.maxRivals} kẻ thù`}</span>
              </div>
            ))}
          </div>

          <div className="hero__actions" style={{ marginTop: "var(--space-2xl)" }}>
            <Link href="/clans" className="btn btn--quiet">
              Xem bảng Clan
            </Link>
            <Link href="/cards" className="btn btn--quiet">
              Mở Rank Card
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
