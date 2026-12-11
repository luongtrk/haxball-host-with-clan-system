"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, Play, X } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Trang chủ" },
  { href: "/leaderboard", label: "BXH Elo" },
  { href: "/cards", label: "Thẻ chỉ số" },
  { href: "/clans", label: "Clan" },
  { href: "/shop", label: "Shop hiệu ứng" },
  { href: "/matches", label: "Trận đấu" },
];

export function SiteNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const roomUrl = process.env.NEXT_PUBLIC_HAXBALL_ROOM_URL;

  return (
    <header className="site-nav">
      <div className="container site-nav__inner">
        <Link className="site-nav__brand" href="/">
          <span className="site-nav__disc-mark" aria-hidden="true" />
          <span>LỎ ROOM 5v5</span>
        </Link>

        <nav aria-label="Điều hướng chính">
          <ul className="site-nav__links">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    prefetch={true}
                    className="site-nav__link"
                    aria-current={active ? "page" : undefined}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="site-nav__actions">
          {roomUrl ? (
            <a
              href={roomUrl}
              target="_blank"
              rel="noreferrer"
              className="btn btn--quiet btn--sm site-nav__desktop-action"
            >
              <Play size={16} aria-hidden="true" />
              <span>Vào phòng</span>
            </a>
          ) : (
            <Link
              href="/#join-room"
              className="btn btn--quiet btn--sm site-nav__desktop-action"
            >
              <Play size={16} aria-hidden="true" />
              <span>Vào phòng</span>
            </Link>
          )}

          <button
            type="button"
            className="btn btn--quiet btn--sm site-nav__toggle"
            aria-expanded={open}
            aria-controls="mobile-nav-drawer"
            aria-label={open ? "Đóng menu" : "Mở menu"}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open ? (
        <div id="mobile-nav-drawer" className="site-nav__drawer">
          <div className="container">
            <ul className="site-nav__drawer-list">
              {NAV_ITEMS.map((item) => {
                const active = pathname === item.href;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="site-nav__link"
                      aria-current={active ? "page" : undefined}
                      onClick={() => setOpen(false)}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      ) : null}
    </header>
  );
}
