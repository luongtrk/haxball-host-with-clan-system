"use client";

import { useState } from "react";
import { POSITIONS, type PositionCode } from "@/lib/game-data";

export function PositionCardSwitcher() {
  const [selectedCode, setSelectedCode] = useState<PositionCode>("CM");
  const current = POSITIONS.find((p) => p.code === selectedCode) || POSITIONS[3];

  return (
    <div className="switcher">
      <div className="pill-row" role="tablist" aria-label="Bảy vị trí thi đấu">
        {POSITIONS.map((pos) => {
          const active = pos.code === current.code;
          return (
            <button
              key={pos.code}
              type="button"
              role="tab"
              aria-selected={active}
              className="pill-btn"
              onClick={() => setSelectedCode(pos.code)}
            >
              {pos.code}
            </button>
          );
        })}
      </div>

      <div className="switcher__panel" role="tabpanel">
        <div className="pos-detail">
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-sm)" }}>
            <h3>
              {current.code} {current.nameVi}
            </h3>
            <p className="muted">{current.depthRule}.</p>
            <p className="pos-detail__styles">
              Lối chơi: {current.styles.join(", ")}
            </p>
          </div>

          <div className="pos-detail__grid">
            <div>
              <p className="muted">Khu vực chính</p>
              <p style={{ fontWeight: 600 }}>{current.zoneLabel}</p>
            </div>
            <div>
              <p className="muted">Chỉ số trọng tâm</p>
              <p className="mono" style={{ fontWeight: 600 }}>
                {current.focusStats.join(" / ")}
              </p>
            </div>
            <div>
              <p className="muted">Chuẩn OVR</p>
              <p style={{ fontWeight: 600 }}>50 đến 99</p>
            </div>
          </div>
        </div>

        <div
          className="pitch-diagram"
          role="img"
          aria-label={`Sơ đồ trục dọc vị trí ${current.code} tại khu vực ${current.zoneLabel}`}
        >
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--text-sm)" }}>
            <span>Gôn nhà</span>
            <span>Giữa sân</span>
            <span>Gôn đối thủ</span>
          </div>

          <div className="pitch-track">
            <div className="pitch-box-left" aria-hidden="true" />
            <div className="pitch-midline" aria-hidden="true" />
            <div className="pitch-box-right" aria-hidden="true" />
            <div
              className="pitch-marker"
              style={{ left: `${current.discXPercent}%` }}
            >
              {current.code}
            </div>
          </div>

          <p style={{ fontSize: "var(--text-sm)" }}>
            Bộ quét 1 giây tự nhận diện vị trí từ tọa độ trung bình và phân bổ 4 vùng sân.
          </p>
        </div>
      </div>
    </div>
  );
}
