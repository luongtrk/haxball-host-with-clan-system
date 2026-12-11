import Link from "next/link";
import { Play } from "lucide-react";
import { LiveRoomCounter } from "@/components/LiveRoomCounter";
import { PositionCardSwitcher } from "@/components/PositionCardSwitcher";
import {
  CLAN_DIVISIONS,
  GOAL_EFFECTS,
  MATCH_SCHEDULE_ROWS,
  RATING_STAR_TIERS,
} from "@/lib/game-data";
import { fetchLiveRoom } from "@/lib/supabase";

export const revalidate = 15;

export default async function HomePage() {
  const room = await fetchLiveRoom();
  const fallbackRoomUrl = process.env.NEXT_PUBLIC_HAXBALL_ROOM_URL || null;
  const joinHref = room?.room_url || fallbackRoomUrl || "#join-room";
  const featuredEffects = GOAL_EFFECTS.slice(0, 6);

  return (
    <>
      <section className="hero" aria-labelledby="hero-heading">
        <div className="container hero__grid">
          <div className="hero__copy">
            <h1 id="hero-heading">Đá 5v5, leo Elo, dựng Clan.</h1>
            <p className="lead">
              Phòng HaxBall 5v5 tính Elo chuẩn, thưởng Sao phong độ và chấm thẻ chỉ số tự động.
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
                Xem BXH Elo
              </Link>
            </div>
            <div className="hero__facts">
              <div className="hero__fact">
                <span className="hero__fact-val">1200</span>
                <span className="hero__fact-label">Mốc Elo khởi đầu</span>
              </div>
              <div className="hero__fact">
                <span className="hero__fact-val">7 vị trí</span>
                <span className="hero__fact-label">Từ GK đến ST</span>
              </div>
              <div className="hero__fact">
                <span className="hero__fact-val star-figure">15 hiệu ứng</span>
                <span className="hero__fact-label">Đổi bằng Sao phong độ</span>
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
            <h2 id="schedule-heading">Lịch vận hành và lối vào sân</h2>
            <p className="lead">
              Mọi người chơi khởi đầu ở 1200 Elo trên sân 5v5, không reset cuối tháng.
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
                <span className="cmd-chip">!card</span>
                <span className="cmd-chip">!shop</span>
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
            <h2 id="positions-heading">Bảy vị trí và thẻ chỉ số</h2>
            <p className="lead">
              Hệ thống tự đọc khu vực di chuyển để chấm đúng vai trò từ thủ môn đến tiền đạo.
            </p>
          </div>

          <PositionCardSwitcher />
        </div>
      </section>

      <section className="section section--paper2" aria-labelledby="effects-heading">
        <div className="container">
          <div className="section__head section__head--split">
            <h2 id="effects-heading">Mười lăm hiệu ứng đổi bằng Sao</h2>
            <p className="lead">
              Điểm phong độ sau mỗi trận 5v5 quy đổi thành Sao để mua vĩnh viễn hiệu ứng ghi bàn.
            </p>
          </div>

          <div className="effects-grid">
            {featuredEffects.map((effect) => (
              <article key={effect.id} className="effect-tile">
                <div className="effect-tile__head">
                  <h3>{effect.name}</h3>
                  <span className="effect-tile__price">{`${effect.price}★`}</span>
                </div>
                <p className="muted">Hạng {effect.rarity}</p>
              </article>
            ))}
          </div>

          <div className="table-wrap" style={{ marginTop: "var(--space-2xl)" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Mức điểm phong độ</th>
                  <th>Đánh giá</th>
                  <th className="num">Sao nhận thêm</th>
                </tr>
              </thead>
              <tbody>
                {RATING_STAR_TIERS.slice(1, 6).map((tier) => (
                  <tr key={tier.ratingRange}>
                    <td className="mono">{tier.ratingRange}</td>
                    <td>{tier.label}</td>
                    <td className="num star-figure">{`+${tier.stars}★`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ marginTop: "var(--space-xl)" }}>
            <Link href="/shop" className="btn btn--quiet">
              Mở toàn bộ cửa hàng Sao
            </Link>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="clans-heading">
        <div className="container">
          <div className="section__head section__head--split">
            <h2 id="clans-heading">Bốn hạng đấu Clan trong mùa</h2>
            <p className="lead">
              Bỏ cày cấp cứng nhắc, các câu lạc bộ cạnh tranh trực tiếp bằng Elo và trận kình địch.
            </p>
          </div>

          <div className="rows-list">
            {CLAN_DIVISIONS.map((div) => (
              <div key={div.name} className="row-item">
                <div>
                  <span className="row-item__title">{div.name}</span>
                  <p className="muted">{div.subtitle}</p>
                </div>
                <span>{div.quota}</span>
                <span className="muted">{div.perk}</span>
              </div>
            ))}
          </div>

          <div className="hero__actions" style={{ marginTop: "var(--space-2xl)" }}>
            <Link href="/clans" className="btn btn--quiet">
              Khám phá bảng Clan
            </Link>
            <Link href="/cards" className="btn btn--quiet">
              Tra cứu thẻ 2D
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
