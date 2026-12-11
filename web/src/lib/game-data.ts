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

export interface GoalEffectItem {
  id: number;
  name: string;
  price: number;
  rarity: "Phổ thông" | "Hiếm" | "Sử thi" | "Huyền thoại";
}

export const ROOM_CONFIG = {
  title: "Auto Room (RANK & CLAN) | LỎ NHẤT VN",
  defaultElo: 1200,
  minElo: 100,
  kFactor: 32,
  matchMinutes: 4,
  scoreLimit: 4,
  eloMap: "5v5",
  dailyResetTime: "23:59",
};

export const ELO_RANKS = [
  { name: "Rookie", minElo: 100, roleReward: "Khung chuẩn" },
  { name: "Semi-Pro", minElo: 1100, roleReward: "Khung trắng" },
  { name: "Pro", minElo: 1200, roleReward: "Mốc khởi đầu mặc định" },
  { name: "Superstar", minElo: 1350, roleReward: "Đổi màu HEX cho !role" },
  { name: "Master", minElo: 1500, roleReward: "Đổi kiểu chữ !role style" },
  { name: "Champion", minElo: 1650, roleReward: "Đặt tên Role 10 ký tự" },
  { name: "Legend", minElo: 1800, roleReward: "Đặt tên Role 15 ký tự" },
];

export const POSITIONS: PositionSpec[] = [
  {
    code: "GK",
    nameVi: "Thủ môn",
    zoneLabel: "Vòng cấm nhà",
    depthRule: "Sâu nhất đội hoặc đứng vòng cấm nhà >= 45%",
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
    styles: ["Nhạc Trưởng", "Box-to-Box", "Điều Tiết Nhịp"],
    focusStats: ["PAS", "ACT", "IMP"],
    discXPercent: 51,
  },
  {
    code: "CAM",
    nameVi: "Tiền vệ công",
    zoneLabel: "Sau tiền đạo",
    depthRule: "Độ sâu trục tấn công +0.12 đến +0.30",
    styles: ["Số 10 Cổ Điển", "Hộ Công Tấn Công"],
    focusStats: ["PAS", "SHO", "ACT"],
    discXPercent: 64,
  },
  {
    code: "CF",
    nameVi: "Hộ công lùi",
    zoneLabel: "Cận vòng cấm địch",
    depthRule: "Độ sâu trục tấn công +0.30 đến +0.48",
    styles: ["Tiền Đạo Lùi", "Sát Thủ Vòng Cấm"],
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
  { code: "SHO", label: "Dứt điểm", source: "Bàn thắng, sút trúng đích, Penalty" },
  { code: "PAS", label: "Chuyền bóng", source: "Kiến tạo, tiền kiến tạo, chuyền xuyên tuyến" },
  { code: "ACT", label: "Nhiệt huyết", source: "Chạm bóng, quãng đường chạy, độ phủ vùng" },
  { code: "DEF", label: "Phòng ngự", source: "Cản sút, cắt bóng, giải nguy, sạch lưới" },
  { code: "IMP", label: "Ảnh hưởng", source: "Điểm phong độ TB, tỉ lệ thắng, MOTM, Elo" },
  { code: "CLU", label: "Bản lĩnh", source: "Bàn quyết định cuối trận, chuỗi thắng" },
];

export const RATING_STAR_TIERS = [
  { ratingRange: "< 5.5", stars: 0, label: "Dưới trung bình" },
  { ratingRange: "5.5 - 6.4", stars: 2, label: "Tròn vai" },
  { ratingRange: "6.5 - 7.4", stars: 4, label: "Đá tốt" },
  { ratingRange: "7.5 - 8.4", stars: 6, label: "Xuất sắc" },
  { ratingRange: "8.5 - 9.2", stars: 9, label: "Gánh team" },
  { ratingRange: ">= 9.3", stars: 12, label: "Siêu sao trận" },
  { ratingRange: "MOTM", stars: 3, label: "Thưởng thêm danh hiệu MOTM" },
];

export const GOAL_EFFECTS: GoalEffectItem[] = [
  { id: 2, name: "Vũ Điệu Chiến Thắng", price: 25, rarity: "Phổ thông" },
  { id: 3, name: "Sàn Nhảy Disco", price: 25, rarity: "Phổ thông" },
  { id: 6, name: "Mảnh Vỡ Hỗn Độn", price: 30, rarity: "Phổ thông" },
  { id: 7, name: "Pháo Sáng Di Động", price: 35, rarity: "Phổ thông" },
  { id: 0, name: "Hào Quang Super Saiyan", price: 50, rarity: "Hiếm" },
  { id: 1, name: "Động Đất Kinh Hoàng", price: 55, rarity: "Hiếm" },
  { id: 5, name: "Khung Thành Bùng Nổ", price: 60, rarity: "Hiếm" },
  { id: 8, name: "Cơn Mưa Đạn Xuyên Thấu", price: 70, rarity: "Hiếm" },
  { id: 4, name: "Thần La Thiên Chinh", price: 90, rarity: "Sử thi" },
  { id: 11, name: "Phi Lôi Thần Thuật", price: 100, rarity: "Sử thi" },
  { id: 13, name: "Mưa Sao Băng Chói Lòa", price: 110, rarity: "Sử thi" },
  { id: 14, name: "Bão Cuồng Phong Càn Quét", price: 120, rarity: "Sử thi" },
  { id: 9, name: "Siêu Hố Đen Vũ Trụ", price: 150, rarity: "Huyền thoại" },
  { id: 10, name: "Dải Ngân Hà Hoàng Kim", price: 175, rarity: "Huyền thoại" },
  { id: 12, name: "Bom Hạt Nhân (Nuke)", price: 200, rarity: "Huyền thoại" },
];

export const CLAN_DIVISIONS = [
  { name: "Elite League", subtitle: "Siêu Cúp", quota: "Nhóm Clan War dẫn đầu mùa", perk: "Khung huy hiệu đặc biệt & Best 5" },
  { name: "Premier", subtitle: "Ngoại Hạng", quota: "Đủ 5 thành viên & Clan Elo >= 1150", perk: "Mở Rivalry X2 Elo & Banner động" },
  { name: "Challenger", subtitle: "Hạng Nhất", quota: "Đủ 5 thành viên & Clan Elo >= 1000", perk: "Đổi màu HEX, Icon, Tag 1-3 ký tự" },
  { name: "Open", subtitle: "Phong Trào", quota: "Mới thành lập (< 5 thành viên có hạn ân xá)", perk: "Ghép trận tập & tuyển quân" },
];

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
  { slot: "Hiệp chính 5v5", detail: "4 phút hoặc chạm 4 bàn thắng", note: "Tính Elo K = 32 & Điểm phong độ" },
  { slot: "Luân lưu 11m", detail: "Khi hòa sau bù giờ", note: "Vẫn tính Elo nếu bắt đầu từ 5v5" },
  { slot: "Chốt bảng ngày", detail: "23:59 hằng ngày", note: "Tổng kết Top 10 & lưu hồ sơ" },
  { slot: "Tổng kết tháng", detail: "Ngày 01 đầu tháng", note: "Trao cúp Clan, giữ nguyên Elo cá nhân" },
];
