"use client";

import { useState } from "react";
import { GOAL_EFFECTS } from "@/lib/game-data";

const RARITIES = ["Tất cả", "Phổ thông", "Hiếm", "Sử thi", "Huyền thoại"] as const;

export function EffectsIndex() {
  const [rarity, setRarity] = useState<(typeof RARITIES)[number]>("Tất cả");

  const items =
    rarity === "Tất cả"
      ? GOAL_EFFECTS
      : GOAL_EFFECTS.filter((item) => item.rarity === rarity);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-xl)" }}>
      <div className="pill-row" role="tablist" aria-label="Lọc độ hiếm hiệu ứng">
        {RARITIES.map((label) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={rarity === label}
            className="pill-btn"
            onClick={() => setRarity(label)}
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
              <span className="effect-tile__price">{`${effect.price}★`}</span>
            </div>
            <p className="muted">
              Hạng {effect.rarity}
            </p>
            <p className="mono" style={{ fontSize: "var(--text-sm)" }}>
              {`!buyeffect ${effect.id}`}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
