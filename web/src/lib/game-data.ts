export type PositionCode = "GK" | "CB" | "CDM" | "CM" | "CAM" | "CF" | "ST";

export interface PositionSpec {
  code: PositionCode;
  nameVi: string;
  zoneLabel: string;
  depthRule: string;
  styles: string[];
  focusStats: string[];
  discXPercent: number;
}

export type EffectTierName =
  | "Phổ Thông"
  | "Cao Thủ"
  | "Siêu Sao"
  | "Sử Thi"
  | "Huyền Thoại";

export interface GoalEffectItem {
  id: number;
  name: string;
  minStars: number;
  tier: EffectTierName;
  summary: string;
}

export interface StarterEffectItem {
  id: string;
  name: string;
  minStars: number;
  summary: string;
}

export interface ClanLevelSpec {
  level: number;
  exp: number;
  maxMembers: number;
  maxRivals: number;
  unlock: string;
}

export const ROOM_CONFIG = {
  title: "Auto Room (RANK & CLAN) | LỎ NHẤT VN",
  clanDefaultElo: 1200,
  clanAutoCreateStars: 80,
  clanPrestigeStepExp: 5000,
  matchMinutes: 4,
  scoreLimit: 4,
  eloMap: "5v5",
  ratingScale: "3.0 - 10.0",
  dailyResetTime: "23:59",
};

export const STAR_RANKS = [
  { name: "Rookie", minStars: 0, roleReward: "Khung chuẩn & 4 hiệu ứng tân thủ (5★–35★)" },
  { name: "Semi-Pro", minStars: 50, roleReward: "Mở !seteffect bậc Phổ Thông (7 hiệu ứng)" },
  { name: "Pro", minStars: 100, roleReward: "Mở !seteffect bậc Cao Thủ (6 hiệu ứng)" },
  { name: "Superstar", minStars: 150, roleReward: "Đổi màu HEX cá nhân (!role)" },
  { name: "Master", minStars: 300, roleReward: "Đổi kiểu chữ chat (!role style)" },
  { name: "Champion", minStars: 500, roleReward: "Đặt tên Role riêng & mở bậc Huyền Thoại" },
  { name: "Legend", minStars: 1000, roleReward: "Mốc cao nhất của phòng" },
];

export const POSITIONS: PositionSpec[] = [
  {
    code: "GK",
    nameVi: "Thủ môn",
    zoneLabel: "Vòng cấm nhà",
    depthRule: "Độ sâu trục tấn công <= -0.62",
    styles: ["Người Nhện", "Thủ Môn Quét"],
    focusStats: ["REF", "SAV", "CS"],
    discXPercent: 10,
  },
  {
    code: "CB",
    nameVi: "Trung vệ",
    zoneLabel: "Sân nhà",
    depthRule: "Độ sâu trục tấn công -0.62 đến -0.30",
    styles: ["Bức Tường Thép", "Trung Vệ Phát Động"],
    focusStats: ["DEF", "PAS", "IMP"],
    discXPercent: 26,
  },
  {
    code: "CDM",
    nameVi: "Tiền vệ phòng ngự",
    zoneLabel: "Trước hàng thủ",
    depthRule: "Độ sâu trục tấn công -0.30 đến -0.10",
    styles: ["Máy Quét", "Tiền Vệ Mỏ Neo"],
    focusStats: ["DEF", "PAS", "ACT"],
    discXPercent: 39,
  },
  {
    code: "CM",
    nameVi: "Tiền vệ trung tâm",
    zoneLabel: "Giữa sân",
    depthRule: "Độ sâu trục tấn công -0.10 đến +0.12",
    styles: ["Nhạc Trưởng", "Box-to-Box"],
    focusStats: ["PAS", "ACT", "IMP"],
    discXPercent: 51,
  },
  {
    code: "CAM",
    nameVi: "Tiền vệ công",
    zoneLabel: "Sau tiền đạo",
    depthRule: "Độ sâu trục tấn công +0.12 đến +0.30",
    styles: ["Số 10 Cổ Điển"],
    focusStats: ["PAS", "SHO", "ACT"],
    discXPercent: 64,
  },
  {
    code: "CF",
    nameVi: "Hộ công lùi",
    zoneLabel: "Cận vòng cấm địch",
    depthRule: "Độ sâu trục tấn công +0.30 đến +0.48",
    styles: ["Sát Thủ Vòng Cấm"],
    focusStats: ["SHO", "PAS", "CLU"],
    discXPercent: 77,
  },
  {
    code: "ST",
    nameVi: "Tiền đạo cắm",
    zoneLabel: "Phần sân địch",
    depthRule: "Độ sâu trục tấn công > +0.48",
    styles: ["Sát Thủ Vòng Cấm"],
    focusStats: ["SHO", "CLU", "IMP"],
    discXPercent: 90,
  },
];

