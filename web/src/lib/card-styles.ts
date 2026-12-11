import type { PositionCode } from "./game-data";

export type CardRarityKey =
  | "BRONZE"
  | "SILVER"
  | "GOLD"
  | "RARE_GOLD"
  | "DIAMOND"
  | "MASTER"
  | "ICON"
  | "TOTD"
  | "POTM"
  | "RIVALRY"
  | "MEME";

export interface HaxballSkinPreset {
  id: string;
  name: string;
  angle: number;
  textColor: string;
  stripes: string[];
}

export interface RarityPalette {
  label: string;
  tierLevel: number;
  bgTop: string;
  bgMid: string;
  bgBot: string;
  border: string;
  innerLine: string;
  rim: string;
  text: string;
  subText: string;
  sheen: string;
  divider: string;
  aura: string;
}

export interface CardStatItem {
  key: "s1" | "s2" | "s3" | "s4" | "s5" | "s6";
  code: string;
  name: string;
}

export interface CardViewModel {
  name: string;
  avatar: string;
  pos: PositionCode;
  ovr: number;
  rarity: CardRarityKey;
  clanTag?: string | null;
  clanColor?: string | null;
  skin: {
    angle: number;
    textColor: string;
    stripes: string[];
  };
  stats: {
    s1: number;
    s2: number;
    s3: number;
    s4: number;
    s5: number;
    s6: number;
  };
  elo?: number;
  topStyle?: string;
}

export const HAXBALL_SKINS: HaxballSkinPreset[] = [
  { id: "vn", name: "Việt Nam (Đỏ - Chữ Vàng)", angle: 0, textColor: "#FFFF00", stripes: ["#DD0000", "#BB0000"] },
  { id: "real", name: "Real Madrid (Trắng - Chữ Vàng)", angle: 0, textColor: "#AA8800", stripes: ["#FFFFFF", "#EEEEEE"] },
  { id: "barca", name: "Barcelona (Xanh Đỏ - Chữ Vàng)", angle: 0, textColor: "#FFDD00", stripes: ["#003366", "#990033", "#003366"] },
  { id: "milan", name: "AC Milan (Đỏ Đen - Chữ Trắng)", angle: 0, textColor: "#FFFFFF", stripes: ["#DD0011", "#000000", "#DD0011"] },
  { id: "inter", name: "Inter Milan (Xanh Đen - Chữ Vàng)", angle: 0, textColor: "#FFEE00", stripes: ["#0022BB", "#000000", "#0022BB"] },
  { id: "dortmund", name: "Dortmund (Vàng Đen - Chữ Trắng)", angle: 0, textColor: "#FFFFFF", stripes: ["#FFDD00", "#000000", "#FFDD00"] },
  { id: "juve", name: "Juventus (Trắng Đen - Chữ Vàng)", angle: 0, textColor: "#FFD700", stripes: ["#FFFFFF", "#000000", "#FFFFFF"] },
  { id: "psg", name: "PSG (Xanh Đỏ Navy - Chữ Trắng)", angle: 0, textColor: "#FFFFFF", stripes: ["#004170", "#E30613", "#004170"] },
  { id: "cyber", name: "Cyberpunk (Chéo Tím Hồng)", angle: 135, textColor: "#FFFFFF", stripes: ["#9900CC", "#5500AA", "#FF0099"] },
  { id: "golden", name: "Golden Night (Vàng Hoàng Kim)", angle: 0, textColor: "#000000", stripes: ["#BBAA00", "#FFDD00", "#BBAA00"] },
  { id: "solar", name: "Solar Flare (Cam Chéo)", angle: 45, textColor: "#000000", stripes: ["#FF4500", "#FFAA00", "#FF4500"] },
  { id: "matrix", name: "Matrix (Xanh Lá Neon)", angle: 0, textColor: "#000000", stripes: ["#00FF44", "#008822"] },
  { id: "gk_dark", name: "Thủ Môn Red GK (Xám Đen)", angle: 0, textColor: "#FFFFFF", stripes: ["#363636", "#262626", "#363636"] },
  { id: "gk_green", name: "Thủ Môn Blue GK (Xanh Lá)", angle: 0, textColor: "#FFFFFF", stripes: ["#13A720", "#2FD835", "#13A720"] },
];

