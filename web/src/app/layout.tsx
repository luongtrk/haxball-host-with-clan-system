import type { Metadata } from "next";
import { Be_Vietnam_Pro, JetBrains_Mono, Phudu } from "next/font/google";
import "./globals.css";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";

const phudu = Phudu({
  subsets: ["latin", "vietnamese"],
  weight: ["600", "700"],
  variable: "--font-display-vn",
  display: "swap",
});

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans-vn",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "vietnamese"],
  weight: ["500", "600"],
  variable: "--font-mono-vn",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Lỏ Room 5v5 | Cộng đồng HaxBall Việt Nam",
  description:
    "Phòng HaxBall 5v5 tính Elo cá nhân chống lạm phát, Hạng Đấu Clan, Thẻ Chỉ Số 7 vị trí và Cửa hàng Hiệu ứng bằng Sao.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${phudu.variable} ${beVietnamPro.variable} ${jetbrainsMono.variable}`}
    >
      <body>
        <a className="skip" href="#main">
          Chuyển tới nội dung chính
        </a>
        <SiteNav />
        <main id="main">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