export const CARD_ATTRIBUTES = [
  { code: "SHO", label: "Dứt điểm", source: "Bàn thắng, xG và số Sao tích lũy" },
  { code: "PAS", label: "Chuyền bóng", source: "Kiến tạo, chuyền tiến và điểm phong độ" },
  { code: "ACT", label: "Nhiệt huyết", source: "Số trận đã đá và độ ổn định phong độ" },
  { code: "DEF", label: "Phòng ngự", source: "Cản phá, cứu thua xG, phá bóng và sạch lưới" },
  { code: "IMP", label: "Ảnh hưởng", source: "Rating Core 8 trung bình (3.0–10.0) & MOTM" },
  { code: "CLU", label: "Bản lĩnh", source: "Tỉ lệ thắng, chuỗi thắng và danh hiệu MOTM" },
];

export const CORE8_RULES = [
  { label: "Điểm nền trận đấu", value: "5.6", note: "Thắng +0.4, thua -0.3 (theo thời gian đá); kẹp 3.0 – 10.0." },
  { label: "Bàn thắng / Kiến tạo / xG", value: "+1.15 / +0.75 / +0.45×xG", note: "xG tính trực tiếp theo mô hình hbra-xg-1; assist 8s." },
  { label: "Chuyền / Chuyền tiến", value: "+0.025 / +0.10", note: "Trần chống farm: tối đa 16 chuyền, 6 chuyền tiến." },
  { label: "Cản phá / Cứu thua xG / Phá bóng", value: "+0.32 / +1.35×xG / +0.10", note: "Gồm cả chắn bóng thân (30Hz); trần 6 cản phá, 5 phá bóng." },
  { label: "Thưởng giữ lưới chung", value: "+0.65 / +0.25", note: "Thủng 0 hoặc 1 bàn — không đoán vị trí, tính theo đóng góp thực tế." },
  { label: "Luân lưu (Penalty)", value: "+0.35 / +0.9", note: "Sút vào +0.35, cản phá +0.9, sút hỏng -0.45." },
  { label: "Phản lưới / Lỗi dẫn bàn thua", value: "-1.2 / -0.8", note: "Không phạt khi vừa cứu thua hoặc phá bóng giải nguy." },
];

export const STAR_REWARD_RULES = [
  { condition: "Thắng trận bình thường", stars: "+1★", note: "Áp dụng cho mọi cầu thủ đủ điều kiện đội thắng." },
  { condition: "Thắng xuất sắc (>= 7.8/10)", stars: "+2★", note: "Thay mức +1★ cơ bản nếu Rating Core 8 từ 7.8 trở lên." },
  { condition: "MOTM bên thắng", stars: "+1★", note: "Người có điểm phong độ cao nhất trận." },
  { condition: "Thắng Clan War", stars: "+1★", note: "Trận đấu có tính Elo Clan (>= 5 thành viên)." },
  { condition: "Mốc chuỗi thắng (3, 6, 9...)", stars: "+1★", note: "Cộng ở các mốc bội số của 3." },
  { condition: "Phá chuỗi Truy Nã", stars: "+1★", note: "Thắng đội có người đang giữ chuỗi >= 4 trận." },
  { condition: "Trần mỗi trận thắng", stars: "+3★ / +4★", note: "Tối đa +3★ trận thường, tối đa +4★ Clan War." },
  { condition: "Thua trận (>= 6.0 / < 6.0)", stars: "-1★ / -2★", note: "Từ 6.0/10 trừ -1★; dưới 6.0 trừ -2★." },
  { condition: "Miễn trừ khi thua", stars: "0★", note: "Đạt MOTM đội thua hoặc vào sân muộn (< 60s ở trận >= 2 phút)." },
];

