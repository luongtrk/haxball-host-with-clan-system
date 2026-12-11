"use client";

import { useMemo, useState } from "react";
import { Download, RotateCw } from "lucide-react";
import {
  type CardRarityKey,
  type CardViewModel,
  getRarityByOvr,
  HAXBALL_SKINS,
  OVR_TIERS,
  pickSkinPreset,
  PROMO_CARDS,
  RARITIES,
} from "@/lib/card-styles";
import type { PositionCode } from "@/lib/game-data";
import type { PlayerRow } from "@/lib/supabase";
import { exportCardPng, PlayerCard2D, playerRowToCard } from "@/components/PlayerCard2D";

interface Props {
  players: PlayerRow[];
  isSupabaseConfigured: boolean;
}

const TEST_POSITIONS: PositionCode[] = ["ST", "CAM", "CM", "CDM", "CB", "GK"];

export function CardsExplorer({ players, isSupabaseConfigured }: Props) {
  const [queryText, setQueryText] = useState("");
  const [testOvr, setTestOvr] = useState(95);
  const [testPos, setTestPos] = useState<PositionCode>("ST");
  const [testSkinId, setTestSkinId] = useState("vn");
  const [forcedRarity, setForcedRarity] = useState<CardRarityKey | null>(null);
  const [revealKey, setRevealKey] = useState(0);

  const filteredPlayers = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return players.slice(0, 24);
    return players
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.primary_pos.toLowerCase().includes(q) ||
          (p.clan_tag && p.clan_tag.toLowerCase().includes(q))
      )
      .slice(0, 24);
  }, [players, queryText]);

  const activeRarity: CardRarityKey = forcedRarity || getRarityByOvr(testOvr);
  const activeTierMeta = RARITIES[activeRarity];

  const previewCard: CardViewModel = useMemo(
    () => ({
      name: forcedRarity ? PROMO_CARDS.find((p) => p.key === forcedRarity)?.badge || activeTierMeta.label : activeTierMeta.label,
      avatar: forcedRarity === "MEME" ? "OG" : "10",
      pos: testPos,
      ovr: testOvr,
      rarity: activeRarity,
      clanTag: "VN",
      clanColor: "#DD0000",
      skin: pickSkinPreset(testSkinId),
      stats: {
        s1: Math.min(99, testOvr + 1),
        s2: Math.max(50, testOvr - 4),
        s3: testPos === "GK" || testPos === "CB" ? testOvr : Math.max(50, testOvr - 12),
        s4: testOvr,
        s5: Math.max(50, testOvr - 2),
        s6: Math.min(99, testOvr + 2),
      },
    }),
    [activeRarity, activeTierMeta.label, forcedRarity, testOvr, testPos, testSkinId]
  );

  function selectTier(ovr: number, pos: PositionCode, skinId: string) {
    setForcedRarity(null);
    setTestOvr(ovr);
    setTestPos(pos);
    setTestSkinId(skinId);
    setRevealKey((k) => k + 1);
  }

  function selectPromo(key: CardRarityKey, ovr: number, pos: PositionCode, skinId: string) {
    setForcedRarity(key);
    setTestOvr(ovr);
    setTestPos(pos);
    setTestSkinId(skinId);
    setRevealKey((k) => k + 1);
  }

  return (
    <>
      <section className="page-header">
        <div className="container page-header__inner">
          <h1>Thẻ chỉ số cầu thủ</h1>
          <p className="lead">
            Khiên 2D chuẩn HaxBall với avatar đứng yên viền đen, ánh kim theo bậc OVR (50 đến 99) và tải ảnh PNG trực tiếp.
          </p>
          <form
            onSubmit={(e) => e.preventDefault()}
            style={{ display: "flex", gap: "var(--space-sm)", maxWidth: "36rem" }}
          >
            <label htmlFor="card-search" className="visually-hidden">
              Tìm tên cầu thủ
            </label>
            <input
              id="card-search"
              name="q"
              type="search"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Nhập tên cầu thủ, vị trí hoặc Clan..."
              className="input"
            />
            {queryText ? (
              <button
                type="button"
                onClick={() => setQueryText("")}
                className="btn btn--quiet"
              >
                Xóa
              </button>
            ) : null}
          </form>
        </div>
      </section>

      {filteredPlayers.length > 0 ? (
        <section className="section">
          <div className="container" style={{ display: "flex", flexDirection: "column", gap: "var(--space-lg)" }}>
            <div className="section__head section__head--split">
              <h2>Hồ sơ cầu thủ trong phòng</h2>
              <p className="lead">
                Hiển thị {filteredPlayers.length} cầu thủ khớp bộ lọc từ bảng dữ liệu 5v5.
              </p>
            </div>
            <div className="cards-grid cards-grid--4">
              {filteredPlayers.map((player) => {
                const vm = playerRowToCard(player);
                return (
                  <div key={player.auth} className="card-tile-wrap">
                    <PlayerCard2D card={vm} compact />
                    <div className="card-tile-meta">
                      <span className="muted">
                        {player.elo} Elo · {player.top_style}
                      </span>
                      <button
                        type="button"
                        className="btn btn--quiet btn--sm"
                        onClick={() => exportCardPng(vm)}
                      >
                        <Download size={14} aria-hidden="true" />
                        <span>PNG</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      ) : (
        <section className="section">
          <div className="container">
            <div className="empty-notice">
              <h3>Chưa có hồ sơ cầu thủ khớp tìm kiếm</h3>
              <p className="muted">
                {isSupabaseConfigured
                  ? "Chưa tìm thấy tên cầu thủ hoặc phòng đang chờ đồng bộ trận 5v5 đầu tiên lên Supabase. Bạn có thể thử ngay 11 mẫu thẻ chuẩn bên dưới."
                  : "Hãy cấu hình Supabase và chạy sync từ VPS, hoặc gõ !card ngay trong phòng."}
              </p>
            </div>
          </div>
        </section>
      )}

      <section className="section section--paper2">
        <div className="container">
          <div className="ovr-tester">
            <div className="ovr-tester__controls">
              <div className="section__head" style={{ marginBottom: 0 }}>
                <h2>Xem thử hiệu ứng 7 bậc OVR và 4 thẻ sự kiện</h2>
                <p className="muted">
                  Vàng Chuẩn giữ tông vàng đất lì, tách biệt hoàn toàn với Huyền Thoại trắng bạch kim viền vàng 24K.
                </p>
              </div>

              <div className="ovr-slider-box">
                <div className="ovr-slider-box__head">
                  <span>Chỉ số OVR: {testOvr}</span>
                  <span className="star-figure">{activeTierMeta.label}</span>
                </div>
                <input
                  id="ovr-tester-range"
                  type="range"
                  min={50}
                  max={99}
                  value={testOvr}
                  aria-label="Chọn OVR thử nghiệm"
                  onChange={(e) => {
                    setForcedRarity(null);
                    setTestOvr(Number(e.target.value));
                  }}
                />
              </div>

              <div className="pill-row" role="group" aria-label="Chọn nhanh 7 bậc OVR">
                {OVR_TIERS.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    className="pill-btn"
                    aria-pressed={!forcedRarity && activeRarity === t.key}
                    onClick={() => selectTier(Math.round((t.min + t.max) / 2), t.samplePos, t.sampleSkin)}
                  >
                    {`${t.min}-${t.max} ${t.title}`}
                  </button>
                ))}
              </div>

              <div className="ovr-selects">
                <label className="ovr-field">
                  <span className="muted">Vị trí hiển thị</span>
                  <select
                    className="input"
                    value={testPos}
                    onChange={(e) => setTestPos(e.target.value as PositionCode)}
                  >
                    {TEST_POSITIONS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="ovr-field">
                  <span className="muted">Mẫu Skin áo đấu 2D</span>
                  <select
                    className="input"
                    value={testSkinId}
                    onChange={(e) => setTestSkinId(e.target.value)}
                  >
                    {HAXBALL_SKINS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="hero__actions">
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => setRevealKey((k) => k + 1)}
                >
                  <RotateCw size={16} aria-hidden="true" />
                  <span>Mở thẻ 3D</span>
                </button>
                <button
                  type="button"
                  className="btn btn--quiet"
                  onClick={() => exportCardPng(previewCard)}
                >
                  <Download size={16} aria-hidden="true" />
                  <span>Tải PNG thẻ này</span>
                </button>
              </div>
            </div>

            <div className="ovr-tester__stage">
              <PlayerCard2D card={previewCard} revealKey={revealKey} />
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container" style={{ display: "flex", flexDirection: "column", gap: "var(--space-2xl)" }}>
          <div>
            <div className="section__head">
              <h2>Bảy bậc thẻ theo chỉ số OVR (50 đến 99)</h2>
              <p className="lead">Bấm vào từng thẻ để đưa lên khung xem thử và tải PNG.</p>
            </div>
            <div className="cards-grid cards-grid--4">
              {OVR_TIERS.map((tier) => {
                const midOvr = Math.round((tier.min + tier.max) / 2);
                const vm: CardViewModel = {
                  name: tier.title,
                  avatar: "10",
                  pos: tier.samplePos,
                  ovr: midOvr,
                  rarity: tier.key,
                  clanTag: "VN",
                  clanColor: "#DD0000",
                  skin: pickSkinPreset(tier.sampleSkin),
                  stats: {
                    s1: midOvr,
                    s2: Math.max(50, midOvr - 3),
                    s3: Math.max(50, midOvr - 5),
                    s4: midOvr,
                    s5: Math.max(50, midOvr - 2),
                    s6: Math.min(99, midOvr + 1),
                  },
                };
                return (
                  <button
                    key={tier.key}
                    type="button"
                    className="card-pick-btn"
                    onClick={() => selectTier(midOvr, tier.samplePos, tier.sampleSkin)}
                  >
                    <PlayerCard2D card={vm} compact />
                    <span className="muted">{`${tier.min}-${tier.max} OVR`}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="section__head">
              <h2>Bốn thẻ sự kiện đặc biệt</h2>
              <p className="lead">Vinh danh đội hình ngày, MVP tháng, đại chiến Clan và thống kê vui.</p>
            </div>
            <div className="cards-grid cards-grid--4">
              {PROMO_CARDS.map((promo) => {
                const vm: CardViewModel = {
                  name: promo.badge,
                  avatar: promo.avatar,
                  pos: promo.pos,
                  ovr: promo.ovr,
                  rarity: promo.key,
                  clanTag: "VIP",
                  clanColor: "#EAB308",
                  skin: pickSkinPreset(promo.skin),
                  stats: {
                    s1: promo.ovr,
                    s2: promo.ovr - 2,
                    s3: promo.ovr - 4,
                    s4: promo.ovr,
                    s5: promo.ovr - 1,
                    s6: promo.ovr + 1,
                  },
                };
                return (
                  <button
                    key={promo.key}
                    type="button"
                    className="card-pick-btn"
                    onClick={() => selectPromo(promo.key, promo.ovr, promo.pos, promo.skin)}
                  >
                    <PlayerCard2D card={vm} compact />
                    <span className="muted">{promo.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