export const OVR_TIERS: Array<{
  key: CardRarityKey;
  min: number;
  max: number;
  title: string;
  desc: string;
  samplePos: PositionCode;
  sampleSkin: string;
}> = [
  { key: "BRONZE", min: 50, max: 59, title: "Đồng Thường", desc: "Nâu đồng nhám mộc mạc cho tân binh 50-59 OVR.", samplePos: "CB", sampleSkin: "matrix" },
  { key: "SILVER", min: 60, max: 69, title: "Bạc", desc: "Bạc ánh thép xước mờ cho 60-69 OVR.", samplePos: "CDM", sampleSkin: "real" },
  { key: "GOLD", min: 70, max: 76, title: "Vàng Chuẩn", desc: "Vàng đất cổ điển phẳng lì cho 70-76 OVR.", samplePos: "CM", sampleSkin: "psg" },
  { key: "RARE_GOLD", min: 77, max: 82, title: "Vàng Hiếm", desc: "Hoàng kim hổ phách rực với dải phản quang.", samplePos: "GK", sampleSkin: "gk_dark" },
  { key: "DIAMOND", min: 83, max: 87, title: "Kim Cương", desc: "Xanh dương băng sâu mặt cắt pha lê 83-87 OVR.", samplePos: "CAM", sampleSkin: "barca" },
  { key: "MASTER", min: 88, max: 92, title: "Hắc Diện", desc: "Đen tím hoàng gia viền vàng kim 88-92 OVR.", samplePos: "CF", sampleSkin: "cyber" },
  { key: "ICON", min: 93, max: 99, title: "Huyền Thoại", desc: "Bạch kim trắng ngọc trai với vương miện vàng 24K.", samplePos: "ST", sampleSkin: "vn" },
];

export const PROMO_CARDS: Array<{
  key: CardRarityKey;
  badge: string;
  desc: string;
  pos: PositionCode;
  ovr: number;
  skin: string;
  avatar: string;
}> = [
  { key: "TOTD", badge: "Đội Hình Trong Ngày", desc: "Thẻ Đen Vàng trao cho 5 cầu thủ nổi bật nhất ngày.", pos: "ST", ovr: 90, skin: "dortmund", avatar: "09" },
  { key: "POTM", badge: "MVP Tháng", desc: "Thẻ Tím Cyan lưu vĩnh viễn cho MVP Toàn Diện tháng.", pos: "CAM", ovr: 92, skin: "golden", avatar: "01" },
  { key: "RIVALRY", badge: "Kẻ Thù Truyền Kiếp", desc: "Thẻ Đỏ Hổ Phách cho ngôi sao đại chiến X2 Elo.", pos: "CB", ovr: 89, skin: "milan", avatar: "04" },
  { key: "MEME", badge: "Thẻ Báo Thủ", desc: "Thẻ vinh danh Top Phản Lưới Nhà của phòng.", pos: "CB", ovr: 68, skin: "solar", avatar: "OG" },
];