export const STARTER_EFFECTS: StarterEffectItem[] = [
  { id: "starter_1", minStars: 5, name: "Tia Sáng Tân Thủ", summary: "Vệt tia sáng nhỏ bật ra ngay khi ghi bàn." },
  { id: "starter_2", minStars: 15, name: "Pháo Giấy Nhẹ", summary: "Pháo giấy nhiều màu tung nhẹ quanh khung thành." },
  { id: "starter_3", minStars: 25, name: "Nhảy Mừng Mini", summary: "Cầu thủ ghi bàn bật nhảy ăn mừng mini." },
  { id: "starter_4", minStars: 35, name: "Vòng Sáng Đội Bóng", summary: "Vòng sáng màu đội lan nhẹ quanh người ghi bàn." },
];

export const GOAL_EFFECTS: GoalEffectItem[] = [
  // Phổ Thông (50★)
  { id: 11, name: "Phi Lôi Thần Thuật", minStars: 50, tier: "Phổ Thông", summary: "Dịch chuyển chớp nhoáng kèm vệt sét vàng trắng nối liền." },
  { id: 16, name: "Người Khổng Lồ Đồng Loạt", minStars: 50, tier: "Phổ Thông", summary: "Cả đội phóng to khổng lồ kèm vòng hào quang vàng." },
  { id: 17, name: "Avatar Vui Nhộn", minStars: 50, tier: "Phổ Thông", summary: "Đổi chuỗi avatar vui nhộn kèm pháo giấy mừng bàn." },
  { id: 18, name: "Sàn Trượt Băng Nghệ Thuật", minStars: 50, tier: "Phổ Thông", summary: "Cầu thủ trượt băng nghệ thuật kèm tuyết rơi quanh sân." },
  { id: 24, name: "Mưa Bong Bóng Bay", minStars: 50, tier: "Phổ Thông", summary: "Bong bóng bay 2 lớp xa gần lắc nhẹ khắp sân." },
  { id: 25, name: "Cơn Mưa Tiền Vàng", minStars: 50, tier: "Phổ Thông", summary: "Mưa tiền vàng 2 lớp lấp lánh rơi khắp khung hình." },
  { id: 27, name: "Lá Rơi Mùa Thu", minStars: 50, tier: "Phổ Thông", summary: "Lá thu 2 lớp bay lắc theo gió khắp sân." },
  // Cao Thủ (100★)
  { id: 0, name: "Hào Quang Super Saiyan", minStars: 100, tier: "Cao Thủ", summary: "Vòng aura 60Hz kèm cột lửa vàng trắng bốc lên." },
  { id: 1, name: "Động Đất Kinh Hoàng", minStars: 100, tier: "Cao Thủ", summary: "Rung nảy sân kèm sóng địa chấn đất lửa 2 tầng." },
  { id: 2, name: "Vũ Điệu Chiến Thắng", minStars: 100, tier: "Cao Thủ", summary: "Đồng đội xoay vòng tròn kèm spotlight vàng trắng 60Hz." },
  { id: 7, name: "Pháo Sáng Di Động", minStars: 100, tier: "Cao Thủ", summary: "Đuôi sao vàng lửa bám mượt sau lưng người ghi bàn." },
  { id: 21, name: "Pháo Hoa Đồng Đội", minStars: 100, tier: "Cao Thủ", summary: "Pháo hoa lõi trắng bung tia màu đội 2 tốc độ." },
  { id: 26, name: "Sóng Âm Lan Tỏa", minStars: 100, tier: "Cao Thủ", summary: "3 đợt sóng âm trắng chuyển màu đội lan tỏa lệch nhịp." },
  // Siêu Sao (200★)
  { id: 3, name: "Sàn Nhảy Disco", minStars: 200, tier: "Siêu Sao", summary: "Bóng đổi màu neon kèm 4 chùm tia chong chóng xoay." },
  { id: 4, name: "Thần La Thiên Chinh", minStars: 200, tier: "Siêu Sao", summary: "Tụ khí rồi bùng nổ sóng xung kích 2 tầng đẩy đối thủ." },
  { id: 6, name: "Mảnh Vỡ Hỗn Độn", minStars: 200, tier: "Siêu Sao", summary: "Vỡ mảnh đa sắc neon phân lớp văng khắp sân." },
  { id: 8, name: "Cơn Mưa Đạn Xuyên Thấu", minStars: 200, tier: "Siêu Sao", summary: "Mưa tia plasma lõi trắng viền màu đội xuyên qua sân." },
  { id: 19, name: "Trái Tim Lãng Mạn", minStars: 200, tier: "Siêu Sao", summary: "Trái tim đập theo nhịp 60Hz kèm tim nhỏ bay lên." },
  { id: 20, name: "Khắc Chữ EZ Siêu Ngầu", minStars: 200, tier: "Siêu Sao", summary: "Khắc chữ EZ màu đội kèm tia sáng trắng quét qua." },
  { id: 28, name: "Khiên Bảo Vệ", minStars: 200, tier: "Siêu Sao", summary: "Khiên năng lượng đôi 24 đĩa 2 tầng xoay ngược 60Hz." },
  // Sử Thi (350★)
  { id: 5, name: "Khung Thành Bùng Nổ", minStars: 350, tier: "Sử Thi", summary: "Khung thành bùng nổ 3 tầng lửa trắng vàng cam đỏ." },
  { id: 9, name: "Siêu Hố Đen Vũ Trụ", minStars: 350, tier: "Sử Thi", summary: "Hố đen xoắn ốc tím trắng 60Hz hút rồi bùng nổ." },
  { id: 10, name: "Dải Ngân Hà Hoàng Kim", minStars: 350, tier: "Sử Thi", summary: "3 vòng quỹ đạo vệ tinh 60Hz với vòng giữa quay ngược." },
  { id: 12, name: "Bom Hạt Nhân (Nuke)", minStars: 350, tier: "Sử Thi", summary: "Vòng siết chuyển sắc vàng cam đỏ rồi nổ hạt nhân 2 tầng." },
  { id: 13, name: "Mưa Sao Băng Chói Lòa", minStars: 350, tier: "Sử Thi", summary: "Mưa sao băng đầu trắng vàng kéo đuôi lửa rực sáng." },
  { id: 14, name: "Bão Cuồng Phong Càn Quét", minStars: 350, tier: "Sử Thi", summary: "Phễu lốc xoáy băng trắng 60Hz càn quét mặt sân." },
  // Huyền Thoại (500★)
  { id: 15, name: "Rainbow Kit (Cầu Vồng)", minStars: 500, tier: "Huyền Thoại", summary: "Áo cầu vồng đổi sắc kèm 2 vòng hào quang ngược chiều." },
  { id: 22, name: "Siêu Tân Tinh (Supernova)", minStars: 500, tier: "Huyền Thoại", summary: "Tụ khí xoáy 60Hz rồi nổ siêu tân tinh 3 lớp." },
  { id: 23, name: "Long Thần Giáng Thế", minStars: 500, tier: "Huyền Thoại", summary: "Rồng 30 đốt uốn lượn mượt 60Hz quanh sân." },
  { id: 29, name: "Ngôi Sao Ma Thuật", minStars: 500, tier: "Huyền Thoại", summary: "Ngôi sao ngũ giác ma thuật 30 đĩa xoay mượt 60Hz." },
];

