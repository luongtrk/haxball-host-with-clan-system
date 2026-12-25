import { ClanCommandBuilder } from "@/components/ClanCommandBuilder";
import { CopyCommandButton } from "@/components/CopyCommandButton";
import { CLAN_LEVELS, getClanLevelFromExp, ROOM_CONFIG } from "@/lib/game-data";
import { fetchClans, isSupabaseConfigured } from "@/lib/supabase";

export const revalidate = 30;

export default async function ClansPage() {
  const clans = await fetchClans();

  return (
    <>
      <section className="page-header">
        <div className="container page-header__inner">
          <h1>Bảng xếp hạng Clan</h1>
          <p className="lead">
            Elo Clan khởi đầu {ROOM_CONFIG.clanDefaultElo}, không reset cuối tháng. Đủ {ROOM_CONFIG.clanAutoCreateStars}★ tạo ngay qua !clan tao.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          {clans.length > 0 ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Hạng</th>
                    <th>Clan</th>
                    <th>Cấp</th>
                    <th className="num">Elo Clan</th>
                    <th className="num">Thành viên</th>
                    <th className="num">EXP</th>
                    <th className="num">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {clans.map((clan, idx) => (
                    <tr key={clan.tag}>
                      <td className="num">{idx + 1}</td>
                      <td style={{ fontWeight: 600 }}>
                        {`[${clan.tag}] ${clan.name}`}
                      </td>
                      <td>{`Lv.${getClanLevelFromExp(clan.legacy_stars)}`}</td>
                      <td className="num" style={{ fontWeight: 600 }}>{clan.elo}</td>
                      <td className="num">{clan.member_count}</td>
                      <td className="num">{clan.legacy_stars}</td>
                      <td className="num">
                        <CopyCommandButton
                          command={`!clan vao ${clan.tag}`}
                          label="Xin vào"
                          size="sm"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-notice">
              <h3>Chưa có dữ liệu Clan trên Supabase</h3>
              <p className="muted">
                {isSupabaseConfigured
                  ? "Chưa có Clan nào được đồng bộ từ host."
                  : `Dùng !clan ds trong phòng để xem danh sách hoặc trình tạo lệnh bên dưới để lập Clan mới (tự duyệt từ ${ROOM_CONFIG.clanAutoCreateStars}★).`}
              </p>
            </div>
          )}
        </div>
      </section>

      <section className="section section--paper2">
        <div className="container">
          <div className="section__head section__head--split">
            <h2>Tạo lệnh Clan nhanh</h2>
            <p className="lead">
              Chọn thao tác, màu sắc, áo đấu rồi copy dán thẳng vào chat phòng.
            </p>
          </div>
          <ClanCommandBuilder clans={clans.map((c) => ({ tag: c.tag, name: c.name }))} />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section__head">
            <h2>10 cấp Clan &amp; cấp vô hạn</h2>
          </div>
          <div className="rows-list">
            {CLAN_LEVELS.map((lv) => (
              <div key={lv.level} className="row-item">
                <span className="row-item__title">{`Lv.${lv.level} (${lv.exp} EXP)`}</span>
                <span>{lv.unlock}</span>
                <span className="muted">{`${lv.maxMembers} TV, ${lv.maxRivals} kẻ thù`}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
