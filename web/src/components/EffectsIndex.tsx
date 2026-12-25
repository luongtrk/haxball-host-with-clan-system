"use client";

import { useState } from "react";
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

  const items =
    activeTier === "Tất cả"
      ? GOAL_EFFECTS
      : GOAL_EFFECTS.filter((item) => item.tier === activeTier);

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
              <p className="muted">Tự bật khi ghi bàn</p>
            </article>
          ))}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-xl)" }}>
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

        <div className="effects-grid">
          {items.map((effect) => (
            <article key={effect.id} className="effect-tile">
              <div className="effect-tile__head">
                <h3>{effect.name}</h3>
                <span className="effect-tile__price">{`${effect.minStars}★`}</span>
              </div>
              <p className="muted">Bậc {effect.tier}</p>
              <p className="mono" style={{ fontSize: "var(--text-sm)" }}>
                {`!seteffect ${effect.id}`}
              </p>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