export const CLAN_TAG_FRAMES = [
  { id: "1", preview: "[TAG]", label: "Mặc định" },
  { id: "2", preview: "【TAG】", label: "Ngoặc đậm" },
  { id: "3", preview: "『TAG』", label: "Ngoặc vuông" },
  { id: "4", preview: "⟨TAG⟩", label: "Ngoặc nhọn" },
  { id: "5", preview: "«TAG»", label: "Ngoặc kép" },
] as const;

export const CLAN_ICON_PRESETS = ["🔥", "⚡", "👑", "🦁", "🐉", "⚔️", "🛡️", "💎", "🏆", "🌟"] as const;

export const CLAN_LEVELS: ClanLevelSpec[] = [
  { level: 1, exp: 0, maxMembers: 10, maxRivals: 1, unlock: "Tag [TAG], Clan War tính Elo (>= 5 TV)" },
  { level: 2, exp: 300, maxMembers: 14, maxRivals: 1, unlock: "Lời chào Clan (!clan motd)" },
  { level: 3, exp: 800, maxMembers: 18, maxRivals: 1, unlock: "Đổi màu chat Clan (!clan doimau)" },
  { level: 4, exp: 1600, maxMembers: 22, maxRivals: 1, unlock: "Đổi icon Clan (!clan doiicon)" },
  { level: 5, exp: 2800, maxMembers: 26, maxRivals: 1, unlock: "Áo đấu Clan (!clan ao)" },
  { level: 6, exp: 4500, maxMembers: 30, maxRivals: 1, unlock: "Tự duyệt tuyển theo sao (!clan tuyen)" },
  { level: 7, exp: 6500, maxMembers: 34, maxRivals: 2, unlock: "Khung Tag đặc biệt (!clan khung)" },
  { level: 8, exp: 9000, maxMembers: 38, maxRivals: 2, unlock: "Hiệu ứng bàn thắng Clan (!clan hieuung)" },
  { level: 9, exp: 12000, maxMembers: 42, maxRivals: 3, unlock: "Tối đa 3 kẻ thù + Huy hiệu cấp trên BXH" },
  { level: 10, exp: 16000, maxMembers: 50, maxRivals: 3, unlock: "Huyền Thoại + Vinh danh đầu trận & cấp vô hạn (+5.000 EXP/cấp)" },
];

