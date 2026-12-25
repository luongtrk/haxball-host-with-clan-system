"use client";

import { useMemo, useState } from "react";
import { CopyCommandButton } from "@/components/CopyCommandButton";
import {
  CLAN_ICON_PRESETS,
  CLAN_TAG_FRAMES,
  GOAL_EFFECTS,
  ROOM_CONFIG,
} from "@/lib/game-data";

type CategoryKey = "member" | "manage" | "custom";

type CmdKey =
  | "vao"
  | "tao"
  | "huy"
  | "roi"
  | "batmau"
  | "thongtin"
  | "tv"
  | "h2h"
  | "nhan"
  | "tuchoi"
  | "duoi"
  | "lenpho"
  | "hachuc"
  | "chuyenquyen"
  | "don"
  | "motd"
  | "tuyen"
  | "tuyenchien"
  | "huychien"
  | "doimau"
  | "doiicon"
  | "ao"
  | "khung"
  | "hieuung"
  | "doiten"
  | "doitag";

interface Props {
  clans: Array<{ tag: string; name: string }>;
}

const CATEGORIES: Array<{ key: CategoryKey; label: string }> = [
  { key: "member", label: "Thành viên" },
  { key: "manage", label: "Quản lý" },
  { key: "custom", label: "Tùy chỉnh" },
];

const CMD_OPTIONS: Record<CategoryKey, Array<{ key: CmdKey; label: string; note: string }>> = {
  member: [
    { key: "vao", label: "Xin vào", note: "Cần Tag Clan đang tồn tại." },
    { key: "tao", label: "Tạo Clan", note: `Đủ ${ROOM_CONFIG.clanAutoCreateStars}★ tự tạo ngay, dưới mốc gửi Admin duyệt.` },
    { key: "huy", label: "Hủy đơn", note: "Bỏ trống Tag để hủy mọi đơn đang chờ." },
    { key: "roi", label: "Rời Clan", note: "Không áp dụng cho Leader khi còn thành viên." },
    { key: "batmau", label: "Màu chat", note: "Bật/tắt màu chat Clan của bạn." },
    { key: "thongtin", label: "Thông tin", note: "Bỏ trống Tag để xem Clan của bạn." },
    { key: "tv", label: "Thành viên", note: "Bỏ trống Tag để xem thành viên Clan của bạn." },
    { key: "h2h", label: "Đối đầu H2H", note: "Nhập 1 Tag nếu đã có Clan, hoặc 2 Tag bất kỳ." },
  ],
  manage: [
    { key: "nhan", label: "Nhận đơn", note: "Leader / Co-Leader." },
    { key: "tuchoi", label: "Từ chối đơn", note: "Leader / Co-Leader." },
    { key: "duoi", label: "Đuổi TV", note: "Leader / Co-Leader (chỉ Leader đuổi Co-Leader)." },
    { key: "lenpho", label: "Lên phó", note: "Chỉ Leader." },
    { key: "hachuc", label: "Hạ chức", note: "Chỉ Leader." },
    { key: "chuyenquyen", label: "Chuyển Leader", note: "Chỉ Leader." },
    { key: "don", label: "Xem đơn chờ", note: "Leader / Co-Leader." },
    { key: "motd", label: "Lời chào (Lv.2)", note: "Leader / Co-Leader, >= 5 TV, tối đa 140 ký tự." },
    { key: "tuyen", label: "Tự duyệt (Lv.6)", note: "Leader / Co-Leader, >= 5 TV, mốc 0–1000★." },
    { key: "tuyenchien", label: "Tuyên chiến", note: "Leader / Co-Leader, >= 5 TV." },
    { key: "huychien", label: "Hủy chiến", note: "Leader / Co-Leader." },
  ],
  custom: [
    { key: "doimau", label: "Đổi màu (Lv.3)", note: "Chỉ Leader, >= 5 TV." },
    { key: "doiicon", label: "Đổi icon (Lv.4)", note: "Chỉ Leader, >= 5 TV, 1–2 emoji." },
    { key: "ao", label: "Áo đấu (Lv.5)", note: "Chỉ Leader, >= 5 TV. Tự mặc khi >= 3 TV cùng ra sân 5v5." },
    { key: "khung", label: "Khung Tag (Lv.7)", note: "Chỉ Leader, >= 5 TV." },
    { key: "hieuung", label: "Hiệu ứng (Lv.8)", note: "Chỉ Leader, >= 5 TV. Kích hoạt khi >= 3 TV ra sân 5v5." },
    { key: "doiten", label: "Đổi tên", note: "Chỉ Leader, >= 5 TV." },
    { key: "doitag", label: "Đổi Tag", note: "Chỉ Leader, >= 5 TV, Tag 1–3 ký tự." },
  ],
};

