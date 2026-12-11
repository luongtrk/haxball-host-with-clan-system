import { fetchMatches, isSupabaseConfigured } from "@/lib/supabase";

export const revalidate = 30;

export default async function MatchesPage() {
  const matches = await fetchMatches();

  return (
    <>
      <section className="page-header">
        <div className="container page-header__inner">
          <h1>Lịch sử trận đấu và Replay</h1>
          <p className="lead">
            Kết quả 5v5 và liên kết tệp .hbr2 để xem lại.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          {matches.length > 0 ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Thời gian</th>
                    <th>Cặp đấu</th>
                    <th>Tỉ số</th>
                    <th>Elo TB</th>
                    <th>Thể thức</th>
                    <th className="num">Replay</th>
                  </tr>
                </thead>
                <tbody>
                  {matches.map((match) => (
                    <tr key={match.id}>
                      <td>{new Date(match.played_at).toLocaleString("vi-VN")}</td>
                      <td>
                        {match.red_clan_tag || "Red"} đấu {match.blue_clan_tag || "Blue"}
                      </td>
                      <td className="num" style={{ fontWeight: 600 }}>
                        {`${match.red_score} - ${match.blue_score}`}
                      </td>
                      <td className="num">{`${match.red_avg_elo} vs ${match.blue_avg_elo}`}</td>
                      <td>{match.is_clan_war ? "Clan War" : match.stadium}</td>
                      <td className="num">
                        {match.replay_url ? (
                          <a href={match.replay_url} target="_blank" rel="noreferrer">
                            Tải .hbr2
                          </a>
                        ) : (
                          "Chưa lưu file"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-notice">
              <h3>Chưa có trận đấu nào được đồng bộ</h3>
              <p className="muted">
                {isSupabaseConfigured
                  ? "Khi trận 5v5 kết thúc trên VPS, metadata và liên kết tệp .hbr2 sẽ tự động xuất hiện tại đây."
                  : "Hãy thiết lập SYNC_API_KEY và gửi POST từ host về /api/matches/sync để lưu lịch sử trận đấu."}
              </p>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
