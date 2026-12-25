import Link from "next/link";

const FOOTER_LINKS = [
  { href: "/", label: "Trang chủ" },
  { href: "/leaderboard", label: "Bảng xếp hạng Elo" },
  { href: "/cards", label: "Rank Card" },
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
          <h3>Vào sân 5v5.</h3>
          <p className="muted">
            Chấm Core 8 (3.0–10.0) + xG, đồng bộ tự động từ host qua Supabase.
          </p>
          <div className="cmd-strip">
            <span className="cmd-chip">!stat</span>
            <span className="cmd-chip">!rank</span>
            <span className="cmd-chip">!rankcard</span>
            <span className="cmd-chip">!effects</span>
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
            Auto Room (RANK &amp; CLAN) | LỎ NHẤT VN — Thống kê cập nhật sau mỗi trận 5v5.
          </p>
        </div>
      </div>
    </footer>
  );
}
