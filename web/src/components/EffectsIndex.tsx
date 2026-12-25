"use client";

import { useMemo, useState } from "react";
import { CopyCommandButton } from "@/components/CopyCommandButton";
import { GOAL_EFFECTS, STARTER_EFFECTS, type EffectTierName } from "@/lib/game-data";

const TIERS: Array<"Tất cả" | EffectTierName> = [
  "Tất cả",
  "Phổ Thông",
  "Cao Thủ",
  "Siêu Sao",
  "Sử Thi",
  "Huyền Thoại",
];

export function EffectsIndex() {
  const [activeTier, setActiveTier] = useState<(typeof TIERS)[number]>("Tất cả");
  const [query, setQuery] = useState("");

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GOAL_EFFECTS.filter((item) => {
      if (activeTier !== "Tất cả" && item.tier !== activeTier) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        String(item.id) === q
      );
    });
  }, [activeTier, query]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2xl)" }}>
      <div>
        <h3 style={{ marginBottom: "var(--space-md)" }}>
          4 hiệu ứng tân thủ (tự mở từ 5★ đến 35★)
        </h3>
        <div className="effects-grid">
          {STARTER_EFFECTS.map((effect) => (
            <article key={effect.id} className="effect-tile">
              <div className="effect-tile__head">
                <h3>{effect.name}</h3>
                <span className="effect-tile__price">{`${effect.minStars}★`}</span>
              </div>
              <p className="muted">{effect.summary}</p>
              <p className="muted" style={{ fontSize: "var(--text-xs)" }}>
                Tự bật khi ghi bàn
              </p>
            </article>
          ))}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-xl)" }}>
        <div className="effects-toolbar">
          <label htmlFor="effect-search" className="visually-hidden">
            Tìm hiệu ứng theo tên hoặc ID
          </label>
          <input
            id="effect-search"
            type="search"
            className="input"
            placeholder="Tìm theo tên hiệu ứng hoặc ID (0–29)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="effects-toolbar__actions">
            <CopyCommandButton command="!seteffect random" label="Copy Random" size="sm" />
            <CopyCommandButton command="!effects" label="Copy !effects" size="sm" />
          </div>
        </div>

        <div className="pill-row" role="tablist" aria-label="Lọc bậc hiệu ứng">
          {TIERS.map((label) => (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={activeTier === label}
              className="pill-btn"
              onClick={() => setActiveTier(label)}
            >
              {label}
            </button>
          ))}
        </div>

        {items.length > 0 ? (
          <div className="effects-grid">
            {items.map((effect) => {
              const cmd = `!seteffect ${effect.id}`;
              return (
                <article key={effect.id} className="effect-tile">
                  <div className="effect-tile__head">
                    <h3>{effect.name}</h3>
                    <span className="effect-tile__price">{`${effect.minStars}★`}</span>
                  </div>
                  <p className="muted">{effect.summary}</p>
                  <p className="muted" style={{ fontSize: "var(--text-xs)" }}>
                    {`Bậc ${effect.tier}`}
                  </p>
                  <div className="effect-tile__foot">
                    <code className="mono">{cmd}</code>
                    <CopyCommandButton command={cmd} size="sm" />
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="empty-notice">
            <p className="muted">Không có hiệu ứng khớp từ khóa.</p>
          </div>
        )}
      </div>
    </div>
  );
}