function sanitizeTag(raw: string): string {
  return raw.toUpperCase().replace(/\s+/g, "").slice(0, 3);
}

function sanitizeHandle(raw: string): string {
  return raw.trim().replace(/^@+/, "").replace(/\s+/g, "_");
}

function stripHashHex(hex: string): string {
  return hex.replace("#", "").toUpperCase().slice(0, 6);
}

export function ClanCommandBuilder({ clans }: Props) {
  const defaultTag = clans[0]?.tag || "VN";
  const [category, setCategory] = useState<CategoryKey>("member");
  const [cmd, setCmd] = useState<CmdKey>("vao");

  const [tag, setTag] = useState(defaultTag);
  const [tag2, setTag2] = useState(clans[1]?.tag || "");
  const [clanName, setClanName] = useState("");
  const [targetName, setTargetName] = useState("");
  const [motdText, setMotdText] = useState("");
  const [motdOff, setMotdOff] = useState(false);
  const [recruitStars, setRecruitStars] = useState(50);
  const [recruitOff, setRecruitOff] = useState(false);

  const [chatColor, setChatColor] = useState("#FACC15");
  const [iconValue, setIconValue] = useState("🔥");
  const [iconOff, setIconOff] = useState(false);
  const [kitOff, setKitOff] = useState(false);
  const [kitAngle, setKitAngle] = useState(60);
  const [kitTextColor, setKitTextColor] = useState("#FFFFFF");
  const [stripeCount, setStripeCount] = useState<1 | 2 | 3>(2);
  const [kitColors, setKitColors] = useState<[string, string, string]>([
    "#CC0000",
    "#111111",
    "#FFFFFF",
  ]);
  const [frameId, setFrameId] = useState("2");
  const [effectChoice, setEffectChoice] = useState("random");

  function switchCategory(next: CategoryKey) {
    setCategory(next);
    setCmd(CMD_OPTIONS[next][0].key);
  }

  const activeMeta =
    CMD_OPTIONS[category].find((item) => item.key === cmd) || CMD_OPTIONS[category][0];

  const { command, valid, hint } = useMemo(() => {
    const cleanTag = sanitizeTag(tag);
    const cleanTag2 = sanitizeTag(tag2);
    const handle = sanitizeHandle(targetName);
    const cleanName = clanName.trim().slice(0, 25);

    switch (cmd) {
      case "vao":
        return cleanTag
          ? { command: `!clan vao ${cleanTag}`, valid: true, hint: activeMeta.note }
          : { command: "!clan vao <TAG>", valid: false, hint: "Nhập Tag Clan (1–3 ký tự)." };
      case "tao":
        if (!cleanTag || !cleanName) {
          return {
            command: "!clan tao <TAG> <Tên Clan>",
            valid: false,
            hint: "Nhập đủ Tag (1–3 ký tự) và Tên Clan (1–25 ký tự).",
          };
        }
        return { command: `!clan tao ${cleanTag} ${cleanName}`, valid: true, hint: activeMeta.note };
      case "huy":
        return {
          command: cleanTag ? `!clan huy ${cleanTag}` : "!clan huy",
          valid: true,
          hint: activeMeta.note,
        };
      case "roi":
        return { command: "!clan roi", valid: true, hint: activeMeta.note };
      case "batmau":
        return { command: "!clan batmau", valid: true, hint: activeMeta.note };
      case "thongtin":
        return {
          command: cleanTag ? `!clan thongtin ${cleanTag}` : "!clan thongtin",
          valid: true,
          hint: activeMeta.note,
        };
      case "tv":
        return {
          command: cleanTag ? `!clan tv ${cleanTag}` : "!clan tv",
          valid: true,
          hint: activeMeta.note,
        };
      case "h2h":
        if (!cleanTag) {
          return { command: "!clan h2h <TAG1> [TAG2]", valid: false, hint: "Nhập ít nhất Tag thứ nhất." };
        }
        return {
          command: cleanTag2 ? `!clan h2h ${cleanTag} ${cleanTag2}` : `!clan h2h ${cleanTag}`,
          valid: true,
          hint: activeMeta.note,
        };
      case "nhan":
      case "tuchoi":
      case "duoi":
      case "lenpho":
      case "hachuc":
      case "chuyenquyen":
        return handle
          ? { command: `!clan ${cmd} @${handle}`, valid: true, hint: activeMeta.note }
          : {
              command: `!clan ${cmd} @<Tên_Người_Chơi>`,
              valid: false,
              hint: "Nhập tên người chơi (tự đổi dấu cách thành _).",
            };
      case "don":
        return { command: "!clan don", valid: true, hint: activeMeta.note };
      case "motd": {
        if (motdOff) return { command: "!clan motd xoa", valid: true, hint: "Tắt lời chào Clan." };
        const cleanMotd = motdText.trim().slice(0, 140);
        return cleanMotd
          ? { command: `!clan motd ${cleanMotd}`, valid: true, hint: `${cleanMotd.length}/140 ký tự.` }
          : { command: "!clan motd <lời chào>", valid: false, hint: "Nhập nội dung lời chào (tối đa 140 ký tự)." };
      }
      case "tuyen":
        if (recruitOff) return { command: "!clan tuyen off", valid: true, hint: "Chuyển về duyệt tay." };
        return {
          command: `!clan tuyen ${Math.max(0, Math.min(1000, recruitStars))}`,
          valid: true,
          hint: activeMeta.note,
        };
      case "tuyenchien":
      case "huychien":
        return cleanTag
          ? { command: `!clan ${cmd} ${cleanTag}`, valid: true, hint: activeMeta.note }
          : { command: `!clan ${cmd} <TAG>`, valid: false, hint: "Nhập Tag Clan đối thủ." };
      case "doimau":
        return {
          command: `!clan doimau ${stripHashHex(chatColor)}`,
          valid: true,
          hint: activeMeta.note,
        };
      case "doiicon": {
        if (iconOff) return { command: "!clan doiicon xoa", valid: true, hint: "Gỡ icon hiện tại." };
        const cleanIcon = iconValue.trim();
        return cleanIcon && cleanIcon.length <= 4
          ? { command: `!clan doiicon ${cleanIcon}`, valid: true, hint: activeMeta.note }
          : { command: "!clan doiicon <emoji>", valid: false, hint: "Chọn hoặc nhập 1–2 emoji." };
      }
      case "ao": {
        if (kitOff) return { command: "!clan ao xoa", valid: true, hint: "Gỡ áo đấu Clan." };
        const hexes = kitColors.slice(0, stripeCount).map(stripHashHex).join(" ");
        return {
          command: `!clan ao ${kitAngle} ${stripHashHex(kitTextColor)} ${hexes}`,
          valid: true,
          hint: activeMeta.note,
        };
      }
      case "khung":
        return { command: `!clan khung ${frameId}`, valid: true, hint: activeMeta.note };
      case "hieuung":
        return { command: `!clan hieuung ${effectChoice}`, valid: true, hint: activeMeta.note };
      case "doiten":
        return cleanName
          ? { command: `!clan doiten ${cleanName}`, valid: true, hint: activeMeta.note }
          : { command: "!clan doiten <Tên mới>", valid: false, hint: "Nhập tên đầy đủ mới cho Clan." };
      case "doitag":
        return cleanTag
          ? { command: `!clan doitag ${cleanTag}`, valid: true, hint: activeMeta.note }
          : { command: "!clan doitag <TAG>", valid: false, hint: "Nhập Tag mới (1–3 ký tự)." };
    }
  }, [
    activeMeta.note,
    chatColor,
    clanName,
    cmd,
    effectChoice,
    frameId,
    iconOff,
    iconValue,
    kitAngle,
    kitColors,
    kitOff,
    kitTextColor,
    motdOff,
    motdText,
    recruitOff,
    recruitStars,
    stripeCount,
    tag,
    tag2,
    targetName,
  ]);

  const showTagPicker = ["vao", "huy", "thongtin", "tv", "h2h", "tuyenchien", "huychien"].includes(cmd);
  const showHandleInput = ["nhan", "tuchoi", "duoi", "lenpho", "hachuc", "chuyenquyen"].includes(cmd);
  const stripeWidth = 96 / stripeCount;

  return (
    <div className="cmd-builder">
      <div className="pill-row" role="tablist" aria-label="Nhóm lệnh Clan">
        {CATEGORIES.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={category === item.key}
            className="pill-btn"
            onClick={() => switchCategory(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="pill-row" role="group" aria-label="Chọn lệnh Clan">
        {CMD_OPTIONS[category].map((item) => (
          <button
            key={item.key}
            type="button"
            className="pill-btn"
            aria-pressed={cmd === item.key}
            onClick={() => setCmd(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="cmd-builder__grid">
        <div className="cmd-builder__controls">
          {showTagPicker && (
            <div className="ovr-selects">
              {clans.length > 0 && (
                <label className="ovr-field">
                  <span className="muted">Chọn từ BXH</span>
                  <select
                    className="input"
                    value={clans.some((c) => c.tag === tag) ? tag : ""}
                    onChange={(e) => setTag(e.target.value)}
                  >
                    <option value="">-- Tự nhập Tag --</option>
                    {clans.map((c) => (
                      <option key={c.tag} value={c.tag}>
                        {`[${c.tag}] ${c.name}`}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="ovr-field">
                <span className="muted">{cmd === "h2h" ? "Tag Clan 1" : "Tag Clan (1–3 ký tự)"}</span>
                <input
                  type="text"
                  className="input mono"
                  value={tag}
                  maxLength={3}
                  placeholder="VD: MU"
                  onChange={(e) => setTag(sanitizeTag(e.target.value))}
                />
              </label>
              {cmd === "h2h" && (
                <label className="ovr-field">
                  <span className="muted">Tag Clan 2 (tùy chọn)</span>
                  <input
                    type="text"
                    className="input mono"
                    value={tag2}
                    maxLength={3}
                    placeholder="VD: BAR"
                    onChange={(e) => setTag2(sanitizeTag(e.target.value))}
                  />
                </label>
              )}
            </div>
          )}

          {(cmd === "tao" || cmd === "doitag") && (
            <label className="ovr-field">
              <span className="muted">{cmd === "doitag" ? "Tag mới (1–3 ký tự)" : "Tag viết tắt (1–3 ký tự)"}</span>
              <input
                type="text"
                className="input mono"
                value={tag}
                maxLength={3}
                placeholder="VD: MU"
                onChange={(e) => setTag(sanitizeTag(e.target.value))}
              />
            </label>
          )}

          {(cmd === "tao" || cmd === "doiten") && (
            <label className="ovr-field">
              <span className="muted">{cmd === "doiten" ? "Tên đầy đủ mới" : "Tên đầy đủ Clan (1–25 ký tự)"}</span>
              <input
                type="text"
                className="input"
                value={clanName}
                maxLength={25}
                placeholder="VD: Manchester United"
                onChange={(e) => setClanName(e.target.value)}
              />
            </label>
          )}

          {showHandleInput && (
            <label className="ovr-field">
              <span className="muted">Tên người chơi trong phòng</span>
              <input
                type="text"
                className="input"
                value={targetName}
                placeholder="VD: Nguyen Van A"
                onChange={(e) => setTargetName(e.target.value)}
              />
            </label>
          )}

          {cmd === "motd" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-sm)" }}>
              <div className="pill-row">
                <button
                  type="button"
                  className="pill-btn"
                  aria-pressed={!motdOff}
                  onClick={() => setMotdOff(false)}
                >
                  Đặt lời chào
                </button>
                <button
                  type="button"
                  className="pill-btn"
                  aria-pressed={motdOff}
                  onClick={() => setMotdOff(true)}
                >
                  Tắt lời chào (xoa)
                </button>
              </div>
              {!motdOff && (
                <label className="ovr-field">
                  <span className="muted">Nội dung lời chào</span>
                  <input
                    type="text"
                    className="input"
                    value={motdText}
                    maxLength={140}
                    placeholder="VD: Tối nay 21h war Clan nhé!"
                    onChange={(e) => setMotdText(e.target.value)}
                  />
                </label>
              )}
            </div>
          )}

          {cmd === "tuyen" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-sm)" }}>
              <div className="pill-row">
                <button
                  type="button"
                  className="pill-btn"
                  aria-pressed={!recruitOff}
                  onClick={() => setRecruitOff(false)}
                >
                  Bật tự duyệt
                </button>
                <button
                  type="button"
                  className="pill-btn"
                  aria-pressed={recruitOff}
                  onClick={() => setRecruitOff(true)}
                >
                  Duyệt tay (off)
                </button>
              </div>
              {!recruitOff && (
                <div className="ovr-slider-box">
                  <div className="ovr-slider-box__head">
                    <span>Sao tối thiểu</span>
                    <span className="star-figure">{`${recruitStars}★`}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1000}
                    step={5}
                    value={recruitStars}
                    aria-label="Số sao tối thiểu để tự duyệt"
                    onChange={(e) => setRecruitStars(Number(e.target.value))}
                  />
                </div>
              )}
            </div>
          )}

          {cmd === "doimau" && (
            <div className="color-swatch-row">
              <label className="color-picker-btn">
                <span className="muted">Chọn màu chat</span>
                <input
                  type="color"
                  value={chatColor}
                  onChange={(e) => setChatColor(e.target.value)}
                />
              </label>
              <code className="mono">{stripHashHex(chatColor)}</code>
              <span className="cmd-chip" style={{ color: chatColor, fontWeight: 700 }}>
                {`[${sanitizeTag(tag) || "TAG"}] Tên: gg`}
              </span>
            </div>
          )}

          {cmd === "doiicon" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-sm)" }}>
              <div className="pill-row">
                <button
                  type="button"
                  className="pill-btn"
                  aria-pressed={!iconOff}
                  onClick={() => setIconOff(false)}
                >
                  Đặt icon
                </button>
                <button
                  type="button"
                  className="pill-btn"
                  aria-pressed={iconOff}
                  onClick={() => setIconOff(true)}
                >
                  Gỡ icon (xoa)
                </button>
              </div>
              {!iconOff && (
                <>
                  <div className="emoji-grid">
                    {CLAN_ICON_PRESETS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        className="pill-btn"
                        aria-pressed={iconValue === emoji}
                        onClick={() => setIconValue(emoji)}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                  <label className="ovr-field">
                    <span className="muted">Hoặc tự nhập emoji</span>
                    <input
                      type="text"
                      className="input"
                      value={iconValue}
                      maxLength={4}
                      onChange={(e) => setIconValue(e.target.value)}
                    />
                  </label>
                </>
              )}
            </div>
          )}

          {cmd === "ao" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-md)" }}>
              <div className="pill-row">
                <button
                  type="button"
                  className="pill-btn"
                  aria-pressed={!kitOff}
                  onClick={() => setKitOff(false)}
                >
                  Thiết kế áo
                </button>
                <button
                  type="button"
                  className="pill-btn"
                  aria-pressed={kitOff}
                  onClick={() => setKitOff(true)}
                >
                  Gỡ áo (xoa)
                </button>
              </div>

              {!kitOff && (
                <div className="kit-preview-wrap">
                  <svg
                    width="112"
                    height="112"
                    viewBox="0 0 96 96"
                    role="img"
                    aria-label="Xem trước áo đấu Clan"
                    style={{ flexShrink: 0 }}
                  >
                    <defs>
                      <clipPath id="clan-kit-disc-clip">
                        <circle cx="48" cy="48" r="42" />
                      </clipPath>
                    </defs>
                    <g clipPath="url(#clan-kit-disc-clip)">
                      <g transform={`rotate(${kitAngle} 48 48)`}>
                        {kitColors.slice(0, stripeCount).map((color, idx) => (
                          <rect
                            key={idx}
                            x={idx * stripeWidth}
                            y={-24}
                            width={stripeWidth + 0.6}
                            height={144}
                            fill={color}
                          />
                        ))}
                      </g>
                    </g>
                    <circle
                      cx="48"
                      cy="48"
                      r="42"
                      fill="none"
                      stroke="#111827"
                      strokeWidth="5"
                    />
                    <text
                      x="48"
                      y="57"
                      textAnchor="middle"
                      fontSize="28"
                      fontWeight="700"
                      fill={kitTextColor}
                    >
                      10
                    </text>
                  </svg>

                  <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-sm)", flex: 1 }}>
                    <div className="ovr-slider-box">
                      <div className="ovr-slider-box__head">
                        <span>Góc sọc</span>
                        <span className="mono">{`${kitAngle}°`}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={360}
                        value={kitAngle}
                        aria-label="Góc sọc áo đấu"
                        onChange={(e) => setKitAngle(Number(e.target.value))}
                      />
                    </div>

                    <div className="pill-row" role="group" aria-label="Số màu sọc">
                      {([1, 2, 3] as const).map((count) => (
                        <button
                          key={count}
                          type="button"
                          className="pill-btn"
                          aria-pressed={stripeCount === count}
                          onClick={() => setStripeCount(count)}
                        >
                          {`${count} màu`}
                        </button>
                      ))}
                    </div>

                    <div className="color-swatch-row">
                      <label className="color-picker-btn">
                        <span className="muted">Số áo</span>
                        <input
                          type="color"
                          value={kitTextColor}
                          onChange={(e) => setKitTextColor(e.target.value)}
                        />
                      </label>
                      {kitColors.slice(0, stripeCount).map((color, idx) => (
                        <label key={idx} className="color-picker-btn">
                          <span className="muted">{`Màu ${idx + 1}`}</span>
                          <input
                            type="color"
                            value={color}
                            onChange={(e) => {
                              const next: [string, string, string] = [...kitColors];
                              next[idx] = e.target.value;
                              setKitColors(next);
                            }}
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {cmd === "khung" && (
            <div className="frame-grid">
              {CLAN_TAG_FRAMES.map((frame) => (
                <button
                  key={frame.id}
                  type="button"
                  className="pill-btn"
                  aria-pressed={frameId === frame.id}
                  onClick={() => setFrameId(frame.id)}
                >
                  {`${frame.id}: ${frame.preview.replace("TAG", sanitizeTag(tag) || "TAG")} ${frame.label}`}
                </button>
              ))}
            </div>
          )}

          {cmd === "hieuung" && (
            <label className="ovr-field">
              <span className="muted">Chọn hiệu ứng Clan</span>
              <select
                className="input"
                value={effectChoice}
                onChange={(e) => setEffectChoice(e.target.value)}
              >
                <option value="random">Random (ngẫu nhiên)</option>
                <option value="off">Tắt (dùng hiệu ứng cá nhân)</option>
                {GOAL_EFFECTS.map((effect) => (
                  <option key={effect.id} value={String(effect.id)}>
                    {`[${effect.id}] ${effect.name} (${effect.tier})`}
                  </option>
                ))}
              </select>
            </label>
          )}

          {(cmd === "roi" || cmd === "batmau" || cmd === "don") && (
            <p className="muted">Lệnh này không cần tham số, bấm Copy rồi dán vào chat phòng.</p>
          )}
        </div>
      </div>

      <div className="cmd-builder__output">
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2xs)", minWidth: 0 }}>
          <code className="cmd-builder__code mono">{command}</code>
          <span className="muted" style={{ fontSize: "var(--text-xs)" }}>
            {hint}
          </span>
        </div>
        <CopyCommandButton
          command={command}
          label="Copy lệnh"
          variant="primary"
          disabled={!valid}
        />
      </div>
    </div>
  );
}
