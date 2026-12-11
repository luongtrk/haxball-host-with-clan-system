"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import {
  type CardViewModel,
  getCrestPaths,
  getRarityByOvr,
  RARITIES,
  STAT_SCHEMAS,
} from "@/lib/card-styles";
import type { PlayerRow } from "@/lib/supabase";

export function playerRowToCard(player: PlayerRow): CardViewModel {
  const ovr = Math.max(50, Math.min(99, player.card_ovr));
  const bg = player.avatar_bg || "#DD0000";
  return {
    name: player.name,
    avatar: player.avatar_number || "10",
    pos: player.primary_pos,
    ovr,
    rarity: getRarityByOvr(ovr),
    clanTag: player.clan_tag || "MIX",
    clanColor: "#0EA5E9",
    skin: {
      angle: 0,
      textColor: player.avatar_text || "#FFFF00",
      stripes: [bg, bg],
    },
    stats: {
      s1: player.stat_sho,
      s2: player.stat_pas,
      s3: player.stat_def,
      s4: player.stat_imp,
      s5: player.stat_act,
      s6: player.stat_clu,
    },
    elo: player.elo,
    topStyle: player.top_style,
  };
}

export function exportCardPng(card: CardViewModel): void {
  if (typeof document === "undefined") return;
  const canvas = document.createElement("canvas");
  canvas.width = 580;
  canvas.height = 840;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.save();
  ctx.scale(2, 2);

  const r = RARITIES[card.rarity] || RARITIES.GOLD;
  const ovr = card.ovr;
  const schema = card.pos === "GK" ? STAT_SCHEMAS.GK : STAT_SCHEMAS.FIELD;
  const clanTag = (card.clanTag || "MIX").toUpperCase();
  const clanColor = card.clanColor || "#0EA5E9";
  const skin = card.skin || { angle: 0, textColor: "#FFFFFF", stripes: ["#DD0000", "#BB0000"] };

  const paths = getCrestPaths(card.rarity);
  const outerPath = new Path2D(paths.outer);
  const innerPath = new Path2D(paths.inner);
  const rimPath = new Path2D(paths.rim);

  const grad = ctx.createLinearGradient(0, 0, 245, 420);
  grad.addColorStop(0, r.bgTop);
  grad.addColorStop(0.55, r.bgMid);
  grad.addColorStop(1, r.bgBot);

  ctx.fillStyle = grad;
  ctx.fill(outerPath);
  ctx.lineWidth = r.tierLevel >= 6 ? 4.2 : 3.5;
  ctx.lineJoin = "round";
  ctx.strokeStyle = r.border;
  ctx.stroke(outerPath);

  ctx.save();
  ctx.clip(outerPath);
  if (r.tierLevel >= 3) {
    const sheenOp = card.rarity === "GOLD" ? 0.06 : card.rarity === "RARE_GOLD" ? 0.14 : 0.1;
    ctx.fillStyle = r.sheen;
    ctx.globalAlpha = sheenOp;
    ctx.beginPath();
    ctx.moveTo(-20, 164);
    ctx.lineTo(310, 42);
    ctx.lineTo(310, 98);
    ctx.lineTo(-20, 220);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = sheenOp * 0.55;
    ctx.beginPath();
    ctx.moveTo(-20, 238);
    ctx.lineTo(310, 116);
    ctx.lineTo(310, 134);
    ctx.lineTo(-20, 256);
    ctx.closePath();
    ctx.fill();
  }
  if (card.rarity === "DIAMOND") {
    ctx.fillStyle = r.sheen;
    ctx.globalAlpha = 0.06;
    ctx.beginPath();
    ctx.moveTo(16, 40);
    ctx.lineTo(145, 22);
    ctx.lineTo(92, 175);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(274, 40);
    ctx.lineTo(194, 185);
    ctx.lineTo(274, 230);
    ctx.closePath();
    ctx.fill();
  }
  if (card.rarity === "ICON") {
    const spot = ctx.createRadialGradient(180, 118, 0, 180, 118, 122);
    spot.addColorStop(0, "rgba(255, 230, 128, 0.28)");
    spot.addColorStop(1, "rgba(255, 230, 128, 0)");
    ctx.globalAlpha = 1;
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, 290, 420);
  }
  if (card.rarity === "MEME") {
    ctx.save();
    ctx.translate(145, 210);
    ctx.rotate((35 * Math.PI) / 180);
    ctx.fillStyle = "rgba(0, 0, 0, 0.14)";
    for (let x = -280; x < 280; x += 24) {
      ctx.fillRect(x, -280, 12, 560);
    }
    ctx.restore();
  }
  ctx.globalAlpha = 0.65;
  ctx.strokeStyle = r.rim;
  ctx.lineWidth = 2;
  ctx.stroke(rimPath);
  ctx.restore();

  if (r.tierLevel >= 2) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = r.innerLine;
    ctx.lineWidth = 1.2;
    ctx.lineJoin = "round";
    ctx.stroke(innerPath);
    ctx.restore();
  }

  ctx.textAlign = "center";
  ctx.fillStyle = r.text;
  ctx.font = "900 48px system-ui, sans-serif";
  ctx.fillText(String(ovr), 66, 86);

  ctx.fillStyle = r.subText;
  ctx.font = "800 16px system-ui, sans-serif";
  ctx.fillText(card.pos, 66, 109);

  ctx.strokeStyle = r.divider;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(42, 120);
  ctx.lineTo(90, 120);
  ctx.stroke();

  ctx.fillStyle = clanColor;
  ctx.beginPath();
  ctx.roundRect(39, 130, 6, 18, 1.5);
  ctx.fill();
  ctx.textAlign = "left";
  ctx.fillStyle = r.text;
  ctx.font = "800 14px system-ui, sans-serif";
  ctx.fillText(clanTag, 51, 144);

  const rBall = 48;
  ctx.save();
  ctx.translate(180, 114);
  ctx.beginPath();
  ctx.arc(0, 0, rBall, 0, Math.PI * 2);
  ctx.clip();

  ctx.save();
  ctx.rotate(((Number(skin.angle) || 0) * Math.PI) / 180);
  const stripes = skin.stripes && skin.stripes.length > 0 ? skin.stripes : ["#DD0000"];
  const totalSpan = rBall * 2 + 4;
  const stripeW = totalSpan / stripes.length;
  stripes.forEach((col, idx) => {
    ctx.fillStyle = col;
    ctx.fillRect(-totalSpan / 2 + idx * stripeW, -54, stripeW + 0.8, 108);
  });
  ctx.restore();

  ctx.fillStyle = skin.textColor || "#FFFFFF";
  ctx.font = "900 33px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(card.avatar || "10", 0, 12);
  ctx.restore();

  ctx.beginPath();
  ctx.arc(180, 114, rBall, 0, Math.PI * 2);
  ctx.lineWidth = 4.8;
  ctx.strokeStyle = "#000000";
  ctx.stroke();

  ctx.strokeStyle = r.divider;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(36, 186);
  ctx.lineTo(254, 186);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(36, 231);
  ctx.lineTo(254, 231);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(145, 246);
  ctx.lineTo(145, 350);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = r.text;
  ctx.font = "900 21px system-ui, sans-serif";
  ctx.fillText(card.name.toUpperCase(), 145, 216);

  const leftStats = [schema[0], schema[1], schema[4]];
  const rightStats = [schema[2], schema[3], schema[5]];
  leftStats.forEach((st, i) => {
    const y = 270 + i * 34;
    ctx.textAlign = "right";
    ctx.fillStyle = r.text;
    ctx.font = "900 22px system-ui, sans-serif";
    ctx.fillText(String(card.stats[st.key]), 80, y);
    ctx.textAlign = "left";
    ctx.fillStyle = r.subText;
    ctx.font = "700 15px system-ui, sans-serif";
    ctx.fillText(st.code, 88, y);
  });
  rightStats.forEach((st, i) => {
    const y = 270 + i * 34;
    ctx.textAlign = "right";
    ctx.fillStyle = r.text;
    ctx.font = "900 22px system-ui, sans-serif";
    ctx.fillText(String(card.stats[st.key]), 188, y);
    ctx.textAlign = "left";
    ctx.fillStyle = r.subText;
    ctx.font = "700 15px system-ui, sans-serif";
    ctx.fillText(st.code, 196, y);
  });

  ctx.restore();

  const a = document.createElement("a");
  a.download = `${card.name.replace(/\s+/g, "_").toLowerCase()}_${card.ovr}_${card.rarity.toLowerCase()}.png`;
  a.href = canvas.toDataURL("image/png");
  a.click();
}