export const RARITIES: Record<CardRarityKey, RarityPalette> = {
  BRONZE: {
    label: "ĐỒNG",
    tierLevel: 1,
    bgTop: "#AC7650",
    bgMid: "#895938",
    bgBot: "#5B3820",
    border: "#CE9B76",
    innerLine: "#4D2C16",
    rim: "#E7B996",
    text: "#FAF0E6",
    subText: "#EBD0B8",
    sheen: "#FFFFFF",
    divider: "rgba(250, 240, 230, 0.24)",
    aura: "rgba(206, 155, 118, 0.22)",
  },
  SILVER: {
    label: "BẠC",
    tierLevel: 2,
    bgTop: "#E3E8EE",
    bgMid: "#BCC5D0",
    bgBot: "#8792A0",
    border: "#F8FAFC",
    innerLine: "#596573",
    rim: "#FFFFFF",
    text: "#141A21",
    subText: "#394654",
    sheen: "#FFFFFF",
    divider: "rgba(20, 26, 33, 0.22)",
    aura: "rgba(188, 197, 208, 0.25)",
  },
  GOLD: {
    label: "VÀNG CHUẨN",
    tierLevel: 3,
    bgTop: "#DFC36B",
    bgMid: "#BE9B3B",
    bgBot: "#85671C",
    border: "#E8D082",
    innerLine: "#694F10",
    rim: "#FBF1CA",
    text: "#241B05",
    subText: "#4F3B0C",
    sheen: "#FFF8D6",
    divider: "rgba(36, 27, 5, 0.24)",
    aura: "rgba(190, 155, 59, 0.28)",
  },
  RARE_GOLD: {
    label: "VÀNG HIẾM",
    tierLevel: 4,
    bgTop: "#FFD84D",
    bgMid: "#E59400",
    bgBot: "#8C3B00",
    border: "#FEF08A",
    innerLine: "#662800",
    rim: "#FFFBEB",
    text: "#1C0D02",
    subText: "#4A1E04",
    sheen: "#FFF7CC",
    divider: "rgba(28, 13, 2, 0.28)",
    aura: "rgba(245, 158, 11, 0.35)",
  },
  DIAMOND: {
    label: "KIM CƯƠNG",
    tierLevel: 5,
    bgTop: "#164E7A",
    bgMid: "#0A2744",
    bgBot: "#051326",
    border: "#38BDF8",
    innerLine: "#7DD3FC",
    rim: "#E0F2FE",
    text: "#F0F9FF",
    subText: "#93C5FD",
    sheen: "#BAE6FD",
    divider: "rgba(56, 189, 248, 0.34)",
    aura: "rgba(56, 189, 248, 0.38)",
  },
  MASTER: {
    label: "HẮC DIỆN",
    tierLevel: 6,
    bgTop: "#2E1049",
    bgMid: "#190829",
    bgBot: "#0B0314",
    border: "#E2B354",
    innerLine: "#A855F7",
    rim: "#FDE68A",
    text: "#FAF5FF",
    subText: "#E2B354",
    sheen: "#FDE68A",
    divider: "rgba(226, 179, 84, 0.34)",
    aura: "rgba(168, 85, 247, 0.38)",
  },
  ICON: {
    label: "HUYỀN THOẠI",
    tierLevel: 7,
    bgTop: "#FFFFFF",
    bgMid: "#F2F5FA",
    bgBot: "#D8E1EC",
    border: "#D4AF37",
    innerLine: "#9A7317",
    rim: "#FFF7CC",
    text: "#18140C",
    subText: "#8C6514",
    sheen: "#FFE680",
    divider: "rgba(154, 115, 23, 0.32)",
    aura: "rgba(212, 175, 55, 0.52)",
  },
  TOTD: {
    label: "TOTD",
    tierLevel: 6,
    bgTop: "#1E2024",
    bgMid: "#121316",
    bgBot: "#08090B",
    border: "#EAB308",
    innerLine: "#854D0E",
    rim: "#FEF08A",
    text: "#FEFCE8",
    subText: "#FACC15",
    sheen: "#FDE047",
    divider: "rgba(234, 179, 8, 0.34)",
    aura: "rgba(234, 179, 8, 0.36)",
  },
  POTM: {
    label: "POTM",
    tierLevel: 6,
    bgTop: "#3B176E",
    bgMid: "#240D47",
    bgBot: "#120626",
    border: "#22D3EE",
    innerLine: "#A855F7",
    rim: "#CFFAFE",
    text: "#FFFFFF",
    subText: "#67E8F9",
    sheen: "#A5F3FC",
    divider: "rgba(34, 211, 238, 0.35)",
    aura: "rgba(34, 211, 238, 0.38)",
  },
  RIVALRY: {
    label: "RIVALRY",
    tierLevel: 6,
    bgTop: "#6D1414",
    bgMid: "#3E0909",
    bgBot: "#1B0303",
    border: "#F97316",
    innerLine: "#EF4444",
    rim: "#FFEDD5",
    text: "#FFFFFF",
    subText: "#FDBA74",
    sheen: "#FED7AA",
    divider: "rgba(249, 115, 22, 0.38)",
    aura: "rgba(249, 115, 22, 0.38)",
  },
  MEME: {
    label: "BÁO THỦ",
    tierLevel: 0,
    bgTop: "#B91C1C",
    bgMid: "#7F1D1D",
    bgBot: "#450A0A",
    border: "#FACC15",
    innerLine: "#FCA5A5",
    rim: "#FEF08A",
    text: "#FEF08A",
    subText: "#FFFFFF",
    sheen: "#FEF08A",
    divider: "rgba(250, 204, 21, 0.36)",
    aura: "rgba(250, 204, 21, 0.26)",
  },
};