export function getClanLevelFromExp(exp: number): number {
  const e = Math.max(0, Number(exp) || 0);
  const topExp = CLAN_LEVELS[CLAN_LEVELS.length - 1].exp;
  if (e >= topExp) {
    return 10 + Math.floor((e - topExp) / ROOM_CONFIG.clanPrestigeStepExp);
  }
  for (let i = CLAN_LEVELS.length - 1; i >= 0; i--) {
    if (e >= CLAN_LEVELS[i].exp) return CLAN_LEVELS[i].level;
  }
  return 1;
}

export const CARD_RARITIES = [
  { tier: "Bronze", label: "Đồng Thường", range: "50 - 59 OVR" },
  { tier: "Silver", label: "Bạc", range: "60 - 69 OVR" },
  { tier: "Gold", label: "Vàng Chuẩn", range: "70 - 76 OVR" },
  { tier: "RareGold", label: "Vàng Hiếm", range: "77 - 82 OVR" },
  { tier: "Diamond", label: "Kim Cương", range: "83 - 87 OVR" },
  { tier: "Master", label: "Hắc Diện", range: "88 - 92 OVR" },
  { tier: "ICON", label: "Huyền Thoại", range: "93 - 99 OVR" },
];

export const MATCH_SCHEDULE_ROWS = [
  { slot: "Hiệp chính 5v5", detail: "4 phút hoặc chạm 4 bàn thắng", note: "Chấm Core 8 (3.0–10.0) + xG trực tiếp" },
  { slot: "Luân lưu 11m", detail: "Khi hòa sau bù giờ", note: "Tự động đổi phe đội thắng khi >= 12 non-AFK" },
  { slot: "Chốt bảng ngày", detail: "23:59 hằng ngày", note: "Thưởng Top 3 mỗi hạng mục & MVP ngày" },
  { slot: "Tổng kết tháng", detail: "Đầu tháng mới", note: "Reset BXH tháng; giữ nguyên Sao toàn thời gian & Elo Clan" },
];
