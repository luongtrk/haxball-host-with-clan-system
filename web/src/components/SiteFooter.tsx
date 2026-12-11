import Link from "next/link";

const FOOTER_LINKS = [
  { href: "/", label: "Trang chủ" },
  { href: "/leaderboard", label: "Bảng xếp hạng Elo" },
  { href: "/cards", label: "Thẻ cầu thủ" },
  { href: "/clans", label: "Hạng đấu Clan" },
  { href: "/shop", label: "Cửa hàng Sao" },
  { href: "/matches", label: "Kho Replay" },
];

export function SiteFooter() {
  const discordUrl = process.env.NEXT_PUBLIC_DISCORD_URL;

  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-md)" }}>
          <h3>Hẹn bạn trên sân 5v5.</h3>
          <p className="muted">
            Mỗi trận bắt đầu từ 1200 Elo trên sân 5v5, lưu tự động qua Supabase và xuất replay .hbr2 để phân tích chỉ số.
          </p>
          <div className="cmd-strip">
            <span className="cmd-chip">!stat</span>
            <span className="cmd-chip">!card</span>
            <span className="cmd-chip">!shop</span>
            <span className="cmd-chip">!role</span>
            <span className="cmd-chip">!clan</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-lg)" }}>
          <ul className="site-footer__links">
            {FOOTER_LINKS.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="site-footer__link">
                  {item.label}
                </Link>
              </li>
            ))}
            {discordUrl ? (
              <li>
                <a
                  href={discordUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="site-footer__link"
                >
                  Discord cộng đồng
                </a>
              </li>
            ) : null}
          </ul>
          <p className="muted">
            Dữ liệu đồng bộ từ host <span className="mono">codehaxballfinal.js</span>.
          </p>
        </div>
      </div>
    </footer>
  );
}