export const STAT_SCHEMAS: { FIELD: CardStatItem[]; GK: CardStatItem[] } = {
  FIELD: [
    { key: "s1", code: "SHO", name: "Dứt điểm" },
    { key: "s2", code: "PAS", name: "Chuyền bóng" },
    { key: "s3", code: "DEF", name: "Phòng ngự" },
    { key: "s4", code: "IMP", name: "Ảnh hưởng" },
    { key: "s5", code: "ACT", name: "Nhiệt huyết" },
    { key: "s6", code: "CLU", name: "Bản lĩnh" },
  ],
  GK: [
    { key: "s1", code: "REF", name: "Phản xạ" },
    { key: "s2", code: "SAV", name: "Cản phá" },
    { key: "s3", code: "CS", name: "Sạch lưới" },
    { key: "s4", code: "DIS", name: "Phát bóng" },
    { key: "s5", code: "POS", name: "Chọn vị trí" },
    { key: "s6", code: "CLU", name: "Bắt Penalty" },
  ],
};

export function getRarityByOvr(ovr: number): CardRarityKey {
  for (const t of OVR_TIERS) {
    if (ovr >= t.min && ovr <= t.max) return t.key;
  }
  return ovr < 50 ? "BRONZE" : "ICON";
}

export function getCrestPaths(rarity: CardRarityKey): {
  outer: string;
  inner: string;
  rim: string;
} {
  if (rarity === "ICON") {
    return {
      outer:
        "M 42,20 L 104,20 L 122,24 L 145,6 L 168,24 L 186,20 L 248,20 L 274,42 L 274,316 Q 254,376 145,406 Q 36,376 16,316 L 16,42 Z",
      inner:
        "M 46,28 L 106,28 L 123,32 L 145,15 L 167,32 L 184,28 L 244,28 L 266,46 L 266,312 Q 247,368 145,396 Q 43,368 24,312 L 24,46 Z",
      rim: "M 42,20 L 104,20 L 122,24 L 145,6 L 168,24 L 186,20 L 248,20",
    };
  }
  return {
    outer:
      "M 42,16 L 106,16 L 122,22 L 168,22 L 184,16 L 248,16 L 274,40 L 274,316 Q 254,376 145,406 Q 36,376 16,316 L 16,40 Z",
    inner:
      "M 46,24 L 106,24 L 122,30 L 168,30 L 184,24 L 244,24 L 266,44 L 266,312 Q 247,368 145,396 Q 43,368 24,312 L 24,44 Z",
    rim: "M 42,16 L 106,16 L 122,22 L 168,22 L 184,16 L 248,16",
  };
}

export function pickSkinPreset(id: string): {
  angle: number;
  textColor: string;
  stripes: string[];
} {
  const s = HAXBALL_SKINS.find((k) => k.id === id) || HAXBALL_SKINS[0];
  return { angle: s.angle, textColor: s.textColor, stripes: [...s.stripes] };
}