interface PlayerCard2DProps {
  card: CardViewModel;
  revealKey?: number;
  compact?: boolean;
}

export function PlayerCard2D({ card, revealKey = 0, compact = false }: PlayerCard2DProps) {
  const uid = useId().replace(/:/g, "");
  const tiltRef = useRef<HTMLDivElement>(null);
  const [cursorSpot, setCursorSpot] = useState({ cx: "50%", cy: "35%" });
  const [tiltTransform, setTiltTransform] = useState("rotateY(0deg) rotateX(0deg) scale(1)");
  const [isSpinning, setIsSpinning] = useState(false);
  const [flashActive, setFlashActive] = useState(false);

  const r = RARITIES[card.rarity] || RARITIES.GOLD;
  const schema = card.pos === "GK" ? STAT_SCHEMAS.GK : STAT_SCHEMAS.FIELD;
  const clanTag = (card.clanTag || "MIX").toUpperCase();
  const clanColor = card.clanColor || "#0EA5E9";
  const paths = getCrestPaths(card.rarity);
  const hasAmbientFoil = r.tierLevel >= 4;
  const hasAura = r.tierLevel >= 6;

  const skin = card.skin || { angle: 0, textColor: "#FFFFFF", stripes: ["#DD0000", "#BB0000"] };
  const stripes = skin.stripes && skin.stripes.length > 0 ? skin.stripes : ["#DD0000"];
  const rBall = 48;
  const totalSpan = rBall * 2 + 4;
  const stripeW = totalSpan / stripes.length;

  const leftStats = [schema[0], schema[1], schema[4]];
  const rightStats = [schema[2], schema[3], schema[5]];

  useEffect(() => {
    if (revealKey <= 0) return;
    setIsSpinning(false);
    setFlashActive(false);
    setTiltTransform("rotateY(0deg) rotateX(0deg) scale(1)");

    let tFlash: ReturnType<typeof setTimeout> | undefined;
    let tDone: ReturnType<typeof setTimeout> | undefined;
    let tFlashOff: ReturnType<typeof setTimeout> | undefined;

    const raf = requestAnimationFrame(() => {
      setIsSpinning(true);
      tFlash = setTimeout(() => setFlashActive(true), 520);
      tDone = setTimeout(() => setIsSpinning(false), 900);
      tFlashOff = setTimeout(() => setFlashActive(false), 1150);
    });

    return () => {
      cancelAnimationFrame(raf);
      if (tFlash) clearTimeout(tFlash);
      if (tDone) clearTimeout(tDone);
      if (tFlashOff) clearTimeout(tFlashOff);
    };
  }, [revealKey]);

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (isSpinning) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const el = tiltRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const cx = nx - 0.5;
    const cy = ny - 0.5;
    setCursorSpot({
      cx: `${(nx * 100).toFixed(1)}%`,
      cy: `${(ny * 100).toFixed(1)}%`,
    });
    setTiltTransform(`rotateY(${(cx * 14).toFixed(2)}deg) rotateX(${(-cy * 14).toFixed(2)}deg) scale(1.02)`);
  }

  function handleMouseLeave() {
    setTiltTransform("rotateY(0deg) rotateX(0deg) scale(1)");
  }

  return (
    <div className="card-3d-wrap">
      <div
        ref={tiltRef}
        className={`card-tilt-box ${compact ? "card-tilt-box--compact" : ""}`}
        style={{ transform: tiltTransform }}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        <div className={`card-flipper ${isSpinning ? "card-flipper--spinning" : ""}`}>
          <div className="card-face-front">
            <svg
              viewBox="0 0 290 420"
              style={{ "--aura-color": r.aura } as CSSProperties}
              className={`card-front-svg ${hasAura ? "card-aura-breathe" : ""}`}
              role="img"
              aria-label={`Thẻ ${card.name} ${card.ovr} OVR bậc ${r.label}`}
            >
              <defs>
                <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="0.85" y2="1">
                  <stop offset="0%" stopColor={r.bgTop} />
                  <stop offset="55%" stopColor={r.bgMid} />
                  <stop offset="100%" stopColor={r.bgBot} />
                </linearGradient>
                <radialGradient id={`spot-${uid}`} cx="62%" cy="28%" r="45%">
                  <stop offset="0%" stopColor={r.sheen} stopOpacity="0.38" />
                  <stop offset="100%" stopColor={r.sheen} stopOpacity="0" />
                </radialGradient>
                <radialGradient id={`cursor-${uid}`} cx={cursorSpot.cx} cy={cursorSpot.cy} r="55%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.65" />
                  <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                </radialGradient>
                <pattern id={`hazard-${uid}`} width="24" height="24" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
                  <rect width="12" height="24" fill="#000000" fillOpacity="0.14" />
                </pattern>
                <clipPath id={`clip-${uid}`}>
                  <path d={paths.outer} />
                </clipPath>
                <clipPath id={`ball-clip-${uid}`}>
                  <circle cx="0" cy="0" r={rBall} />
                </clipPath>
              </defs>

              <path
                d={paths.outer}
                fill={`url(#bg-${uid})`}
                stroke={r.border}
                strokeWidth={r.tierLevel >= 6 ? 4.2 : 3.5}
                strokeLinejoin="round"
              />

              <g clipPath={`url(#clip-${uid})`}>
                {r.tierLevel >= 3 ? (
                  <>
                    <polygon
                      points="-20,164 310,42 310,98 -20,220"
                      fill={r.sheen}
                      fillOpacity={card.rarity === "GOLD" ? 0.06 : card.rarity === "RARE_GOLD" ? 0.14 : 0.11}
                    />
                    <polygon
                      points="-20,238 310,116 310,134 -20,256"
                      fill={r.sheen}
                      fillOpacity={card.rarity === "GOLD" ? 0.03 : 0.07}
                    />
                  </>
                ) : null}

                {card.rarity === "DIAMOND" ? (
                  <g fill={r.sheen} fillOpacity="0.06">
                    <polygon points="16,40 145,22 92,175" />
                    <polygon points="274,40 194,185 274,230" />
                  </g>
                ) : null}

                {card.rarity === "ICON" ? (
                  <rect x="0" y="0" width="290" height="420" fill={`url(#spot-${uid})`} opacity="0.55" />
                ) : null}

                {card.rarity === "MEME" ? (
                  <rect x="0" y="0" width="290" height="420" fill={`url(#hazard-${uid})`} />
                ) : null}

                <path d={paths.rim} fill="none" stroke={r.rim} strokeOpacity="0.68" strokeWidth="2" />

                {hasAmbientFoil ? (
                  <g className="svg-ambient-foil">
                    <polygon points="-90,420 55,0 130,0 -15,420" fill="#FFFFFF" fillOpacity="0.14" />
                  </g>
                ) : null}

                {flashActive ? (
                  <g className="svg-foil-flash">
                    <polygon points="-90,420 65,0 165,0 10,420" fill="#FFFFFF" />
                  </g>
                ) : null}

                <rect
                  className="svg-cursor-sheen"
                  x="0"
                  y="0"
                  width="290"
                  height="420"
                  fill={`url(#cursor-${uid})`}
                />
              </g>

              {r.tierLevel >= 2 ? (
                <path
                  d={paths.inner}
                  fill="none"
                  stroke={r.innerLine}
                  strokeOpacity="0.55"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
              ) : null}

              <text
                x="66"
                y="86"
                textAnchor="middle"
                fontSize="48"
                fontWeight="900"
                fill={r.text}
                letterSpacing="-1.5"
              >
                {card.ovr}
              </text>
              <text
                x="66"
                y="109"
                textAnchor="middle"
                fontSize="16"
                fontWeight="800"
                fill={r.subText}
                letterSpacing="1.2"
              >
                {card.pos}
              </text>
              <line x1="42" y1="120" x2="90" y2="120" stroke={r.divider} strokeWidth="1.2" />

              <g transform="translate(39, 130)">
                <rect x="0" y="0" width="6" height="18" rx="1.5" fill={clanColor} />
                <text
                  x="12"
                  y="14"
                  textAnchor="start"
                  fontSize="14"
                  fontWeight="800"
                  fill={r.text}
                  letterSpacing="0.6"
                >
                  {clanTag}
                </text>
              </g>

              <g transform="translate(180, 114)">
                <g clipPath={`url(#ball-clip-${uid})`}>
                  <g transform={`rotate(${Number(skin.angle) || 0})`}>
                    {stripes.map((col, idx) => {
                      const x = -totalSpan / 2 + idx * stripeW;
                      return (
                        <rect
                          key={`${col}-${idx}`}
                          x={x}
                          y={-54}
                          width={stripeW + 0.8}
                          height={108}
                          fill={col}
                        />
                      );
                    })}
                  </g>
                </g>
                <text
                  x="0"
                  y="12"
                  textAnchor="middle"
                  fontSize="33"
                  fontWeight="900"
                  fill={skin.textColor || "#FFFFFF"}
                >
                  {card.avatar || "10"}
                </text>
                <circle cx="0" cy="0" r={rBall} fill="none" stroke="#000000" strokeWidth="4.8" />
              </g>

              <line x1="36" y1="186" x2="254" y2="186" stroke={r.divider} strokeWidth="1.2" />
              <text
                x="145"
                y="216"
                textAnchor="middle"
                fontSize="20"
                fontWeight="900"
                fill={r.text}
                letterSpacing="0.8"
              >
                {card.name.toUpperCase()}
              </text>
              <line x1="36" y1="231" x2="254" y2="231" stroke={r.divider} strokeWidth="1.2" />
              <line x1="145" y1="246" x2="145" y2="350" stroke={r.divider} strokeWidth="1.2" />

              {leftStats.map((st, i) => (
                <g key={st.code} transform={`translate(52, ${270 + i * 34})`}>
                  <text x="28" y="0" textAnchor="end" fontSize="22" fontWeight="900" fill={r.text}>
                    {card.stats[st.key]}
                  </text>
                  <text x="36" y="0" textAnchor="start" fontSize="15" fontWeight="700" fill={r.subText}>
                    {st.code}
                  </text>
                </g>
              ))}

              {rightStats.map((st, i) => (
                <g key={st.code} transform={`translate(160, ${270 + i * 34})`}>
                  <text x="28" y="0" textAnchor="end" fontSize="22" fontWeight="900" fill={r.text}>
                    {card.stats[st.key]}
                  </text>
                  <text x="36" y="0" textAnchor="start" fontSize="15" fontWeight="700" fill={r.subText}>
                    {st.code}
                  </text>
                </g>
              ))}
            </svg>
          </div>

          <div className="card-face-back" aria-hidden="true">
            <svg viewBox="0 0 290 420" className="card-front-svg">
              <defs>
                <linearGradient id={`back-bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor={r.bgBot} />
                  <stop offset="50%" stopColor={r.bgMid} />
                  <stop offset="100%" stopColor={r.bgTop} />
                </linearGradient>
              </defs>
              <path
                d={paths.outer}
                fill={`url(#back-bg-${uid})`}
                stroke={r.border}
                strokeWidth="4"
                strokeLinejoin="round"
              />
              <path
                d={paths.inner}
                fill="none"
                stroke={r.innerLine}
                strokeOpacity="0.6"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <line x1="145" y1="54" x2="145" y2="366" stroke={r.divider} strokeWidth="1.2" />
              <circle cx="145" cy="205" r="46" fill={r.bgMid} stroke={r.border} strokeWidth="2.2" />
              <circle cx="145" cy="205" r="36" fill="none" stroke={r.divider} strokeWidth="1.2" />
              <text x="145" y="213" textAnchor="middle" fontSize="22" fontWeight="900" fill={r.text} letterSpacing="2">
                HAX
              </text>
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
