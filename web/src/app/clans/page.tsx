import { CLAN_DIVISIONS } from "@/lib/game-data";
import { fetchClans, isSupabaseConfigured } from "@/lib/supabase";

export const revalidate = 30;

export default async function ClansPage() {
  const clans = await fetchClans();

  return (
    <>
      <section className="page-header">
        <div className="container page-header__inner">
          <h1>Bảng hạng đấu Clan</h1>
          <p className="lead">
            Xếp hạng câu lạc bộ qua các trận Clan War 5v5.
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
                    <th>Hạng đấu</th>
                    <th className="num">Elo Clan</th>
                    <th className="num">Thành viên</th>
                    <th className="num">Sao di sản</th>
                  </tr>
                </thead>
                <tbody>
                  {clans.map((clan, idx) => (
                    <tr key={clan.tag}>
                      <td className="num">{idx + 1}</td>
                      <td style={{ fontWeight: 600 }}>
                        {`[${clan.tag}] ${clan.name}`}
                      </td>
                      <td>{clan.division}</td>
                      <td className="num" style={{ fontWeight: 600 }}>{clan.elo}</td>
                      <td className="num">{clan.member_count}</td>
                      <td className="num">{clan.legacy_stars}</td>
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
                  : "Dùng !clan list trong phòng để xem danh sách hoặc !clan propose để gửi đơn lập Clan mới."}
              </p>
            </div>
          )}
        </div>
      </section>

      <section className="section section--paper2">
        <div className="container">
          <div className="section__head">
            <h2>Cơ cấu bốn hạng đấu</h2>
          </div>
          <div className="rows-list">
            {CLAN_DIVISIONS.map((div) => (
              <div key={div.name} className="row-item">
                <span className="row-item__title">{div.name}</span>
                <span>{div.quota}</span>
                <span className="muted">{div.perk}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
