const getEnv = (key, fallback = "") =>
  typeof process !== "undefined" && process.env && typeof process.env[key] === "string"
    ? process.env[key].trim()
    : fallback;
const getEnvList = (key) =>
  getEnv(key)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

const SUPER_ADMIN_AUTHS = getEnvList("SUPER_ADMIN_AUTHS");
const WEB_API_URL = getEnv("WEB_API_URL").replace(/\/+$/, "");
const SYNC_API_KEY = getEnv("SYNC_API_KEY");

function generateRoomPassword(length = 10) {
  const charset = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  let result = "";
  try {
    if (typeof require === "function") {
      const crypto = require("crypto");
      const bytes = crypto.randomBytes(length);
      for (let i = 0; i < length; i++) {
        result += charset[bytes[i] % charset.length];
      }
      return result;
    }
  } catch (e) { }
  for (let i = 0; i < length; i++) {
    result += charset[Math.floor(Math.random() * charset.length)];
  }
  return result;
}

const ROOM_ADMIN_PASSWORD = generateRoomPassword(10);
const loginAttempts = new Map();
console.log("==========================================");
console.log("🔑 MẬT KHẨU ADMIN PHÒNG NÀY (!login): " + ROOM_ADMIN_PASSWORD);
console.log("==========================================");
const MODE = "pick";
const ROOM_NAME = `⚽𝘼𝙪𝙩𝙤 𝙍𝙤𝙤𝙢 (RANK & CLAN) | LỎ NHẤT VN`;
const PUBLIC = true;
const ACTIVITY_TIMEOUT = 10;
const AFK_TIMEOUT = 10 * 60;
const AFK_RETURN_COOLDOWN_MS = 60 * 1000;
const SPEC_COOLDOWN_MS = 60 * 1000;
const FIRST_PICK_TIMEOUT = 15;
const PICK_TIMEOUT = 25;
const PENALTY_TIMEOUT = 10;
const AFTER_GAME_REST = 2.5;
const PREDICTION_PERIOD = 60;
const MAX_PLAYERS = 5;
const TIME_LIMIT = 4;
const SCORE_LIMIT = 4;
const MIN_PLAYERS_FOR_STATS = MAX_PLAYERS - 1;
const MIN_VOTES_FOR_SURRENDER = MAX_PLAYERS - 2;
const MAX_ADDED_TIME = 30;
const NOTIFICATION_INTERVAL = 5 * 60;
const MAX_AFK_PLAYERS = 3;
const MAX_SIZE_ADJUSTMENT_RATIO = 0.3;
const SAVE_RECORDINGS = true;
const MAX_WARNINGS_PER_PLAYER = 6;
const WARNING_RESET_MS = 24 * 60 * 60 * 1000;
const VIOLATION_BAN_PERIOD = 3;
const YELLOW_BAN_PERIOD = 10;
const RED = 0xFA3E3E;
const GREEN = 0x5DB899;
const YELLOW = 0xF1CC81;
const BLUE = 0x047CC4;
const BALL_COLORS = [0xFFFFCC, 0xCCFFFF, 0xE5CCFF, 0xCCFFCC, 0xFFCCFF, 0xE5E7E9];
const TEAM_NAMES = {
  1: "RED",
  2: "BLUE",
};
const ROLE = {
  PLAYER: 0,
  ADMIN: 1,
  SUPER_ADMIN: 2,
};
// ==========================================================
// 🎯 BỘ QUY TẮC CHẤM ĐIỂM PTS / MOTM (Core 8 — thang 3.0–10.0)
// ==========================================================
const PLAYER_SCORING_RULES = {
  goals: 1.15,
  assists: 0.75,
  xg: 0.45,
  passes: 0.025,             // cap 16 -> max +0.40
  progressivePasses: 0.10,   // cap 6  -> max +0.60
  stoppedShots: 0.32,        // cap 6  -> max +1.92
  xgPrevented: 1.35,
  clearances: 0.10,          // cap 5  -> max +0.50
  ownGoals: -1.2,
  errorsLeadingToGoal: -0.8,
  penaltiesScored: 0.35,
  penaltiesMissed: -0.45,
  penaltySaves: 0.9,
};

const STAT_CAPS = {
  passes: 16,
  progressivePasses: 6,
  stoppedShots: 6,
  clearances: 5,
};

const RATING_CONFIG = {
  BASE_RATING: 5.6,
  MIN_RATING: 3.0,
  MAX_RATING: 10.0,
  WIN_BONUS: 0.4,
  LOSS_PENALTY: -0.3,
  CS_ZERO_BONUS: 0.65,
  CS_ONE_BONUS: 0.25,
  MIN_PLAY_SECONDS_MOTM: 60,
  MIN_PLAY_RATIO_MOTM: 0.45,
  BALL_DAMPING: 0.99,
  XG_PLAYER_MAX_SPEED: 2.64,
  MIN_SHOT_SPEED: 1.8,
  MIN_ARRIVAL_SPEED: 0.45,
  ASSIST_WINDOW_SEC: 8.0,
  PASS_MAX_GAP_SEC: 6.0,
  SAVE_MAX_GAP_SEC: 4.5,
  ERROR_TO_GOAL_SEC: 5.5,
};

function getGoalLineX() {
  return (stadium && stadium.goalLine && stadium.goalLine.x) ? stadium.goalLine.x : 0;
}

function getGoalLineY() {
  return (stadium && stadium.goalLine && stadium.goalLine.y) ? stadium.goalLine.y : 0;
}

function isStatsTrackableMatch() {
  return Boolean(
    isPlaying &&
    !isPaused &&
    !isTakingPenalty &&
    stadium &&
    stadium.name &&
    stadium.name !== "training" &&
    getGoalLineX() > 0
  );
}

// Mô hình Expected Goals hbra-xg-1 (MIT, haxball-replay-analyzer/packages/replay-core/src/stats/xg.js)
const XG_REACH_CAP = 150;
const XG_REACH_FLOOR = -60;
const XG_FLIGHT_CAP = 600;
const XG_COEFFICIENTS = [
  -2.41279, -1.09443, -0.476329, 1.90245, 1.10709, -0.62845, -0.513451, 0.274384, 0.347648, 0.78056,
  -1.25539, 1.08517, 0.789638, 0.0769538, 0.253708, -0.221419, -1.02208
];

function xgSlog(v) {
  const c = v < XG_REACH_FLOOR ? XG_REACH_FLOOR : (v > XG_REACH_CAP ? XG_REACH_CAP : v);
  return Math.sign(c) * Math.log1p(Math.abs(c) / 10);
}

function xgFlightTicks(s, v, damping) {
  if (s <= 0) return 0;
  if (!(v > 0)) return XG_FLIGHT_CAP;
  if (!(damping > 0) || damping >= 1) return Math.min(XG_FLIGHT_CAP, s / v);
  const q = 1 - (s * (1 - damping)) / v;
  if (q <= 0) return XG_FLIGHT_CAP;
  return Math.min(XG_FLIGHT_CAP, Math.log(q) / Math.log(damping));
}

function computeShotXg(ballX, ballY, vx, vy, toX, toY, goalHalfY, teamId) {
  if (!(goalHalfY > 0)) return 0;
  const cx = toX;
  const cy = 0;
  const goalWidth = goalHalfY * 2;
  const dist = Math.hypot(cx - ballX, cy - ballY);
  const ax = toX - ballX, ay = -goalHalfY - ballY;
  const bx = toX - ballX, by = goalHalfY - ballY;
  const angle = Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by));
  const speed = Math.hypot(vx, vy);
  const px = toX - ballX, py = toY - ballY;
  const path = Math.hypot(px, py);
  const damping = RATING_CONFIG.BALL_DAMPING;
  const flight = xgFlightTicks(path, speed, damping);
  const rawOffset = Math.hypot(toX - cx, toY - cy) / goalHalfY;
  const offset = rawOffset < 0 ? 0 : (rawOffset > 1 ? 1 : rawOffset);

  let reach = XG_REACH_CAP;
  let end = XG_REACH_CAP;
  let blockers = 0;
  let pathGap = XG_REACH_CAP;
  let endGap = XG_REACH_CAP;
  let pressure = XG_REACH_CAP;
  let goalSide = 0;
  let keeper = Infinity;

  const vmax = RATING_CONFIG.XG_PLAYER_MAX_SPEED;
  const r = ((stadium && stadium.playerRadius) || 15) + ((stadium && stadium.ballRadius) || 5.8);
  const oppTeam = getOppositeTeamId(teamId);
  const players = room.getPlayerList();
  const pathSq = path * path;

  for (let i = 0; i < players.length; i++) {
    const o = players[i];
    if (o.team !== oppTeam || !o.position) continue;
    const ox = o.position.x, oy = o.position.y;
    let u = pathSq > 0 ? ((ox - ballX) * px + (oy - ballY) * py) / pathSq : 0;
    if (u < 0) u = 0; else if (u > 1) u = 1;
    const gap = Math.hypot(ox - (ballX + u * px), oy - (ballY + u * py)) - r;
    const margin = gap - vmax * xgFlightTicks(u * path, speed, damping);
    if (margin < reach) reach = margin;
    if (margin < 0) blockers++;
    if (u > 0 && gap < pathGap) pathGap = gap;
    const eg = Math.hypot(ox - toX, oy - toY) - r;
    if (eg < endGap) endGap = eg;
    const em = eg - vmax * flight;
    if (em < end) end = em;
    const pg = Math.hypot(ox - ballX, oy - ballY) - r;
    if (pg < pressure) pressure = pg;
    const kd = Math.hypot(ox - cx, oy - cy);
    if (kd < dist) goalSide++;
    if (kd < keeper) keeper = kd;
  }

  const cReach = (reach < XG_REACH_FLOOR ? XG_REACH_FLOOR : (reach > XG_REACH_CAP ? XG_REACH_CAP : reach)) / 50;
  const cEnd = (end < XG_REACH_FLOOR ? XG_REACH_FLOOR : (end > XG_REACH_CAP ? XG_REACH_CAP : end)) / 50;
  const c = XG_COEFFICIENTS;
  const z = c[0]
    + c[1] * Math.log(Math.max(dist, 1))
    + c[2] * angle
    + c[3] * Math.log(Math.max(speed, 0.1))
    + c[4] * Math.log1p(flight < 0 ? 0 : (flight > XG_FLIGHT_CAP ? XG_FLIGHT_CAP : flight))
    + c[5] * offset
    + c[6] * Math.max(0, cReach)
    + c[7] * Math.min(0, cReach)
    + c[8] * Math.max(0, cEnd)
    + c[9] * Math.min(0, cEnd)
    + c[10] * Math.min(blockers, 3)
    + c[11] * Math.log(Math.max(goalWidth, 1))
    + c[12] * xgSlog(pathGap)
    + c[13] * xgSlog(endGap)
    + c[14] * xgSlog(pressure)
    + c[15] * Math.min(goalSide, 5)
    + c[16] * Math.log1p(Math.min(keeper, 1000));

  return Math.round((1 / (1 + Math.exp(-z))) * 1000) / 1000;
}

const STAR_CONFIG = {
  WIN_EXCELLENT_RATING: 7.8,      // >= 7.8/10 => +2★ thay vì +1★ (Core 8)
  LOSS_OK_RATING: 6.0,            // Thua >= 6.0/10 => -1★ (< 6.0 => -2★)
  MAX_WIN_STARS: 3,               // Trần tối đa mỗi trận thắng thường
  MAX_CLAN_WAR_STARS: 4,          // Trần tối đa khi thắng Clan War
  STREAK_MILESTONE: 3,            // Chỉ thưởng +1★ ở các mốc chuỗi 3, 6, 9...
  BOUNTY_MIN_STREAK: 4,           // Truy nã kích hoạt từ chuỗi 4 (+1★)
  DAILY_MVP_BONUS: 10,            // Thưởng MVP ngày (23:59)
  DAILY_CAT_REWARDS: [5, 3, 1],   // Top 1 / 2 / 3 mỗi hạng mục ngày
  DAILY_MAX_BONUS: 15,            // Trần tổng thưởng sao tối đa 1 người/ngày
  MONTHLY_MVP_REWARDS: [30, 20, 10], // Thưởng cộng thêm vào Sao Toàn thời gian cho Top 3 MVP tháng
  MONTHLY_MIN_GAMES_FOR_MVP: 5,   // Số trận tối thiểu trong tháng để xét MVP tháng
  // Tùy chọn tự tạo Clan không cần Admin duyệt (mốc 80★ chống lạm phát Clan rác; có thể chỉnh về 50★/100★ tùy ý)
  CLAN_AUTO_CREATE_ENABLED: true,
  CLAN_AUTO_CREATE_MIN_STARS: 80,
};

function computeMatchRating(report, opponentScore, options = {}) {
  const rawDelta = (report && typeof report.getPoints === "function") ? report.getPoints() : 0;
  const playSeconds = (report && report.playSeconds) || 0;
  const matchDuration = options.matchDuration || (typeof game !== "undefined" && game ? game.matchDuration : 0) || playSeconds;
  const activeRatio = matchDuration > 0 ? Math.min(1, Math.max(0.35, playSeconds / matchDuration)) : 1;
  const isWinner = Boolean(options.isWinner);
  const effectiveOppScore = (opponentScore !== undefined && opponentScore !== null) ? opponentScore : 0;

  const defImpact = Math.min(1, (((report && report.stoppedShots) || 0) + ((report && report.clearances) || 0) * 0.4) / 2.5);
  const csBonus = defImpact > 0
    ? +((effectiveOppScore === 0 ? RATING_CONFIG.CS_ZERO_BONUS : (effectiveOppScore === 1 ? RATING_CONFIG.CS_ONE_BONUS : 0)) * defImpact * activeRatio).toFixed(2)
    : 0;
  const bonusLabel = csBonus >= 0.05 ? ` (🛡️+${csBonus.toFixed(1)})` : "";

  const resultBonus = +((isWinner ? RATING_CONFIG.WIN_BONUS : RATING_CONFIG.LOSS_PENALTY) * activeRatio).toFixed(2);
  const unclampedRating = +(RATING_CONFIG.BASE_RATING + rawDelta + csBonus + resultBonus).toFixed(2);
  const rating = +Math.max(RATING_CONFIG.MIN_RATING, Math.min(RATING_CONFIG.MAX_RATING, unclampedRating)).toFixed(2);

  return { rating, rawPoints: rawDelta, unclampedRating, roleBonus: csBonus, winBonus: resultBonus, bonusLabel };
}
const EFFECT_NAMES = [
  "Hào Quang Super Saiyan",      // 0 (Đã nâng cấp bốc lửa)
  "Động Đất Kinh Hoàng",         // 1 (Đã nâng cấp rung nảy sân)
  "Vũ Điệu Chiến Thắng",         // 2 (Đã nâng cấp xếp vòng tròn)
  "Sàn Nhảy Disco",              // 3 (Đổi từ Bóng 7 sắc)
  "Thần La Thiên Chinh",         // 4 (Sóng xung kích Shinra Tensei)
  "Khung Thành Bùng Nổ",         // 5 (Đổi từ Gôn nổ tùm lum)
  "Mảnh Vỡ Hỗn Độn",             // 6 (Đổi từ Vỡ bóng tùm lum)
  "Pháo Sáng Di Động",           // 7 (Nghe chuyên nghiệp hơn)
  "Cơn Mưa Đạn Xuyên Thấu",      // 8
  "Siêu Hố Đen Vũ Trụ",          // 9 (Nâng cấp Accretion Disk)
  "Dải Ngân Hà Hoàng Kim",       // 10 (Nâng cấp 3 lớp quỹ đạo vệ tinh)
  "Phi Lôi Thần Thuật",          // 11 (Tên này cực ngầu rồi, giữ nguyên)
  "Bom Hạt Nhân (Nuke)",         // 12 (Đổi từ Bom hẹn giờ)
  "Mưa Sao Băng Chói Lòa",       // 13 (Thêm tính từ cho ngầu)
  "Bão Cuồng Phong Càn Quét",    // 14 (Đổi từ Lốc xoáy)
  "Rainbow Kit (Cầu Vồng)",      // 15
  "Người Khổng Lồ Đồng Loạt",    // 16
  "Avatar Vui Nhộn",             // 17
  "Sàn Trượt Băng Nghệ Thuật",   // 18
  "Trái Tim Lãng Mạn",           // 19
  "Khắc Chữ EZ Siêu Ngầu",       // 20
  "Pháo Hoa Đồng Đội",           // 21
  "Siêu Tân Tinh (Supernova)",   // 22
  "Long Thần Giáng Thế",         // 23
  "Mưa Bong Bóng Bay",           // 24
  "Cơn Mưa Tiền Vàng",           // 25
  "Sóng Âm Lan Tỏa",             // 26
  "Lá Rơi Mùa Thu",              // 27
  "Khiên Bảo Vệ",                // 28
  "Ngôi Sao Ma Thuật"            // 29
];
const STARTER_EFFECTS = [
  { id: "starter_1", minPoints: 5,  name: "Tia Sáng Tân Thủ" },
  { id: "starter_2", minPoints: 15, name: "Pháo Giấy Nhẹ" },
  { id: "starter_3", minPoints: 25, name: "Nhảy Mừng Mini" },
  { id: "starter_4", minPoints: 35, name: "Vòng Sáng Đội Bóng" }
];
const EFFECT_TIERS = [
  { name: "Phổ Thông",   icon: "🥈", minPoints: 50,  ids: [11, 16, 17, 18, 24, 25, 27] },
  { name: "Cao Thủ",     icon: "🥇", minPoints: 100, ids: [0, 1, 2, 7, 21, 26] },
  { name: "Siêu Sao",    icon: "💎", minPoints: 200, ids: [3, 4, 6, 8, 19, 20, 28] },
  { name: "Sử Thi",      icon: "🌟", minPoints: 350, ids: [5, 9, 10, 12, 13, 14] },
  { name: "Huyền Thoại", icon: "👑", minPoints: 500, ids: [15, 22, 23, 29] }
];

function getEffectTierById(effectId) {
  for (let i = 0; i < EFFECT_TIERS.length; i++) {
    if (EFFECT_TIERS[i].ids.includes(effectId)) return EFFECT_TIERS[i];
  }
  return EFFECT_TIERS[0];
}

function isSuperAdminPlayer(player, auth) {
  if (player && typeof getRole === "function" && getRole(player) === ROLE.SUPER_ADMIN) return true;
  if (auth && typeof SUPER_ADMIN_AUTHS !== "undefined" && SUPER_ADMIN_AUTHS.includes(auth)) return true;
  return false;
}

function getUnlockedEffectIds(points, isSuperAdmin = false) {
  let unlocked = [];
  for (let i = 0; i < EFFECT_TIERS.length; i++) {
    if (isSuperAdmin || points >= EFFECT_TIERS[i].minPoints) {
      unlocked.push(...EFFECT_TIERS[i].ids);
    }
  }
  return unlocked;
}
// ===== HỆ THỐNG ANTI-TOXIC =====
const BAD_WORDS = ["chịch", "buòi", "buồi", "buoi", "đit", "fucking", "cunt", "dcmm", "đcmm", "me may", "con mẹ mày", "con me may", "loz", "lòn", "lon", "lồn", "cặc", "fuck", "bitch", "shit", "concac", "nigga", "địt", "con cac", "dit", "đmm", "ad ngu", "duma", "đụ", "backy", "namky", "bắc kỳ", "nam kỳ", "namki", "backi", "bac ky", "nam ky", "nam kì", "bắc kì"];
const MAX_BAD_WORDS = 4;
let badWordCounts = {};

const SINGLE_BAD_WORDS = new Set(BAD_WORDS.filter(w => !w.includes(" ")));
const PHRASE_BAD_WORD_REGEXES = BAD_WORDS
  .filter(w => w.includes(" "))
  .map(phrase => {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:^|\\s)${escaped}(?=\\s|$)`);
  });

function containsBadWords(message) {
  if (!message) return false;
  const msg = message.toLowerCase();
  const words = msg.split(/[\s,.\?!;:'"()\[\]{}<>\/\\|_-]+/).filter(Boolean);
  for (const word of words) {
    if (SINGLE_BAD_WORDS.has(word)) return true;
    const collapsed = word.replace(/(.)\1+/g, "$1");
    if (SINGLE_BAD_WORDS.has(collapsed)) return true;
  }
  if (PHRASE_BAD_WORD_REGEXES.length > 0) {
    const cleanSpaced = msg.replace(/[,.\?!;:'"()\[\]{}<>\/\\|_-]+/g, " ").replace(/\s+/g, " ").trim();
    const collapsedSpaced = cleanSpaced.replace(/(.)\1+/g, "$1");
    for (const regex of PHRASE_BAD_WORD_REGEXES) {
      if (regex.test(cleanSpaced) || regex.test(collapsedSpaced)) return true;
    }
  }
  return false;
}
const TEAM_COLORS = [
  // [angle, avatarBgColor, [stripeColors]] — avatar phải tương phản với stripe chính
  // Đỏ thuần vs Xanh Navy (avatar vàng nổi bật trên cả 2)
  [[60, 0xFFFF00, [0xFF3030, 0xFF6060]], [60, 0xFFFF00, [0x003EA6, 0x0060D0]]],
  // Đỏ rực vs Xanh Cyan (avatar trắng vs avatar đen, sọc tương phản rõ)
  [[60, 0xFF0000, [0xFFFFFF, 0xFFE000]], [60, 0x000000, [0x00E5FF, 0x00BFFF]]],
  // Đỏ Cam vs Xanh Lam (avatar đen vs avatar trắng)
  [[45, 0x000000, [0xFF4500, 0xFFAA00, 0xFF4500]], [45, 0xFFFFFF, [0x0044CC, 0x00AAFF, 0x0044CC]]],
  // Cam rực vs Xanh Navy (avatar đen vs avatar trắng)
  [[0, 0x000000, [0xFF6600, 0xFFCC00]], [0, 0xFFFFFF, [0x000066, 0x0000CC]]],
  // Đỏ Mận sọc vs Cyan Sọc (avatar trắng cho cả 2, sọc đối lập)
  [[0, 0xFFFFFF, [0xCC0000, 0x880000, 0xCC0000]], [0, 0x000000, [0x00CCCC, 0x008888, 0x00CCCC]]],
  // Hồng Đỏ vs Xanh Dương Đậm (avatar trắng vs avatar đen)
  [[90, 0xFFFFFF, [0xFF0055, 0xFF5580, 0xFF0055]], [90, 0xFFFFFF, [0x0011CC, 0x4455FF, 0x0011CC]]],
  // Đen Đỏ vs Trắng Xanh (avatar đỏ vs avatar xanh - tương phản tuyệt đối)
  [[45, 0xFFFFFF, [0x000000, 0xFF0000, 0x000000]], [45, 0x000000, [0xFFFFFF, 0x00AAFF, 0xFFFFFF]]],
  // Trắng sọc Đỏ vs Đen sọc Xanh (avatar đỏ vs avatar xanh)
  [[45, 0x000000, [0xFFFFFF, 0xDD0000, 0xFFFFFF]], [45, 0xFFFFFF, [0x000000, 0x0066FF, 0x000000]]],
  // Vàng Đỏ vs Đen Cyan (avatar đen vs avatar vàng)
  [[-45, 0x000000, [0xFF2200, 0xFFDD00, 0xFF2200]], [-45, 0xFFDD00, [0x004466, 0x00BBEE, 0x004466]]],
  // Hồng Tươi vs Tím Xanh (avatar trắng vs avatar đen)
  [[232, 0xFFFFFF, [0xFF0077, 0xFF44AA, 0xFF0077]], [129, 0x000000, [0x5522CC, 0x8866FF, 0x5522CC]]],
  // Xanh Băng vs Tím Đậm (avatar đen vs avatar trắng — tương phản cao trên nền cỏ)
  [[45, 0x000000, [0x00E5FF, 0x0099CC]], [45, 0xFFFFFF, [0x8800CC, 0x5500AA]]],
  // Vàng Đen vs Xanh Trắng (avatar đen vs avatar trắng)
  [[90, 0x000000, [0xFFDD00, 0xFF8800, 0xFFDD00]], [90, 0xFFFFFF, [0x002299, 0x0055CC, 0x002299]]],
  // Xám Đen vs Trắng Vàng (avatar đỏ vs avatar xanh - highlight màu đối lập)
  [[135, 0xFF2200, [0x222222, 0x000000, 0x222222]], [135, 0x0044FF, [0xEEEEEE, 0xFFFFFF, 0xEEEEEE]]],
  // Cam Đỏ vs Xanh Navy (avatar đen vs avatar vàng)
  [[60, 0x000000, [0xFF6600, 0xFF2200, 0xFF6600]], [60, 0xFFDD00, [0x000044, 0x0000AA, 0x000044]]],
  // Xanh Cyan vs Đỏ (avatar đen vs avatar trắng — nổi bật trên nền cỏ)
  [[90, 0x000000, [0x00E5FF, 0x0088FF]], [90, 0xFFFFFF, [0xFF2200, 0xAA0000]]],
  // Hồng Tím vs Xanh Dương Biển (avatar trắng vs avatar trắng)
  [[45, 0xFFFFFF, [0xFF00CC, 0x9900CC]], [45, 0xFFFFFF, [0x0077B6, 0x003D66]]],
  // Cyan Điện vs Đỏ Lửa (avatar đen vs avatar trắng, tương phản mạnh)
  [[0, 0x000000, [0x00F5FF, 0x0088CC]], [0, 0xFFFFFF, [0xFF2200, 0x880000]]],
  // Vàng Cyan vs Đỏ Tím (avatar đen vs avatar đen, sọc 2 màu đối nghịch)
  [[60, 0x000000, [0xFFDD00, 0x00FFFF]], [60, 0x000000, [0xFF0033, 0x6600CC]]],
  // Hồng Pastel vs Xanh Pastel (avatar tím vs avatar cam - tương phản ngầm)
  [[120, 0xAA0055, [0xFFCCDD, 0xFFAABB]], [120, 0xFFFFFF, [0x004499, 0x002266]]],
  // Hoàng Hôn Đỏ vs Đêm Tối (avatar trắng vs avatar trắng, sọc đối lập)
  [[135, 0xFFFFFF, [0xFF4400, 0xCC0033, 0xFF4400]], [135, 0xFFFFFF, [0x001166, 0x003399, 0x001166]]],
  // Vàng Hoàng Gia vs Tím Ngọc (avatar đen vs avatar vàng)
  [[45, 0x000000, [0xFFCC00, 0xFFFF66, 0xFFCC00]], [45, 0xFFFF00, [0x5500AA, 0x8800DD, 0x5500AA]]],
  // Hồng Neon vs Cyan Đậm (avatar trắng vs avatar đen)
  [[90, 0xFFFFFF, [0xFF0077, 0xFF6600]], [90, 0x000000, [0x00CCEE, 0x001188]]],
  // Đỏ Sẫm Cam vs Xanh Hoàng Gia (avatar trắng vs avatar vàng)
  [[60, 0xFFFFFF, [0xFF0000, 0xAA0000, 0xFF5500]], [60, 0xFFD700, [0x1A237E, 0x283593, 0x3949AB]]],
  // Navy vs Vàng (avatar trắng vs avatar đen — cổ điển tương phản)
  [[0, 0xFFFFFF, [0x000055, 0x0000AA, 0x000055]], [0, 0x000000, [0xFFCC00, 0xFFFF44, 0xFFCC00]]],
  // Tím Đêm vs Xanh Cyan (avatar vàng vs avatar đen)
  [[135, 0xFFCC00, [0x220044, 0x110022]], [135, 0x000000, [0x00E5FF, 0x0099FF]]],
  // Xanh Bầu Trời vs Vàng Kim (avatar đen vs avatar đen)
  [[90, 0x000000, [0x88BBDD, 0xFFFFFF, 0x88BBDD]], [90, 0x000000, [0xFFDD00, 0xCC9900, 0xFFDD00]]],
  // Đỏ Thẫm vs Xanh Thép (avatar trắng vs avatar trắng)
  [[-45, 0xFFFFFF, [0xCC2200, 0x990000]], [-45, 0xFFFFFF, [0x223355, 0x445577]]],
  // Cam Lửa vs Xanh Lam (avatar đen vs avatar trắng)
  [[45, 0x000000, [0xFF5500, 0xFFAA00, 0xFF5500]], [45, 0xFFFFFF, [0x0033AA, 0x0066DD, 0x0033AA]]],
  // Trắng Đỏ vs Xanh Vàng (Real Madrid vs Barcelona)
  [[0, 0x111111, [0xFFFFFF, 0xEEEEEE]], [0, 0xFFDD00, [0x003366, 0x990033, 0x003366]]],
  // Đỏ Đậm vs Xanh Nhạt (Man Utd vs Man City)
  [[0, 0xFFFFFF, [0xBB0011, 0x880011]], [0, 0x001F3F, [0x55AADD, 0x7FCCEE]]],
  // Đen Đỏ vs Đen Xanh (AC Milan vs Inter)
  [[0, 0xFFFFFF, [0xDD0011, 0x000000, 0xDD0011]], [0, 0xFFEE00, [0x0022BB, 0x000000, 0x0022BB]]],
  // Đỏ vs Vàng Đen (Bayern vs Dortmund)
  [[0, 0xFFFFFF, [0xCC0022, 0x880011]], [0, 0xE53935, [0xFFDD00, 0x000000, 0xFFDD00]]],
  // Đỏ vs Xanh (Arsenal vs Chelsea)
  [[0, 0xFFFFFF, [0xEE0000, 0xCC0000]], [0, 0xFFFFFF, [0x0033AA, 0x0033AA]]],
  // Trắng Đen vs Xanh (Juventus vs Napoli)
  [[0, 0xE53935, [0xFFFFFF, 0x000000, 0xFFFFFF]], [0, 0x001F3F, [0x0099CC, 0x0099CC]]],
  // Đỏ Trắng vs Xanh Trắng (Croatia vs England)
  [[0, 0xFFDD00, [0xAA0000, 0xFF2200, 0xAA0000]], [0, 0xFFD700, [0x000066, 0xFFFFFF, 0x000066]]],
  // Đen Tím vs Tím Hồng (Cyberpunk)
  [[135, 0xFFFFFF, [0x000000, 0x111111, 0x000000]], [135, 0xFFFFFF, [0x9900CC, 0x5500AA, 0xFF0099]]],
  // Đỏ Vàng vs Xanh (Việt Nam vs Thái Lan)
  [[0, 0xFFFF00, [0xDD0000, 0xBB0000]], [0, 0xFFFFFF, [0x0000EE, 0x000099]]],
  // Hồng Nhạt vs Xanh Da Trời (bé gái vs bé trai)
  [[45, 0x990055, [0xFF99BB, 0xFFBBCC, 0xFFCCDD]], [45, 0xFFFFFF, [0x004499, 0x002266, 0x004499]]],
  // Cam Lửa vs Xanh Ngọc Điện (đối lập mạnh trên cỏ)
  [[90, 0xFFFFFF, [0xFF4400, 0x882200]], [90, 0x000000, [0x00FFD5, 0x0088AA]]],
  // Đen Vàng vs Đen Vàng Xanh (Golden Night)
  [[0, 0xBB8800, [0x000000, 0x111111, 0x000000]], [0, 0x000000, [0xBBAA00, 0xFFDD00, 0xBBAA00]]],
  // Cam Hà Lan vs Xanh Croatia (quốc kỳ)
  [[0, 0xFFFFFF, [0xFF5500, 0xFF5500]], [90, 0x0000BB, [0xFFFFFF, 0xFF2200, 0xFFFFFF]]],
  // Vàng Lá vs Đen Xanh (Brazil vs Argentina)
  [[0, 0x006622, [0xFFCC00, 0xFFCC00]], [0, 0x000000, [0x5588BB, 0x5588BB]]],
  // Vàng Colombia vs Đỏ Chile
  [[0, 0x003399, [0xFFCC00, 0xFFCC00]], [0, 0xFFFFFF, [0xCC0011, 0x002288, 0xCC0011]]],
  // Xanh Nhật vs Đỏ Hàn
  [[0, 0xFFFFFF, [0x000066, 0x0000AA]], [0, 0xFFFFFF, [0xCC0011, 0xCC0011]]],
  // Xanh Ả Rập vs Vàng Úc
  [[0, 0xFFFFFF, [0x004D26, 0x004D26]], [0, 0x004D26, [0xFFCC00, 0xFFCC00]]],
  // Tím Lavender vs Xanh Navy (avatar đen vs avatar tím)
  [[60, 0x000033, [0x9988EE, 0xBBAEFF]], [60, 0x5500AA, [0xFFFFFF, 0xFFFFFF]]],
  // Cyan vs Vàng (biển vs cát)
  [[0, 0xFFFFFF, [0x00AAAA, 0x0088BB]], [0, 0x000000, [0xFFDD00, 0xFFBB00]]],
  // Cam Chanh vs Xanh Ngọc Biển (avatar đen vs avatar trắng)
  [[45, 0x000000, [0xFFAA00, 0xFFEE44]], [45, 0xFFFFFF, [0x00B4D8, 0x0077B6]]],
  // Hồng Dạ Quang vs Xanh Đậm (avatar trắng vs avatar trắng)
  [[45, 0xFFFFFF, [0xFF0077, 0xDD0022]], [45, 0x000000, [0x00FFFF, 0x0088FF]]],
  // Hoàng Hôn vs Đêm Sâu (avatar trắng vs avatar trắng)
  [[135, 0xFFFFFF, [0xFF0000, 0x880000, 0xCC2266]], [135, 0xFFFFFF, [0x000044, 0x000088, 0x000044]]],
  // --- THÊM CÁC CÂU LẠC BỘ CHÂU ÂU ---
  [[0, 0x111111, [0xCB3524, 0xFFFFFF, 0xCB3524]], [0, 0x000000, [0xFFFFFF, 0xFFFFFF]]],
  [[0, 0xFFFFFF, [0x004170, 0xE30613, 0x004170]], [45, 0x000000, [0xFFFFFF, 0xED1C24]]],
  [[0, 0xE53935, [0xFFFFFF, 0x000000, 0xFFFFFF]], [0, 0x000000, [0x87CEEB, 0x87CEEB]]],
  [[0, 0xFFD700, [0x8E1F2F, 0x8E1F2F]], [0, 0x001F3F, [0x12A0D7, 0x12A0D7]]],
  [[0, 0xFFFFFF, [0xA32638, 0xF2A900]], [0, 0xFFFFFF, [0xFEDD00, 0x002395, 0xFEDD00]]],
  [[0, 0x001F3F, [0x6CABDD, 0x6CABDD]], [0, 0xE53935, [0x000000, 0xFFFFFF, 0x000000]]],
  [[0, 0x000000, [0xFDE100, 0xFDE100]], [0, 0x000000, [0xDD013F, 0xFFFFFF, 0xDD013F]]],
];
let colorHistory = []; // Lưu trữ chỉ số (index) của các màu đã dùng gần đây
const HISTORY_LIMIT = 20; // Số trận tối đa không được lặp lại màu (bạn có thể tăng lên 5 nếu TEAM_COLORS nhiều)
// Tạo một danh sách các trận đấu đặc biệt.
// Để so sánh mảng trong Javascript khá phức tạp, ta dùng thủ thuật chuyển mảng thành chuỗi JSON để so sánh cho nhanh.
const SPECIAL_MATCHES = {
  // 🏆 CÂU LẠC BỘ CHÂU ÂU - khớp với TEAM_COLORS index 50-56

  [JSON.stringify([[0, 0x111111, [0xCB3524, 0xFFFFFF, 0xCB3524]], [0, 0x000000, [0xFFFFFF, 0xFFFFFF]]])]: {
    name: "⚔️ LA LIGA: ATLETICO MADRID vs VALENCIA", color: 0xCB3524, icon: "🛡️"
  },
  [JSON.stringify([[0, 0xFFFFFF, [0x004170, 0xE30613, 0x004170]], [45, 0x000000, [0xFFFFFF, 0xED1C24]]])]: {
    name: "🗼 LIGUE 1: PSG vs AS MONACO", color: 0x004170, icon: "🗼"
  },
  [JSON.stringify([[0, 0xE53935, [0xFFFFFF, 0x000000, 0xFFFFFF]], [0, 0x000000, [0x87CEEB, 0x87CEEB]]])]: {
    name: "🦓 SERIE A: JUVENTUS vs LAZIO", color: 0xFFFFFF, icon: "🦓"
  },
  [JSON.stringify([[0, 0xFFD700, [0x8E1F2F, 0x8E1F2F]], [0, 0x001F3F, [0x12A0D7, 0x12A0D7]]])]: {
    name: "☀️ DERBY DEL SOLE: AS ROMA vs NAPOLI", color: 0x8E1F2F, icon: "☀️"
  },
  [JSON.stringify([[0, 0xFFFFFF, [0xA32638, 0xF2A900]], [0, 0xFFFFFF, [0xFEDD00, 0x002395, 0xFEDD00]]])]: {
    name: "🔥 KITALARARASI DERBI: GALATASARAY vs FENERBAHCE", color: 0xA32638, icon: "🔥"
  },
  [JSON.stringify([[0, 0x001F3F, [0x6CABDD, 0x6CABDD]], [0, 0xE53935, [0x000000, 0xFFFFFF, 0x000000]]])]: {
    name: "🦅 NGOẠI HẠNG ANH: MAN CITY vs NEWCASTLE", color: 0x6CABDD, icon: "🦅"
  },
  [JSON.stringify([[0, 0x000000, [0xFDE100, 0xFDE100]], [0, 0x000000, [0xDD013F, 0xFFFFFF, 0xDD013F]]])]: {
    name: "🐝 BUNDESLIGA: DORTMUND vs RB LEIPZIG", color: 0xFDE100, icon: "🐝"
  },

  // 🌍 ĐỘI TUYỂN - khớp với TEAM_COLORS index 39-46
  [JSON.stringify([[0, 0xFFDD00, [0xAA0000, 0xFF2200, 0xAA0000]], [0, 0xFFD700, [0x000066, 0xFFFFFF, 0x000066]]])]: {
    name: "⚔️ EURO ĐẠI CHIẾN: CROATIA vs ANH", color: 0xCC0000, icon: "⚔️"
  },
  // Index 39: Cam Hà Lan vs Croatia
  [JSON.stringify([[0, 0xFFFFFF, [0xFF5500, 0xFF5500]], [90, 0x0000BB, [0xFFFFFF, 0xFF2200, 0xFFFFFF]]])]: {
    name: "🌪️ ĐẠI CHIẾN CHÂU ÂU: HÀ LAN vs CROATIA", color: 0xFF5500, icon: "🌪️"
  },
  [JSON.stringify([[0, 0x006622, [0xFFCC00, 0xFFCC00]], [0, 0x000000, [0x5588BB, 0x5588BB]]])]: {
    name: "🌞 SIÊU KINH ĐIỂN NAM MỸ: BRAZIL vs ARGENTINA", color: 0xFFCC00, icon: "🌞"
  },
  [JSON.stringify([[0, 0x003399, [0xFFCC00, 0xFFCC00]], [0, 0xFFFFFF, [0xCC0011, 0x002288, 0xCC0011]]])]: {
    name: "☕ RỰC LỬA NAM MỸ: COLOMBIA vs CHILE", color: 0xFFCC00, icon: "☕"
  },
  // Index 42: Nhật Bản vs Hàn Quốc
  [JSON.stringify([[0, 0xFFFFFF, [0x000066, 0x0000AA]], [0, 0xFFFFFF, [0xCC0011, 0xCC0011]]])]: {
    name: "⛩️ DERBY ĐÔNG Á: NHẬT BẢN vs HÀN QUỐC", color: 0x0000AA, icon: "⛩️"
  },
  // Index 43: Ả Rập Xê Út vs Australia
  [JSON.stringify([[0, 0xFFFFFF, [0x004D26, 0x004D26]], [0, 0x004D26, [0xFFCC00, 0xFFCC00]]])]: {
    name: "🐪 CHÂU Á TRANH BÁ: Ả RẬP XÊ ÚT vs AUSTRALIA", color: 0x004D26, icon: "🐪"
  },

  // 🚀 SỰ KIỆN ĐẶC BIỆT - khớp với TEAM_COLORS index 35-38
  // Index 35: Cyberpunk (Đen Tím vs Tím Hồng)
  [JSON.stringify([[135, 0xFFFFFF, [0x000000, 0x111111, 0x000000]], [135, 0xFFFFFF, [0x9900CC, 0x5500AA, 0xFF0099]]])]: {
    name: "🤖 CHẾ ĐỘ CYBERPUNK 2077 KÍCH HOẠT", color: 0x9900CC, icon: "🤖"
  },
  // Index 36: Việt Nam vs Thái Lan
  [JSON.stringify([[0, 0xFFFF00, [0xDD0000, 0xBB0000]], [0, 0xFFFFFF, [0x0000EE, 0x000099]]])]: {
    name: "⭐ DERBY ĐÔNG NAM Á: VIỆT NAM vs THÁI LAN", color: 0xFFFF00, icon: "⭐"
  },
  // Index 38: Cam Lửa vs Xanh Ngọc Điện (Rồng Lửa vs Rồng Độc)
  [JSON.stringify([[90, 0xFFFFFF, [0xFF4400, 0x882200]], [90, 0x000000, [0x00FFD5, 0x0088AA]]])]: {
    name: "🐉 TRẬN CHIẾN QUÁI THÚ: RỒNG LỬA vs RỒNG ĐỘC", color: 0xFF4400, icon: "🐉"
  },
  // Index 33: Đỏ Trắng vs Xanh Trắng (Juventus vs Napoli kiểu mới)
  [JSON.stringify([[0, 0xE53935, [0xFFFFFF, 0x000000, 0xFFFFFF]], [0, 0x001F3F, [0x0099CC, 0x0099CC]]])]: {
    name: "🍕 ĐẠI CHIẾN NƯỚC Ý: JUVENTUS vs NAPOLI", color: 0x0099CC, icon: "🍕"
  },
  // Index 30: Đen Đỏ vs Đen Xanh (AC Milan vs Inter)
  [JSON.stringify([[0, 0xFFFFFF, [0xDD0011, 0x000000, 0xDD0011]], [0, 0xFFEE00, [0x0022BB, 0x000000, 0x0022BB]]])]: {
    name: "🏟️ DERBY DELLA MADONNINA: AC MILAN vs INTER MILAN", color: 0xDD0011, icon: "🏟️"
  },
  // Index 31: Đỏ vs Vàng Đen (Bayern vs Dortmund)
  [JSON.stringify([[0, 0xFFFFFF, [0xCC0022, 0x880011]], [0, 0xE53935, [0xFFDD00, 0x000000, 0xFFDD00]]])]: {
    name: "⚡ DER KLASSIKER: BAYERN MUNICH vs DORTMUND", color: 0xFFDD00, icon: "⚡"
  },
  // Index 32: Đỏ vs Xanh (Arsenal vs Chelsea)
  [JSON.stringify([[0, 0xFFFFFF, [0xEE0000, 0xCC0000]], [0, 0xFFFFFF, [0x0033AA, 0x0033AA]]])]: {
    name: "🛡️ ĐẠI CHIẾN LONDON: ARSENAL vs CHELSEA", color: 0xEE0000, icon: "🛡️"
  },
  [JSON.stringify([[0, 0xFFFFFF, [0xBB0011, 0x880011]], [0, 0x001F3F, [0x55AADD, 0x7FCCEE]]])]: {
    name: "⚔️ DERBY MANCHESTER: MAN UTD vs MAN CITY", color: 0xBB0011, icon: "⚔️"
  },
  [JSON.stringify([[0, 0x111111, [0xFFFFFF, 0xEEEEEE]], [0, 0xFFDD00, [0x003366, 0x990033, 0x003366]]])]: {
    name: "🔥 EL CLÁSICO: REAL MADRID vs BARCELONA", color: 0xFFDD00, icon: "🔥"
  },
  // Index 39 Golden Night (Đen Vàng)
  [JSON.stringify([[0, 0xBB8800, [0x000000, 0x111111, 0x000000]], [0, 0x000000, [0xBBAA00, 0xFFDD00, 0xBBAA00]]])]: {
    name: "👑 SỰ KIỆN VIP: ĐÊM HOÀNG KIM (GOLDEN NIGHT)", color: 0xFFDD00, icon: "👑"
  },
};
const NORMAL_MATCHES = {
  // 1. Đỏ thuần vs Xanh Navy
  [JSON.stringify([[60, 0xFFFF00, [0xFF3030, 0xFF6060]], [60, 0xFFFF00, [0x003EA6, 0x0060D0]]])]: {
    name: "🔴 Đỏ Rực vs 🔵 Xanh Navy", icon: "⚔️"
  },
  // 2. Đỏ rực vs Cyan (avatar đỏ vs avatar đen)
  [JSON.stringify([[60, 0xFF0000, [0xFFFFFF, 0xFFE000]], [60, 0x000000, [0x00E5FF, 0x00BFFF]]])]: {
    name: "🔥 Đỏ Lửa vs 💎 Xanh Băng", icon: "☄️"
  },
  // 3. Đỏ Cam vs Xanh Lam
  [JSON.stringify([[45, 0x000000, [0xFF4500, 0xFFAA00, 0xFF4500]], [45, 0xFFFFFF, [0x0044CC, 0x00AAFF, 0x0044CC]]])]: {
    name: "🌅 Solar Flare vs ⚡ Electric Blue", icon: "🌋"
  },
  // 4. Cam rực vs Xanh Navy
  [JSON.stringify([[0, 0x000000, [0xFF6600, 0xFFCC00]], [0, 0xFFFFFF, [0x000066, 0x0000CC]]])]: {
    name: "🟠 Cam Rực vs 🌊 Navy Đêm", icon: "🔆"
  },
  // 5. Đỏ Mận sọc vs Cyan Sọc
  [JSON.stringify([[0, 0xFFFFFF, [0xCC0000, 0x880000, 0xCC0000]], [0, 0x000000, [0x00CCCC, 0x008888, 0x00CCCC]]])]: {
    name: "🌋 Magma Đỏ vs 🌊 Aqua Sọc", icon: "🌋"
  },
  // 6. Hồng Đỏ vs Xanh Dương Đậm
  [JSON.stringify([[90, 0xFFFFFF, [0xFF0055, 0xFF5580, 0xFF0055]], [90, 0xFFFFFF, [0x0011CC, 0x4455FF, 0x0011CC]]])]: {
    name: "💗 Hồng Dạ Quang vs 🌑 Xanh Đêm", icon: "💫"
  },
  // 7. Đen Đỏ vs Trắng Xanh
  [JSON.stringify([[45, 0xFFFFFF, [0x000000, 0xFF0000, 0x000000]], [45, 0x000000, [0xFFFFFF, 0x00AAFF, 0xFFFFFF]]])]: {
    name: "⚫ Đen Đỏ vs ⚪ Trắng Xanh", icon: "🦓"
  },
  // 8. Trắng sọc Đỏ vs Đen sọc Xanh
  [JSON.stringify([[45, 0x000000, [0xFFFFFF, 0xDD0000, 0xFFFFFF]], [45, 0xFFFFFF, [0x000000, 0x0066FF, 0x000000]]])]: {
    name: "🔴 Đỏ Cổ Điển vs 🔵 Xanh Cổ Điển", icon: "🛡️"
  },
  // 9. Vàng Đỏ vs Đen Cyan
  [JSON.stringify([[-45, 0x000000, [0xFF2200, 0xFFDD00, 0xFF2200]], [-45, 0xFFDD00, [0x004466, 0x00BBEE, 0x004466]]])]: {
    name: "🟡 Vàng Nóng vs 💎 Xanh Kim Cương", icon: "🔆"
  },
  // 10. Hồng Tươi vs Tím Xanh
  [JSON.stringify([[232, 0xFFFFFF, [0xFF0077, 0xFF44AA, 0xFF0077]], [129, 0x000000, [0x5522CC, 0x8866FF, 0x5522CC]]])]: {
    name: "💖 Hồng Neon vs 🌌 Tím Galaxy", icon: "✨"
  },
  // 11. Xanh Băng vs Tím Đậm
  [JSON.stringify([[45, 0x000000, [0x00E5FF, 0x0099CC]], [45, 0xFFFFFF, [0x8800CC, 0x5500AA]]])]: {
    name: "❄️ Xanh Băng vs 🍇 Tím Đậm", icon: "⚡"
  },
  // 12. Vàng Đen vs Xanh Trắng
  [JSON.stringify([[90, 0x000000, [0xFFDD00, 0xFF8800, 0xFFDD00]], [90, 0xFFFFFF, [0x002299, 0x0055CC, 0x002299]]])]: {
    name: "🟡 Vàng Đen vs 🔵 Neon Blue", icon: "⚡"
  },
  // 13. Xám Đen vs Trắng Vàng
  [JSON.stringify([[135, 0xFF2200, [0x222222, 0x000000, 0x222222]], [135, 0x0044FF, [0xEEEEEE, 0xFFFFFF, 0xEEEEEE]]])]: {
    name: "🌑 Bóng Đêm vs ⚪ Ánh Trăng", icon: "🌘"
  },
  // 14. Cam Đỏ vs Xanh Navy
  [JSON.stringify([[60, 0x000000, [0xFF6600, 0xFF2200, 0xFF6600]], [60, 0xFFDD00, [0x000044, 0x0000AA, 0x000044]]])]: {
    name: "🟠 Lửa Cam vs ⚓ Navy Đêm", icon: "🔥"
  },
  // 15. Xanh Cyan vs Đỏ Lửa
  [JSON.stringify([[90, 0x000000, [0x00E5FF, 0x0088FF]], [90, 0xFFFFFF, [0xFF2200, 0xAA0000]]])]: {
    name: "💎 Cyan Điện vs 🔥 Rồng Lửa", icon: "🐉"
  },
  // 16. Hồng Tím vs Xanh Biển
  [JSON.stringify([[45, 0xFFFFFF, [0xFF00CC, 0x9900CC]], [45, 0xFFFFFF, [0x0077B6, 0x003D66]]])]: {
    name: "🔮 Tím Ma Thuật vs 🌊 Biển Sâu", icon: "🪄"
  },
  // 17. Cyan Điện vs Đỏ Lửa
  [JSON.stringify([[0, 0x000000, [0x00F5FF, 0x0088CC]], [0, 0xFFFFFF, [0xFF2200, 0x880000]]])]: {
    name: "💻 Cyber Cyan vs 🔥 Firewall", icon: "💻"
  },
  // 18. Vàng Hoàng Gia vs Tím Ngọc
  [JSON.stringify([[45, 0x000000, [0xFFCC00, 0xFFFF66, 0xFFCC00]], [45, 0xFFFF00, [0x5500AA, 0x8800DD, 0x5500AA]]])]: {
    name: "👑 Vàng Hoàng Gia vs 🟣 Tím Hoàng Gia", icon: "⚜️"
  },
  // 19. Đỏ Sẫm Cam vs Xanh Hoàng Gia
  [JSON.stringify([[60, 0xFFFFFF, [0xFF0000, 0xAA0000, 0xFF5500]], [60, 0xFFD700, [0x1A237E, 0x283593, 0x3949AB]]])]: {
    name: "🩸 Máu Đỏ vs 🔵 Hoàng Gia", icon: "🏹"
  },
  // 20. Tím Đêm vs Xanh Cyan
  [JSON.stringify([[135, 0xFFCC00, [0x220044, 0x110022]], [135, 0x000000, [0x00E5FF, 0x0099FF]]])]: {
    name: "🟣 Đêm Tím vs 💎 Cyber Cyan", icon: "🎮"
  },
  // 21. Đỏ Thẫm vs Xanh Thép
  [JSON.stringify([[-45, 0xFFFFFF, [0xCC2200, 0x990000]], [-45, 0xFFFFFF, [0x223355, 0x445577]]])]: {
    name: "🔴 Đỏ Thẫm vs 🌑 Thép Xanh", icon: "⚔️"
  },
  // 22. Cam Lửa vs Xanh Lam
  [JSON.stringify([[45, 0x000000, [0xFF5500, 0xFFAA00, 0xFF5500]], [45, 0xFFFFFF, [0x0033AA, 0x0066DD, 0x0033AA]]])]: {
    name: "🔥 Hỏa Diệm vs ❄️ Băng Sương", icon: "☄️"
  },
  // 23. Navy vs Vàng
  [JSON.stringify([[0, 0xFFFFFF, [0x000055, 0x0000AA, 0x000055]], [0, 0x000000, [0xFFCC00, 0xFFFF44, 0xFFCC00]]])]: {
    name: "⚓ Navy vs 🌟 Vàng Rực", icon: "⭐"
  },
  // 24. Cyan vs Vàng
  [JSON.stringify([[0, 0xFFFFFF, [0x00AAAA, 0x0088BB]], [0, 0x000000, [0xFFDD00, 0xFFBB00]]])]: {
    name: "🌊 Biển Ban Mai vs 🏜️ Cát Vàng", icon: "🌊"
  },
  // 25. Cam Chanh vs Xanh Ngọc Biển
  [JSON.stringify([[45, 0x000000, [0xFFAA00, 0xFFEE44]], [45, 0xFFFFFF, [0x00B4D8, 0x0077B6]]])]: {
    name: "🍊 Cam Chanh vs 🌊 Xanh Ngọc Biển", icon: "🌊"
  },
  // 26. Hồng Dạ Quang vs Xanh Đậm
  [JSON.stringify([[45, 0xFFFFFF, [0xFF0077, 0xDD0022]], [45, 0x000000, [0x00FFFF, 0x0088FF]]])]: {
    name: "💖 Hồng Dạ Quang vs 🔵 Thiên Thanh", icon: "💫"
  },
  // 27. Hoàng Hôn vs Đêm Sâu
  [JSON.stringify([[135, 0xFFFFFF, [0xFF0000, 0x880000, 0xCC2266]], [135, 0xFFFFFF, [0x000044, 0x000088, 0x000044]]])]: {
    name: "🌇 Chiều Tà vs 🌃 Màn Đêm", icon: "🌆"
  },
  // 28. Xanh Bầu Trời vs Vàng Kim
  [JSON.stringify([[90, 0x000000, [0x88BBDD, 0xFFFFFF, 0x88BBDD]], [90, 0x000000, [0xFFDD00, 0xCC9900, 0xFFDD00]]])]: {
    name: "🌀 Bầu Trời vs 🌟 Hoàng Kim", icon: "🌤️"
  },
  // 29. Hồng Neon vs Cyan Đậm
  [JSON.stringify([[90, 0xFFFFFF, [0xFF0077, 0xFF6600]], [90, 0x000000, [0x00CCEE, 0x001188]]])]: {
    name: "💗 Hồng Cyberpunk vs 🌊 Xanh Neon", icon: "🌴"
  },
  // 30. Hoàng Hôn Đỏ vs Đêm Tối
  [JSON.stringify([[135, 0xFFFFFF, [0xFF4400, 0xCC0033, 0xFF4400]], [135, 0xFFFFFF, [0x001166, 0x003399, 0x001166]]])]: {
    name: "🌇 Hoàng Hôn vs 🌙 Biển Đêm", icon: "🌆"
  },
  // 31. Vàng Cyan vs Đỏ Tím
  [JSON.stringify([[60, 0x000000, [0xFFDD00, 0x00FFFF]], [60, 0x000000, [0xFF0033, 0x6600CC]]])]: {
    name: "💛 Vàng Cyan vs 💜 Đỏ Tím", icon: "💫"
  },
  // 32. Hồng Pastel vs Xanh Pastel
  [JSON.stringify([[120, 0xAA0055, [0xFFCCDD, 0xFFAABB]], [120, 0xFFFFFF, [0x004499, 0x002266]]])]: {
    name: "🌸 Hồng Pastel vs 🌊 Xanh Pastel", icon: "💮"
  },
  // 33. Hồng Nhạt vs Xanh Da Trời
  [JSON.stringify([[45, 0x990055, [0xFF99BB, 0xFFBBCC, 0xFFCCDD]], [45, 0xFFFFFF, [0x004499, 0x002266, 0x004499]]])]: {
    name: "🎀 Bé Gái vs 🍼 Bé Trai", icon: "🧸"
  },
  // 34. Tím Lavender vs Xanh Navy
  [JSON.stringify([[60, 0x000033, [0x9988EE, 0xBBAEFF]], [60, 0x5500AA, [0xFFFFFF, 0xFFFFFF]]])]: {
    name: "🪻 Tím Lavender vs ⚓ Xanh Navy", icon: "🪻"
  }
};

const GOALKEEPER_COLORS = {
  red: [0, 0xFFFFFF, [0x363636, 0x262626, 0x363636]],
  blue: [0, 0xFFFFFF, [0x13A720, 0x2FD835, 0x13A720]],
};
const GOAL_COMMENTARIES = {
  "-3": [
    "Bàn thắng rút ngắn cách biệt. Tuy nhiên khoảng cách vẫn còn rất lớn.",
    "Một bàn gỡ danh dự, thế trận vẫn đang hoàn toàn nghiêng về đối thủ.",
  ],
  "-2": [
    "Cách biệt được rút ngắn xuống còn 2 bàn. Áp lực bắt đầu xuất hiện.",
    "Bàn thắng quan trọng để nuôi lại hy vọng bám đuổi tỉ số.",
    "Lưới đã rung. Đội bị dẫn trước đang cố gắng giành lại thế trận.",
  ],
  "-1": [
    "Chỉ còn cách biệt đúng 1 bàn. Trận đấu đang trở nên căng thẳng.",
    "Bàn rút ngắn tỉ số cực kỳ sát nút. Mọi thứ đều có thể xảy ra.",
    "Khoảng cách giờ chỉ là 1 bàn. Sai lầm lúc này sẽ phải trả giá đắt.",
  ],
  "0": [
    "Tỉ số đã được cân bằng. Trận đấu chính thức quay lại vạch xuất phát.",
    "Bàn thắng gỡ hòa chuẩn xác. Không bên nào nắm lợi thế lúc này.",
    "Thế quân bình được thiết lập. Một đòn giáng mạnh vào sự chủ quan của hàng thủ.",
    "Lưới rung và tỉ số là hòa. Hai đội sẽ phải làm lại từ đầu.",
  ],
  "1": [
    "Vươn lên dẫn trước. Thế bế tắc đã được phá vỡ.",
    "Một bàn lợi thế. Cục diện trận đấu bắt đầu thay đổi.",
    "Bàn thắng bản lề giúp đội bóng nắm quyền chủ động trên sân.",
  ],
  "2": [
    "Nhân đôi cách biệt. Một khoảng cách an toàn đang được thiết lập.",
    "Hai bàn dẫn trước. Đối phương bắt đầu bộc lộ sự lúng túng.",
    "Lợi thế được gia tăng. Hệ thống phòng ngự của đối thủ đang gặp rắc rối.",
  ],
  "3": [
    "Cách biệt 3 bàn. Trận đấu dường như đã được an bài.",
    "Sự áp đảo hoàn toàn được thể hiện rõ ràng trên bảng tỉ số.",
    "Ba bàn không gỡ. Một kịch bản rất khó để lật ngược thế cờ.",
  ],
  "4": [
    "4 bàn cách biệt. Hệ thống của đối thủ đã hoàn toàn vỡ trận.",
    "Không còn cơ hội phản kháng. Khoảng cách là quá lớn để san lấp.",
    "Một màn trình diễn áp đảo. Thế trận hoàn toàn thuộc về một bên.",
  ],
  "5": [
    "5 bàn cách biệt. Một trận đấu chênh lệch đẳng cấp rõ rệt.",
    "Hủy diệt hoàn toàn đối thủ. Không còn bất kỳ sự kháng cự nào.",
    "Kết liễu trận đấu bằng một tỉ số không tưởng.",
  ],
};

const WINNING_GOAL_COMMENTARIES = [
  "Trận đấu kết thúc. Bàn thắng ấn định tỉ số cuối cùng.",
  "Dấu chấm hết cho mọi nỗ lực bám đuổi của đối thủ.",
  "Chiến thắng đã được khẳng định một cách tuyệt đối.",
  "Bàn thắng chốt hạ. Không còn cơ hội nào để lật ngược thế cờ.",
  "Mọi thứ đã ngã ngũ. Một kết quả hoàn toàn xứng đáng.",
];

const SCORER_COMMENTARIES = {
  "1": "Bàn thắng mở tài khoản trong trận đấu này của",
  "2": "Cú đúp gọn gàng và chính xác được lập bởi",
  "3": "Hattrick xuất sắc! Màn trình diễn đẳng cấp đến từ",
  "4": "Cú Poker không khoan nhượng. Tiền đạo xuất sắc nhất lúc này là",
  "5": "Bàn thắng thứ 5 cá nhân. Hiệu suất ghi bàn hủy diệt của",
};

const PENALTY_GOAL_COMMENTARIES = [
  "Cú sút penalty thành công. Chính xác và lạnh lùng.",
  "Không có sai lầm nào trên chấm 11m. Bàn thắng được ghi.",
  "Thủ môn đã bị đánh lừa hoàn toàn. Một pha dứt điểm cơ bản.",
  "Áp lực được giải tỏa bằng cú sút penalty chuẩn mực.",
];

const PENALTY_MISS_COMMENTARIES = [
  "Cú sút hỏng ăn đáng tiếc trên chấm phạt đền.",
  "Không vào. Áp lực tâm lý đã khiến cú sút đi không như ý muốn.",
  "Cơ hội bị bỏ lỡ một cách khó hiểu từ khoảng cách 11m.",
  "Sút hỏng. Đối thủ đã phán đoán thành công ý đồ dứt điểm.",
];

const DISCORD_LOG_WEBHOOK = getEnv("DISCORD_LOG_WEBHOOK");
const DISCORD_WEBHOOK = getEnv("DISCORD_WEBHOOK");
const DISCORD_STATS_WEBHOOK = getEnv("DISCORD_STATS_WEBHOOK");
// ⚠️ WEBHOOK TỔNG KẾT THÁNG: Điền URL webhook riêng để nhận báo cáo & file tổng kết cuối tháng
const DISCORD_MONTHLY_WEBHOOK = getEnv("DISCORD_MONTHLY_WEBHOOK");
// ⚠️ WEBHOOK BÁO CÁO LỖI: Dùng cùng DISCORD_WEBHOOK hoặc thay bằng webhook riêng nếu muốn kênh riêng
const DISCORD_REPORT_WEBHOOK = getEnv("DISCORD_REPORT_WEBHOOK");
const STADIUM_TRAINING = '{"name": "Practice","width": 250,"height": 250,"cameraWidth": 0,"cameraHeight": 0,"maxViewWidth": 0,"cameraFollow": "ball","spawnDistance": 170,"redSpawnPoints": [],"blueSpawnPoints": [],"kickOffReset": "partial","bg": {"color": "718C5A","type": "grass","height": 150,"width": 150,"cornerRadius": 0,"kickOffRadius": 0},"traits": {"ballArea": {"vis": false,"bCoef": 1,"cMask": ["ball"]},"goalPost": {"radius": 8,"invMass": 0,"bCoef": 0.5},"goalNet": {"vis": true,"bCoef": 0.1,"cMask": ["ball"]},"kickOffBarrier": {"vis": false,"bCoef": 0.1,"cGroup": ["redKO","blueKO"],"cMask": ["red","blue"]},"line": {"vis": true,"bCoef": 0,"cMask": [""]}},"vertexes": [],"segments": [],"goals": [],"discs": [],"planes": [{"normal": [0,-1],"dist": -200},{"normal": [0,1],"dist": -200},{"normal": [-1,0],"dist": -200},{"normal": [1,0],"dist": -200},{"normal": [0,-1],"dist": -150,"trait": "ballArea"},{"normal": [0,1],"dist": -150,"trait": "ballArea"},{"normal": [-1,0],"dist": -150,"bCoef": 1,"cMask": ["ball"],"trait": "ballArea"},{"normal": [1,0],"dist": -150,"bCoef": 1,"cMask": ["ball"],"trait": "ballArea"}],"joints": [],"playerPhysics": {"radius": 15.5,"bCoef": 0.35,"invMass": 0.5,"damping": 0.96,"cGroup": ["red","blue"],"acceleration": 0.118,"gravity": [0,0],"kickingAcceleration": 0.083,"kickingDamping": 0.96,"kickStrength": 4.7,"kickback": 0},"ballPhysics": {"radius": 6,"bCoef": 0.468,"cMask": ["all"],"damping": 0.99,"invMass": 1.4,"gravity": [0,0],"color": "BDFF80","cGroup": ["ball"],"canBeStored": true},"canBeStored": true}';
const STADIUM_1v1 = '{"name":"VHC - Solo","width":480,"height":230,"bg":{"type":"grass","width":400,"height":200,"kickOffRadius":80,"color":"718B5B","cornerRadius":0},"vertexes":[{"x":-401.4,"y":-200,"cMask":[],"cGroup":[],"color":"FFFFFF"},{"x":401.4,"y":-200,"cMask":[],"cGroup":[],"color":"FFFFFF"},{"x":401.4,"y":200,"cMask":[],"cGroup":[],"color":"FFFFFF"},{"x":-401.4,"y":200,"cMask":[],"cGroup":[],"color":"FFFFFF"},{"x":0,"y":200,"cMask":[],"cGroup":[],"color":"FFFFFF"},{"x":0,"y":-200,"cMask":[],"cGroup":[],"color":"FFFFFF"},{"x":0,"y":-80,"cMask":["red","blue"],"cGroup":["redKO","blueKO"],"color":"FFFFFF"},{"x":0,"y":80,"cMask":["red","blue"],"cGroup":["redKO","blueKO"],"color":"FFFFFF"},{"x":-400,"y":70,"cMask":[],"cGroup":[],"color":"FF9494"},{"x":-400,"y":-70,"cMask":[],"cGroup":[],"color":"FF9494"},{"x":400,"y":-70,"cMask":[],"cGroup":[],"color":"a3baff"},{"x":400,"y":70,"cMask":[],"cGroup":[],"color":"a3baff"},{"x":0,"y":230,"cMask":[],"cGroup":[]},{"x":0,"y":-230,"cMask":[],"cGroup":[]},{"x":436.4,"y":-70,"cMask":[],"cGroup":[],"color":"ffffff"},{"x":436.4,"y":70,"cMask":[],"cGroup":[],"color":"ffffff"},{"x":-436.4,"y":-70,"cMask":[],"cGroup":[],"color":"FFFFFF"},{"x":-436.4,"y":70,"cMask":[],"cGroup":[],"color":"FFFFFF"},{"x":0,"y":-1.5,"cMask":[],"cGroup":[]},{"x":0,"y":1.5,"cMask":[],"cGroup":[]},{"x":400,"y":-135,"cMask":[],"cGroup":[],"color":"ffffff"},{"x":400,"y":135,"cMask":[],"cGroup":[],"color":"ffffff"},{"x":-400,"y":-135,"cMask":[],"cGroup":[],"color":"ffffff"},{"x":-400,"y":135,"cMask":[],"cGroup":[],"color":"ffffff"},{"x":-400,"y":-201.4,"cMask":[],"cGroup":[],"color":"FFFFFF"},{"x":400,"y":-201.4,"cMask":[],"cGroup":[],"color":"FFFFFF"},{"x":400,"y":201.4,"cMask":[],"cGroup":[],"color":"FFFFFF"},{"x":-400,"y":201.4,"cMask":[],"cGroup":[],"color":"FFFFFF"},{"x":435,"y":-71.4,"cMask":[],"cGroup":[],"color":"ffffff"},{"x":435,"y":71.4,"cMask":[],"cGroup":[],"color":"ffffff"},{"x":-435,"y":-71.4,"cMask":[],"cGroup":[],"color":"FFFFFF"},{"x":-435,"y":71.4,"cMask":[],"cGroup":[],"color":"FFFFFF"},{"x":-51.373999999999995,"y":-24.297,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":-37.498999999999995,"y":-24.297,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":-34.04599999999999,"y":11.077999999999971,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":-30.96799999999999,"y":-24.297,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":-17.09299999999999,"y":-24.297,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":-23.78800000000001,"y":26.297,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":-43.772999999999996,"y":26.297,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":-14.873999999999995,"y":-24.297,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":-1.7179999999999893,"y":-24.297,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":-1.7179999999999893,"y":-6.202999999999999,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":2.218999999999994,"y":-6.202999999999999,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":2.218999999999994,"y":-24.297,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":15.376000000000005,"y":-24.297,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":15.376000000000005,"y":26.297,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":2.218999999999994,"y":26.297,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":2.218999999999994,"y":5.0470000000000255,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":-1.7179999999999893,"y":5.0470000000000255,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":-1.7179999999999893,"y":26.297,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":-14.873999999999995,"y":26.297,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":35.623999999999995,"y":-25.359,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":45.218,"y":-23.112,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":50.187,"y":-17.51,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":51.373999999999995,"y":-7.071999999999999,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":51.373999999999995,"y":-2.2660000000000204,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":38.218,"y":-2.2660000000000204,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":37.79600000000001,"y":-15.846,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":35.93700000000001,"y":-16.797,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":33.873999999999995,"y":-15.640999999999998,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":33.873999999999995,"y":17.672,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":35.84299999999999,"y":18.797,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":37.765,"y":17.669,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":38.218,"y":6.0160000000000196,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":51.373999999999995,"y":6.0160000000000196,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":50.265,"y":19.128,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":45.358999999999995,"y":24.887,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":35.998999999999995,"y":27.359,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":26.46799999999999,"y":25.266,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":21.498999999999995,"y":19.469,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":20.656000000000006,"y":-14.655999999999999,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":22.889999999999986,"y":-19.922,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"},{"x":28.045999999999992,"y":-23.906,"cMask":[],"cGroup":[],"bCoef":0,"color":"ffffff"}],"segments":[{"v0":5,"v1":6,"color":"FFFFFF","bCoef":0,"cMask":[],"cGroup":[]},{"v0":4,"v1":7,"color":"FFFFFF","bCoef":0,"cMask":[],"cGroup":[]},{"v0":6,"v1":13,"vis":false,"bCoef":0.1,"cMask":["red","blue"],"cGroup":["redKO","blueKO"]},{"v0":7,"v1":12,"vis":false,"bCoef":0.1,"cMask":["red","blue"],"cGroup":["redKO","blueKO"]},{"v0":6,"v1":7,"curve":180,"color":"FFFFFF","bCoef":0.1,"cMask":["red","blue"],"cGroup":["redKO"],"curveF":6.123233995736766e-17},{"v0":7,"v1":6,"curve":180,"color":"FFFFFF","bCoef":0.1,"cMask":["red","blue"],"cGroup":["blueKO"],"curveF":6.123233995736766e-17},{"v0":18,"v1":19,"curve":180,"color":"626262","bCoef":0,"cMask":[],"curveF":6.123233995736766e-17},{"v0":19,"v1":18,"curve":180,"color":"626262","bCoef":0,"cMask":[],"curveF":6.123233995736766e-17},{"v0":21,"v1":20,"curve":150,"color":"ffffff","bCoef":0,"cMask":[],"curveF":0.2679491924311227},{"v0":22,"v1":23,"curve":150,"color":"ffffff","bCoef":0,"cMask":[],"curveF":0.2679491924311227},{"v0":10,"v1":14,"color":"ffffff","bCoef":0.1,"cMask":["ball"],"bias":-10},{"v0":28,"v1":29,"color":"ffffff","bCoef":0.1,"cMask":["ball"],"bias":-10},{"v0":15,"v1":11,"color":"ffffff","bCoef":0.1,"cMask":["ball"],"bias":-10},{"v0":8,"v1":17,"color":"FFFFFF","bCoef":0.1,"cMask":["ball"],"bias":-10},{"v0":31,"v1":30,"color":"FFFFFF","bCoef":0.1,"cMask":["ball"],"bias":-10},{"v0":16,"v1":9,"color":"FFFFFF","bCoef":0.1,"cMask":["ball"],"bias":-10},{"v0":9,"v1":8,"color":"FF9494","bCoef":0,"cMask":[]},{"v0":10,"v1":11,"color":"a3baff","bCoef":0,"cMask":[]},{"v0":0,"v1":1,"color":"FFFFFF","cMask":["ball"],"bias":-10},{"v0":25,"v1":10,"color":"FFFFFF","cMask":["ball"],"bias":-10},{"v0":11,"v1":26,"color":"FFFFFF","cMask":["ball"],"bias":-10},{"v0":2,"v1":3,"color":"FFFFFF","cMask":["ball"],"bias":-10},{"v0":27,"v1":8,"color":"FFFFFF","cMask":["ball"],"bias":-10},{"v0":9,"v1":24,"color":"FFFFFF","cMask":["ball"],"bias":-10},{"v0":32,"v1":33,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":33,"v1":34,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":34,"v1":35,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":35,"v1":36,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":36,"v1":37,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":37,"v1":38,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":38,"v1":32,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":39,"v1":40,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":40,"v1":41,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":41,"v1":42,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":42,"v1":43,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":43,"v1":44,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":44,"v1":45,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":45,"v1":46,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":46,"v1":47,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":47,"v1":48,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":48,"v1":49,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":49,"v1":50,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":50,"v1":39,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":51,"v1":52,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":52,"v1":53,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":53,"v1":54,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":54,"v1":55,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":55,"v1":56,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":56,"v1":57,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":57,"v1":58,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":58,"v1":59,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":59,"v1":60,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":60,"v1":61,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":61,"v1":62,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":62,"v1":63,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":63,"v1":64,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":64,"v1":65,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":65,"v1":66,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":66,"v1":67,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":67,"v1":68,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":68,"v1":69,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":69,"v1":70,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":70,"v1":71,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":71,"v1":72,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]},{"v0":72,"v1":51,"color":"ffffff","bCoef":0,"cGroup":[],"cMask":[]}],"planes":[{"normal":[0,1],"dist":-230,"bCoef":0},{"normal":[0,-1],"dist":-230,"bCoef":0},{"normal":[1,0],"dist":-480,"bCoef":0},{"normal":[-1,0],"dist":-480,"bCoef":0}],"goals":[{"p0":[-407.9,70],"p1":[-407.9,-70],"team":"red"},{"p0":[407.9,70],"p1":[407.9,-70],"team":"blue"}],"discs":[{"radius":5.4,"invMass":0,"pos":[-400,-70],"color":"FFFFFF"},{"radius":5.4,"invMass":0,"pos":[-400,70],"color":"FFFFFF"},{"radius":5.4,"invMass":0,"pos":[400,-70],"color":"ffffff"},{"radius":5.4,"invMass":0,"pos":[400,70],"color":"ffffff"},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false},{"radius":6,"invMass":0,"pos":[10000,10000],"color":"FF0000","bCoef":0,"cMask":[],"cGroup":[],"vis":false}],"playerPhysics":{"bCoef":0,"acceleration":0.11,"kickingAcceleration":0.083,"kickStrength":4.4},"ballPhysics":{"radius":5.8,"invMass":1.55,"pos":[0,0],"color":"BDFF80","bCoef":0.412,"cGroup":["ball","kick","score"]},"traits":{},"joints":[],"redSpawnPoints":[],"blueSpawnPoints":[],"canBeStored":false}';
const STADIUM_3v3 = '{"name": "lỏ | 3v3","width": 800,"height": 350,"spawnDistance": 350,"bg": {"type": "hockey","width": 700,"height": 320,"kickOffRadius": 100,"cornerRadius": 0,"color": "6D925C"},"vertexes": [{"x": 701,"y": 320,"trait": "ballArea"},{"x": 698,"y": -317,"trait": "ballArea"},{"x": 0,"y": 100,"bCoef": 0.15,"trait": "kickOffBarrier","color": "F8F8F8","vis": true,"curve": 180},{"x": 0,"y": -100,"bCoef": 0.15,"trait": "kickOffBarrier","color": "F8F8F8","vis": true,"curve": 180},{"x": 0,"y": -349,"trait": "kickOffBarrier"},{"x": -701,"y": -80,"cMask": ["ball"],"cGroup": ["red","blue"],"trait": "goalNet","curve": 0,"color": "FFFFFF","pos": [-700,-80],"p0": [-707.25,0]},{"x": -740,"y": -80,"cMask": ["ball"],"cGroup": ["red","blue"],"trait": "goalNet","curve": 0,"color": "FFFFFF","pos": [-700,-80],"p0": [-707.25,0]},{"x": -740,"y": 80,"cMask": ["ball"],"cGroup": ["red","blue"],"trait": "goalNet","curve": 0,"color": "FFFFFF","pos": [-700,80],"p0": [-707.25,0]},{"x": -701,"y": 80,"cMask": ["ball"],"cGroup": ["red","blue"],"trait": "goalNet","curve": 0,"color": "FFFFFF","pos": [-700,80],"p0": [-707.25,0]},{"x": 699,"y": -80,"cMask": ["ball"],"cGroup": ["red","blue"],"trait": "goalNet","curve": 0,"color": "FFFFFF","pos": [700,-80]},{"x": 740,"y": -80,"cMask": ["ball"],"cGroup": ["red","blue"],"trait": "goalNet","curve": 0,"color": "FFFFFF","pos": [700,-80]},{"x": 740,"y": 80,"cMask": ["ball"],"cGroup": ["red","blue"],"trait": "goalNet","curve": 0,"color": "FFFFFF","pos": [700,80]},{"x": 699,"y": 80,"cMask": ["ball"],"cGroup": ["red","blue"],"trait": "goalNet","curve": 0,"color": "FFFFFF","pos": [700,80]},{"x": -700,"y": 80,"bCoef": 1.15,"cMask": ["ball"],"trait": "ballArea","color": "F8F8F8","pos": [-700,80],"p0": [-707.25,0]},{"x": -700,"y": 321,"bCoef": 1.15,"cMask": ["ball"],"trait": "ballArea","color": "F8F8F8"},{"x": -700,"y": -80,"bCoef": 1.15,"cMask": ["ball"],"trait": "ballArea","color": "F8F8F8","pos": [-700,-80],"p0": [-707.25,0]},{"x": -700,"y": -319,"bCoef": 1.15,"cMask": ["ball"],"trait": "ballArea","color": "F8F8F8"},{"x": -700,"y": 320,"bCoef": 1,"cMask": ["ball"],"trait": "ballArea","color": "FFFFFF"},{"x": 701,"y": 320,"bCoef": 1,"cMask": ["ball"],"trait": "ballArea","color": "FFFFFF"},{"x": 700,"y": 80,"bCoef": 1.15,"cMask": ["ball"],"trait": "ballArea","pos": [700,80]},{"x": 700,"y": 320,"bCoef": 1.15,"cMask": ["ball"],"trait": "ballArea"},{"x": 700,"y": -317,"bCoef": 1.15,"cMask": ["ball"],"trait": "ballArea","color": "F8F8F8"},{"x": 700,"y": -80,"bCoef": 1.15,"cMask": ["ball"],"trait": "ballArea","color": "F8F8F8","pos": [700,-80]},{"x": 698,"y": -317,"bCoef": 0,"cMask": ["ball"],"trait": "ballArea"},{"x": 698,"y": -317,"bCoef": 0,"cMask": ["ball"],"trait": "ballArea"},{"x": -701,"y": -320,"bCoef": 1,"cMask": ["ball"],"trait": "ballArea","curve": 0,"color": "FFFFFF"},{"x": 698,"y": -320,"bCoef": 1,"cMask": ["ball"],"trait": "ballArea","curve": 0,"color": "FFFFFF"},{"x": 0,"y": -319,"bCoef": 0.1,"cMask": ["red","blue"],"cGroup": ["redKO","blueKO"],"trait": "kickOffBarrier","color": "FFFFFF"},{"x": 0,"y": -100,"bCoef": 0.1,"cMask": ["red","blue"],"cGroup": ["redKO","blueKO"],"trait": "kickOffBarrier","color": "FFFFFF"},{"x": 0,"y": 100,"bCoef": 0.1,"cMask": ["red","blue"],"cGroup": ["redKO","blueKO"],"trait": "kickOffBarrier","color": "FFFFFF"},{"x": 0,"y": 320,"bCoef": 0.1,"cMask": ["red","blue"],"cGroup": ["redKO","blueKO"],"trait": "kickOffBarrier","color": "FFFFFF"},{"x": 0,"y": -100,"bCoef": 0.1,"cMask": ["red","blue"],"trait": "kickOffBarrier","vis": true,"color": "F8F8F8"},{"x": 0,"y": -100,"trait": "kickOffBarrier","color": "F8F8F8","vis": true,"curve": -180},{"x": 0,"y": -100,"trait": "kickOffBarrier","color": "F8F8F8","vis": true,"curve": 0},{"x": -706.3571428571429,"y": 77.95238095238096,"bCoef": 1,"cMask": ["ball"],"trait": "ballArea","curve": 0,"vis": false,"pos": [-700,80],"p0": [-707.25,0]},{"x": -706.3571428571429,"y": 318.95238095238096,"bCoef": 1,"cMask": ["ball"],"trait": "ballArea","curve": 0,"vis": false},{"x": -706.3571428571429,"y": -320,"bCoef": 1,"cMask": ["ball"],"trait": "ballArea","vis": false,"curve": 0},{"x": -706.3571428571429,"y": -81,"bCoef": 1,"cMask": ["ball"],"trait": "ballArea","vis": false,"curve": 0,"pos": [-700,-80],"p0": [-707.25,0]},{"x": 708.2619047619047,"y": -319.0476190476191,"bCoef": 1,"cMask": ["ball"],"trait": "ballArea","vis": false,"curve": 0},{"x": 708.2619047619047,"y": -82.0476190476191,"bCoef": 1,"cMask": ["ball"],"trait": "ballArea","vis": false,"curve": 0,"pos": [700,-80]},{"x": 707.2619047619047,"y": 81.04761904761904,"bCoef": 1,"cMask": ["ball"],"trait": "ballArea","curve": 0,"vis": false,"pos": [700,80]},{"x": 707.2619047619047,"y": 321.04761904761904,"bCoef": 1,"cMask": ["ball"],"trait": "ballArea","curve": 0,"vis": false},{"x": 0,"y": -100,"bCoef": 0.1,"trait": "line"},{"x": -700,"y": -80,"bCoef": 0.1,"trait": "line","p0": [-707.25,0],"color": "ff9494"},{"x": -700,"y": 80,"bCoef": 0.1,"trait": "line","p0": [-707.25,0],"color": "ff9494"},{"x": 700,"y": -80,"bCoef": 0.1,"trait": "line","color": "a3baff"},{"x": 700,"y": 80,"bCoef": 0.1,"trait": "line","color": "a3baff"},{"x": -700,"y": 270,"bCoef": 0.1,"trait": "line","color": "FFFFFF","curve": 0},{"x": -470,"y": 270,"bCoef": 0.1,"trait": "line","color": "FFFFFF","curve": 0},{"x": -700,"y": 307,"bCoef": 0.1,"trait": "line","curve": -90,"color": "FFFFFF"},{"x": -686,"y": 320,"bCoef": 0.1,"trait": "line","curve": -90,"color": "FFFFFF"},{"x": -700,"y": -270,"bCoef": 0.1,"trait": "line","color": "FFFFFF","curve": 0},{"x": -470,"y": -270,"bCoef": 0.1,"trait": "line","color": "FFFFFF","curve": 0},{"x": -700,"y": -305,"bCoef": 0.1,"trait": "line","curve": 90,"color": "FFFFFF"},{"x": -687,"y": -320,"bCoef": 0.1,"trait": "line","curve": 90,"color": "FFFFFF"},{"x": 700,"y": -303,"bCoef": 0.1,"trait": "line","curve": -90,"color": "FFFFFF"},{"x": 684,"y": -320,"bCoef": 0.1,"trait": "line","curve": -90,"color": "FFFFFF"},{"x": 700,"y": 306,"bCoef": 0.1,"trait": "line","curve": 90,"color": "FFFFFF"},{"x": 687,"y": 320,"bCoef": 0.1,"trait": "line","curve": 90,"color": "FFFFFF"},{"x": 700,"y": 270,"bCoef": 0.1,"trait": "line","color": "FFFFFF","curve": 0},{"x": 470,"y": 270,"bCoef": 0.1,"trait": "line","color": "FFFFFF","curve": 0},{"x": 700,"y": -270,"bCoef": 0.1,"trait": "line","color": "FFFFFF","curve": 0},{"x": 470,"y": -270,"bCoef": 0.1,"trait": "line","color": "FFFFFF","curve": 0},{"x": 470,"y": 270,"bCoef": 0.1,"trait": "line","color": "FFFFFF","curve": 0},{"x": 470,"y": -270,"bCoef": 0.1,"trait": "line","color": "FFFFFF","curve": 0},{"x": -514,"y": 0.5555555555555562,"bCoef": 0.1,"trait": "line","curve": 180,"color": "FFFFFF"},{"x": -514,"y": -1.4444444444444438,"bCoef": 0.1,"trait": "line","curve": 180,"color": "FFFFFF"},{"x": -514,"y": 2.5555555555555562,"bCoef": 0.1,"trait": "line","curve": 180,"color": "FFFFFF"},{"x": -514,"y": -3.4444444444444438,"bCoef": 0.1,"trait": "line","curve": 180,"color": "FFFFFF"},{"x": -514,"y": -2.4444444444444438,"bCoef": 0.1,"trait": "line","curve": 180,"color": "FFFFFF"},{"x": -514,"y": 1.5555555555555562,"bCoef": 0.1,"trait": "line","curve": 180,"color": "FFFFFF"},{"x": -514,"y": -3.9444444444444438,"bCoef": 0.1,"trait": "line","curve": 180,"color": "FFFFFF"},{"x": -514,"y": 3.0555555555555562,"bCoef": 0.1,"trait": "line","curve": 180,"color": "FFFFFF"},{"x": 514,"y": -0.11111111111110983,"bCoef": 0.1,"trait": "line","curve": 180,"color": "FFFFFF"},{"x": 514,"y": -2.11111111111111,"bCoef": 0.1,"trait": "line","curve": 180,"color": "FFFFFF"},{"x": 514,"y": 1.8888888888888902,"bCoef": 0.1,"trait": "line","curve": 180,"color": "FFFFFF"},{"x": 514,"y": -4.11111111111111,"bCoef": 0.1,"trait": "line","curve": 180,"color": "FFFFFF"},{"x": 514,"y": -3.11111111111111,"bCoef": 0.1,"trait": "line","curve": 180,"color": "FFFFFF"},{"x": 514,"y": 0.8888888888888902,"bCoef": 0.1,"trait": "line","curve": 180,"color": "FFFFFF"},{"x": 514,"y": -4.61111111111111,"bCoef": 0.1,"trait": "line","curve": 180,"color": "FFFFFF"},{"x": 514,"y": 2.38888888888889,"bCoef": 0.1,"trait": "line","curve": 180,"color": "FFFFFF"},{"x": 703,"y": -319,"bCoef": 0,"cMask": ["ball"],"trait": "ballArea","color": "FFFFFF","vis": false,"curve": 0},{"x": 703,"y": -82,"bCoef": 0,"cMask": ["ball"],"trait": "ballArea","color": "FFFFFF","pos": [700,-80],"vis": false,"curve": 0},{"x": 703,"y": 81,"bCoef": 0,"cMask": ["ball"],"trait": "ballArea","pos": [700,80],"vis": false,"curve": 0,"color": "FFFFFF"},{"x": 703,"y": 321,"bCoef": 0,"cMask": ["ball"],"trait": "ballArea","vis": false,"curve": 0,"color": "FFFFFF"},{"x": -703,"y": 78,"bCoef": 0,"cMask": ["ball"],"trait": "ballArea","color": "FFFFFF","pos": [-700,80],"vis": false,"p0": [-707.25,0]},{"x": -703,"y": 319,"bCoef": 0,"cMask": ["ball"],"trait": "ballArea","color": "FFFFFF","vis": false},{"x": -703,"y": -82,"bCoef": 0,"cMask": ["ball"],"trait": "ballArea","color": "FFFFFF","pos": [-700,-80],"vis": false,"p0": [-707.25,0]},{"x": -703,"y": -321,"bCoef": 0,"cMask": ["ball"],"trait": "ballArea","color": "FFFFFF","vis": false},{"x": 0,"y": 100,"bCoef": 0.15,"trait": "kickOffBarrier","color": "FFFFFF","vis": true,"curve": 180},{"x": 0,"y": -100,"bCoef": 0.15,"trait": "kickOffBarrier","color": "FFFFFF","vis": true,"curve": 180},{"x": 0,"y": 100,"bCoef": 0.15,"trait": "kickOffBarrier","color": "FFFFFF","vis": true,"curve": 180},{"x": 0,"y": -100,"bCoef": 0.15,"trait": "kickOffBarrier","color": "FFFFFF","vis": true,"curve": 180},{"x": -0.13291470434327612,"y": 100,"bCoef": 0.1,"trait": "line","color": "FFFFFF","curve": 0},{"x": -0.13291470434327612,"y": -100.36002093144947,"bCoef": 0.1,"trait": "line","color": "FFFFFF","curve": 0},{"x": 0,"y": 99.04761904761905,"trait": "kickOffBarrier"},{"x": 0,"y": 350,"bCoef": 0.15,"trait": "kickOffBarrier","color": "F8F8F8","vis": true,"curve": 180},{"x": -699.4653214422947,"y": 168.7268590662594,"bCoef": 0.1,"trait": "line","color": "FFFFFF","curve": 0},{"x": -594.9755404186691,"y": 168.7268590662594,"bCoef": 0.1,"trait": "line","color": "FFFFFF","curve": 0},{"x": -699.4653214422947,"y": -168.7268590662594,"bCoef": 0.1,"trait": "line","color": "FFFFFF","curve": 0},{"x": -594.9755404186691,"y": -168.7268590662594,"bCoef": 0.1,"trait": "line","color": "FFFFFF","curve": 0},{"x": 700.7870182057165,"y": 167.8781102469103,"bCoef": 0.1,"trait": "line","color": "FFFFFF","curve": 0},{"x": 594.954218584181,"y": 167.8781102469103,"bCoef": 0.1,"trait": "line","color": "FFFFFF","curve": 0},{"x": 700.7870182057165,"y": -169.57560788560852,"bCoef": 0.1,"trait": "line","color": "FFFFFF","curve": 0},{"x": 594.954218584181,"y": -169.57560788560852,"bCoef": 0.1,"trait": "line","color": "FFFFFF","curve": 0},{"x": -470.00000000000006,"y": 120,"bCoef": 0.1,"trait": "line","color": "FFFFFF","curve": -100},{"x": -470.00000000000006,"y": -120,"bCoef": 0.1,"trait": "line","color": "FFFFFF","curve": -100},{"x": 469.9999999999995,"y": 120,"bCoef": 0.1,"trait": "line","color": "FFFFFF","curve": 100},{"x": 469.9999999999995,"y": -120,"bCoef": 0.1,"trait": "line","color": "FFFFFF","curve": 100}],"segments": [{"v0": 5,"v1": 6,"curve": 0,"color": "FFFFFF","cMask": ["ball"],"cGroup": ["red","blue"],"trait": "goalNet","pos": [-700,-80],"y": -80,"p0": [-707.25,0]},{"v0": 6,"v1": 7,"color": "FFFFFF","cMask": ["ball"],"cGroup": ["red","blue"],"trait": "goalNet","x": -740,"p0": [-707.25,0]},{"v0": 7,"v1": 8,"curve": 0,"color": "FFFFFF","cMask": ["ball"],"cGroup": ["red","blue"],"trait": "goalNet","pos": [-700,80],"y": 80,"p0": [-707.25,0]},{"v0": 9,"v1": 10,"curve": 0,"color": "FFFFFF","cMask": ["ball"],"cGroup": ["red","blue"],"trait": "goalNet","pos": [700,-80],"y": -80},{"v0": 10,"v1": 11,"color": "FFFFFF","cMask": ["ball"],"cGroup": ["red","blue"],"trait": "goalNet","x": 740},{"v0": 11,"v1": 12,"curve": 0,"color": "FFFFFF","cMask": ["ball"],"cGroup": ["red","blue"],"trait": "goalNet","pos": [700,80],"y": 80},{"v0": 2,"v1": 3,"curve": 180,"vis": true,"color": "F8F8F8","bCoef": 0.15,"cGroup": ["blueKO"],"trait": "kickOffBarrier"},{"v0": 2,"v1": 3,"curve": -180,"vis": true,"color": "F8F8F8","bCoef": 0.15,"cGroup": ["redKO"],"trait": "kickOffBarrier"},{"v0": 3,"v1": 4,"trait": "kickOffBarrier"},{"v0": 13,"v1": 14,"vis": true,"color": "F8F8F8","bCoef": 1.15,"cMask": ["ball"],"trait": "ballArea","x": -700},{"v0": 15,"v1": 16,"vis": true,"color": "F8F8F8","bCoef": 1.15,"cMask": ["ball"],"trait": "ballArea","x": -700},{"v0": 17,"v1": 18,"vis": true,"color": "FFFFFF","bCoef": 1,"cMask": ["ball"],"trait": "ballArea","y": 320},{"v0": 19,"v1": 20,"vis": true,"color": "F8F8F8","bCoef": 1.15,"cMask": ["ball"],"trait": "ballArea","x": 700},{"v0": 21,"v1": 22,"vis": true,"color": "F8F8F8","bCoef": 1.15,"cMask": ["ball"],"trait": "ballArea","x": 700},{"v0": 23,"v1": 24,"vis": true,"color": "F8F8F8","bCoef": 0,"cMask": ["ball"],"trait": "ballArea","x": 550,"y": -240},{"v0": 25,"v1": 26,"curve": 0,"vis": true,"color": "FFFFFF","bCoef": 1,"cMask": ["ball"],"trait": "ballArea","y": -320},{"v0": 27,"v1": 28,"vis": true,"color": "FFFFFF","bCoef": 0.1,"cMask": ["red","blue"],"cGroup": ["redKO","blueKO"],"trait": "kickOffBarrier"},{"v0": 29,"v1": 30,"vis": true,"color": "FFFFFF","bCoef": 0.1,"cMask": ["red","blue"],"cGroup": ["redKO","blueKO"],"trait": "kickOffBarrier"},{"v0": 34,"v1": 35,"curve": 0,"vis": false,"color": "F8F8F8","bCoef": 1,"cMask": ["ball"],"trait": "ballArea","x": -707.5},{"v0": 36,"v1": 37,"curve": 0,"vis": false,"color": "F8F8F8","bCoef": 1,"cMask": ["ball"],"trait": "ballArea","x": -707.5},{"v0": 38,"v1": 39,"curve": 0,"vis": false,"color": "F8F8F8","bCoef": 1,"cMask": ["ball"],"trait": "ballArea","x": 707.5},{"v0": 40,"v1": 41,"curve": 0,"vis": false,"color": "F8F8F8","bCoef": 1,"cMask": ["ball"],"trait": "ballArea","x": 707.5},{"v0": 43,"v1": 44,"curve": 0,"vis": true,"color": "ff9494","bCoef": 0.1,"trait": "line","x": -700,"p0": [-707.25,0]},{"v0": 45,"v1": 46,"curve": 0,"vis": true,"color": "a3baff","bCoef": 0.1,"trait": "line","x": 700},{"v0": 47,"v1": 48,"curve": 0,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line"},{"v0": 50,"v1": 49,"curve": -90,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line"},{"v0": 51,"v1": 52,"curve": 0,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line"},{"v0": 48,"v1": 52,"curve": 0,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line","x": -470},{"v0": 54,"v1": 53,"curve": 90,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line"},{"v0": 56,"v1": 55,"curve": -90,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line"},{"v0": 58,"v1": 57,"curve": 90,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line"},{"v0": 59,"v1": 60,"curve": 0,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line"},{"v0": 61,"v1": 62,"curve": 0,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line"},{"v0": 63,"v1": 64,"curve": 0,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line","x": 470},{"v0": 66,"v1": 65,"curve": 180,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line","x": -514},{"v0": 65,"v1": 66,"curve": 180,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line","x": -514},{"v0": 68,"v1": 67,"curve": 180,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line","x": -514},{"v0": 67,"v1": 68,"curve": 180,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line","x": -514},{"v0": 70,"v1": 69,"curve": 180,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line","x": -514},{"v0": 69,"v1": 70,"curve": 180,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line","x": -514},{"v0": 72,"v1": 71,"curve": 180,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line","x": -514},{"v0": 71,"v1": 72,"curve": 180,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line","x": -514},{"v0": 74,"v1": 73,"curve": 180,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line","x": 514},{"v0": 73,"v1": 74,"curve": 180,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line","x": 514},{"v0": 76,"v1": 75,"curve": 180,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line","x": 514},{"v0": 75,"v1": 76,"curve": 180,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line","x": 514},{"v0": 78,"v1": 77,"curve": 180,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line","x": 514},{"v0": 77,"v1": 78,"curve": 180,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line","x": 514},{"v0": 80,"v1": 79,"curve": 180,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line","x": 514},{"v0": 79,"v1": 80,"curve": 180,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line","x": 514},{"v0": 81,"v1": 82,"curve": 0,"vis": false,"color": "FFFFFF","bCoef": 0,"cMask": ["ball"],"trait": "ballArea","x": 703},{"v0": 83,"v1": 84,"curve": 0,"vis": false,"color": "FFFFFF","bCoef": 0,"cMask": ["ball"],"trait": "ballArea","x": 703},{"v0": 85,"v1": 86,"vis": false,"color": "FFFFFF","bCoef": 0,"cMask": ["ball"],"trait": "ballArea","x": -703},{"v0": 87,"v1": 88,"vis": false,"color": "FFFFFF","bCoef": 0,"cMask": ["ball"],"trait": "ballArea","x": -703},{"v0": 89,"v1": 90,"curve": -180,"vis": true,"color": "FFFFFF","bCoef": 0.15,"cGroup": ["redKO"],"trait": "kickOffBarrier"},{"v0": 91,"v1": 92,"curve": 180,"vis": true,"color": "FFFFFF","bCoef": 0.15,"cGroup": ["blueKO"],"trait": "kickOffBarrier"},{"v0": 95,"v1": 96,"trait": "kickOffBarrier"},{"v0": 97,"v1": 98,"curve": 0,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line"},{"v0": 99,"v1": 100,"curve": 0,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line"},{"v0": 98,"v1": 100,"curve": 0,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line","x": -470},{"v0": 101,"v1": 102,"curve": 0,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line"},{"v0": 103,"v1": 104,"curve": 0,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line"},{"v0": 102,"v1": 104,"curve": 0,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line","x": -470},{"v0": 105,"v1": 106,"curve": -100,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line","x": -470},{"v0": 107,"v1": 108,"curve": 100,"vis": true,"color": "FFFFFF","bCoef": 0.1,"trait": "line","x": -470}],"goals": [{"p0": [-706.25,-75],"p1": [-706.25,80],"team": "red"},{"p0": [706.25,80],"p1": [706.25,-80],"team": "blue"}],"discs": [{"radius": 5,"pos": [-700,80],"color": "FFFFFF","trait": "goalPost","y": 80,"p0": [-707.25,0]},{"radius": 5,"pos": [-700,-80],"color": "FFFFFF","trait": "goalPost","y": -80,"x": -560,"p0": [-707.25,0]},{"radius": 5,"pos": [700,80],"color": "FFFFFF","trait": "goalPost","y": 80},{"radius": 5,"pos": [700,-80],"color": "FFFFFF","trait": "goalPost","y": -80},{"radius": 3,"invMass": 0,"pos": [-700,320],"color": "FFFFFF","bCoef": 0.1,"trait": "line"},{"radius": 3,"invMass": 0,"pos": [-700,-320],"color": "FFFFFF","bCoef": 0.1,"trait": "line"},{"radius": 3,"invMass": 0,"pos": [700,-320],"color": "FFFFFF","bCoef": 0.1,"trait": "line"},{"radius": 3,"invMass": 0,"pos": [700,320],"color": "FFFFFF","bCoef": 0.1,"trait": "line"},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false}],"planes": [{"normal": [0,1],"dist": -320,"bCoef": 1,"trait": "ballArea","vis": false,"curve": 0,"_data": {"extremes": {"normal": [0,1],"dist": -320,"canvas_rect": [-800,-350,10006,10006],"a": [-800,-320],"b": [10006,-320]}}},{"normal": [0,-1],"dist": -320,"bCoef": 1,"trait": "ballArea","_data": {"extremes": {"normal": [0,-1],"dist": -320,"canvas_rect": [-800,-350,10006,10006],"a": [-800,320],"b": [10006,320]}}},{"normal": [0,1],"dist": -350,"bCoef": 0.1,"_data": {"extremes": {"normal": [0,1],"dist": -350,"canvas_rect": [-800,-350,10006,10006],"a": [-800,-350],"b": [10006,-350]}}},{"normal": [0,-1],"dist": -350,"bCoef": 0.1,"_data": {"extremes": {"normal": [0,-1],"dist": -350,"canvas_rect": [-800,-350,10006,10006],"a": [-800,350],"b": [10006,350]}}},{"normal": [1,0],"dist": -760,"bCoef": 0.1,"_data": {"extremes": {"normal": [1,0],"dist": -760,"canvas_rect": [-800,-350,10006,10006],"a": [-760,-350],"b": [-760,10006]}}},{"normal": [-1,0],"dist": -760,"bCoef": 0.1,"_data": {"extremes": {"normal": [-1,0],"dist": -760,"canvas_rect": [-800,-350,10006,10006],"a": [760,-350],"b": [760,10006]}}},{"normal": [1,0],"dist": -760,"bCoef": 0.1,"trait": "ballArea","vis": false,"curve": 0,"_data": {"extremes": {"normal": [1,0],"dist": -760,"canvas_rect": [-800,-350,10006,10006],"a": [-760,-350],"b": [-760,10006]}}},{"normal": [-1,0],"dist": -760,"bCoef": 0.1,"trait": "ballArea","vis": false,"curve": 0,"_data": {"extremes": {"normal": [-1,0],"dist": -760,"canvas_rect": [-800,-350,10006,10006],"a": [760,-350],"b": [760,10006]}}}],"traits": {"ballArea": {"vis": false,"bCoef": 1,"cMask": ["ball"]},"goalPost": {"radius": 8,"invMass": 0,"bCoef": 0.5},"goalNet": {"vis": true,"bCoef": 0.1,"cMask": ["all"]},"line": {"vis": true,"bCoef": 0.1,"cMask": [""]},"kickOffBarrier": {"vis": false,"bCoef": 0.1,"cGroup": ["redKO","blueKO"],"cMask": ["red","blue"]}},"playerPhysics": {"bCoef": 0,"acceleration": 0.11,"kickingAcceleration": 0.083,"kickStrength": 4.4},"ballPhysics": {"radius": 5.8,"bCoef": 0.412,"invMass": 1.5,"color": "BDFF80"},"joints": [],"redSpawnPoints": [[-200,0],[-200,-80],[-200,80]],"blueSpawnPoints": [[200,0],[200,-80],[200,80]],"cameraWidth": 0,"cameraHeight": 0,"maxViewWidth": 0,"cameraFollow": "ball","canBeStored": false,"kickOffReset": "partial"}';
const STADIUM = '{"name": "lỏ | Stadium","width": 900,"height": 400,"spawnDistance": 400,"bg": {"type": "grass","width": 800,"height": 350,"kickOffRadius": 95,"cornerRadius": 0,"color": "718B5B"},"vertexes": [{"x": -800,"y": 350,"bCoef": 1,"cMask": ["ball"],"trait": "ballArea","bias": 30,"color": "ffffff","curve": 0,"vis": false},{"x": -800,"y": 100,"bCoef": 0.95,"cMask": ["all"],"trait": "ballArea","bias": -30,"curve": 0,"vis": false,"color": "ffffff"},{"x": -800,"y": -100,"bCoef": 0.95,"cMask": ["all"],"trait": "ballArea","bias": 0,"curve": 0,"vis": true,"color": "ffffff"},{"x": -800,"y": -350,"bCoef": 0.95,"cMask": ["ball"],"trait": "ballArea","bias": -30,"color": "ffffff","curve": 0,"vis": false},{"x": 800,"y": 350,"bCoef": 1,"cMask": ["ball"],"trait": "ballArea","bias": 30,"color": "ffffff","curve": 0,"vis": false},{"x": 800,"y": 100,"bCoef": 0.95,"cMask": ["all"],"trait": "ballArea","bias": 0,"curve": 0,"color": "ffffff","vis": false},{"x": 800,"y": -100,"bCoef": 0.95,"cMask": ["all"],"trait": "ballArea","bias": 30,"curve": 0,"color": "ffffff"},{"x": 800,"y": -350,"bCoef": 0.95,"cMask": ["ball"],"trait": "ballArea","bias": -30,"color": "ffffff","curve": 0,"vis": false},{"x": 0,"y": 404,"trait": "kickOffBarrier"},{"x": 0,"y": 95,"trait": "line","color": "ffffff"},{"x": 0,"y": -95,"trait": "line","color": "ffffff"},{"x": 0,"y": -404,"trait": "kickOffBarrier"},{"x": -835,"y": -100,"bCoef": 0.05,"cMask": ["all"],"trait": "goalNet","radius": 0,"curve": 0,"color": "ffffff"},{"x": 835,"y": -100,"bCoef": 0.05,"cMask": ["all"],"trait": "goalNet","radius": 0,"curve": 0,"color": "ffffff"},{"x": -835,"y": 100,"bCoef": 0.05,"cMask": ["all"],"trait": "goalNet","radius": 0,"curve": 0,"color": "ffffff"},{"x": 835,"y": 100,"bCoef": 0.05,"cMask": ["all"],"trait": "goalNet","radius": 0,"curve": 0,"color": "ffffff"},{"x": 0,"y": 95,"trait": "kickOffBarrier","curve": 180,"color": "ffffff"},{"x": 0,"y": -95,"trait": "kickOffBarrier","curve": 180,"color": "ffffff"},{"x": 800,"y": -100,"bCoef": 1,"cMask": ["ball"],"trait": "ballArea","curve": 0,"bias": -30,"vis": false},{"x": 0,"y": 350,"bCoef": 0.1,"cMask": ["red","blue"],"cGroup": ["redKO","blueKO"],"trait": "kickOffBarrier","color": "ffffff"},{"x": 0,"y": -350,"bCoef": 0.1,"cMask": ["red","blue"],"cGroup": ["redKO","blueKO"],"trait": "kickOffBarrier","color": "ffffff"},{"x": -45,"y": -25,"bCoef": 0,"trait": "line"},{"x": -30,"y": -25,"bCoef": 0,"trait": "line"},{"x": -30,"y": 10,"bCoef": 0,"trait": "line"},{"x": -10,"y": 10,"bCoef": 0,"trait": "line"},{"x": -10,"y": 25,"bCoef": 0,"trait": "line"},{"x": -45,"y": 25,"bCoef": 0,"trait": "line"},{"x": 10,"y": -25,"bCoef": 0,"trait": "line"},{"x": 45,"y": -25,"bCoef": 0,"trait": "line"},{"x": 45,"y": 25,"bCoef": 0,"trait": "line"},{"x": 10,"y": 25,"bCoef": 0,"trait": "line"},{"x": 22,"y": -12,"bCoef": 0,"trait": "line"},{"x": 33,"y": -12,"bCoef": 0,"trait": "line"},{"x": 33,"y": 12,"bCoef": 0,"trait": "line"},{"x": 22,"y": 12,"bCoef": 0,"trait": "line"},{"x": 26.14449016918153,"y": -41,"bCoef": 0,"trait": "line","color": "ffffff","_data": {"mirror": {}}},{"x": 35.43832241020169,"y": -41.73215465122187,"bCoef": 0,"trait": "line","color": "ffffff","_data": {"mirror": {}}},{"x": 27.474013107757965,"y": -31.504851902657116,"bCoef": 0,"trait": "line","color": "ffffff","_data": {"mirror": {}}},{"x": 0,"y": 0,"bCoef": 0,"trait": "line","vis": false},{"x": 0,"y": 0,"bCoef": 0,"trait": "line","vis": false},{"x": 800,"y": 225,"bCoef": 0,"trait": "line","color": "ffffff"},{"x": 800,"y": -225,"bCoef": 0,"trait": "line","color": "ffffff"},{"x": 560,"y": -225,"bCoef": 0,"trait": "line","curve": 0,"color": "ffffff"},{"x": 560,"y": 225,"bCoef": 0,"trait": "line","curve": 0,"color": "ffffff"},{"x": 560,"y": 95,"bCoef": 0,"trait": "line","curve": 100,"color": "ffffff"},{"x": 560,"y": -95,"bCoef": 0,"trait": "line","curve": 100,"color": "ffffff"},{"x": -560,"y": -225,"bCoef": 0,"trait": "line","color": "ffffff"},{"x": -560,"y": 225,"bCoef": 0,"trait": "line","color": "ffffff"},{"x": -800,"y": 225,"bCoef": 0,"trait": "line","color": "ffffff"},{"x": -800,"y": -225,"bCoef": 0,"trait": "line","color": "ffffff"},{"x": -560,"y": 95,"bCoef": 0,"trait": "line","curve": 100,"color": "ffffff"},{"x": -560,"y": -95,"bCoef": 0,"trait": "line","curve": 100,"color": "ffffff"},{"x": -800,"y": 345,"bCoef": 0,"trait": "line","color": "ffffff","curve": 180,"vis": true},{"x": 795,"y": 350,"bCoef": 1,"trait": "line","curve": 0,"bias": 30},{"x": 800,"y": 345,"trait": "line","curve": 180},{"x": -800,"y": -345,"trait": "line","curve": -180},{"x": -795,"y": -350,"trait": "line","curve": -180},{"x": 795,"y": -350,"bCoef": 0.95,"trait": "line","curve": 0,"vis": false},{"x": 800,"y": -345,"trait": "line","curve": -180},{"x": -795,"y": 350,"bCoef": 0,"cMask": ["ball"],"trait": "line","vis": true,"color": "ffffff","curve": 180},{"x": -457.142857143,"y": -348,"bCoef": 0,"trait": "line","color": "718B5B"},{"x": -457.142857143,"y": 348,"bCoef": 0,"trait": "line","color": "718B5B"},{"x": 457.142857143,"y": -348,"bCoef": 0,"trait": "line"},{"x": 457.142857143,"y": 348,"bCoef": 0,"trait": "line"},{"x": -800,"y": -155,"trait": "line","color": "ffffff"},{"x": -700,"y": -155,"trait": "line","color": "ffffff"},{"x": -700,"y": 155,"trait": "line"},{"x": -800,"y": 155,"trait": "line"},{"x": -630,"y": -1.5,"bCoef": 0,"trait": "line","curve": 180},{"x": -630,"y": 1.5,"bCoef": 0,"trait": "line","curve": 180},{"x": -630,"y": 1.5,"bCoef": 0,"trait": "line","curve": 180},{"x": -630,"y": -1.5,"bCoef": 0,"trait": "line","curve": 180},{"x": 700,"y": -155,"bCoef": 0,"trait": "line","color": "ffffff"},{"x": 700,"y": 155,"bCoef": 0,"trait": "line","color": "ffffff"},{"x": 800,"y": 155,"bCoef": 0,"trait": "line"},{"x": 800,"y": -155,"bCoef": 0,"trait": "line"},{"x": 630,"y": 1.5,"bCoef": 0,"trait": "line","curve": 180},{"x": 630,"y": -1.5,"bCoef": 0,"trait": "line","curve": 180},{"x": 630,"y": -1.5,"bCoef": 0,"trait": "line","curve": 180},{"x": 630,"y": 1.5,"bCoef": 0,"trait": "line","curve": 180},{"x": -800,"y": -100,"bCoef": 0.95,"cMask": ["all"],"trait": "ballArea","bias": 0,"curve": 0,"vis": true,"color": "ffffff"},{"x": -800,"y": -350,"bCoef": 0.95,"cMask": ["ball"],"trait": "ballArea","bias": -30,"color": "ffffff","curve": 0,"vis": false},{"x": -457.142857143,"y": -348,"bCoef": 0,"trait": "line","color": "718B5B"},{"x": -457.142857143,"y": 348,"bCoef": 0,"trait": "line","color": "718B5B"},{"x": 457.142857143,"y": -348,"bCoef": 0,"trait": "line"},{"x": 457.142857143,"y": 348,"bCoef": 0,"trait": "line"},{"x": -490,"y": -450,"cGroup": ["c1"],"vis": false},{"x": -490,"y": 450,"cGroup": ["c1"],"vis": false},{"x": 490,"y": -450,"cGroup": ["c2"],"vis": false},{"x": 490,"y": 450,"cGroup": ["c2"],"vis": false}],"segments": [{"v0": 0,"v1": 1,"bCoef": 1,"trait": "ballArea","bias": -30},{"v0": 2,"v1": 3,"bCoef": 1,"trait": "ballArea","bias": -30},{"v0": 4,"v1": 5,"bCoef": 1,"trait": "ballArea","bias": 30},{"v0": 6,"v1": 7,"curve": 0,"bCoef": 1,"trait": "ballArea"},{"v0": 8,"v1": 9,"trait": "kickOffBarrier"},{"v0": 9,"v1": 10,"curve": 180,"cGroup": ["blueKO"],"trait": "kickOffBarrier"},{"v0": 9,"v1": 10,"curve": -180,"cGroup": ["redKO"],"trait": "kickOffBarrier"},{"v0": 10,"v1": 11,"trait": "kickOffBarrier"},{"v0": 2,"v1": 12,"curve": 0,"vis": true,"color": "ffffff","bCoef": 1,"cMask": ["all"],"trait": "goalNet","y": -100},{"v0": 6,"v1": 13,"curve": 0,"vis": true,"color": "ffffff","bCoef": 0.1,"cMask": ["all"],"trait": "goalNet","y": -100},{"v0": 1,"v1": 14,"curve": 0,"vis": true,"color": "ffffff","bCoef": 1,"cMask": ["all"],"trait": "goalNet","y": 100},{"v0": 5,"v1": 15,"curve": 0,"vis": true,"color": "ffffff","bCoef": 0.1,"cMask": ["all"],"trait": "goalNet","y": 100},{"v0": 1,"v1": 0,"curve": 0,"vis": true,"color": "ffffff","bCoef": 1,"cMask": ["ball"],"trait": "ballArea","bias": 30,"x": -800},{"v0": 5,"v1": 4,"curve": 0,"vis": true,"color": "ffffff","bCoef": 1,"cMask": ["ball"],"trait": "ballArea","bias": -30,"x": 800},{"v0": 2,"v1": 3,"curve": 0,"vis": true,"color": "ffffff","bCoef": 1,"cMask": ["ball"],"trait": "ballArea","bias": -30,"x": -800},{"v0": 6,"v1": 7,"curve": 0,"vis": true,"color": "ffffff","bCoef": 1,"cMask": ["ball"],"trait": "ballArea","bias": 30,"x": 800},{"v0": 10,"v1": 9,"curve": -180,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line"},{"v0": 17,"v1": 16,"curve": 180,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line"},{"v0": 2,"v1": 1,"curve": 0,"vis": true,"color": "ff9494","bCoef": 0,"trait": "line","x": -800},{"v0": 6,"v1": 5,"curve": 0,"vis": true,"color": "a3baff","bCoef": 0,"trait": "line","x": 795},{"v0": 17,"v1": 20,"vis": true,"color": "ffffff","bCoef": 0.1,"cMask": ["red","blue"],"cGroup": ["redKO","blueKO"],"trait": "kickOffBarrier"},{"v0": 16,"v1": 19,"vis": true,"color": "ffffff","bCoef": 0.1,"cMask": ["red","blue"],"cGroup": ["redKO","blueKO"],"trait": "kickOffBarrier","x": 0},{"v0": 7,"v1": 3,"curve": 0,"vis": true,"color": "ffffff","bCoef": 1,"cMask": ["ball"],"trait": "ballArea","bias": 30,"y": -350},{"v0": 0,"v1": 4,"curve": 0,"vis": false,"color": "ffffff","bCoef": 1,"cMask": ["ball"],"trait": "ballArea","y": 350},{"v0": 21,"v1": 22,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line"},{"v0": 22,"v1": 23,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line"},{"v0": 23,"v1": 24,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line"},{"v0": 24,"v1": 25,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line"},{"v0": 25,"v1": 26,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line"},{"v0": 26,"v1": 21,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line"},{"v0": 27,"v1": 28,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line"},{"v0": 28,"v1": 29,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line"},{"v0": 29,"v1": 30,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line"},{"v0": 30,"v1": 27,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line"},{"v0": 43,"v1": 40,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line","y": 225},{"v0": 43,"v1": 42,"curve": 0,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line","x": 560},{"v0": 42,"v1": 41,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line","y": -225},{"v0": 44,"v1": 45,"curve": 100,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line","x": 560},{"v0": 48,"v1": 47,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line","y": 225},{"v0": 47,"v1": 46,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line","x": -560},{"v0": 46,"v1": 49,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line","y": -225},{"v0": 51,"v1": 50,"curve": 100,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line","x": -560},{"v0": 15,"v1": 13,"curve": 0,"vis": true,"color": "ffffff","bCoef": 0.05,"cMask": ["all"],"trait": "goalNet","x": 835},{"v0": 12,"v1": 14,"curve": 0,"vis": true,"color": "ffffff","bCoef": 0.05,"cMask": ["all"],"trait": "goalNet","x": -835},{"v0": 53,"v1": 54,"curve": 180,"color": "ffffff","trait": "line"},{"v0": 55,"v1": 56,"curve": -180,"color": "ffffff","trait": "line"},{"v0": 57,"v1": 58,"curve": -180,"color": "ffffff","trait": "line"},{"v0": 0,"v1": 4,"curve": 0,"vis": false,"color": "ffffff","bCoef": 1,"cMask": ["ball"],"trait": "ballArea","bias": 30},{"v0": 0,"v1": 53,"curve": 0,"vis": true,"color": "ffffff","bCoef": 1,"cMask": ["ball"],"trait": "ballArea","bias": 30},{"v0": 3,"v1": 57,"curve": 0,"vis": false,"color": "ffffff","bCoef": 1,"cMask": ["ball"],"trait": "ballArea"},{"v0": 3,"v1": 7,"curve": 0,"vis": false,"color": "ffffff","bCoef": 1,"cMask": ["ball"],"trait": "ballArea","bias": -30},{"v0": 7,"v1": 18,"curve": 0,"vis": false,"color": "ffffff","bCoef": 1,"cMask": ["ball"],"trait": "ballArea","bias": -30},{"v0": 4,"v1": 5,"curve": 0,"vis": false,"color": "ffffff","bCoef": 1,"cMask": ["ball"],"trait": "ballArea","bias": 0},{"v0": 0,"v1": 1,"curve": 0,"vis": false,"color": "FFFFFF","bCoef": 1,"trait": "ballArea","bias": 0},{"v0": 3,"v1": 2,"curve": 0,"vis": false,"bCoef": 1,"cMask": ["ball"],"trait": "ballArea","bias": 0},{"v0": 52,"v1": 59,"curve": 180,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line","bias": 0},{"v0": 64,"v1": 65,"curve": 0,"vis": true,"color": "ffffff","trait": "line"},{"v0": 66,"v1": 67,"curve": 0,"vis": true,"color": "ffffff","trait": "line"},{"v0": 65,"v1": 66,"curve": 0,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line"},{"v0": 68,"v1": 69,"curve": 180,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line"},{"v0": 70,"v1": 71,"curve": 180,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line"},{"v0": 72,"v1": 73,"color": "ffffff","bCoef": 0,"trait": "line","x": 710},{"v0": 73,"v1": 74,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line"},{"v0": 72,"v1": 75,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line"},{"v0": 76,"v1": 77,"curve": 180,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line","x": 642.5},{"v0": 78,"v1": 79,"curve": 180,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line"},{"v0": 81,"v1": 80,"curve": 0,"vis": false,"bCoef": 1,"cMask": ["ball"],"trait": "ballArea","bias": 0},{"v0": 86,"v1": 87,"vis": false,"color": "eb387a","cMask": ["c1"]},{"v0": 88,"v1": 89,"vis": false,"color": "eb387a","cMask": ["c2"]},{"v0": 31,"v1": 32,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line"},{"v0": 32,"v1": 33,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line"},{"v0": 33,"v1": 34,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line"},{"v0": 34,"v1": 31,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line"},{"v0": 35,"v1": 36,"curve": 208.0275647476128,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line","_data": {"mirror": {},"arc": {"a": [26.14449016918153,-41],"b": [35.43832241020169,-41.73215465122187],"curve": 208.0275647476128,"radius": 4.804301335717605,"center": [30.700039422357595,-42.525871005775045],"from": 2.81838982199157,"to": 0.16597045456351098}}},{"v0": 36,"v1": 37,"curve": 70.09948797392062,"vis": true,"color": "ffffff","bCoef": 0,"trait": "line","_data": {"mirror": {},"arc": {"a": [35.43832241020169,-41.73215465122187],"b": [27.474013107757965,-31.504851902657116],"curve": 70.09948797392062,"radius": 11.285777131053878,"center": [24.166594833963302,-42.29511370735805],"from": 0.04990287982944615,"to": 1.2733697489365303}}}],"goals": [{"p0": [-809.5,-99.5],"p1": [-809.5,99.5],"team": "red"},{"p0": [809.5,99.5],"p1": [809.5,-99.5],"team": "blue"}],"discs": [{"radius": 0,"pos": [-490,-350],"color": "ffffff","bCoef": 0,"cMask": ["c1"],"cGroup": ["none"],"trait": "line"},{"radius": 0,"pos": [-490,350],"color": "ffffff","bCoef": 0,"cMask": ["c1"],"cGroup": ["none"],"trait": "line"},{"radius": 0,"pos": [490,-350],"color": "ffffff","bCoef": 0,"cMask": ["c2"],"cGroup": ["none"],"trait": "line"},{"radius": 0,"pos": [490,350],"color": "ffffff","bCoef": 0,"cMask": ["c2"],"cGroup": ["none"],"trait": "line"},{"radius": 5.5,"pos": [-800,100],"color": "FFFFFF","bCoef": 1.35,"trait": "goalPost"},{"radius": 5.5,"pos": [-800,-100],"color": "FFFFFF","bCoef": 1.35,"trait": "goalPost"},{"radius": 5.5,"pos": [800,100],"color": "FFFFFF","bCoef": 1.35,"trait": "goalPost"},{"radius": 5.5,"pos": [800,-100],"color": "FFFFFF","bCoef": 1.35,"trait": "goalPost"},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false},{"radius": 6,"invMass": 0,"pos": [10000,10000],"color": "FF0000","bCoef": 0,"cMask": [],"cGroup": [],"vis": false}],"planes": [{"normal": [0,1],"dist": -404,"bCoef": 0.2,"cMask": ["all"],"_data": {"extremes": {"normal": [0,1],"dist": -404,"canvas_rect": [-1133.7408,-508.92364800000007,12604.678272000001,12604.678272000001],"a": [-1133.7408,-404],"b": [12604.678272000001,-404]}}},{"normal": [0,-1],"dist": -404,"bCoef": 0.2,"cMask": ["all"],"_data": {"extremes": {"normal": [0,-1],"dist": -404,"canvas_rect": [-1133.7408,-508.92364800000007,12604.678272000001,12604.678272000001],"a": [-1133.7408,404],"b": [12604.678272000001,404]}}},{"normal": [1,0],"dist": -900,"bCoef": 0.2,"cMask": ["all"],"_data": {"extremes": {"normal": [1,0],"dist": -900,"canvas_rect": [-1133.7408,-508.92364800000007,12604.678272000001,12604.678272000001],"a": [-900,-508.92364800000007],"b": [-900,12604.678272000001]}}},{"normal": [-1,0],"dist": -900,"bCoef": 0.2,"cMask": ["all"],"_data": {"extremes": {"normal": [-1,0],"dist": -900,"canvas_rect": [-1133.7408,-508.92364800000007,12604.678272000001,12604.678272000001],"a": [900,-508.92364800000007],"b": [900,12604.678272000001]}}}],"traits": {"ballArea": {"vis": false,"bCoef": 1,"cMask": ["ball"]},"goalPost": {"radius": 8,"invMass": 0,"bCoef": 1},"goalNet": {"vis": true,"bCoef": 0.1,"cMask": ["all"]},"kickOffBarrier": {"vis": false,"bCoef": 0.1,"cGroup": ["redKO","blueKO"],"cMask": ["red","blue"]},"line": {"vis": true,"bCoef": 0,"cMask": [""]},"arco": {"radius": 2,"cMask": ["n/d"],"color": "cccccc"}},"playerPhysics": {"bCoef": 0,"acceleration": 0.11,"kickingAcceleration": 0.083,"kickStrength": 4.4},"ballPhysics": {"radius": 5.8,"bCoef": 0.412,"invMass": 1.5,"color": "BDFF80"},"joints": [{"d0": 1,"d1": 2,"strength": "rigid","color": "eb387a","length": null},{"d0": 3,"d1": 4,"strength": "rigid","color": "15bcd6","length": null}],"canBeStored": false,"redSpawnPoints": [[-400,0],[-400,50],[-400,-50],[-400,100],[-400,-100],[-400,380]],"blueSpawnPoints": [[400,0],[400,50],[400,-50],[400,100],[400,-100],[400,380]],"kickOffReset": "full"}';
const PENALTY_STADIUM = '{"name":"lỏ Stadium | PEN","width":420,"height":200,"spawnDistance":310,"bg":{"type":"grass","width":400,"height":260,"kickOffRadius":0,"cornerRadius":0,"color":"718B5B"},"vertexes":[{"x":323,"y":260,"bCoef":1,"cMask":["ball"],"trait":"ballArea","bias":-30},{"x":323,"y":100,"bCoef":1,"cMask":["ball"],"trait":"ballArea","bias":-30},{"x":323,"y":-100,"bCoef":1,"cMask":["ball"],"trait":"ballArea","bias":30},{"x":323,"y":-260,"bCoef":1,"cMask":["ball"],"trait":"ballArea","bias":30},{"x":370,"y":-100,"bCoef":0.1,"cMask":["ball"],"trait":"goalNet","radius":0},{"x":370,"y":100,"bCoef":0.1,"cMask":["ball"],"trait":"goalNet","radius":0},{"x":332,"y":-98,"bCoef":1,"cMask":["ball"],"trait":"line"},{"x":323,"y":260,"bCoef":0,"trait":"line"},{"x":323,"y":-260,"bCoef":0,"trait":"line"},{"x":0,"y":-260,"bCoef":0,"trait":"line"},{"x":0,"y":260,"bCoef":0,"trait":"line"},{"x":323,"y":200,"bCoef":0,"trait":"line"},{"x":110,"y":200,"bCoef":0,"trait":"line"},{"x":110,"y":-200,"bCoef":0,"trait":"line"},{"x":323,"y":-200,"bCoef":0,"trait":"line"},{"x":0,"y":100,"bCoef":0,"trait":"line"},{"x":0,"y":-100,"bCoef":0,"trait":"line"},{"x":110,"y":5,"bCoef":0,"trait":"line"},{"x":110,"y":-5,"bCoef":0,"trait":"line"},{"x":55,"y":-260,"bCoef":0,"cMask":["red"],"trait":"penArea"},{"x":65,"y":260,"bCoef":0,"cMask":["red"],"trait":"penArea"},{"x":300,"y":-90,"bCoef":0.1,"cMask":["red","blue"],"cGroup":["redKO","blueKO"],"trait":"kickOffBarrier"},{"x":365,"y":-90,"bCoef":0.1,"cMask":["red","blue"],"cGroup":["redKO","blueKO"],"trait":"kickOffBarrier"},{"x":365,"y":90,"bCoef":0.1,"cMask":["red","blue"],"cGroup":["redKO","blueKO"],"trait":"kickOffBarrier"},{"x":300,"y":90,"bCoef":0.1,"cMask":["red","blue"],"cGroup":["redKO","blueKO"],"trait":"kickOffBarrier"}],"segments":[{"v0":0,"v1":1,"trait":"ballArea"},{"v0":2,"v1":3,"trait":"ballArea"},{"v0":2,"v1":4,"vis":true,"color":"FFFFFF","cMask":["ball"],"trait":"goalNet","y":-100},{"v0":1,"v1":5,"vis":true,"color":"FFFFFF","cMask":["ball"],"trait":"goalNet","y":100},{"v0":1,"v1":0,"vis":true,"color":"FFFFFF","bCoef":1,"cMask":["ball"],"trait":"ballArea","bias":-30,"x":665},{"v0":2,"v1":3,"vis":true,"color":"FFFFFF","bCoef":1,"cMask":["ball"],"trait":"ballArea","bias":30,"x":665},{"v0":2,"v1":1,"curve":0,"vis":true,"color":"FFFFFF","bCoef":0,"trait":"line"},{"v0":10,"v1":7,"vis":true,"color":"FFFFFF","bCoef":0,"trait":"line"},{"v0":10,"v1":9,"vis":true,"color":"FFFFFF","bCoef":0,"trait":"line"},{"v0":9,"v1":8,"vis":true,"color":"FFFFFF","bCoef":0,"trait":"line"},{"v0":11,"v1":12,"vis":true,"color":"FFFFFF","bCoef":0,"trait":"line"},{"v0":12,"v1":13,"vis":true,"color":"FFFFFF","bCoef":0,"trait":"line"},{"v0":13,"v1":14,"vis":true,"color":"FFFFFF","bCoef":0,"trait":"line"},{"v0":15,"v1":16,"curve":150,"vis":true,"color":"FFFFFF","bCoef":0,"trait":"line"},{"v0":18,"v1":17,"curve":180,"vis":true,"color":"FFFFFF","bCoef":0,"trait":"line"},{"v0":17,"v1":18,"curve":180,"vis":true,"color":"FFFFFF","bCoef":0,"trait":"line"},{"v0":5,"v1":4,"vis":true,"color":"FFFFFF","cMask":["ball"],"trait":"goalNet"},{"v0":19,"v1":20,"curve":45,"vis":false,"bCoef":0,"cMask":["red"],"trait":"penArea"},{"v0":21,"v1":22,"vis":false,"color":"FFFFFF","bCoef":0.1,"cMask":["red","blue"],"cGroup":["redKO","blueKO"],"trait":"kickOffBarrier"},{"v0":22,"v1":23,"vis":false,"color":"FFFFFF","bCoef":0.1,"cMask":["red","blue"],"cGroup":["redKO","blueKO"],"trait":"kickOffBarrier"},{"v0":23,"v1":24,"vis":false,"color":"FFFFFF","bCoef":0.1,"cMask":["red","blue"],"cGroup":["redKO","blueKO"],"trait":"kickOffBarrier"},{"v0":24,"v1":21,"vis":false,"color":"FFFFFF","bCoef":0.1,"cMask":["red","blue"],"cGroup":["redKO","blueKO"],"trait":"kickOffBarrier"}],"goals":[{"p0":[332,100],"p1":[332,-100],"team":"blue"},{"p0":[325,-100],"p1":[100,0],"team":"red"},{"p0":[100,0],"p1":[320,100],"team":"red"}],"discs":[{"radius":5.75,"color":"FFDEAD","bCoef":0.4,"invMass":1.4,"pos":[110,0],"cGroup":["ball","kick","score"]},{"pos":[323,100],"trait":"goalPost"},{"pos":[323,-100],"trait":"goalPost"}],"planes":[{"normal":[0,1],"dist":-260,"bCoef":0.2,"cMask":["all"],"_data":{"extremes":{"normal":[0,1],"dist":-260,"canvas_rect":[-710,-260,710,260],"a":[-710,-260],"b":[710,-260]}}},{"normal":[0,-1],"dist":-260,"bCoef":0.2,"cMask":["all"],"_data":{"extremes":{"normal":[0,-1],"dist":-260,"canvas_rect":[-710,-260,710,260],"a":[-710,260],"b":[710,260]}}},{"normal":[1,0],"dist":-499,"bCoef":0.2,"cMask":["all"],"_data":{"extremes":{"normal":[1,0],"dist":-499,"canvas_rect":[-710,-260,710,260],"a":[-499,-260],"b":[-499,260]}}},{"normal":[-1,0],"dist":-376,"bCoef":0.2,"cMask":["all"],"_data":{"extremes":{"normal":[-1,0],"dist":-376,"canvas_rect":[-710,-260,710,260],"a":[376,-260],"b":[376,260]}}}],"traits":{"ballArea":{"vis":false,"bCoef":1,"cMask":["ball"]},"goalPost":{"radius":4.65,"invMass":0,"color":"C6D881","bCoef":1.25},"goalNet":{"vis":true,"bCoef":0.2,"cMask":["all"]},"kickOffBarrier":{"vis":false,"bCoef":0.1,"cGroup":["redKO","blueKO"],"cMask":["red","blue"]},"line":{"vis":true,"bCoef":0,"cMask":[""]},"arco":{"radius":2,"cMask":["n/d"],"color":"cccccc"},"penArea":{"vis":false,"bCoef":0,"cMask":["red"]}},"playerPhysics":{"radius":14.5,"acceleration":0.11,"kickingAcceleration":0.083,"kickStrength":4.655,"bCoef":0.25},"ballPhysics":"disc0","joints":[],"canBeStored":false,"redSpawnPoints":[[-100,0]],"blueSpawnPoints":[[323,0]],"kickOffReset":"full"}';
const DISCORD_LINK = getEnv("DISCORD_LINK", "https://discord.com/invite/HTZD8HA");
const COMMANDS_TO_VALIDATE = ["discord", "kickafk", "afk", "captains", "unmute", "clearmutes", "report", "t"];
const INVISIBLE_CHARACTERS = ["	", "ㅤ"];
var logMsg = "";

class Setting {
  constructor(setting) {
    this.msgColor = "normal";
    this.sizeAdjustment = 0;
    if (setting !== null) {
      Object.assign(this, setting);
    };
  };
};
class Kick {
  constructor(ballProperties, byPlayer, auth) {
    const scores = room.getScores();
    const goalX = getGoalLineX();
    const goalY = getGoalLineY();
    const vx = ballProperties.xspeed || 0;
    const vy = ballProperties.yspeed || 0;
    const x = ballProperties.x || 0;
    const y = ballProperties.y || 0;
    const speed = Math.hypot(vx, vy);

    this.properties = { x, y, xspeed: vx, yspeed: vy };
    this.player = byPlayer;
    this.auth = auth || getAuth(byPlayer.id);
    this.team = byPlayer.team;
    this.time = scores ? scores.time : (game ? game.matchDuration : 0);
    this.speed = speed;

    this.isAShot = false;
    this.xg = 0;
    this.shotHandled = false;
    this.isSaveAttempt = false;
    this.isClearance = false;

    if (goalX <= 0 || speed < RATING_CONFIG.MIN_SHOT_SPEED) return;

    const xOpponentGoal = (this.team === 1) ? goalX : -goalX;
    if ((xOpponentGoal * vx) <= 0 || Math.abs(vx) < 0.05) return;

    const tToGoal = (xOpponentGoal - x) / vx;
    if (tToGoal <= 0) return;

    const yAtGoal = y + vy * tToGoal;
    const distToGoal = Math.hypot(xOpponentGoal - x, yAtGoal - y);
    const arrivalSpeed = speed - (1 - RATING_CONFIG.BALL_DAMPING) * distToGoal;
    this.arrivalSpeed = arrivalSpeed;
    this.distToGoal = Math.hypot(xOpponentGoal - x, y);
    this.yAtGoal = yAtGoal;

    const goalHalfWidth = goalY + ((stadium && stadium.ballRadius) || 5.8) * 0.25;
    if (arrivalSpeed >= RATING_CONFIG.MIN_ARRIVAL_SPEED && Math.abs(yAtGoal) < goalHalfWidth) {
      const longDistSlow = (this.distToGoal > goalX * 0.8 && speed < 3.0);
      if (!longDistSlow) {
        this.isAShot = true;
        this.xg = computeShotXg(x, y, vx, vy, xOpponentGoal, yAtGoal, goalY, this.team);
      }
    }
  }
};
class PlayerReport {
  constructor(player) {
    this.name = "";
    this.goals = 0;
    this.assists = 0;
    this.ownGoals = 0;
    this.cleansheets = 0;
    this.wins = 0;
    this.games = 0;
    this.motms = 0;
    this.points = 0;
    this.auth = null;
    if (player !== null) {
      Object.assign(this, player);
    };
  }
  getWinRate() {
    if (this.games == 0) return 0;
    return (this.wins / this.games * 100).toFixed(2);
  }
};
class PlayerStats {
  constructor(name) {
    this.name = name || "";
    this.goals = 0;
    this.assists = 0;
    this.ownGoals = 0;
    this.touches = 0;
    this.passes = 0;
    this.shotsOnTarget = 0;
    this.stoppedShots = 0;
    this.errorsLeadingToGoal = 0;
    this.attemptsLeadingToOG = 0;
    this.penaltiesScored = 0;
    this.penaltiesMissed = 0;
    this.penaltySaves = 0;
    this.meanPosition = 0;
    this.positionSum = 0;
    this.positionTicks = 0;

    this.xg = 0;
    this.progressivePasses = 0;
    this.xgPrevented = 0;
    this.clearances = 0;

    this.playSeconds = 0;
    this.lastSaveAwardTime = -999;
  }
  getPoints() {
    let delta = 0;
    for (const [statName, weight] of Object.entries(PLAYER_SCORING_RULES)) {
      const rawVal = Number(this[statName]) || 0;
      if (rawVal === 0) continue;
      const cap = STAT_CAPS[statName];
      const val = cap !== undefined ? Math.min(rawVal, cap) : rawVal;
      delta += val * weight;
    }
    return +delta.toFixed(2);
  }
};
class TeamStats {
  constructor() {
    this.possession = 0;
    this.players = {};
  }
  resetStats() {
    this.possession = 0;
    for (const playerId in this.players) {
      delete this.players[playerId];
    };
  }
};
class Penalty {
  constructor() {
    this.groups = [[], []];
    this.results = [[], []];
  }
  getTurn() {
    return this.results[0].length - this.results[1].length;
  }
  getPenaltyWinner() {
    if (this.results[0].length > 5) {
      if (this.results[0].length != this.results[1].length) return null;
      if (this.results[0].at(-1) == this.results[1].at(-1)) return null;
      return this.results[0].at(-1) ? 1 : 2;
    };

    if (this.results[0].filter(result => result).length > 5 - this.results[1].filter(result => !result).length) {
      return 1;
    } else if (this.results[1].filter(result => result).length > 5 - this.results[0].filter(result => !result).length) {
      return 2;
    };
    return null;
  }
  getPenaltyTakers() {
    let turn = this.getTurn();
    return [this.groups[turn].at(this.results[1].length % this.groups[turn].length), this.groups[turn ^ 1].at(-1)];
  }
  push(result) {
    this.results[this.getTurn()].push(result);
  }
  clear() {
    this.groups = [[], []];
    this.results = [[], []];
  }
};
class Game {
  constructor() {
    this.teams = {
      1: new TeamStats(),
      2: new TeamStats(),
    };
    this.penalty = new Penalty();
    this.ballRecords = [];
    this.scoreSnapshot = { 1: 0, 2: 0 };
    this.matchDuration = 0;
  }
  getStats() {
    let stats = {
      possession: [50, 50],
      passes: [0, 0],
      shotsOnTarget: [0, 0],
      xg: [0, 0],
    };
    if (this.teams[1].possession + this.teams[2].possession !== 0) {
      stats.possession[0] = ~~(this.teams[1].possession / (this.teams[1].possession + this.teams[2].possession) * 100);
      stats.possession[1] = 100 - stats.possession[0];
    }
    for (let i = 0; i < 2; i++) {
      for (const player of Object.values(this.teams[i + 1].players)) {
        stats.passes[i] += player.passes;
        stats.shotsOnTarget[i] += player.shotsOnTarget;
        stats.xg[i] += player.xg || 0;
      }
      stats.xg[i] = +stats.xg[i].toFixed(2);
    }
    return stats;
  }
  resetBallRecords() {
    this.ballRecords = [];
  }
  reset() {
    this.resetBallRecords();
    this.penalty.clear();
    this.teams[1].resetStats();
    this.teams[2].resetStats();
    this.scoreSnapshot = { 1: 0, 2: 0 };
    this.matchDuration = 0;
  }
};
class BallColor {
  constructor() {
    this.index = 0;
  }
  getColor() {
    this.index++;
    return BALL_COLORS[this.index % BALL_COLORS.length];
  }
}
class Surrender {
  constructor() {
    this.votes = [new Set, new Set];
  }
  surrender(teamId, byCaptain = false) {
    isPlaying = false;
    let scores = room.getScores();
    prevScore = `${scores.red}-${scores.blue}`;
    surrenderedTeam = teamId; // LƯU LẠI ID CỦA ĐỘI VỪA ĐẦU HÀNG
    surrenderByCaptain = byCaptain ? teamId : 0; // Đánh dấu nếu đội trưởng tự ý đầu hàng
    handlePostGame(getOppositeTeamId(teamId));
    room.stopGame();
    room.sendAnnouncement(`🏴 Đội ${TEAM_NAMES[teamId]} đã xin chui háng`, null, 0x00FFFF, "small-italic", 0)
  }
  vote(player) {
    if (player.team == 0) return;
    if (isCaptain(player.id)) {
      this.surrender(player.team, true);
      return; // 🎯 VÁ LỖI: Thêm return để ngắt ngay lập tức, không in ra thông báo đếm phiếu thừa thãi nữa!
    }

    this.votes[player.team - 1].add(player.id);
    let count = 0;
    for (const voterId of this.votes[player.team - 1]) {
      let voter = room.getPlayer(voterId);
      if (voter && (voter.team == player.team)) count++;
    };
    room.sendAnnouncement(`${player.name} đã bỏ phiếu chui háng cho ${TEAM_NAMES[player.team]} (${count}/${MIN_VOTES_FOR_SURRENDER})`, null, GREEN, "small", 0);

    if (count >= MIN_VOTES_FOR_SURRENDER) this.surrender(player.team, false);
  }
  hasVoted(player) {
    if (player.team == 0) return false;
    return this.votes[player.team - 1].has(player.id);
  }
  reset() {
    this.votes.every((votes) => votes.clear());
  }
}

var commands = {
  help: [helpFunc, ["rand", "pick"], ROLE.PLAYER, false],
  discord: [discordFunc, ["rand", "pick"], ROLE.PLAYER, false],
  bb: [byeFunc, ["rand", "pick"], ROLE.PLAYER, false],
  stat: [showStatsFunc, ["rand", "pick"], ROLE.PLAYER, false],
  rankcard: [rankCardFunc, ["rand", "pick"], ROLE.PLAYER, false],
  rc: [rankCardFunc, ["rand", "pick"], ROLE.PLAYER, false],
  rank: [showRankingsFunc, ["rand", "pick"], ROLE.PLAYER, false],
  kickafk: [kickAfkFunc, ["rand", "pick"], ROLE.PLAYER, false],
  spec: [specFunc, ["rand", "pick"], ROLE.PLAYER, false],
  login: [loginFunc, ["rand", "pick"], ROLE.PLAYER, false],
  afk: [afkFunc, ["rand", "pick"], ROLE.PLAYER, false],
  afks: [showAfksFunc, ["rand", "pick"], ROLE.PLAYER, false],
  predict: [predictFunc, ["rand", "pick"], ROLE.PLAYER, false],
  captains: [listCaptainsFunc, ["pick"], ROLE.PLAYER, false],
  surrender: [surrenderFunc, ["pick"], ROLE.PLAYER, false],
  leavecap: [leaveCaptainFunc, ["pick"], ROLE.PLAYER, true],
  adjustsize: [adjustSizeFunc, ["rand", "pick"], ROLE.PLAYER, false],
  yellow: [yellowCardFunc, ["rand", "pick"], ROLE.ADMIN, false],
  clearyellow: [clearYellowCardFunc, ["rand", "pick"], ROLE.ADMIN, false],
  mute: [muteFunc, ["rand", "pick"], ROLE.ADMIN, false],
  unmute: [unmuteFunc, ["rand", "pick"], ROLE.ADMIN, false],
  clearmutes: [clearMutesFunc, ["rand", "pick"], ROLE.ADMIN, false],
  ban: [banFunc, ["rand", "pick"], ROLE.ADMIN, false],
  bans: [showBansFunc, ["rand", "pick"], ROLE.ADMIN, false],
  unban: [unbanFunc, ["rand", "pick"], ROLE.ADMIN, false],
  clearbans: [clearBansFunc, ["rand", "pick"], ROLE.ADMIN, false],
  lock: [lockFunc, ["rand", "pick"], ROLE.ADMIN, false],
  unlock: [unlockFunc, ["rand", "pick"], ROLE.ADMIN, false],
  assigncap: [assignCaptainFunc, ["pick"], ROLE.ADMIN, false],
  buff: [buffStarFunc, ["rand", "pick"], ROLE.SUPER_ADMIN, false],
  seteffect: [setEffectFunc, ["rand", "pick"], ROLE.PLAYER, false],
  effects: [listEffectsFunc, ["rand", "pick"], ROLE.PLAYER, false],
  testdiscord: [testDiscordFunc, ["rand", "pick"], ROLE.SUPER_ADMIN, false],
  top: [checkTopFunc, ["rand", "pick"], ROLE.PLAYER, false],
  resetday: [resetDayFunc, ["rand", "pick"], ROLE.SUPER_ADMIN, false],
  report: [reportFunc, ["rand", "pick"], ROLE.PLAYER, false], // Lệnh báo cáo lỗi room
  role: [roleFunc, ["rand", "pick"], ROLE.PLAYER, false], // Lệnh xem danh sách role
  clan: [clanFunc, ["rand", "pick"], ROLE.PLAYER, false],
  huongdan: [huongdanFunc, ["rand", "pick"], ROLE.PLAYER, false],
  web: [webFunc, ["rand", "pick"], ROLE.PLAYER, false],
  t: [teamChatFunc, ["rand", "pick"], ROLE.PLAYER, false],
};
var identities = {};
var adminAuths = new Set();
var afkList = new Set([0]);
var afkEnteredAt = new Map();
var specUsedAt = new Map();
var playerMutes = (() => {
  try {
    let data = JSON.parse(localStorage.getItem("player_mutes")) || {};
    let now = Date.now();
    let changed = false;
    for (const key of Object.keys(data)) {
      let entry = data[key];
      if (!entry || (entry.expiresAt > 0 && now >= entry.expiresAt)) {
        delete data[key];
        changed = true;
      }
    }
    if (changed) localStorage.setItem("player_mutes", JSON.stringify(data));
    return data;
  } catch (e) {
    return {};
  }
})();

function saveMutes() {
  try {
    localStorage.setItem("player_mutes", JSON.stringify(playerMutes));
  } catch (e) { }
}

function getPlayerMuteKeys(playerId) {
  let keys = [];
  let auth = typeof getAuth === "function" ? getAuth(playerId) : null;
  let conn = (typeof identities !== "undefined" && identities[playerId]) ? identities[playerId][1] : null;
  if (auth) keys.push(auth);
  if (conn && !keys.includes(conn)) keys.push(conn);
  if (keys.length === 0) keys.push(String(playerId));
  return keys;
}

function getMuteEntry(playerId) {
  let keys = getPlayerMuteKeys(playerId);
  let now = Date.now();
  for (const key of keys) {
    let entry = playerMutes[key];
    if (!entry) continue;
    if (entry.expiresAt > 0 && now >= entry.expiresAt) {
      unmutePlayer(playerId);
      return null;
    }
    return entry;
  }
  return null;
}

function setPlayerMute(playerId, minutes, reason, playerName) {
  let keys = getPlayerMuteKeys(playerId);
  let expiresAt = minutes > 0 ? Date.now() + minutes * 60 * 1000 : 0;
  let entry = { expiresAt, reason: reason || "", name: playerName || "" };
  for (const key of keys) {
    playerMutes[key] = entry;
  }
  saveMutes();
}

function unmutePlayer(playerId) {
  let keys = getPlayerMuteKeys(playerId);
  let changed = false;
  for (const key of keys) {
    if (key in playerMutes) {
      delete playerMutes[key];
      changed = true;
    }
  }
  if (changed) saveMutes();
}

function clearAllMutes() {
  playerMutes = {};
  saveMutes();
}

var banList = [];
var persistentBans = (() => {
  try {
    let data = JSON.parse(localStorage.getItem("player_bans")) || [];
    let now = Date.now();
    let filtered = data.filter(b => b && (!b.expiresAt || now < b.expiresAt));
    if (filtered.length !== data.length) {
      localStorage.setItem("player_bans", JSON.stringify(filtered));
    }
    return filtered;
  } catch (e) {
    return [];
  }
})();

function savePersistentBans() {
  try {
    localStorage.setItem("player_bans", JSON.stringify(persistentBans));
  } catch (e) { }
}

function pruneExpiredBans() {
  let now = Date.now();
  let next = persistentBans.filter(b => b && (!b.expiresAt || now < b.expiresAt));
  if (next.length !== persistentBans.length) {
    persistentBans = next;
    savePersistentBans();
  }
}

function addPersistentBan({ id, name, auth, conn, reason, hours }) {
  pruneExpiredBans();
  persistentBans = persistentBans.filter(b =>
    !((conn && b.conn === conn) || (auth && b.auth === auth))
  );
  let expiresAt = hours > 0 ? Date.now() + hours * 60 * 60 * 1000 : 0;
  persistentBans.push({
    id,
    name: name || ("ID " + id),
    auth: auth || null,
    conn: conn || null,
    reason: reason || "",
    expiresAt,
  });
  savePersistentBans();
}

function removePersistentBanById(playerId) {
  let target = persistentBans.find(b => b.id == playerId);
  let before = persistentBans.length;
  persistentBans = persistentBans.filter(b => {
    if (b.id == playerId) return false;
    if (target && target.conn && b.conn === target.conn) return false;
    if (target && target.auth && b.auth === target.auth) return false;
    return true;
  });
  if (persistentBans.length !== before) savePersistentBans();
}
var isPlaying = false;
var isPaused = false;
var isPicking = false;
var isGameOver = false;
var isTakingPenalty = false;
var postGameHandled = false;
var isChatLocked = false;
var winningStreak = 0;
var prevWinner = 1;
var pickTurn = 0;
var captains = { 1: 0, 2: 0 };
var kits = { red: null, blue: null };
var prevScore = null;
var predictions = {};
var warnings = (() => {
  try {
    let data = JSON.parse(localStorage.getItem("player_warnings")) || {};
    let now = Date.now();
    let changed = false;
    for (const key of Object.keys(data)) {
      let entry = data[key];
      if (!entry || typeof entry !== "object" || (now - entry.lastWarnedAt >= WARNING_RESET_MS)) {
        delete data[key];
        changed = true;
      }
    }
    if (changed) localStorage.setItem("player_warnings", JSON.stringify(data));
    return data;
  } catch (e) {
    return {};
  }
})();

function saveWarnings() {
  try {
    localStorage.setItem("player_warnings", JSON.stringify(warnings));
  } catch (e) { }
}

function getWarningCount(playerConn) {
  let entry = warnings[playerConn];
  if (!entry) return 0;
  if (typeof entry === "number") {
    entry = { count: entry, lastWarnedAt: Date.now() };
    warnings[playerConn] = entry;
    saveWarnings();
    return entry.count;
  }
  if (Date.now() - entry.lastWarnedAt >= WARNING_RESET_MS) {
    delete warnings[playerConn];
    saveWarnings();
    return 0;
  }
  return entry.count || 0;
}

function addWarning(playerConn) {
  let next = getWarningCount(playerConn) + 1;
  warnings[playerConn] = { count: next, lastWarnedAt: Date.now() };
  saveWarnings();
  return next;
}

function clearWarnings(playerConn) {
  if (playerConn in warnings) {
    delete warnings[playerConn];
    saveWarnings();
  }
}
var lastMessages = [];
var game = new Game;
var surrenderVoter = new Surrender;
var stadium = {
  goalLine: { x: 0, y: 0 },
  ballRadius: 0,
  playerRadius: 0,
};
var timeouts = {
  toPick: null,
  toTakePenalty: null,
  toAct: {},
  toQuitAfk: {},
};
var selectedCaptain = null;
var quotes = [];
var currentStadium = null;
var ballColor = new BallColor();

var room = HBInit({
  roomName: ROOM_NAME,
  maxPlayers: 30,
  playerName: "BLV Niko Bellic",
  public: PUBLIC,
  geo: { "code": "VN", "lat": 21.0285, "lon": 105.8542 },
  token: window.HAXBALL_TOKEN // <--- SỬA LẠI ĐÚNG NHƯ THẾ NÀY
});

// ==========================================
// HỆ THỐNG CLAN (BANG HỘI)
// ==========================================
let clans = JSON.parse(localStorage.getItem("haxball_clans") || "{}");
let clanProposals = JSON.parse(localStorage.getItem("haxball_clan_proposals") || "{}");

function saveClans() {
  localStorage.setItem("haxball_clans", JSON.stringify(clans));
  if (typeof scheduleClanSync === "function") scheduleClanSync();
}
function saveClanProposals() {
  localStorage.setItem("haxball_clan_proposals", JSON.stringify(clanProposals));
}

function getUtf8ByteLength(str) {
  let s = String(str || "");
  if (typeof Buffer !== "undefined") return Buffer.byteLength(s, "utf8");
  if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(s).length;
  return unescape(encodeURIComponent(s)).length;
}

function splitLongLineForChat(line, maxBytes) {
  if (getUtf8ByteLength(line) <= maxBytes) return [line];
  let sep = line.includes("  |  ") ? "  |  " : " ";
  let tokens = line.split(sep);
  let out = [];
  let cur = "";
  for (let tok of tokens) {
    let candidate = cur ? `${cur}${sep}${tok}` : tok;
    if (getUtf8ByteLength(candidate) <= maxBytes) {
      cur = candidate;
      continue;
    }
    if (cur) {
      out.push(cur);
      cur = "";
    }
    if (getUtf8ByteLength(tok) <= maxBytes) {
      cur = tok;
    } else {
      let piece = "";
      for (let ch of Array.from(tok)) {
        if (getUtf8ByteLength(piece + ch) > maxBytes) {
          if (piece) out.push(piece);
          piece = ch;
        } else {
          piece += ch;
        }
      }
      cur = piece;
    }
  }
  if (cur) out.push(cur);
  return out;
}

function sendSafeAnnouncement(text, targetId, color, style = "small-bold", sound = 1, maxBytes = 650) {
  let rawLines = String(text || "").split("\n");
  let lines = [];
  for (let line of rawLines) {
    lines.push(...splitLongLineForChat(line, maxBytes));
  }
  let chunks = [];
  let cur = "";
  for (let line of lines) {
    let candidate = cur ? `${cur}\n${line}` : line;
    if (getUtf8ByteLength(candidate) <= maxBytes) {
      cur = candidate;
    } else {
      if (cur) chunks.push(cur);
      cur = line;
    }
  }
  if (cur) chunks.push(cur);
  for (let i = 0; i < chunks.length; i++) {
    room.sendAnnouncement(chunks[i], targetId, color, style, i === 0 ? sound : 0);
  }
}

function paginateItems(items, rawPage, perPage) {
  let totalPages = Math.max(1, Math.ceil(items.length / perPage));
  let parsed = parseInt(rawPage, 10);
  let page = (!isNaN(parsed) && parsed >= 1) ? Math.min(parsed, totalPages) : 1;
  let startIndex = (page - 1) * perPage;
  return { page, totalPages, startIndex, slice: items.slice(startIndex, startIndex + perPage) };
}

const CLAN_DEFAULT_ELO = 1200;
const CLAN_LEAVE_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const CLAN_INACTIVE_DAYS = 30;
const CLAN_PRESTIGE_STEP_EXP = 5000;
const CLAN_LEVELS = [
  { level: 1, exp: 0, maxMembers: 10, maxRivals: 1, unlock: "Tag [TAG], Clan War tính Elo (>=5 TV)" },
  { level: 2, exp: 300, maxMembers: 14, maxRivals: 1, unlock: "Lời chào Clan (!clan motd)" },
  { level: 3, exp: 800, maxMembers: 18, maxRivals: 1, unlock: "Đổi màu chat Clan (!clan doimau)" },
  { level: 4, exp: 1600, maxMembers: 22, maxRivals: 1, unlock: "Đổi icon Clan (!clan doiicon)" },
  { level: 5, exp: 2800, maxMembers: 26, maxRivals: 1, unlock: "Áo đấu Clan (!clan ao)" },
  { level: 6, exp: 4500, maxMembers: 30, maxRivals: 1, unlock: "Tự duyệt tuyển theo sao (!clan tuyen)" },
  { level: 7, exp: 6500, maxMembers: 34, maxRivals: 2, unlock: "Khung Tag đặc biệt (!clan khung)" },
  { level: 8, exp: 9000, maxMembers: 38, maxRivals: 2, unlock: "Hiệu ứng bàn thắng Clan (!clan hieuung)" },
  { level: 9, exp: 12000, maxMembers: 42, maxRivals: 3, unlock: "Tối đa 3 kẻ thù + Huy hiệu cấp trên BXH" },
  { level: 10, exp: 16000, maxMembers: 50, maxRivals: 3, unlock: "Clan Huyền Thoại + Vinh danh đầu trận & Cấp vô hạn (+5.000 EXP/cấp)" },
];
const CLAN_FRAMES = {
  default: ["[", "]"],
  bold: ["【", "】"],
  corner: ["『", "』"],
  angle: ["⟨", "⟩"],
  guillemet: ["«", "»"],
};
var activeMatchTeamClans = { 1: null, 2: null };

function getClanLevelByExp(exp) {
  let e = Math.max(0, Number(exp) || 0);
  if (e >= CLAN_LEVELS[CLAN_LEVELS.length - 1].exp) {
    return 10 + Math.floor((e - CLAN_LEVELS[CLAN_LEVELS.length - 1].exp) / CLAN_PRESTIGE_STEP_EXP);
  }
  for (let i = CLAN_LEVELS.length - 1; i >= 0; i--) {
    if (e >= CLAN_LEVELS[i].exp) return CLAN_LEVELS[i].level;
  }
  return 1;
}

function getClanLevel(c) {
  return Math.max((c && c.level) || 1, getClanLevelByExp((c && c.exp) || 0));
}

function getClanMaxMembers(level) {
  if (level >= 10) return CLAN_LEVELS[9].maxMembers;
  return CLAN_LEVELS[Math.max(1, level) - 1].maxMembers;
}

function getClanMaxRivals(level) {
  if (level >= 10) return CLAN_LEVELS[9].maxRivals;
  return CLAN_LEVELS[Math.max(1, level) - 1].maxRivals;
}

function getClanNextLevelExp(level) {
  if (level < 10) return CLAN_LEVELS[level].exp;
  return CLAN_LEVELS[9].exp + (level - 9) * CLAN_PRESTIGE_STEP_EXP;
}

function getClanLevelBadge(level) {
  if (level >= 10) return "👑";
  if (level >= 9) return "💠";
  if (level >= 7) return "⭐";
  if (level >= 5) return "🔹";
  return "";
}

function getClanFramePair(c) {
  let key = (c && c.frame && CLAN_FRAMES[c.frame]) ? c.frame : "default";
  return CLAN_FRAMES[key];
}

function formatClanTagDisplay(tag, c) {
  let [open, close] = getClanFramePair(c);
  let icon = (c && c.icon) ? c.icon : "";
  return `${open}${icon}${tag}${close}`;
}

function getClanLeaveCooldownRemaining(stats) {
  if (!stats || !stats.clanLeftAt) return 0;
  return Math.max(0, CLAN_LEAVE_COOLDOWN_MS - (Date.now() - stats.clanLeftAt));
}

function formatDurationShort(ms) {
  let totalMin = Math.max(1, Math.ceil(ms / 60000));
  let h = Math.floor(totalMin / 60);
  let m = totalMin % 60;
  return h > 0 ? `${h}g ${m}p` : `${m}p`;
}

function colorDistanceRgb(c1, c2) {
  let r1 = (c1 >> 16) & 0xFF, g1 = (c1 >> 8) & 0xFF, b1 = c1 & 0xFF;
  let r2 = (c2 >> 16) & 0xFF, g2 = (c2 >> 8) & 0xFF, b2 = c2 & 0xFF;
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

function findContrastingKit(primaryHex) {
  for (let i = 0; i < TEAM_COLORS.length; i++) {
    let candidate = TEAM_COLORS[i][1];
    if (colorDistanceRgb(primaryHex, candidate[2][0]) >= 160) return candidate;
  }
  return TEAM_COLORS[0][1];
}

function applyClanKits(redClanTag, blueClanTag) {
  if (!stadium || stadium.name !== "5v5") return;
  let c1 = (redClanTag && clans[redClanTag]) ? clans[redClanTag] : null;
  let c2 = (blueClanTag && clans[blueClanTag]) ? clans[blueClanTag] : null;
  let k1 = (c1 && getClanLevel(c1) >= 5 && c1.kit && Array.isArray(c1.kit.colors) && c1.kit.colors.length > 0)
    ? [c1.kit.angle || 0, c1.kit.textColor ?? 0xFFFFFF, c1.kit.colors]
    : null;
  let k2 = (c2 && getClanLevel(c2) >= 5 && c2.kit && Array.isArray(c2.kit.colors) && c2.kit.colors.length > 0)
    ? [c2.kit.angle || 0, c2.kit.textColor ?? 0xFFFFFF, c2.kit.colors]
    : null;
  if (!k1 && !k2) return;

  if (k1 && k2) {
    kits.red = k1;
    kits.blue = (colorDistanceRgb(k1[2][0], k2[2][0]) < 130) ? findContrastingKit(k1[2][0]) : k2;
  } else if (k1) {
    kits.red = k1;
    if (!kits.blue || colorDistanceRgb(k1[2][0], kits.blue[2][0]) < 130) {
      kits.blue = findContrastingKit(k1[2][0]);
    }
  } else {
    kits.blue = k2;
    if (!kits.red || colorDistanceRgb(k2[2][0], kits.red[2][0]) < 130) {
      kits.red = findContrastingKit(k2[2][0]);
    }
  }

  room.setTeamColors(1, ...kits.red);
  room.setTeamColors(2, ...kits.blue);
  room.sendAnnouncement(
    `👕 Áo đấu Clan: ${k1 ? `[${redClanTag}]` : "Mặc định"} 🆚 ${k2 ? `[${blueClanTag}]` : "Mặc định"}`,
    null, 0x00FFFF, "small-bold", 0
  );
}

var prevWinner = 1;
var surrenderedTeam = 0; // Biến lưu vết đội nào đã đầu hàng
var surrenderByCaptain = 0; // Biến lưu vết nếu đội trưởng tự ý đầu hàng đơn phương
var matchSubInTimes = {}; // Lưu thời gian vào sân của từng auth (giúp bảo vệ late sub)

// ===== Anti Defender Rank Script (Bản Tàng Hình Tối Ưu & Đẩy Lùi) =====
const MAX_CB_PLAYERS = 4; // Tối đa 4 người được lui về thủ

function checkCbLimit() {
  if (!isPlaying || MAX_CB_PLAYERS == 0) return;
  if (stadium && stadium.name && stadium.name !== "5v5") return;

  const allPlayers = room.getPlayerList();
  const redPlayers = [];
  const bluePlayers = [];
  for (let i = 0; i < allPlayers.length; i++) {
    const p = allPlayers[i];
    if (p.team === 1) redPlayers.push(p);
    else if (p.team === 2) bluePlayers.push(p);
  }
  if (redPlayers.length < 4 || bluePlayers.length < 4) return;

  const disc1 = room.getDiscProperties(1);
  const disc3 = room.getDiscProperties(3);
  if (!disc1 || !disc3) return;

  const redLimitX = disc1.x;
  const blueLimitX = disc3.x;

  let redCount = 0;
  const redProps = new Array(redPlayers.length);
  for (let i = 0; i < redPlayers.length; i++) {
    const p = redPlayers[i];
    const props = room.getPlayerDiscProperties(p.id);
    redProps[i] = props;
    if (props && p.position && (p.position.x - props.radius <= redLimitX - 0.1)) {
      redCount++;
    }
  }

  let blueCount = 0;
  const blueProps = new Array(bluePlayers.length);
  for (let i = 0; i < bluePlayers.length; i++) {
    const p = bluePlayers[i];
    const props = room.getPlayerDiscProperties(p.id);
    blueProps[i] = props;
    if (props && p.position && (p.position.x + props.radius >= blueLimitX + 0.1)) {
      blueCount++;
    }
  }

  const redFull = redCount >= MAX_CB_PLAYERS;
  for (let i = 0; i < redPlayers.length; i++) {
    const p = redPlayers[i];
    const props = redProps[i];
    if (!props || !p.position) continue;
    const targetGroup = (redFull && p.position.x - props.radius > redLimitX - 0.1) ? 536870914 : 2;
    if (props.cGroup !== targetGroup) {
      room.setPlayerDiscProperties(p.id, { cGroup: targetGroup });
    }
  }

  const disc2 = room.getDiscProperties(2);
  const targetY2 = redFull ? 350 : -350;
  if (disc2 && Math.abs(disc2.y - targetY2) > 0.5) {
    room.setDiscProperties(2, { y: targetY2 });
  }

  const blueFull = blueCount >= MAX_CB_PLAYERS;
  for (let i = 0; i < bluePlayers.length; i++) {
    const p = bluePlayers[i];
    const props = blueProps[i];
    if (!props || !p.position) continue;
    const targetGroup = (blueFull && p.position.x + props.radius < blueLimitX + 0.1) ? 1073741828 : 4;
    if (props.cGroup !== targetGroup) {
      room.setPlayerDiscProperties(p.id, { cGroup: targetGroup });
    }
  }

  const disc4 = room.getDiscProperties(4);
  const targetY4 = blueFull ? 350 : -350;
  if (disc4 && Math.abs(disc4.y - targetY4) > 0.5) {
    room.setDiscProperties(4, { y: targetY4 });
  }
}


let tickCounter = 0;

room.onGameTick = function () {
  if (!isPlaying) return;

  // =========================================================================
  // ⚡ MỨC 1: HỆ THỐNG ANTI-CB (Chạy 60Hz mỗi tick để chặn chuẩn xác)
  // =========================================================================
  if (typeof checkCbLimit === "function") {
    checkCbLimit();
  }

  tickCounter++;
  // Reset bộ đếm để tránh tràn RAM khi cắm máy lâu ngày
  if (tickCounter >= 60) tickCounter = 0;

  if (tickCounter % 2 === 0) trackBodyBlocks();

  // =========================================================================
  // ⚡ MỨC 2: CẬP NHẬT ANTI-GHOST & CHỐNG KICK OAN AFK (Chạy đúng 1 lần/giây)
  // =========================================================================
  if (tickCounter === 0) {
    // Bỏ qua theo dõi AFK ở map Practice (training)
    if (stadium && stadium.name && stadium.name.includes("training")) {
      if (typeof clearAfkRecords === "function") clearAfkRecords();
    }

    let players = room.getPlayerList();
    for (let i = 0; i < players.length; i++) {
      let p = players[i];
      if (p.team === 0) continue;

      let props = room.getPlayerDiscProperties(p.id);

      // 🛡️ ANTI-GHOST: Chỉ đảm bảo cMask luôn có bit 1 (chạm được Bóng)
      if (props && (props.cMask & 1) === 0) {
        room.setPlayerDiscProperties(p.id, {
          cMask: props.cMask | 1
        });
      }
    }
  }
};
// ==========================================================
// 🎯 MÁY QUÉT VỊ TRÍ / THỜI LƯỢNG (1Hz)
// ==========================================================
setInterval(() => {
  if (!isStatsTrackableMatch()) return;
  game.matchDuration++;

  const players = room.getPlayerList();
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    if ((p.team !== 1 && p.team !== 2) || !p.position) continue;

    const pStats = getGameStats(p, p.team);
    pStats.playSeconds++;
    pStats.positionSum += p.position.x;
    pStats.positionTicks++;
    pStats.meanPosition = pStats.positionSum / pStats.positionTicks;
  }
}, 1000);
function getVotesNeeded() {
  if (!stadium || !stadium.name) return 6; // Đề phòng lỗi chưa tải map
  if (stadium.name.includes("1v1")) return 2;
  if (stadium.name.includes("3v3")) return 3;
  return 6; // Các map còn lại (5v5...)
}

function setEffectFunc(value, player) {
  let auth = getAuth(player.id);
  if (!auth) return false;

  let stats = getStats(auth);
  let points = stats.points || 0;
  let isSuperAdmin = isSuperAdminPlayer(player, auth);

  // 🛑 CHỐT CHẶN: Dưới 50 sao chưa mở bậc chọn hiệu ứng
  if (!isSuperAdmin && points < EFFECT_TIERS[0].minPoints) {
    room.sendAnnouncement(`❌ Cần ${EFFECT_TIERS[0].minPoints}★ để tự chọn hiệu ứng (hiện có: ${points}★). Gõ !effects để xem lộ trình mở khóa.`, player.id, 0xFF4444, "bold", 1);
    return false;
  }

  if (!value || value.trim() === "") {
    room.sendAnnouncement("Cú pháp: !seteffect <số|random> (xem số bằng !effects).", player.id, 0x00FFFF, "bold", 1);
    return false;
  }

  let unlocked = getUnlockedEffectIds(points, isSuperAdmin);

  if (value.toLowerCase() === "random") {
    stats.effectId = -1;
    delete stats.auth;
    localStorage.setItem(auth, JSON.stringify(stats));
    invalidatePlayerStatsCache();
    room.sendAnnouncement(`🎲 Đã đặt hiệu ứng ghi bàn về NGẪU NHIÊN (trong ${unlocked.length} hiệu ứng đã mở).`, player.id, GREEN);
    return false;
  }

  let effectId = parseInt(value);
  if (isNaN(effectId) || effectId < 0 || effectId >= EFFECT_NAMES.length) {
    room.sendAnnouncement(`Vui lòng nhập ID từ 0 đến ${EFFECT_NAMES.length - 1}, hoặc 'random'. Gõ !effects để xem danh sách.`, player.id, RED);
    return false;
  }

  let tier = getEffectTierById(effectId);
  if (!isSuperAdmin && points < tier.minPoints) {
    room.sendAnnouncement(`🔒 [${effectId}] ${EFFECT_NAMES[effectId]} thuộc bậc ${tier.icon} ${tier.name} — cần ${tier.minPoints}★ (hiện có: ${points}★).`, player.id, 0xFF4444, "bold", 1);
    return false;
  }

  stats.effectId = effectId;
  delete stats.auth;
  localStorage.setItem(auth, JSON.stringify(stats));
  invalidatePlayerStatsCache();

  let effectName = EFFECT_NAMES[effectId];
  room.sendAnnouncement(`✅ Đã chọn hiệu ứng [${effectId}] ${effectName} (${tier.icon} ${tier.name}).`, player.id, GREEN, "bold", 2);

  return false;
}

function listEffectsFunc(value, player) {
  let auth = getAuth(player.id);
  if (!auth) return false;

  let stats = getStats(auth);
  let points = stats.points || 0;
  let isSuperAdmin = isSuperAdminPlayer(player, auth);
  let unlocked = getUnlockedEffectIds(points, isSuperAdmin);

  if (!isSuperAdmin && points < EFFECT_TIERS[0].minPoints) {
    let curName = "Chưa mở";
    if (points >= STARTER_EFFECTS[0].minPoints) {
      for (let i = 0; i < STARTER_EFFECTS.length; i++) {
        if (points >= STARTER_EFFECTS[i].minPoints) curName = STARTER_EFFECTS[i].name;
      }
    }
    room.sendAnnouncement(`✨ KHO HIỆU ỨNG (${points}★ — Hiện tại: ${curName}) — Tự chọn từ 50★:`, player.id, YELLOW, "bold", 0);
    room.sendAnnouncement("🌱 Tân Thủ (tự mở): 5★ Tia Sáng • 15★ Pháo Giấy • 25★ Nhảy Mừng • 35★ Vòng Sáng Đội", player.id, 0x90EE90, "small-bold", 0);
  } else {
    room.sendAnnouncement(`✨ KHO HIỆU ỨNG (${unlocked.length}/${EFFECT_NAMES.length} đã mở | ${points}★) — Chọn: !seteffect <ID|random>`, player.id, YELLOW, "bold", 0);
  }

  for (let i = 0; i < EFFECT_TIERS.length; i++) {
    let tier = EFFECT_TIERS[i];
    let isUnlocked = isSuperAdmin || points >= tier.minPoints;
    let status = isUnlocked ? "✅" : "🔒";
    let items = tier.ids.map(id => `[${id}] ${EFFECT_NAMES[id]}`).join(" • ");
    room.sendAnnouncement(
      `${status} ${tier.icon} ${tier.name} (${tier.minPoints}★): ${items}`,
      player.id,
      isUnlocked ? 0x00FFFF : 0xB0BEC5,
      "small-bold",
      0
    );
  }
  return false;
}


room.setTeamsLock(1);
room.setKickRateLimit(6, 0, 0);
loadStadium("training").then(_ => { room.startGame() });
setInterval(randomAnnouncement, NOTIFICATION_INTERVAL * 1000);
setInterval(randomGameStat, 2.5 * 60 * 1000);
setInterval(trackAfk, 30 * 1000);
if (MODE == "pick") setInterval(showSpecTable.bind(null), 12 * 1000);

// THÔNG BÁO NHẮC NHỞ NỘI QUY (Mỗi 15 phút)
setInterval(() => {
  if (room.getPlayerList().length === 0) return;
  room.sendAnnouncement("⚠️ Nội quy: Thi đấu fair-play, không toxic/xúc phạm/phá game (vi phạm sẽ bị Ban).", null, 0xFF6666, "small-bold", 0);
}, 15 * 60 * 1000);

// 🚨 NHẮC NHỞ LỆNH BÁO CÁO LỖI ROOM (Mỗi 45 phút)
setInterval(() => {
  if (room.getPlayerList().length === 0) return;
  room.sendAnnouncement("🚨 Gặp lỗi room? Dùng: !report <mô tả lỗi>", null, 0xFF6600, "small-bold", 0);
}, 45 * 60 * 1000);

// 🌐 THÔNG BÁO LINK WEB ĐỊNH KỲ (Mỗi 20 phút)
setInterval(() => {
  if (!WEB_API_URL || room.getPlayerList().length === 0) return;
  room.sendAnnouncement(`🌐 Xem BXH, Rank Card, Copy hiệu ứng & tạo lệnh Clan tại: ${WEB_API_URL} (gõ !web)`, null, 0x00E5FF, "small-bold", 0);
}, 20 * 60 * 1000);

async function loadStadium(name) {
  if ((isTakingPenalty && (name != "penalty")) || (name == currentStadium)) return;
  let _stadium = {
    "penalty": [PENALTY_STADIUM, 0, 0],
    "5v5": [STADIUM, SCORE_LIMIT, TIME_LIMIT],
    "3v3": [STADIUM_3v3, 5, 5],
    "1v1": [STADIUM_1v1, 5, 5],
    "training": [STADIUM_TRAINING, 0, 0],
  }[name];

  let wasPlaying = !!room.getScores();
  let oldStadium = currentStadium;

  room.stopGame();

  // Load nguyên bản chuỗi JSON của map
  room.setCustomStadium(_stadium[0]);
  room.setScoreLimit(_stadium[1]);
  room.setTimeLimit(_stadium[2]);

  currentStadium = name;
  stadium.name = name;

  // Phân tích Stadium mới để lấy thông số phục vụ cho logic của Bot
  let parsedStadium = JSON.parse(_stadium[0]);
  if (parsedStadium.goals && parsedStadium.goals.length != 0) {
    stadium.goalLine.x = Math.abs(parsedStadium.goals[0].p0[0]);
    stadium.goalLine.y = Math.abs(parsedStadium.goals[0].p0[1]);
  };
  stadium.ballRadius = (parsedStadium.ballPhysics && parsedStadium.ballPhysics.radius) || 10;
  stadium.playerRadius = (parsedStadium.playerPhysics && parsedStadium.playerPhysics.radius) || 15;

  if (name === "training") {
    isPicking = false;
    room.startGame();
  } else if (wasPlaying && !isPicking && name !== "penalty") {

    // 🎯 LIÊN THÔNG BẢN ĐỒ TOÀN DIỆN: Đưa cả "training" vào danh sách để tự động luân chuyển
    let playingMaps = ["training", "1v1", "3v3", "5v5"];

    if (playingMaps.includes(oldStadium) && playingMaps.includes(name)) {

      // 🎯 CHIẾN THUẬT TIỀN TRẢM HẬU TẤU: Cân bằng đội hình TRƯỚC khi Start Game
      let players = room.getPlayerList().filter(p => !afkList.has(p.id));
      let redTeam = players.filter(p => p.team === 1);
      let blueTeam = players.filter(p => p.team === 2);
      let specs = players.filter(p => p.team === 0);

      let baseMax = (name === "5v5") ? 5 : (name === "3v3") ? 3 : (name === "1v1") ? 2 : 5;
      let currentMax = Math.min(baseMax, Math.floor(players.length / 2));

      // 1. Cắt bớt người thừa đẩy ra Spec
      while (redTeam.length > currentMax) { let p = redTeam.pop(); room.setPlayerTeam(p.id, 0); specs.push(p); }
      while (blueTeam.length > currentMax) { let p = blueTeam.pop(); room.setPlayerTeam(p.id, 0); specs.push(p); }

      // 2. Bù người thiếu từ Spec vào sân
      while ((redTeam.length < currentMax || blueTeam.length < currentMax) && specs.length > 0) {
        let targetTeam = (redTeam.length <= blueTeam.length) ? 1 : 2;
        let p = specs.shift();
        room.setPlayerTeam(p.id, targetTeam);
        if (targetTeam === 1) redTeam.push(p); else blueTeam.push(p);
      }

      // 3. Xử lý đội hình lệch (nếu số lượng bị lẻ)
      while (redTeam.length - blueTeam.length >= 2) {
        let p = redTeam.pop();
        room.setPlayerTeam(p.id, 2);
        blueTeam.push(p);
      }
      while (blueTeam.length - redTeam.length >= 2) {
        let p = blueTeam.pop();
        room.setPlayerTeam(p.id, 1);
        redTeam.push(p);
      }

      // MỌI THỨ ĐÃ SẴN SÀNG -> BẤM NÚT START ĐỂ TẤT CẢ XUẤT HIỆN CÙNG LÚC!
      room.startGame();
    }

  }
}
// 🎯 HỆ THỐNG LUÂN CHUYỂN MAP TỰ ĐỘNG (ĐÃ FIX XUNG ĐỘT PAUSE PICK)

let _playerStatsCache = null;
let _playerStatsCacheAt = 0;
const PLAYER_STATS_CACHE_TTL_MS = 15000;

function invalidatePlayerStatsCache() {
  _playerStatsCache = null;
  _playerStatsCacheAt = 0;
}

function getPlayerStats() {
  let now = Date.now();
  if (_playerStatsCache && (now - _playerStatsCacheAt < PLAYER_STATS_CACHE_TTL_MS)) {
    return _playerStatsCache.slice();
  }
  let playerList = [];
  for (let i = 0; i < localStorage.length; i++) {
    var key = localStorage.key(i);
    if (!key || key.length != 43) continue;
    playerList.push(new PlayerReport({ ...getStats(key), auth: key }));
  };
  _playerStatsCache = playerList;
  _playerStatsCacheAt = now;
  return playerList.slice();
}


async function randomAnnouncement() {
  sendLogWebhook(logMsg);
  logMsg = "";
}

function randomGameStat() {
  let scores = room.getScores();
  if ((scores == null) || (scores.time < 60)) return;
  let fact;
  try {
    switch (getRandomInt(5)) {
      case 0:
        fact = `Kiểm soát bóng: 🟥 ${game.getStats().possession.map(possession => possession + "%").join(" - ")} 🟦`;
        break;
      case 1:
        let passes = game.getStats().passes;
        if (passes[0] + passes[1] == 0) return;
        fact = `Lượt chuyền bóng: 🟥 ${passes.join(" - ")} 🟦`;
        break;
      case 2:
        fact = `Sút trúng đích: 🟥 ${game.getStats().shotsOnTarget.join(" - ")} 🟦`;
        break;
      case 3:
        if (winningStreak < 3) return;
        fact = `Chuỗi bất bại của ${TEAM_NAMES[prevWinner]}: ${winningStreak}`;
        break;
      case 4:
        let topPasser = new PlayerStats();
        for (let teamId = 1; teamId < 3; teamId++) {
          for (const stats of Object.values(game.teams[teamId].players)) {
            if (stats.passes <= topPasser.passes) continue;
            topPasser = stats;
          };
        };
        if (topPasser.passes == 0) return;
        fact = `Thực hiện nhiều đường chuyền nhất: ${topPasser.name} (${topPasser.passes} đường chuyền)`;
    };
    room.sendAnnouncement(`⏩⏩    ${fact}    ⏪⏪`, null, 0xCF9FFF, "small-bold");
  } catch (e) { }
}

function getTag(name) {
  return "@" + name.replace(/ /g, "_");
}

// Tính độ dài chuỗi bằng thuật toán nội suy (Cực nhẹ, RAM tốn 0 MB)
function getDisplayLength(string) {
  let len = 0;
  for (let i = 0; i < string.length; i++) {
    // Ký tự thường tính 1, ký tự Kanji/Emoji/Có dấu tính 1.8
    len += string.charCodeAt(i) > 255 ? 1.8 : 1;
  }
  return Math.round(len);
}

function getRandomInt(rangeEnd) {
  return Math.floor(Math.random() * rangeEnd);
}

function randomChoice(array) {
  return array[getRandomInt(array.length)];
}

function convertToMeters(value) {
  return ~~(value / 37);
}

function getDistance(x, y) {
  return Math.sqrt(x ** 2 + y ** 2);
}

function getOppositeTeamId(id) {
  return (id == 1) ? 2 : (id == 2) ? 1 : 0;
}
async function sendLogWebhook(msg) {
  if (!DISCORD_LOG_WEBHOOK || msg.length == 0) return;
  try {
    await fetch(DISCORD_LOG_WEBHOOK, {
      method: "POST",
      body: JSON.stringify({ content: `\`\`\`${msg}\`\`\`` }),
      headers: {
        "Content-Type": "application/json",
      },
    });
  } catch (error) {
    return;
  };
}

// Gửi thông báo và File Replay lên Discord
async function sendWebhook(title, content, fields, attachments) {
  if (!DISCORD_WEBHOOK) return;
  try {
    await fetch(DISCORD_WEBHOOK, {
      method: "POST",
      body: JSON.stringify({
        embeds: [{
          color: 1752220,
          title: title,
          description: content,
          fields: fields,
        }],
      }),
      headers: {
        "Content-Type": "application/json",
      },
    });
  } catch (error) {
    console.error("Lỗi gửi text webhook: ", error);
    return;
  };

  if (!attachments) return;

  for (let i = 0; i < attachments.length; i++) {
    let attachment = attachments[i];
    if (!attachment[1]) continue;

    let form = new FormData();
    form.append(`files[${i}]`, new Blob([attachment[1]]), attachment[0]);

    // ĐÃ THÊM TRY...CATCH BẢO VỆ CHỐNG SẬP ROOM
    try {
      await fetch(DISCORD_WEBHOOK, {
        method: "POST",
        body: form,
      });
    } catch (error) {
      console.error("Mạng lag, gửi file Replay thất bại nhưng room vẫn an toàn!", error);
    }
  };
}

function log(msg) {
  console.log(msg);
  if (!DISCORD_LOG_WEBHOOK) return;
  logMsg += msg + "\n";
}

function reorderPlayers() {
  room.reorderPlayers(Array.from(afkList), false);
}

function getAuth(id) {
  if (identities[id] === undefined) return null; // Nếu không tìm thấy ID (như ID 0 của Bot) thì trả về null thay vì sập
  return identities[id][0];
}

function getConn(id) {
  if (identities[id] === undefined) return null;
  return identities[id][1] || null;
}

function getRole(player) {
  return player.admin ? ROLE.SUPER_ADMIN : adminAuths.has(getAuth(player.id)) ? ROLE.ADMIN : ROLE.PLAYER;
}

const parsedStatsCache = new Map();
const MAX_PARSED_STATS_CACHE = 3000;

function getSetting(id) {
  return new Setting(JSON.parse(localStorage.getItem(`setting_${getAuth(id)}`)));
}

function saveSetting(id, setting) {
  localStorage.setItem(`setting_${getAuth(id)}`, JSON.stringify(setting));
}

function getStats(auth) {
  if (!auth) return new PlayerReport(null);
  let raw = localStorage.getItem(auth);
  if (!raw) {
    parsedStatsCache.delete(auth);
    return new PlayerReport(null);
  }
  let cached = parsedStatsCache.get(auth);
  if (cached && cached.raw === raw) {
    return new PlayerReport(cached.data);
  }
  let data = JSON.parse(raw);
  if (parsedStatsCache.size >= MAX_PARSED_STATS_CACHE) {
    parsedStatsCache.delete(parsedStatsCache.keys().next().value);
  }
  parsedStatsCache.set(auth, { raw, data });
  return new PlayerReport(data);
}

function getGameStatsByAuth(teamId, auth, fallbackName = "") {
  if (!auth || (teamId !== 1 && teamId !== 2)) return new PlayerStats(fallbackName);
  if (game.teams[teamId].players[auth] === undefined) {
    game.teams[teamId].players[auth] = new PlayerStats(fallbackName);
  }
  return game.teams[teamId].players[auth];
}

function getGameStats(player, team) {
  if (!player || typeof player !== "object" || identities[player.id] === undefined) {
    return new PlayerStats(player && player.name ? player.name : "");
  }
  const auth = getAuth(player.id);
  try {
    if (isTakingPenalty && game.penalty) {
      if (game.penalty.groups[0].includes(player.id)) team = 1;
      else if (game.penalty.groups[1].includes(player.id)) team = 2;
      else team = team || player.team;
    } else {
      team = team || player.team;
    }
    return getGameStatsByAuth(team, auth, player.name);
  } catch (e) {
    return new PlayerStats(player.name);
  }
}

function getPlayerByName(value) {
  if (!value) return null;
  if (value.startsWith("@")) {
    return room.getPlayerList().find(player => getTag(player.name) == value);
  };
  value = value.toLowerCase();
  return room.getPlayerList().find(player => player.name.toLowerCase().includes(value));
}

function getNonAfkPlayers() {
  return room.getPlayerList().filter(player => !afkList.has(player.id));
}

function getSpectators() {
  return room.getPlayerList().filter(player => (player.team == 0) && !afkList.has(player.id));
}

function getPlayerByPos(number) {
  return getNonAfkPlayers().filter(player => player.team == 0)[number - 1];
}

function getFinalScoresSafe() {
  const s = room.getScores();
  if (s) return { 1: s.red, 2: s.blue };
  if (typeof prevScore === "string" && /^\d+-\d+$/.test(prevScore)) {
    const [r, b] = prevScore.split("-").map(Number);
    return { 1: r, 2: b };
  }
  return { 1: game.scoreSnapshot[1] || 0, 2: game.scoreSnapshot[2] || 0 };
}

function getMotm() {
  const participantsCount = Object.keys(game.teams[1].players).length + Object.keys(game.teams[2].players).length;
  if (participantsCount < MIN_PLAYERS_FOR_STATS * 2) return [null, new PlayerStats("")];

  const finalScores = getFinalScoresSafe();
  const matchDuration = game.matchDuration || 0;
  const minPlayRequired = Math.min(RATING_CONFIG.MIN_PLAY_SECONDS_MOTM, Math.floor(matchDuration * RATING_CONFIG.MIN_PLAY_RATIO_MOTM));

  let bestEligible = null;
  let bestFallback = null;

  const isBetterCandidate = (cand, best) => {
    if (!best) return true;
    if (cand.sortScore !== best.sortScore) return cand.sortScore > best.sortScore;
    if (cand.goalContrib !== best.goalContrib) return cand.goalContrib > best.goalContrib;
    if (cand.keyActions !== best.keyActions) return cand.keyActions > best.keyActions;
    if (cand.stats.touches !== best.stats.touches) return cand.stats.touches > best.stats.touches;
    return (cand.stats.playSeconds || 0) > (best.stats.playSeconds || 0);
  };

  for (let teamId = 1; teamId <= 2; teamId++) {
    const oppScore = finalScores[getOppositeTeamId(teamId)];
    const isWinner = (teamId === prevWinner);

    for (const [auth, stats] of Object.entries(game.teams[teamId].players)) {
      const res = computeMatchRating(stats, oppScore, { isWinner, matchDuration });

      stats.lastRating = res.rating;
      stats.lastBonusLabel = res.bonusLabel;

      const candidate = {
        auth,
        stats,
        sortScore: res.unclampedRating,
        goalContrib: (stats.goals || 0) + (stats.assists || 0),
        keyActions: (stats.stoppedShots || 0) + (stats.clearances || 0) + (stats.xgPrevented || 0),
      };

      if (isBetterCandidate(candidate, bestFallback)) bestFallback = candidate;
      const playedEnough = (matchDuration < 45) || ((stats.playSeconds || 0) >= minPlayRequired);
      if (playedEnough && isBetterCandidate(candidate, bestEligible)) bestEligible = candidate;
    }
  }

  const chosen = bestEligible || bestFallback;
  return chosen ? [chosen.auth, chosen.stats] : [null, new PlayerStats("")];
}

function formatMotmSummary(stats) {
  if (!stats || !stats.name) return "";
  const parts = [];
  if (stats.goals) parts.push(`⚽${stats.goals}`);
  if (stats.assists) parts.push(`👟${stats.assists}`);
  if (stats.xg >= 0.2) parts.push(`xG${stats.xg.toFixed(2)}`);
  if (stats.stoppedShots) parts.push(stats.xgPrevented > 0 ? `🧤${stats.stoppedShots}(${stats.xgPrevented.toFixed(2)}xG)` : `🧤${stats.stoppedShots}`);
  if (stats.clearances) parts.push(`🧹${stats.clearances}`);
  if (stats.progressivePasses) parts.push(`↗️${stats.progressivePasses}`);
  if (stats.ownGoals) parts.push(`OG${stats.ownGoals}`);
  const pts = (stats.lastRating !== undefined)
    ? stats.lastRating.toFixed(1)
    : Math.max(RATING_CONFIG.MIN_RATING, Math.min(RATING_CONFIG.MAX_RATING, RATING_CONFIG.BASE_RATING + stats.getPoints())).toFixed(1);
  return `${stats.name}: ${pts}/10${stats.lastBonusLabel || ""}${parts.length ? ` | ${parts.join(" ")}` : ""}`;
}

function getPredictionWinners() {
  return (predictions[prevScore] || []).reduce(function (players, id) {
    if (afkList.has(id)) return players;
    let player = room.getPlayer(id);
    (player !== null) && (player.team !== prevWinner) && players.push(player);
    return players;
  }, []);
}

function getBestSpectatorByStats() {
  let bestPlayer = null;
  let highest = -1;
  for (const player of getSpectators()) {
    let stats = getStats(getAuth(player.id));
    if (stats.points < highest) continue;
    bestPlayer = player;
    highest = stats.points;
  };
  return bestPlayer;
}

function isCaptain(id) {
  return Object.values(captains).includes(id);
}

function resizePlayer(id) {
  let setting = getSetting(id);
  let baseRadius = stadium.playerRadius || 15; // Lấy kích thước chuẩn
  // Bắt buộc reset lại kích thước về mặc định (có cộng thêm size của VIP nếu có)
  room.setPlayerDiscProperties(id, { radius: baseRadius + (+setting.sizeAdjustment) });
}

function resizePlayers() {
  for (const player of room.getPlayerList()) {
    if (player.team == 0) continue;
    resizePlayer(player.id);
  };
}

function setRandomColors() {
  let randomIndex;
  do {
    randomIndex = getRandomInt(TEAM_COLORS.length);
  } while (colorHistory.includes(randomIndex));

  colorHistory.push(randomIndex);
  if (colorHistory.length > HISTORY_LIMIT) colorHistory.shift();

  let colors = TEAM_COLORS[randomIndex];

  kits.red = colors[0];
  kits.blue = colors[1];

  room.setTeamColors(1, ...colors[0]);
  room.setTeamColors(2, ...colors[1]);

  // --- THÔNG BÁO TỐI GIẢN (KHÔNG DELAY) ---
  if (stadium.name === "5v5") {
    let colorString = JSON.stringify(colors);
    let special = SPECIAL_MATCHES[colorString];
    let normal = NORMAL_MATCHES[colorString];

    if (special) {
      room.sendAnnouncement(`${special.icon} SPECIAL MATCH: ${special.name} ${special.icon}`, null, special.color, "bold", 2);
    } else if (normal) {
      room.sendAnnouncement(`${normal.icon} Chủ đề trận đấu: ${normal.name} ${normal.icon}`, null, 0x00FFFF, "bold", 1);
    }
  }
}
function huongdanFunc(value, player) {
  const guideUrl = WEB_API_URL ? `${WEB_API_URL}/clans` : "https://huongdanhethongclan.netlify.app/";
  let msg = `📖 CẨM NANG HƯỚNG DẪN HỆ THỐNG CLAN:\n👉 Truy cập ngay: ${guideUrl}`;
  // Gửi thông báo riêng cho người gõ lệnh với màu Xanh Cyan nổi bật
  room.sendAnnouncement(msg, player.id, 0x00FFFF, "bold", 2);
  return false;
}
function webFunc(value, player) {
  if (!WEB_API_URL) {
    room.sendAnnouncement("❌ Web hiện chưa được cấu hình.", player.id, 0xFF4444, "small-bold", 0);
    return false;
  }
  room.sendAnnouncement(
    `🌐 WEB ROOM: ${WEB_API_URL}\n🃏 Rank Card: ${WEB_API_URL}/cards | 🛡️ Clan: ${WEB_API_URL}/clans | ✨ Hiệu ứng: ${WEB_API_URL}/shop`,
    player.id, 0x00E5FF, "bold", 1
  );
  return false;
}
const CLAN_CMD_ALIASES = {
  // Chung
  danhsach: "list", ds: "list", xephang: "list", bxh: "list",
  thongtin: "info", tt: "info", xem: "info",
  bxhclan: "top",
  thanhvien: "members", tv: "members",
  thamgia: "join", vao: "join", xinvao: "join",
  huydon: "cancel", huy: "cancel",
  roi: "leave", thoat: "leave", roiclan: "leave",
  tao: "propose", lap: "propose", dexuat: "propose", taoclan: "propose",
  batmau: "togglecolor", tatmau: "togglecolor", mauchat: "togglecolor", doimauchat: "togglecolor",
  // Quan ly
  don: "requests", choduyet: "requests", yeucau: "requests", dsdon: "requests",
  nhan: "accept", duyetdon: "accept", chapnhan: "accept", dongy: "accept",
  tuchoi: "decline", khongnhan: "decline", huyyeucau: "decline",
  duoi: "kick", kich: "kick",
  thangchuc: "promote", lenpho: "promote", pho: "promote",
  hachuc: "demote", bopho: "demote", tuocquyen: "demote",
  chuyenquyen: "transfer", nhuong: "transfer", chuyenleader: "transfer",
  giaitan: "disband",
  // Tuy chinh & doi dau
  kethu: "rivals", dskethu: "rivals", doithu: "rivals", chienthu: "rivals",
  tuyenchien: "rival", thachdau: "rival", khieuchien: "rival",
  huychien: "unrival", hoabinh: "unrival", huykethu: "unrival", bodoidau: "unrival",
  doimau: "setcolor", mau: "setcolor",
  doiten: "rename", ten: "rename",
  doiicon: "seticon", icon: "seticon", bieutuong: "seticon",
  doitag: "retag", tag: "retag",
  capdo: "levels", level: "levels", levels: "levels", lv: "levels", moc: "levels",
  h2h: "h2h", doidau: "h2h", lichsu: "h2h",
  motd: "motd", loichao: "motd", chaomung: "motd", thongbao: "motd",
  ao: "setkit", aodau: "setkit", kit: "setkit", setkit: "setkit",
  tuyen: "autorecruit", tutuyen: "autorecruit", tuduyet: "autorecruit", autorecruit: "autorecruit", recruit: "autorecruit",
  khung: "setframe", frame: "setframe", setframe: "setframe", ngoac: "setframe",
  hieuung: "seteffect", effect: "seteffect", seteffect: "seteffect",
  // Admin
  duyetclan: "proposals", dondexuat: "proposals", dsdexuat: "proposals",
  duyet: "approve", duyetlap: "approve",
  xoadon: "reject", tuchoiclan: "reject", huydexuat: "reject",
  admintao: "create", taonhanh: "create",
  xoa: "delete", xoaclan: "delete",
  ganleader: "setleader", datleader: "setleader", truongclan: "setleader",
  ngudong: "inactive", inactive: "inactive", bohoang: "inactive"
};

function stripClanDiacritics(str) {
  return String(str || "").trim().toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
}

function normalizeClanCmd(raw) {
  let key = stripClanDiacritics(raw);
  return CLAN_CMD_ALIASES[key] || key;
}

function clanFunc(value, player) {
  let auth = getAuth(player.id);
  if (!auth) return false;
  let stats = getStats(auth);

  let role = getRole(player);
  let isAdmin = (role === ROLE.ADMIN || role === ROLE.SUPER_ADMIN);

  // 🛡️ TỰ ĐỘNG CHỮA LÀNH (AUTO-HEAL): Xóa Tag Clan ảo cho MỌI LỆNH nếu Clan đã bị giải tán
  if (stats.clan && !clans[stats.clan]) {
    let ghostClan = stats.clan;
    stats.clan = null;
    delete stats.auth;
    localStorage.setItem(auth, JSON.stringify(stats));
    room.sendAnnouncement(`Đã gỡ Tag Clan cũ [${ghostClan}] khỏi hồ sơ.`, player.id, 0x00FF00, "bold", 1);
  }

  if (!value || value.trim() === "") {
    let msg = `🛡️ HỆ THỐNG CLAN (Tiếng Việt / English | !huongdan):\n` +
      `🌎 Chung: !clan ds | thongtin <Tag> | top | tv | vao <Tag> | huy | roi | tao | batmau | capdo | h2h\n` +
      `👑 Quản lý: !clan don | nhan | tuchoi | duoi | lenpho | hachuc | chuyenquyen | giaitan | motd | tuyen\n` +
      `🎨 Tùy chỉnh (theo Lv & >=5 TV): !clan kethu | tuyenchien | huychien | doimau | doiten | doiicon | doitag | ao | khung | hieuung`;

    if (STAR_CONFIG.CLAN_AUTO_CREATE_ENABLED) {
      msg += `\n💡 Đủ ${STAR_CONFIG.CLAN_AUTO_CREATE_MIN_STARS}★: !clan tao tự tạo Clan ngay không cần duyệt.`;
    }

    if (isAdmin) {
      msg += `\n👮 Admin: !clan duyetclan | duyet | xoadon | admintao | xoa | ganleader | ngudong`;
    }

    sendSafeAnnouncement(msg, player.id, 0x00FFFF, "small-bold", 1);
    return false;
  }

  let parts = value.trim().split(/\s+/);
  let rawCmd = parts[0].toLowerCase();
  let cmd = normalizeClanCmd(rawCmd);
  let param = parts.slice(1).join(" ");
  let paramUpper = param.toUpperCase();

  // ==========================================
  // 📥 HỆ THỐNG ĐỀ XUẤT / TỰ TẠO CLAN (TẤT CẢ & ADMIN)
  // ==========================================
  if (cmd === "propose") {
    if (stats.clan) { room.sendAnnouncement("❌ Bạn đã có Clan, không thể đề xuất tạo Clan mới!", player.id, 0xFF4444); return false; }
    let leaveCd = (role < ROLE.SUPER_ADMIN) ? getClanLeaveCooldownRemaining(stats) : 0;
    if (leaveCd > 0) {
      room.sendAnnouncement(`⏳ Bạn mới rời Clan, cần đợi thêm ${formatDurationShort(leaveCd)} để lập Clan mới.`, player.id, 0xFF4444);
      return false;
    }

    let today = new Date().toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
    if (stats.lastClanProposalDate === today) {
      room.sendAnnouncement("❌ Bạn đã hết lượt! Mỗi người chỉ được đề xuất tạo Clan 1 lần/ngày.", player.id, 0xFF4444, "bold", 1);
      return false;
    }

    let firstSpace = param.indexOf(" ");
    if (firstSpace === -1) { room.sendAnnouncement("❌ Cú pháp: !clan tao <Tag 1-3 ký tự> <Tên Đầy Đủ>. VD: !clan tao MU Manchester United", player.id, 0xFF4444); return false; }

    let tag = param.substring(0, firstSpace).toUpperCase();
    let fullName = param.substring(firstSpace + 1).trim();

    if (tag.length < 1 || tag.length > 3) { room.sendAnnouncement("❌ Tag viết tắt chỉ được từ 1 đến 3 ký tự!", player.id, 0xFF4444); return false; }
    if (fullName.length === 0 || fullName.length > 25) { room.sendAnnouncement("❌ Tên Clan phải từ 1 đến 25 ký tự.", player.id, 0xFF4444); return false; }
    if (containsBadWords(tag + " " + fullName) || getAutoBanReason(tag) || getAutoBanReason(fullName)) {
      room.sendAnnouncement("❌ Tag hoặc tên Clan chứa từ ngữ không hợp lệ.", player.id, 0xFF4444);
      return false;
    }
    if (clans[tag]) { room.sendAnnouncement("❌ Tag Clan này đã tồn tại!", player.id, 0xFF4444); return false; }
    if (clanProposals[tag]) { room.sendAnnouncement("❌ Đã có người đề xuất Tag này rồi, hãy chờ Admin duyệt!", player.id, 0xFF4444); return false; }

    let existingProposal = Object.values(clanProposals).find(p => p.auth === auth);
    if (existingProposal) { room.sendAnnouncement(`❌ Bạn đang có đề xuất Clan [${existingProposal.tag}] chờ duyệt. Xin hãy chờ kết quả!`, player.id, 0xFF4444); return false; }

    // Tự động tạo Clan ngay nếu bật tùy chọn và người chơi đạt đủ mốc sao yêu cầu (tránh đợi Admin duyệt)
    if (STAR_CONFIG.CLAN_AUTO_CREATE_ENABLED && (stats.points || 0) >= STAR_CONFIG.CLAN_AUTO_CREATE_MIN_STARS) {
      let nowTs = Date.now();
      clans[tag] = {
        name: fullName, tag: tag, icon: "🔰", color: 0xFFFFFF,
        leader: auth, coleaders: [], members: [auth], requests: [],
        elo: CLAN_DEFAULT_ELO, stats: { games: 0, wins: 0, goals: 0 },
        lastActive: nowTs, understaffedSince: nowTs,
        level: 1, exp: 0, rivals: [], rivalRequests: [], trophies: [],
        contrib: {}, h2h: {}, warStreak: 0, bestWarStreak: 0,
        autoAcceptStars: null, motd: "", kit: null, frame: "default", clanEffect: null
      };
      saveClans();

      stats.clan = tag;
      stats.lastClanProposalDate = today;
      delete stats.auth;
      localStorage.setItem(auth, JSON.stringify(stats));

      room.sendAnnouncement(`✅ ${player.name} đã thành lập Clan [${tag}] - ${fullName}!`, null, 0x00FF00, "bold", 2);
      return false;
    }

    // Nếu chưa đủ mốc sao (hoặc tắt tự động tạo), gửi đơn chờ Admin duyệt như bình thường
    clanProposals[tag] = { tag: tag, name: fullName, auth: auth, playerName: player.name };
    saveClanProposals();

    stats.lastClanProposalDate = today;
    delete stats.auth;
    localStorage.setItem(auth, JSON.stringify(stats));

    room.sendAnnouncement(
      `✅ Đã gửi đơn lập Clan [${tag}] - ${fullName}, chờ Admin duyệt${STAR_CONFIG.CLAN_AUTO_CREATE_ENABLED ? ` (đủ ${STAR_CONFIG.CLAN_AUTO_CREATE_MIN_STARS}★ sẽ tự tạo ngay)` : ""}.`,
      player.id, 0x00FF00, "bold", 2
    );

    for (let p of room.getPlayerList()) {
      if (getRole(p) === ROLE.ADMIN || getRole(p) === ROLE.SUPER_ADMIN) {
        room.sendAnnouncement(`🔔 CÓ ĐỀ XUẤT CLAN MỚI: [${tag}] từ ${player.name}. Gõ '!clan duyetclan' để xem.`, p.id, 0xFFD700, "bold", 2);
      }
    }
    return false;
  }

  if (cmd === "proposals") {
    if (!isAdmin) { room.sendAnnouncement("❌ Chỉ Admin mới có quyền xem danh sách đề xuất!", player.id, 0xFF4444); return false; }
    let tags = Object.keys(clanProposals);
    if (tags.length === 0) { room.sendAnnouncement("Hiện không có đơn xin lập Clan nào.", player.id, 0xFFA500); return false; }

    let { page, totalPages, slice } = paginateItems(tags, param, 8);
    let listMsg = `📝 ĐỀ XUẤT LẬP CLAN (${tags.length} đơn · Trang ${page}/${totalPages}):\n` +
      slice.map(t => `- [${t}] ${clanProposals[t].name} (Bởi: ${clanProposals[t].playerName})`).join("\n") +
      `\n👉 '!clan duyet <Tag>' để lập hoặc '!clan xoadon <Tag>' để hủy` +
      (totalPages > 1 ? ` | '!clan duyetclan <trang>' xem tiếp` : ".");
    sendSafeAnnouncement(listMsg, player.id, 0x00FFFF, "small-bold", 1);
    return false;
  }

  if (cmd === "approve") {
    if (!isAdmin) { room.sendAnnouncement("❌ Chỉ Admin mới có quyền duyệt Clan!", player.id, 0xFF4444); return false; }
    if (!paramUpper || !clanProposals[paramUpper]) { room.sendAnnouncement("❌ Đề xuất không tồn tại!", player.id, 0xFF4444); return false; }

    let prop = clanProposals[paramUpper];
    let tag = prop.tag;

    if (clans[tag]) {
      delete clanProposals[tag]; saveClanProposals();
      room.sendAnnouncement(`❌ Clan [${tag}] đã được tạo từ trước. Đơn đề xuất tự động hủy.`, player.id, 0xFF4444);
      return false;
    }

    let proposerStats = getStats(prop.auth);
    if (proposerStats.clan && clans[proposerStats.clan]) {
      let oldClan = clans[proposerStats.clan];
      oldClan.members = oldClan.members.filter(a => a !== prop.auth);
      oldClan.coleaders = oldClan.coleaders.filter(a => a !== prop.auth);
      if (oldClan.leader === prop.auth) oldClan.leader = null;
    }

    clans[tag] = {
      name: prop.name, tag: tag, icon: "🔰", color: 0xFFFFFF,
      leader: prop.auth, coleaders: [], members: [prop.auth], requests: [],
      elo: CLAN_DEFAULT_ELO, stats: { games: 0, wins: 0, goals: 0 }, lastActive: Date.now(),
      level: 1, exp: 0, rivals: [], rivalRequests: [], trophies: [],
      contrib: {}, h2h: {}, warStreak: 0, bestWarStreak: 0,
      autoAcceptStars: null, motd: "", kit: null, frame: "default", clanEffect: null
    };
    saveClans();

    proposerStats.clan = tag;
    delete proposerStats.auth;
    localStorage.setItem(prop.auth, JSON.stringify(proposerStats));

    delete clanProposals[tag]; saveClanProposals();
    room.sendAnnouncement(`✅ Clan [${tag}] - ${prop.name} đã được duyệt (Leader: ${prop.playerName}).`, null, 0x00FF00, "bold", 2);
    return false;
  }

  if (cmd === "reject") {
    if (!isAdmin) { room.sendAnnouncement("❌ Chỉ Admin mới có quyền xóa đề xuất!", player.id, 0xFF4444); return false; }
    if (!paramUpper || !clanProposals[paramUpper]) { room.sendAnnouncement("❌ Đề xuất không tồn tại!", player.id, 0xFF4444); return false; }
    delete clanProposals[paramUpper]; saveClanProposals();
    room.sendAnnouncement(`🗑️ Đã từ chối và xóa đơn đề xuất lập Clan [${paramUpper}].`, player.id, 0xFFA500, "bold", 1);
    return false;
  }

  // ==========================================
  // 👮 LỆNH ADMIN
  // ==========================================
  if (cmd === "create") {
    if (!isAdmin) { room.sendAnnouncement("❌ Chỉ Admin mới có quyền tạo Clan!", player.id, 0xFF4444); return false; }
    let firstSpace = param.indexOf(" ");
    if (firstSpace === -1) { room.sendAnnouncement("❌ Cú pháp: !clan admintao <Tag 1-3 ký tự> <Tên Đầy Đủ>", player.id, 0xFF4444); return false; }
    let tag = param.substring(0, firstSpace).toUpperCase();
    let fullName = param.substring(firstSpace + 1).trim();
    if (tag.length < 1 || tag.length > 3) { room.sendAnnouncement("❌ Tag viết tắt chỉ được từ 1 đến 3 ký tự!", player.id, 0xFF4444); return false; }
    if (clans[tag]) { room.sendAnnouncement("❌ Tag Clan này đã tồn tại!", player.id, 0xFF4444); return false; }

    clans[tag] = {
      name: fullName, tag: tag, icon: "🔰", color: 0xFFFFFF,
      leader: null, coleaders: [], members: [], requests: [],
      elo: CLAN_DEFAULT_ELO, stats: { games: 0, wins: 0, goals: 0 }, lastActive: Date.now(),
      level: 1, exp: 0, rivals: [], rivalRequests: [], trophies: [],
      contrib: {}, h2h: {}, warStreak: 0, bestWarStreak: 0,
      autoAcceptStars: null, motd: "", kit: null, frame: "default", clanEffect: null
    };
    saveClans();
    room.sendAnnouncement(`✅ Đã tạo Clan [${tag}] - ${fullName}. Hãy dùng '!clan ganleader ${tag} @<Tên>' để gán Leader!`, player.id, 0x00FF00, "bold", 2);
    return false;
  }

  if (cmd === "delete") {
    if (!isAdmin) { return false; }
    if (!clans[paramUpper]) { room.sendAnnouncement("❌ Clan không tồn tại!", player.id, 0xFF4444); return false; }
    for (let memberAuth of clans[paramUpper].members) {
      let memberStats = getStats(memberAuth);
      memberStats.clan = null;
      delete memberStats.auth;
      localStorage.setItem(memberAuth, JSON.stringify(memberStats));
    }

    for (let t in clans) {
      if (clans[t].rivals) clans[t].rivals = clans[t].rivals.filter(r => r !== paramUpper);
      if (clans[t].rivalRequests) clans[t].rivalRequests = clans[t].rivalRequests.filter(r => r !== paramUpper);
      if (clans[t].h2h && clans[t].h2h[paramUpper]) delete clans[t].h2h[paramUpper];
    }
    delete clans[paramUpper]; saveClans();
    room.sendAnnouncement(`🗑️ Admin đã giải tán Clan [${paramUpper}].`, null, 0xFF4444, "bold", 2);
    return false;
  }

  if (cmd === "inactive") {
    if (!isAdmin) { room.sendAnnouncement("❌ Chỉ Admin mới dùng được lệnh này!", player.id, 0xFF4444); return false; }
    let now = Date.now();
    let dormant = Object.keys(clans).map(tag => {
      let c = clans[tag];
      let last = c.lastActive || 0;
      let days = last > 0 ? Math.floor((now - last) / (24 * 60 * 60 * 1000)) : 999;
      return { tag, name: c.name || tag, days, members: (c.members || []).length };
    }).filter(x => x.days >= CLAN_INACTIVE_DAYS).sort((a, b) => b.days - a.days);

    if (dormant.length === 0) {
      room.sendAnnouncement(`✅ Không có Clan nào ngủ đông từ ${CLAN_INACTIVE_DAYS} ngày trở lên.`, player.id, 0x00FF00, "small-bold", 1);
      return false;
    }
    let { page, totalPages, slice } = paginateItems(dormant, param, 8);
    let lines = slice.map(x => `- [${x.tag}] ${x.name}: ${x.days} ngày chưa hoạt động (${x.members} TV)`).join("\n");
    let pageHint = totalPages > 1 ? ` | '!clan ngudong <trang>' xem tiếp.` : ".";
    sendSafeAnnouncement(`💤 CLAN NGỦ ĐÔNG (>= ${CLAN_INACTIVE_DAYS} ngày · Trang ${page}/${totalPages}):\n${lines}\n👉 Dùng !clan xoa <Tag> để thu hồi Tag${pageHint}`, player.id, 0xFFA500, "small-bold", 1);
    return false;
  }

  if (cmd === "setleader") {
    if (!isAdmin) return false;
    let splitIndex = param.indexOf("@");
    if (splitIndex === -1) { room.sendAnnouncement("❌ Cú pháp: !clan ganleader <Tag> @<Tên>", player.id, 0xFF4444); return false; }
    let clanTag = param.substring(0, splitIndex).trim().toUpperCase();
    let targetName = param.substring(splitIndex + 1).trim().replace(/_/g, " ");

    if (!clans[clanTag]) { room.sendAnnouncement("❌ Clan không tồn tại!", player.id, 0xFF4444); return false; }
    let targetPlayer = room.getPlayerList().find(p => p.name === targetName);
    if (!targetPlayer) { room.sendAnnouncement(`❌ Không tìm thấy "${targetName}".`, player.id, 0xFF4444); return false; }

    let targetAuth = getAuth(targetPlayer.id);
    let targetStats = getStats(targetAuth);
    if (targetStats.clan && targetStats.clan !== clanTag) {
      room.sendAnnouncement(`❌ Người này đang ở trong Clan [${targetStats.clan}]. Phải !clan roi trước.`, player.id, 0xFF4444); return false;
    }

    clans[clanTag].leader = targetAuth;
    if (!clans[clanTag].members.includes(targetAuth)) clans[clanTag].members.push(targetAuth);
    targetStats.clan = clanTag;

    delete targetStats.auth;
    localStorage.setItem(targetAuth, JSON.stringify(targetStats));
    saveClans();
    room.sendAnnouncement(`👑 ${targetPlayer.name} là Leader mới của Clan [${clanTag}].`, null, 0xFFD700, "bold", 2);
    return false;
  }

  // ==========================================
  // 🌎 LỆNH DÀNH CHO TẤT CẢ MỌI NGƯỜI
  // ==========================================
  if (cmd === "levels") {
    let lines = CLAN_LEVELS.map(lv => `Lv.${lv.level} (${lv.exp} EXP | ${lv.maxMembers} TV): ${lv.unlock}`);
    lines.push(`Lv.11+: Mỗi +${CLAN_PRESTIGE_STEP_EXP} EXP tăng 1 cấp vô hạn (50 TV, max 3 kẻ thù).`);
    sendSafeAnnouncement(`📈 LỘ TRÌNH CẤP ĐỘ CLAN:\n${lines.join("\n")}`, player.id, 0x00FFFF, "small-bold", 1);
    return false;
  }

  if (cmd === "h2h") {
    let rawArgs = paramUpper.split(/\s+/).filter(Boolean);
    let tag1 = rawArgs[0];
    let tag2 = rawArgs[1];
    if (!tag1) {
      room.sendAnnouncement("❌ Cú pháp: !clan h2h <Tag> hoặc !clan h2h <Tag1> <Tag2>", player.id, 0xFF4444);
      return false;
    }
    if (!tag2) {
      if (!stats.clan || !clans[stats.clan]) {
        room.sendAnnouncement("❌ Bạn chưa có Clan, vui lòng nhập cả 2 Tag: !clan h2h <Tag1> <Tag2>", player.id, 0xFF4444);
        return false;
      }
      tag2 = tag1;
      tag1 = stats.clan;
    }
    if (!clans[tag1] || !clans[tag2]) {
      room.sendAnnouncement("❌ Một hoặc cả hai Tag Clan không tồn tại!", player.id, 0xFF4444);
      return false;
    }
    if (tag1 === tag2) {
      room.sendAnnouncement("❌ Hai Tag phải khác nhau!", player.id, 0xFF4444);
      return false;
    }
    let rec = (clans[tag1].h2h && clans[tag1].h2h[tag2]) || { wins: 0, losses: 0, goalsFor: 0, goalsAgainst: 0 };
    let total = (rec.wins || 0) + (rec.losses || 0);
    if (total === 0) {
      room.sendAnnouncement(`📊 Đối đầu [${tag1}] vs [${tag2}]: Chưa từng chạm trán trong Clan War.`, player.id, 0xFFA500, "small-bold", 1);
    } else {
      room.sendAnnouncement(
        `⚔️ LỊCH SỬ ĐỐI ĐẦU [${tag1}] vs [${tag2}]:\n` +
        `- Tỉ số: ${rec.wins} Thắng - ${rec.losses} Thua (${total} trận)\n` +
        `- Hiệu số bàn: ${rec.goalsFor || 0} - ${rec.goalsAgainst || 0}`,
        player.id, 0x00FFFF, "small-bold", 1
      );
    }
    return false;
  }

  if (cmd === "list") {
    let clanTags = Object.keys(clans);
    if (clanTags.length === 0) { room.sendAnnouncement("Hiện tại chưa có Clan nào.", player.id, 0xFFA500); return false; }

    let clanRanking = clanTags.map(tag => {
      let c = clans[tag];
      let elo = c.elo || CLAN_DEFAULT_ELO;
      let s = c.stats || { games: 0, wins: 0, goals: 0 };
      let lvl = getClanLevel(c);
      let winRate = s.games > 0 ? Math.round((s.wins / s.games) * 100) : 0;
      let isValid = c.members.length >= 5;
      return { tag: tag, data: c, elo: elo, stats: s, winRate: winRate, isValid: isValid, lvl: lvl };
    });

    clanRanking.sort((a, b) => {
      if (a.isValid && b.isValid) {
        if (b.lvl !== a.lvl) return b.lvl - a.lvl;
        return b.elo - a.elo;
      }
      if (a.isValid && !b.isValid) return -1;
      if (!a.isValid && b.isValid) return 1;

      if (b.lvl !== a.lvl) return b.lvl - a.lvl;
      return b.elo - a.elo;
    });

    let { page, totalPages, startIndex, slice } = paginateItems(clanRanking, param, 8);
    let listStr = slice.map((item, idx) => {
      let rankPos = startIndex + idx;
      let c = item.data;
      let displayTag = formatClanTagDisplay(item.tag, c);
      let maxMembers = getClanMaxMembers(item.lvl);
      let badge = getClanLevelBadge(item.lvl);
      let streakStr = (c.warStreak || 0) >= 2 ? ` | 🔥${c.warStreak}W` : "";
      let powerStr = item.isValid ? `${badge}Lv.${item.lvl} | 🏆 ${item.elo} | ⚔️ ${item.winRate}%${streakStr}` : `(Cần >= 5 TV)`;
      let rankMedal = item.isValid ? (rankPos === 0 ? "🥇 " : rankPos === 1 ? "🥈 " : rankPos === 2 ? "🥉 " : `[#${rankPos + 1}] `) : `[-] `;
      return `${rankMedal}${displayTag} ${c.name || item.tag} - ${c.members.length}/${maxMembers} TV | ${powerStr}`;
    }).join("\n");

    let pageHint = totalPages > 1 ? `\n👉 Gõ '!clan ds <trang>' để xem tiếp.` : "";
    sendSafeAnnouncement(`🏆 BXH CLAN SERVER (Trang ${page}/${totalPages}):\n${listStr}${pageHint}`, player.id, 0x00FFFF, "small-bold", 1);
    return false;
  }

  if (cmd === "info") {
    if (!paramUpper || !clans[paramUpper]) { room.sendAnnouncement("❌ Clan không tồn tại!", player.id, 0xFF4444); return false; }
    let c = clans[paramUpper];
    let hexColor = (c.color !== null && c.color !== undefined) ? "#" + c.color.toString(16).padStart(6, '0').toUpperCase() : "Mặc định";
    let iconDisplay = c.icon ? c.icon : "Không có";

    let leaderName = "Chưa rõ";
    if (c.leader) { let lStats = getStats(c.leader); if (lStats && lStats.name) leaderName = lStats.name; }

    let elo = c.elo || CLAN_DEFAULT_ELO;
    let lvl = getClanLevel(c);
    let exp = c.exp || 0;
    let s = c.stats || { games: 0, wins: 0, goals: 0 };
    let winRate = s.games > 0 ? Math.round((s.wins / s.games) * 100) : 0;

    let nextExp = getClanNextLevelExp(lvl);
    let expStr = `${exp}/${nextExp} EXP${lvl >= 10 ? " (Vô hạn)" : ""}`;
    let maxMembers = getClanMaxMembers(lvl);

    let eloStr = (c.members.length >= 5) ? `🏆 ${elo} | Chuỗi War: ${c.warStreak || 0} (Kỷ lục: ${c.bestWarStreak || 0})` : `Cần >= 5 Thành viên`;
    let statsStr = `⚔️ Trận: ${s.games} | 🏅 Thắng: ${s.wins} (${winRate}%) | ⚽ Ghi bàn: ${s.goals}`;
    let rivalStr = (c.rivals && c.rivals.length > 0) ? c.rivals.join(", ") : "Không có";
    let allTrophies = Array.isArray(c.trophies) ? c.trophies : [];
    let trophiesStr = allTrophies.length > 0
      ? (allTrophies.length > 3 ? `${allTrophies.slice(-3).join(", ")} (+${allTrophies.length - 3} cúp khác)` : allTrophies.join(", "))
      : "Chưa có";
    let recruitStr = (c.autoAcceptStars !== null && c.autoAcceptStars !== undefined) ? `Tự động (>=${c.autoAcceptStars}★)` : "Duyệt tay";
    let kitStr = (c.kit && Array.isArray(c.kit.colors)) ? `Đã cài (Góc ${c.kit.angle || 0}°)` : "Chưa cài";
    let fxStr = (c.clanEffect === -1) ? "Random" : (c.clanEffect !== null && c.clanEffect !== undefined ? `ID ${c.clanEffect}` : "Chưa cài");
    let framePair = getClanFramePair(c);
    let daysInactive = c.lastActive ? Math.floor((Date.now() - c.lastActive) / (24 * 60 * 60 * 1000)) : 0;
    let statusStr = daysInactive >= CLAN_INACTIVE_DAYS ? ` | 💤 Ngủ đông ${daysInactive} ngày` : "";

    sendSafeAnnouncement(
      `🛡️ THÔNG TIN CLAN ${formatClanTagDisplay(paramUpper, c)} - ${c.name || paramUpper}${statusStr}:\n` +
      `- Leader: 👑 ${leaderName} | Phó: ${c.coleaders.length} | TV: ${c.members.length}/${maxMembers}\n` +
      `- Cấp độ: ${getClanLevelBadge(lvl)}Lv.${lvl} [${expStr}]\n` +
      `- Elo: ${eloStr}\n` +
      `- Thống kê: ${statsStr}\n` +
      `- Tuyển quân: ${recruitStr} | Áo đấu: ${kitStr} | Hiệu ứng: ${fxStr}\n` +
      `- Khung: ${framePair[0]}TAG${framePair[1]} | Icon: ${iconDisplay} | Màu: ${hexColor}\n` +
      `- Kẻ thù (${(c.rivals || []).length}/${getClanMaxRivals(lvl)}): ${rivalStr} | Tủ cúp: ${trophiesStr}` +
      (c.motd ? `\n- Lời chào: ${c.motd}` : ""),
      player.id, 0x00FFFF, "small-bold", 1
    );
    return false;
  }

  if (cmd === "top") {
    let targetClanTag = paramUpper || stats.clan;
    if (!targetClanTag || !clans[targetClanTag]) {
      room.sendAnnouncement("❌ Vui lòng nhập Tag Clan hợp lệ hoặc gia nhập 1 Clan để xem! (VD: !clan top MU)", player.id, 0xFF4444);
      return false;
    }
    let c = clans[targetClanTag];
    c.contrib = c.contrib || {};
    let memberStatsList = [];
    for (let mAuth of c.members) {
      let m = getStats(mAuth);
      let cb = c.contrib[mAuth] || { exp: 0, games: 0, wins: 0, goals: 0 };
      let roleIcon = (c.leader === mAuth) ? "👑" : ((c.coleaders && c.coleaders.includes(mAuth)) ? "🔰" : "👤");
      memberStatsList.push({
        name: m.name || "Unknown",
        points: m.points || 0,
        exp: cb.exp || 0,
        wins: cb.wins || 0,
        games: cb.games || 0,
        role: roleIcon
      });
    }
    memberStatsList.sort((a, b) => (b.exp - a.exp) || (b.wins - a.wins) || (b.points - a.points));
    let topList = memberStatsList.slice(0, 5).map((m, i) =>
      `${i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : (i + 1) + "."} ${m.role} ${m.name} — ${m.exp} EXP (${m.wins}/${m.games} thắng · ${m.points}★)`
    ).join("\n");
    sendSafeAnnouncement(`🏆 TOP CỐNG HIẾN NỘI BỘ CLAN [${targetClanTag}]:\n${topList}`, player.id, 0xFFD700, "small-bold", 1);
    return false;
  }

  if (cmd === "members") {
    let arg1 = parts[1] ? parts[1].trim() : "";
    let arg2 = parts[2] ? parts[2].trim() : "";
    let targetClanTag = stats.clan;
    let rawPage = "1";
    if (/^\d+$/.test(arg1)) {
      rawPage = arg1;
    } else if (arg1) {
      targetClanTag = arg1.toUpperCase();
      if (/^\d+$/.test(arg2)) rawPage = arg2;
    }
    if (!targetClanTag || !clans[targetClanTag]) {
      room.sendAnnouncement("❌ Vui lòng nhập Tag Clan hợp lệ hoặc gia nhập 1 Clan để xem!", player.id, 0xFF4444);
      return false;
    }
    let c = clans[targetClanTag];
    let memberList = [];
    for (let mAuth of c.members) {
      let mStats = getStats(mAuth);
      let roleIcon = "👤";
      if (c.leader === mAuth) roleIcon = "👑";
      else if (c.coleaders && c.coleaders.includes(mAuth)) roleIcon = "🔰";
      memberList.push(`${roleIcon} ${mStats.name || "Unknown"} (${mStats.points || 0}★)`);
    }
    memberList.sort((a, b) => {
      if (a.startsWith("👑")) return -1; if (b.startsWith("👑")) return 1;
      if (a.startsWith("🔰") && !b.startsWith("🔰")) return -1;
      if (!a.startsWith("🔰") && b.startsWith("🔰")) return 1;
      return 0;
    });
    let lvl = getClanLevel(c);
    let maxMembers = getClanMaxMembers(lvl);
    let { page, totalPages, slice } = paginateItems(memberList, rawPage, 15);
    let pageHint = totalPages > 1 ? `\n👉 Gõ '!clan tv ${targetClanTag} <trang>' để xem tiếp.` : "";
    sendSafeAnnouncement(
      `👥 THÀNH VIÊN [${targetClanTag}] (${c.members.length}/${maxMembers} · Trang ${page}/${totalPages}):\n` +
      slice.join("  |  ") + pageHint,
      player.id, 0x00FFFF, "small-bold", 1
    );
    return false;
  }

  if (cmd === "join") {
    if (stats.clan) { room.sendAnnouncement(`❌ Bạn đã ở trong Clan [${stats.clan}] rồi!`, player.id, 0xFF4444); return false; }
    let leaveCd = (role < ROLE.SUPER_ADMIN) ? getClanLeaveCooldownRemaining(stats) : 0;
    if (leaveCd > 0) {
      room.sendAnnouncement(`⏳ Bạn mới rời Clan, cần đợi thêm ${formatDurationShort(leaveCd)} để gia nhập Clan mới.`, player.id, 0xFF4444);
      return false;
    }
    if (!clans[paramUpper]) { room.sendAnnouncement("❌ Clan không tồn tại!", player.id, 0xFF4444); return false; }
    if (clans[paramUpper].requests.includes(auth)) { room.sendAnnouncement("❌ Bạn đã gửi yêu cầu rồi, hãy đợi duyệt!", player.id, 0xFF4444); return false; }

    let targetClan = clans[paramUpper];
    let lvl = getClanLevel(targetClan);
    let maxMembers = getClanMaxMembers(lvl);
    if (targetClan.members.length >= maxMembers) {
      room.sendAnnouncement(`❌ Clan [${paramUpper}] hiện đã đầy thành viên (${targetClan.members.length}/${maxMembers} TV)!`, player.id, 0xFF4444, "bold", 1);
      return false;
    }

    if (targetClan.autoAcceptStars !== null && targetClan.autoAcceptStars !== undefined && (stats.points || 0) >= targetClan.autoAcceptStars) {
      targetClan.members.push(auth);
      targetClan.requests = (targetClan.requests || []).filter(a => a !== auth);
      targetClan.lastActive = Date.now();
      stats.clan = paramUpper;
      delete stats.auth;
      localStorage.setItem(auth, JSON.stringify(stats));
      saveClans();
      room.sendAnnouncement(`⚔️ ${player.name} đã tự động gia nhập Clan [${paramUpper}] (đủ >= ${targetClan.autoAcceptStars}★)!`, null, 0x00FF00, "bold", 2);
      return false;
    }

    targetClan.requests.push(auth);
    saveClans();
    room.sendAnnouncement(`✅ Đã gửi yêu cầu gia nhập Clan [${paramUpper}]. Gõ '!clan huy ${paramUpper}' nếu muốn rút lại đơn.`, player.id, 0x00FF00, "bold", 1);
    return false;
  }

  if (cmd === "cancel") {
    let targetClanTag = paramUpper;
    let canceledClans = [];
    for (let t in clans) {
      if (targetClanTag && t !== targetClanTag) continue;
      if (clans[t].requests && clans[t].requests.includes(auth)) {
        clans[t].requests = clans[t].requests.filter(a => a !== auth);
        canceledClans.push(t);
      }
    }
    if (canceledClans.length > 0) {
      saveClans();
      room.sendAnnouncement(`✅ Đã hủy yêu cầu gia nhập Clan [${canceledClans.join(", ")}].`, player.id, 0x00FF00, "bold", 1);
    } else {
      room.sendAnnouncement("❌ Bạn không có yêu cầu gia nhập nào đang chờ duyệt!", player.id, 0xFF4444);
    }
    return false;
  }

  if (cmd === "leave") {
    let myClanTag = stats.clan;

    if (!myClanTag) { room.sendAnnouncement("❌ Bạn chưa tham gia Clan nào!", player.id, 0xFF4444); return false; }
    if (clans[myClanTag].leader === auth) {
      if (clans[myClanTag].members.length <= 1) {
        delete clans[myClanTag];
        stats.clan = null;
        stats.clanLeftAt = Date.now();
        delete stats.auth;
        localStorage.setItem(auth, JSON.stringify(stats));
        saveClans();
        room.sendAnnouncement(`👋 Bạn là người cuối cùng nên Clan [${myClanTag}] đã tự động giải tán!`, player.id, 0xFFA500, "bold", 1);
        return false;
      }
      room.sendAnnouncement("❌ Leader không thể rời đi khi còn thành viên! Hãy dùng lệnh '!clan chuyenquyen @Tên' hoặc '!clan giaitan xacnhan' để giải tán.", player.id, 0xFF4444);
      return false;
    }
    clans[myClanTag].members = clans[myClanTag].members.filter(a => a !== auth);
    clans[myClanTag].coleaders = clans[myClanTag].coleaders.filter(a => a !== auth);
    stats.clan = null;
    stats.clanLeftAt = Date.now();

    delete stats.auth;
    localStorage.setItem(auth, JSON.stringify(stats));

    clans[myClanTag].lastActive = Date.now();
    saveClans();
    room.sendAnnouncement(`👋 Bạn đã rời khỏi Clan [${myClanTag}].`, player.id, 0xFFA500, "bold", 1);
    return false;
  }

  if (cmd === "togglecolor") {
    if (!stats.clan || !clans[stats.clan]) { room.sendAnnouncement("❌ Bạn chưa có Clan!", player.id, 0xFF4444); return false; }
    stats.useClanColor = (stats.useClanColor === false) ? true : false;

    delete stats.auth;
    localStorage.setItem(auth, JSON.stringify(stats));

    if (stats.useClanColor) {
      room.sendAnnouncement(`🎨 Đã BẬT dùng màu của Clan trên khung Chat.`, player.id, 0x00FF00, "bold", 1);
    } else {
      room.sendAnnouncement(`🎨 Đã TẮT màu Clan. Khung Chat sẽ dùng màu Custom Role của riêng bạn.`, player.id, 0xFFA500, "bold", 1);
    }
    return false;
  }

  // ==========================================
  // ⚔️ LỆNH DÀNH CHO QUẢN LÝ (LEADER / CO-LEADER)
  // ==========================================
  let myClanTag = stats.clan;
  let myClan = myClanTag ? clans[myClanTag] : null;
  let isLeader = myClan && (myClan.leader === auth);
  let isCoLeader = myClan && (myClan.coleaders && myClan.coleaders.includes(auth));
  let hasPerm = isLeader || isCoLeader;

  if (cmd === "rivals" || cmd === "rivalrequests") {
    let targetClanTag = paramUpper || myClanTag;
    if (!targetClanTag || !clans[targetClanTag]) {
      room.sendAnnouncement("❌ Vui lòng nhập Tag Clan hoặc gia nhập 1 Clan để xem!", player.id, 0xFF4444);
      return false;
    }
    let c = clans[targetClanTag];
    let rivalList = (c.rivals && c.rivals.length > 0) ? c.rivals.map(t => `- [${t}] ${clans[t] ? clans[t].name : t}`).join("\n") : "Chưa có kẻ thù nào.";
    let allReqs = c.rivalRequests || [];
    let reqShown = allReqs.slice(0, 8);
    let reqList = reqShown.length > 0
      ? reqShown.map(t => `- [${t}] ${clans[t] ? clans[t].name : t}`).join("\n") + (allReqs.length > 8 ? `\n(+${allReqs.length - 8} chiến thư khác)` : "")
      : "Không có chiến thư nào đang chờ duyệt.";

    sendSafeAnnouncement(`⚔️ KẺ THÙ CLAN [${targetClanTag}]:\n🔥 Kẻ thù truyền kiếp (X2 Elo Clan War):\n${rivalList}\n📜 Chiến thư gửi tới (Dùng '!clan tuyenchien <Tag>' để nhận):\n${reqList}`, player.id, 0x00FFFF, "small-bold", 1);
    return false;
  }

  if (cmd === "disband") {
    if (!isLeader) { room.sendAnnouncement("❌ Chỉ Leader mới có quyền giải tán Clan!", player.id, 0xFF4444); return false; }

    if (myClan.members.length > 1 && !["confirm", "xacnhan", "dongy", "ok"].includes(stripClanDiacritics(param))) {
      room.sendAnnouncement(`⚠️ CẢNH BÁO: Clan [${myClanTag}] hiện có ${myClan.members.length} thành viên! Để giải tán toàn bộ dữ liệu Clan, hãy gõ: !clan giaitan xacnhan`, player.id, 0xFFCC00, "bold", 2);
      return false;
    }

    for (let memberAuth of myClan.members) {
      let memberStats = getStats(memberAuth);
      memberStats.clan = null;
      delete memberStats.auth;
      localStorage.setItem(memberAuth, JSON.stringify(memberStats));
    }

    for (let t in clans) {
      if (clans[t].rivals) clans[t].rivals = clans[t].rivals.filter(r => r !== myClanTag);
      if (clans[t].rivalRequests) clans[t].rivalRequests = clans[t].rivalRequests.filter(r => r !== myClanTag);
      if (clans[t].h2h && clans[t].h2h[myClanTag]) delete clans[t].h2h[myClanTag];
    }

    delete clans[myClanTag];
    saveClans();
    room.sendAnnouncement(`💥 Clan [${myClanTag}] đã giải tán.`, null, 0xFF4444, "bold", 2);
    return false;
  }

  if (cmd === "rival") {
    if (!isLeader) { room.sendAnnouncement("❌ Chỉ Leader mới có quyền Tuyên Chiến!", player.id, 0xFF4444); return false; }
    if (myClan.members.length < 5) { room.sendAnnouncement("❌ Clan phải có từ 5 thành viên trở lên mới được sử dụng tính năng này!", player.id, 0xFF4444); return false; }
    if (!paramUpper || !clans[paramUpper]) { room.sendAnnouncement("❌ Cú pháp: !clan tuyenchien <Tag_Clan_Khác>", player.id, 0xFF4444); return false; }
    if (paramUpper === myClanTag) { room.sendAnnouncement("❌ Không thể tự tuyên chiến với chính mình!", player.id, 0xFF4444); return false; }

    myClan.rivals = myClan.rivals || [];
    myClan.rivalRequests = myClan.rivalRequests || [];
    let targetClan = clans[paramUpper];
    targetClan.rivals = targetClan.rivals || [];
    targetClan.rivalRequests = targetClan.rivalRequests || [];

    if (myClan.rivals.includes(paramUpper)) {
      room.sendAnnouncement(`❌ Clan [${myClanTag}] và [${paramUpper}] đã là kẻ thù của nhau rồi!`, player.id, 0xFF4444); return false;
    }
    let myMaxRivals = getClanMaxRivals(getClanLevel(myClan));
    if (myClan.rivals.length >= myMaxRivals) {
      room.sendAnnouncement(`❌ Clan bạn đã đạt giới hạn kẻ thù (${myClan.rivals.length}/${myMaxRivals}). Lên Lv.7 mở 2, Lv.9 mở 3 kẻ thù.`, player.id, 0xFF4444);
      return false;
    }
    let targetMaxRivals = getClanMaxRivals(getClanLevel(targetClan));
    if (targetClan.rivals.length >= targetMaxRivals) {
      room.sendAnnouncement(`❌ Clan [${paramUpper}] đã đầy giới hạn kẻ thù (${targetClan.rivals.length}/${targetMaxRivals})!`, player.id, 0xFF4444);
      return false;
    }

    if (myClan.rivalRequests.includes(paramUpper)) {
      myClan.rivalRequests = myClan.rivalRequests.filter(t => t !== paramUpper);
      myClan.rivals.push(paramUpper);
      targetClan.rivals.push(myClanTag);
      saveClans();
      room.sendAnnouncement(`⚔️ [${myClanTag}] và [${paramUpper}] đã thành đối thủ truyền kiếp (x2 Elo Clan War).`, null, 0xFF0000, "bold", 2);
    } else {
      if (targetClan.rivalRequests.includes(myClanTag)) {
        room.sendAnnouncement(`❌ Đã gửi chiến thư trước đó rồi. Đang chờ đối phương chấp nhận!`, player.id, 0xFF4444); return false;
      }
      targetClan.rivalRequests.push(myClanTag);
      saveClans();
      room.sendAnnouncement(`📜 [${myClanTag}] gửi chiến thư tới [${paramUpper}] (gõ !clan tuyenchien ${myClanTag} để nhận).`, null, 0xFF8C00, "bold", 2);
    }
    return false;
  }

  if (cmd === "unrival") {
    if (!isLeader) { room.sendAnnouncement("❌ Chỉ Leader mới có quyền Hủy Kẻ thù!", player.id, 0xFF4444); return false; }
    if (myClan.members.length < 5) { room.sendAnnouncement("❌ Clan phải có từ 5 thành viên trở lên mới được sử dụng tính năng này!", player.id, 0xFF4444); return false; }
    if (!paramUpper) { room.sendAnnouncement("❌ Cú pháp: !clan huychien <Tag_Clan_Khác>", player.id, 0xFF4444); return false; }

    myClan.rivals = myClan.rivals || [];
    if (myClan.rivals.includes(paramUpper)) {
      myClan.rivals = myClan.rivals.filter(t => t !== paramUpper);
      if (clans[paramUpper] && clans[paramUpper].rivals) {
        clans[paramUpper].rivals = clans[paramUpper].rivals.filter(t => t !== myClanTag);
      }
      saveClans();
      room.sendAnnouncement(`🕊️ [${myClanTag}] và [${paramUpper}] đã hủy đối đầu.`, null, 0x00FF00, "bold", 2);
    } else {
      room.sendAnnouncement(`❌ Hai Clan chưa phải là kẻ thù của nhau.`, player.id, 0xFF4444);
    }
    return false;
  }

  if (cmd === "setcolor") {
    if (!isLeader) { room.sendAnnouncement("❌ Chỉ Leader mới có quyền đổi màu Clan!", player.id, 0xFF4444); return false; }
    if (myClan.members.length < 5) { room.sendAnnouncement("❌ Clan phải có từ 5 thành viên trở lên mới được dùng tính năng đổi màu!", player.id, 0xFF4444); return false; }
    if (getClanLevel(myClan) < 3) { room.sendAnnouncement("❌ Clan cần đạt Level 3 trở lên mới mở đổi màu Clan!", player.id, 0xFF4444); return false; }
    let colorInput = param.toLowerCase();
    if (!/^[0-9a-f]{6}$/i.test(colorInput)) { room.sendAnnouncement("❌ Mã màu HEX không hợp lệ! (Ví dụ: FF0000)", player.id, 0xFF4444); return false; }

    let colorVal = parseInt(colorInput, 16);
    myClan.color = colorVal;
    saveClans();
    room.sendAnnouncement(`🎨 Màu của Clan [${myClanTag}] đã được cập nhật! (Thành viên gõ !clan batmau để bật/tắt).`, null, colorVal, "bold", 2);
    return false;
  }

  if (cmd === "rename") {
    if (!isLeader) { room.sendAnnouncement("❌ Chỉ Leader mới có quyền đổi Tên Đầy Đủ của Clan!", player.id, 0xFF4444); return false; }
    if (myClan.members.length < 5) { room.sendAnnouncement("❌ Clan phải có từ 5 thành viên trở lên mới được đổi tên!", player.id, 0xFF4444); return false; }
    if (!param) { room.sendAnnouncement("❌ Cú pháp: !clan doiten <Tên Dài Mới>", player.id, 0xFF4444); return false; }

    myClan.name = param.trim();
    saveClans();
    room.sendAnnouncement(`🎉 Tên đầy đủ của Clan [${myClanTag}] đã được đổi thành: ${myClan.name}`, null, 0xFFD700, "bold", 1);
    return false;
  }

  if (cmd === "seticon") {
    if (!isLeader) { room.sendAnnouncement("❌ Chỉ Leader mới có quyền đổi Icon Clan!", player.id, 0xFF4444); return false; }
    if (myClan.members.length < 5) { room.sendAnnouncement("❌ Clan phải có từ 5 thành viên trở lên mới được đổi Icon!", player.id, 0xFF4444); return false; }
    if (getClanLevel(myClan) < 4) { room.sendAnnouncement("❌ Clan cần đạt Level 4 trở lên mới mở đổi Icon Clan!", player.id, 0xFF4444); return false; }
    if (["clear", "none", "xoa", "bo"].includes(stripClanDiacritics(param))) {
      myClan.icon = "";
      saveClans();
      room.sendAnnouncement(`✅ Đã gỡ bỏ Icon của Clan [${myClanTag}].`, player.id, 0x00FF00, "bold", 1);
      return false;
    }
    if (!param) { room.sendAnnouncement("❌ Cú pháp: !clan doiicon <Icon> (Gõ !clan doiicon xoa để xóa icon)", player.id, 0xFF4444); return false; }
    let newIcon = param.trim();
    if (newIcon.length > 4) { room.sendAnnouncement("❌ Icon quá dài! Vui lòng chỉ dùng 1-2 emoji ngắn gọn.", player.id, 0xFF4444); return false; }
    myClan.icon = newIcon;
    saveClans();
    room.sendAnnouncement(`🎉 Clan [${myClanTag}] đã cập nhật Icon mới: ${newIcon}`, null, 0xFFD700, "bold", 2);
    return false;
  }

  if (cmd === "retag") {
    if (!isLeader) { room.sendAnnouncement("❌ Chỉ Leader mới có quyền đổi Tag Clan!", player.id, 0xFF4444); return false; }
    if (myClan.members.length < 5) { room.sendAnnouncement("❌ Clan phải có từ 5 thành viên trở lên mới được đổi Tag!", player.id, 0xFF4444); return false; }
    let newTag = paramUpper;
    if (!newTag) { room.sendAnnouncement("❌ Cú pháp: !clan doitag <Tag Mới>", player.id, 0xFF4444); return false; }
    if (newTag.length < 1 || newTag.length > 3) { room.sendAnnouncement("❌ Tag viết tắt chỉ được từ 1 đến 3 ký tự!", player.id, 0xFF4444); return false; }
    if (clans[newTag]) { room.sendAnnouncement("❌ Tag Clan này đã có người sử dụng!", player.id, 0xFF4444); return false; }

    let oldTag = myClanTag;

    for (let memberAuth of myClan.members) {
      let memberStats = getStats(memberAuth);
      memberStats.clan = newTag;
      delete memberStats.auth;
      localStorage.setItem(memberAuth, JSON.stringify(memberStats));
    }

    for (let t in clans) {
      if (clans[t].rivals && clans[t].rivals.includes(oldTag)) {
        clans[t].rivals = clans[t].rivals.filter(r => r !== oldTag);
        clans[t].rivals.push(newTag);
      }
      if (clans[t].rivalRequests && clans[t].rivalRequests.includes(oldTag)) {
        clans[t].rivalRequests = clans[t].rivalRequests.filter(r => r !== oldTag);
        clans[t].rivalRequests.push(newTag);
      }
      if (clans[t].h2h && clans[t].h2h[oldTag]) {
        clans[t].h2h[newTag] = clans[t].h2h[oldTag];
        delete clans[t].h2h[oldTag];
      }
    }

    clans[newTag] = clans[oldTag];
    clans[newTag].tag = newTag;
    delete clans[oldTag];

    saveClans();
    room.sendAnnouncement(`🎉 ĐỔI TAG CLAN: Clan [${oldTag}] đã chính thức đổi Tag thành [${newTag}]!`, null, 0xFFD700, "bold", 2);
    return false;
  }

  if (cmd === "motd") {
    if (!hasPerm) { room.sendAnnouncement("❌ Chỉ Leader và Co-Leader mới có quyền chỉnh lời chào Clan!", player.id, 0xFF4444); return false; }
    if (myClan.members.length < 5) { room.sendAnnouncement("❌ Clan cần >= 5 thành viên!", player.id, 0xFF4444); return false; }
    if (getClanLevel(myClan) < 2) { room.sendAnnouncement("❌ Clan cần đạt Level 2 trở lên mới mở Lời chào Clan!", player.id, 0xFF4444); return false; }
    if (!param) {
      room.sendAnnouncement("❌ Cú pháp: !clan motd <lời chào tối đa 140 ký tự> (gõ !clan motd xoa để tắt).", player.id, 0xFF4444);
      return false;
    }
    if (["off", "xoa", "clear", "none", "tat"].includes(stripClanDiacritics(param))) {
      myClan.motd = "";
      saveClans();
      room.sendAnnouncement(`✅ Đã tắt lời chào Clan [${myClanTag}].`, player.id, 0x00FF00, "bold", 1);
      return false;
    }
    let cleanMotd = param.trim();
    if (cleanMotd.length > 140) { room.sendAnnouncement("❌ Lời chào tối đa 140 ký tự!", player.id, 0xFF4444); return false; }
    if (containsBadWords(cleanMotd) || getAutoBanReason(cleanMotd)) {
      room.sendAnnouncement("❌ Lời chào chứa từ ngữ không hợp lệ!", player.id, 0xFF4444);
      return false;
    }
    myClan.motd = cleanMotd;
    saveClans();
    room.sendAnnouncement(`📢 Đã cập nhật lời chào Clan [${myClanTag}]: "${cleanMotd}"`, player.id, 0x00FF00, "bold", 1);
    return false;
  }

  if (cmd === "setkit") {
    if (!isLeader) { room.sendAnnouncement("❌ Chỉ Leader mới có quyền cài Áo đấu Clan!", player.id, 0xFF4444); return false; }
    if (myClan.members.length < 5) { room.sendAnnouncement("❌ Clan cần >= 5 thành viên!", player.id, 0xFF4444); return false; }
    if (getClanLevel(myClan) < 5) { room.sendAnnouncement("❌ Clan cần đạt Level 5 trở lên mới mở Áo đấu Clan!", player.id, 0xFF4444); return false; }
    if (["off", "xoa", "clear", "none", "tat"].includes(stripClanDiacritics(param))) {
      myClan.kit = null;
      saveClans();
      room.sendAnnouncement(`✅ Đã gỡ Áo đấu Clan [${myClanTag}].`, player.id, 0x00FF00, "bold", 1);
      return false;
    }
    let tokens = param.trim().split(/\s+/).filter(Boolean);
    if (tokens.length < 3 || tokens.length > 5) {
      room.sendAnnouncement("❌ Cú pháp: !clan ao <góc 0-360> <màu_chữ HEX> <màu1 HEX> [màu2] [màu3] (VD: !clan ao 60 FFFFFF CC0000 111111) hoặc !clan ao xoa", player.id, 0xFF4444);
      return false;
    }
    let angle = parseInt(tokens[0], 10);
    if (isNaN(angle) || angle < 0 || angle > 360) {
      room.sendAnnouncement("❌ Góc sọc phải là số nguyên từ 0 đến 360!", player.id, 0xFF4444);
      return false;
    }
    let hexOk = tokens.slice(1).every(h => /^[0-9a-f]{6}$/i.test(h));
    if (!hexOk) {
      room.sendAnnouncement("❌ Mã màu phải đúng định dạng HEX 6 ký tự (VD: FFFFFF CC0000).", player.id, 0xFF4444);
      return false;
    }
    myClan.kit = {
      angle: angle,
      textColor: parseInt(tokens[1], 16),
      colors: tokens.slice(2).map(h => parseInt(h, 16))
    };
    saveClans();
    room.sendAnnouncement(`👕 Đã lưu Áo đấu Clan [${myClanTag}] (góc ${angle}°). Tự động mặc khi >= 3 TV cùng ra sân map 5v5!`, null, 0x00FF00, "bold", 1);
    return false;
  }

  if (cmd === "autorecruit") {
    if (!hasPerm) { room.sendAnnouncement("❌ Chỉ Leader và Co-Leader mới có quyền chỉnh Tự tuyển!", player.id, 0xFF4444); return false; }
    if (myClan.members.length < 5) { room.sendAnnouncement("❌ Clan cần >= 5 thành viên!", player.id, 0xFF4444); return false; }
    if (getClanLevel(myClan) < 6) { room.sendAnnouncement("❌ Clan cần đạt Level 6 trở lên mới mở Tự duyệt tuyển theo sao!", player.id, 0xFF4444); return false; }
    if (!param) {
      room.sendAnnouncement("❌ Cú pháp: !clan tuyen <số sao tối thiểu 0-1000> hoặc !clan tuyen off", player.id, 0xFF4444);
      return false;
    }
    if (["off", "tat", "xoa", "tay", "none"].includes(stripClanDiacritics(param))) {
      myClan.autoAcceptStars = null;
      saveClans();
      room.sendAnnouncement(`✅ Clan [${myClanTag}] đã chuyển về duyệt đơn thủ công.`, player.id, 0x00FF00, "bold", 1);
      return false;
    }
    let minStars = parseInt(param.trim(), 10);
    if (isNaN(minStars) || minStars < 0 || minStars > 1000) {
      room.sendAnnouncement("❌ Mốc sao phải từ 0 đến 1000!", player.id, 0xFF4444);
      return false;
    }
    myClan.autoAcceptStars = minStars;
    saveClans();
    room.sendAnnouncement(`✅ Bật tự duyệt tuyển Clan [${myClanTag}]: người chơi đủ >= ${minStars}★ gõ !clan vao ${myClanTag} sẽ vào thẳng!`, null, 0x00FF00, "bold", 1);
    return false;
  }

  if (cmd === "setframe") {
    if (!isLeader) { room.sendAnnouncement("❌ Chỉ Leader mới có quyền đổi Khung Tag!", player.id, 0xFF4444); return false; }
    if (myClan.members.length < 5) { room.sendAnnouncement("❌ Clan cần >= 5 thành viên!", player.id, 0xFF4444); return false; }
    if (getClanLevel(myClan) < 7) { room.sendAnnouncement("❌ Clan cần đạt Level 7 trở lên mới mở Khung Tag đặc biệt!", player.id, 0xFF4444); return false; }
    const frameMap = {
      "1": "default", default: "default", macdinh: "default",
      "2": "bold", bold: "bold", dam: "bold",
      "3": "corner", corner: "corner", vuong: "corner",
      "4": "angle", angle: "angle", nhon: "angle",
      "5": "guillemet", guillemet: "guillemet", kep: "guillemet",
    };
    let picked = frameMap[stripClanDiacritics(param)];
    if (!picked) {
      room.sendAnnouncement("❌ Chọn khung: !clan khung <1-5>\n1: [TAG] | 2: 【TAG】 | 3: 『TAG』 | 4: ⟨TAG⟩ | 5: «TAG»", player.id, 0x00FFFF, "small-bold", 1);
      return false;
    }
    myClan.frame = picked;
    saveClans();
    room.sendAnnouncement(`✨ Đã đổi khung Tag Clan [${myClanTag}] thành ${formatClanTagDisplay(myClanTag, myClan)}!`, null, 0xFFD700, "bold", 1);
    return false;
  }

  if (cmd === "seteffect") {
    if (!isLeader) { room.sendAnnouncement("❌ Chỉ Leader mới có quyền chỉnh Hiệu ứng bàn thắng Clan!", player.id, 0xFF4444); return false; }
    if (myClan.members.length < 5) { room.sendAnnouncement("❌ Clan cần >= 5 thành viên!", player.id, 0xFF4444); return false; }
    if (getClanLevel(myClan) < 8) { room.sendAnnouncement("❌ Clan cần đạt Level 8 trở lên mới mở Hiệu ứng bàn thắng Clan!", player.id, 0xFF4444); return false; }
    let arg = stripClanDiacritics(param);
    if (!arg) {
      room.sendAnnouncement("❌ Cú pháp: !clan hieuung <ID 0-29 | random | off> (dùng trong trận Clan map 5v5).", player.id, 0xFF4444);
      return false;
    }
    if (["off", "tat", "xoa", "none"].includes(arg)) {
      myClan.clanEffect = null;
      saveClans();
      room.sendAnnouncement(`✅ Đã tắt hiệu ứng bàn thắng riêng của Clan [${myClanTag}] (dùng hiệu ứng cá nhân).`, player.id, 0x00FF00, "bold", 1);
      return false;
    }
    if (arg === "random" || arg === "ngaunhien") {
      myClan.clanEffect = -1;
      saveClans();
      room.sendAnnouncement(`🎆 Hiệu ứng Clan [${myClanTag}] đặt thành: Random (kích hoạt khi >= 3 TV ra sân map 5v5)!`, null, 0xFFD700, "bold", 1);
      return false;
    }
    let fxId = parseInt(arg, 10);
    if (isNaN(fxId) || fxId < 0 || fxId > 29) {
      room.sendAnnouncement("❌ ID hiệu ứng phải từ 0 đến 29 (gõ !effects để xem ID)!", player.id, 0xFF4444);
      return false;
    }
    myClan.clanEffect = fxId;
    saveClans();
    room.sendAnnouncement(`🎆 Đã cài Hiệu ứng bàn thắng Clan [${myClanTag}]: ID ${fxId} (tự kích hoạt khi >= 3 TV ra sân map 5v5)!`, null, 0xFFD700, "bold", 1);
    return false;
  }

  if (["requests", "accept", "decline", "deny", "kick"].includes(cmd) && !hasPerm) {
    room.sendAnnouncement("❌ Chỉ Leader và Co-Leader mới có quyền này!", player.id, 0xFF4444); return false;
  }
  if (["promote", "demote", "transfer"].includes(cmd) && !isLeader) {
    room.sendAnnouncement("❌ Chỉ Leader mới có quyền sử dụng lệnh này!", player.id, 0xFF4444); return false;
  }

  if (cmd === "requests") {
    let reqs = myClan.requests || [];
    if (reqs.length === 0) { room.sendAnnouncement("Không có ai xin vào Clan lúc này.", player.id, 0xFFA500); return false; }

    let { page, totalPages, slice } = paginateItems(reqs, param, 8);
    let reqList = [];
    let pList = room.getPlayerList();
    for (let rAuth of slice) {
      let p = pList.find(pl => getAuth(pl.id) === rAuth);
      if (p) {
        reqList.push(`🟢 ${(typeof getTag === "function") ? getTag(p.name) : `@${p.name.replace(/ /g, "_")}`}`);
      } else {
        let st = getStats(rAuth);
        reqList.push(`⚪ @${st.name ? st.name.replace(/ /g, "_") : "Unknown"} (Offline)`);
      }
    }

    let pageHint = totalPages > 1 ? ` | '!clan don <trang>' xem tiếp` : "";
    sendSafeAnnouncement(`📝 YÊU CẦU GIA NHẬP (${reqs.length} người · Trang ${page}/${totalPages}):\n` + reqList.join("\n") + `\n👉 '!clan nhan @Tên' để nhận hoặc '!clan tuchoi @Tên' để từ chối${pageHint}`, player.id, 0x00FFFF, "small-bold", 1);
    return false;
  }

  if (["accept", "decline", "deny", "kick", "promote", "demote", "transfer"].includes(cmd)) {
    let rawTarget = param.replace(/^@/, "").trim();
    if (!rawTarget) {
      room.sendAnnouncement(`❌ Cú pháp sai! Vui lòng nhập tên. VD: !clan ${rawCmd} @Tên_Nguoi_Choi`, player.id, 0xFF4444);
      return false;
    }

    let targetAuth = null;
    let targetStats = null;
    let actualName = rawTarget;

    let targetNorm = rawTarget.toLowerCase();
    let targetNormSpaced = targetNorm.replace(/_/g, " ");

    // 1. TÌM KIẾM ONLINE (Quét người đang trong phòng)
    let targetPlayer = room.getPlayerList().find(p => p.id !== 0 && (
      p.name.toLowerCase() === targetNorm ||
      p.name.toLowerCase() === targetNormSpaced ||
      p.name.toLowerCase().replace(/ /g, "_") === targetNorm
    ));

    if (targetPlayer) {
      targetAuth = getAuth(targetPlayer.id);
      targetStats = getStats(targetAuth);
      actualName = targetPlayer.name;
    }
    // 2. TÌM KIẾM OFFLINE (Lục tìm trong Database nếu họ không onl)
    else {
      let involvedAuths = [...myClan.members, ...myClan.requests];
      for (let a of involvedAuths) {
        let st = getStats(a);
        if (st && st.name) {
          let sName = st.name.toLowerCase();
          if (sName === targetNorm || sName === targetNormSpaced || sName.replace(/ /g, "_") === targetNorm) {
            targetAuth = a;
            targetStats = st;
            actualName = st.name;
            break;
          }
        }
      }
    }

    // 3. CHỐT KẾT QUẢ TÌM KIẾM
    if (!targetAuth) {
      room.sendAnnouncement(`❌ Không tìm thấy "${rawTarget}" trong danh sách chờ duyệt hoặc thành viên Clan!`, player.id, 0xFF4444);
      return false;
    }

    if (cmd === "accept") {
      if (!myClan.requests.includes(targetAuth)) { room.sendAnnouncement("❌ Người này chưa xin vào Clan!", player.id, 0xFF4444); return false; }
      if (targetStats.clan) {
        myClan.requests = myClan.requests.filter(a => a !== targetAuth);
        saveClans();
        room.sendAnnouncement("❌ Người này đã vào Clan khác rồi! Đã xóa khỏi danh sách chờ.", player.id, 0xFF4444);
        return false;
      }
      let targetCooldown = getClanLeaveCooldownRemaining(targetStats);
      if (targetCooldown > 0) {
        room.sendAnnouncement(`⏳ ${actualName} mới rời Clan, cần đợi thêm ${formatDurationShort(targetCooldown)} mới vào Clan mới được.`, player.id, 0xFF4444);
        return false;
      }

      let lvl = getClanLevel(myClan);
      let maxMembers = getClanMaxMembers(lvl);
      if (myClan.members.length >= maxMembers) {
        room.sendAnnouncement(`❌ Clan đã đạt giới hạn thành viên tối đa (Lv.${lvl}: Tối đa ${maxMembers} TV)! Hãy cày EXP để nâng cấp Clan.`, player.id, 0xFF4444, "bold", 1);
        return false;
      }

      myClan.requests = myClan.requests.filter(a => a !== targetAuth);
      myClan.members.push(targetAuth);
      targetStats.clan = myClanTag;

      delete targetStats.auth;
      localStorage.setItem(targetAuth, JSON.stringify(targetStats));

      myClan.lastActive = Date.now();
      saveClans();
      room.sendAnnouncement(`⚔️ ${player.name} đã thu nạp ${actualName} vào Clan [${myClanTag}] (${myClan.members.length}/${maxMembers} TV)!`, null, 0x00FF00, "bold", 2);
    }

    else if (cmd === "decline" || cmd === "deny") {
      if (!myClan.requests.includes(targetAuth)) { room.sendAnnouncement("❌ Người này không có trong danh sách chờ duyệt!", player.id, 0xFF4444); return false; }

      myClan.requests = myClan.requests.filter(a => a !== targetAuth);
      saveClans();
      room.sendAnnouncement(`❌ Đã từ chối đơn gia nhập của ${actualName}.`, player.id, 0xFFA500, "bold", 1);
    }

    else if (cmd === "kick") {
      if (targetAuth === auth) { room.sendAnnouncement("❌ Không thể tự kick chính mình!", player.id, 0xFF4444); return false; }
      if (targetAuth === myClan.leader) { room.sendAnnouncement("❌ Không thể kick Leader!", player.id, 0xFF4444); return false; }
      if (myClan.coleaders && myClan.coleaders.includes(targetAuth) && !isLeader) { room.sendAnnouncement("❌ Chỉ Leader mới kick được Co-Leader!", player.id, 0xFF4444); return false; }
      if (!myClan.members.includes(targetAuth)) { room.sendAnnouncement("❌ Người này không ở trong Clan!", player.id, 0xFF4444); return false; }

      myClan.members = myClan.members.filter(a => a !== targetAuth);
      if (myClan.coleaders) myClan.coleaders = myClan.coleaders.filter(a => a !== targetAuth);
      targetStats.clan = null;

      delete targetStats.auth;
      localStorage.setItem(targetAuth, JSON.stringify(targetStats));

      myClan.lastActive = Date.now();
      saveClans();
      room.sendAnnouncement(`🥾 ${actualName} đã bị đuổi khỏi Clan [${myClanTag}].`, null, 0xFF4444, "bold", 1);
    }

    else if (cmd === "promote") {
      if (targetAuth === myClan.leader) { room.sendAnnouncement("❌ Người này vốn đã là Leader!", player.id, 0xFF4444); return false; }
      if (!myClan.members.includes(targetAuth)) { room.sendAnnouncement("❌ Người này không ở trong Clan!", player.id, 0xFF4444); return false; }
      if (myClan.coleaders && myClan.coleaders.includes(targetAuth)) { room.sendAnnouncement("❌ Người này đã là Co-Leader rồi!", player.id, 0xFF4444); return false; }

      myClan.coleaders = myClan.coleaders || [];
      myClan.coleaders.push(targetAuth);
      saveClans();
      room.sendAnnouncement(`🔰 ${actualName} vừa được thăng chức làm Co-Leader Clan [${myClanTag}]!`, null, 0xFFD700, "bold", 2);
    }

    else if (cmd === "demote") {
      if (!myClan.coleaders || !myClan.coleaders.includes(targetAuth)) { room.sendAnnouncement("❌ Người này không phải Co-Leader!", player.id, 0xFF4444); return false; }

      myClan.coleaders = myClan.coleaders.filter(a => a !== targetAuth);
      saveClans();
      room.sendAnnouncement(`📉 ${actualName} đã bị tước quyền Co-Leader Clan [${myClanTag}].`, null, 0xFFA500, "bold", 1);
    }

    else if (cmd === "transfer") {
      if (targetAuth === auth) { room.sendAnnouncement("❌ Bạn vốn đã là Leader rồi!", player.id, 0xFF4444); return false; }
      if (!myClan.members.includes(targetAuth)) { room.sendAnnouncement("❌ Người này không ở trong Clan của bạn!", player.id, 0xFF4444); return false; }

      if (myClan.coleaders && myClan.coleaders.includes(targetAuth)) {
        myClan.coleaders = myClan.coleaders.filter(a => a !== targetAuth);
      }

      myClan.leader = targetAuth;
      saveClans();

      room.sendAnnouncement(`👑 ${player.name} đã chuyển quyền Leader [${myClanTag}] cho ${actualName}.`, null, 0xFFD700, "bold", 2);
    }

    return false;
  }

  room.sendAnnouncement("❌ Lệnh Clan không hợp lệ. Gõ !clan để xem danh sách lệnh.", player.id, 0xFF4444);
  return false;
}

async function avatarEffect(playerId, avatars) {
  for (const avatar of avatars) {
    await room.setPlayerAvatar(playerId, avatar);
    await new Promise(r => setTimeout(r, 500));
  };
  room.setPlayerAvatar(playerId, null);
}

function getPlayerGoalEffect(auth, isSuperAdmin = false) {
  if (!auth) return null;
  let stats = getStats(auth);
  let points = stats.points || 0;
  const fullUnlock = isSuperAdmin || (typeof SUPER_ADMIN_AUTHS !== "undefined" && SUPER_ADMIN_AUTHS.includes(auth));

  if (!fullUnlock) {
    // 1. DƯỚI 5 SAO: Chưa có hiệu ứng
    if (points < STARTER_EFFECTS[0].minPoints) return null;

    // 2. TỪ 5 ĐẾN 49 SAO: Mở khóa dần 4 hiệu ứng Tân Thủ siêu nhẹ (5★, 15★, 25★, 35★)
    if (points < EFFECT_TIERS[0].minPoints) {
      let starterId = STARTER_EFFECTS[0].id;
      for (let i = 0; i < STARTER_EFFECTS.length; i++) {
        if (points >= STARTER_EFFECTS[i].minPoints) starterId = STARTER_EFFECTS[i].id;
      }
      return starterId;
    }
  }

  // 3. TỪ 50 SAO TRỞ LÊN (hoặc Super Admin): Lấy hiệu ứng đã chọn nếu đang nằm trong các bậc đã mở; ngược lại Random (-1)
  let unlocked = getUnlockedEffectIds(points, fullUnlock);
  if (
    stats.effectId !== undefined &&
    stats.effectId !== null &&
    stats.effectId >= 0 &&
    unlocked.includes(stats.effectId)
  ) {
    return stats.effectId;
  }
  return -1;
}
const EFFECT_DISC_START = 9;
const EFFECT_DISC_COUNT = 30;
let rainbowKitDirty = false;
let giantEffectDirty = false;
let ballColorRestore = null;

const EFFECT_RAINBOW_PALETTES = [
  [0xFF0033, 0xFF7A00, 0xFFE600, 0x00FF66, 0x00F5FF, 0x2979FF, 0xFF00FF],
  [0xFF007F, 0x9D00FF, 0x00F5FF, 0xFF00E6, 0x2979FF, 0x00FF99],
  [0xFF1493, 0xFF4500, 0xFF9900, 0xFFE600, 0xFF0055, 0xB026FF],
  [0x00FFFF, 0x00C8FF, 0x2979FF, 0x651FFF, 0x00FFA3, 0xFFE600],
  [0xFFD700, 0xFF4500, 0xFFFF00, 0xFF1744, 0xFF9100, 0xFFF200],
  [0x00FF66, 0x39FF14, 0xCCFF00, 0x00E676, 0x00F5FF, 0x00B8FF],
  [0xFF3DF5, 0xA855F7, 0x6D28D9, 0x00E5FF, 0xFF4DA6, 0xFF00FF],
  [0xFF2E00, 0xFF9900, 0x00FFFF, 0x00BFFF, 0xFFE600, 0xFF00AA],
  [0xFF2A85, 0xFF8C42, 0xFFE600, 0x00F5A0, 0x00D9F5, 0xC850FF]
];

function blendPaletteColor(colors, step, offset = 0) {
  let st = step + offset;
  let cIndex = Math.floor(st / 100) % colors.length;
  let ncIndex = (cIndex + 1) % colors.length;
  let pct = st % 100;
  let c1 = colors[cIndex];
  let c2 = colors[ncIndex];
  let r1 = (c1 >> 16) & 0xff, g1 = (c1 >> 8) & 0xff, b1 = c1 & 0xff;
  let r2 = (c2 >> 16) & 0xff, g2 = (c2 >> 8) & 0xff, b2 = c2 & 0xff;
  let r = Math.round(r1 + (r2 - r1) * (pct / 100));
  let g = Math.round(g1 + (g2 - g1) * (pct / 100));
  let b = Math.round(b1 + (b2 - b1) * (pct / 100));
  return (r << 16) | (g << 8) | b;
}

function safeSetAvatar(id, av) {
  try {
    if (room.getPlayer(id)) room.setPlayerAvatar(id, av);
  } catch (e) { }
}

const EFFECT_KICK_GROUP = (typeof room !== "undefined" && room && room.CollisionFlags && room.CollisionFlags.kick) || 64;
const EFFECT_KICK_INVMASS = 1.6;

function safeSetEffectDisc(idx, props) {
  if (idx < EFFECT_DISC_START || idx >= EFFECT_DISC_START + EFFECT_DISC_COUNT) return;
  try { room.setDiscProperties(idx, props); } catch (e) { }
}

function safeSetKickableEffectDisc(idx, props) {
  safeSetEffectDisc(idx, Object.assign({
    invMass: EFFECT_KICK_INVMASS,
    bCoef: 0,
    cMask: 0,
    cGroup: EFFECT_KICK_GROUP
  }, props));
}

function clearAllEffectDiscs() {
  for (let i = EFFECT_DISC_START; i < EFFECT_DISC_START + EFFECT_DISC_COUNT; i++) {
    try {
      room.setDiscProperties(i, {
        x: 10000, y: 10000, vis: false,
        xspeed: 0, yspeed: 0, radius: 4,
        invMass: 0, bCoef: 0, damping: 0.99,
        cMask: 0, cGroup: 0
      });
    } catch (e) { }
  }
}

function getCurrentFieldBounds() {
  const sName = (typeof stadium !== "undefined" && stadium && stadium.name) ? stadium.name : "";
  if (sName === "5v5") return { x: 780, y: 330, goalX: 795 };
  if (sName === "3v3") return { x: 680, y: 300, goalX: 695 };
  if (sName === "1v1") return { x: 385, y: 185, goalX: 395 };
  return { x: 140, y: 140, goalX: 140 };
}

function clampEffectPos(x, y, pad = 20) {
  const b = getCurrentFieldBounds();
  const maxX = Math.max(40, b.x - pad);
  const maxY = Math.max(40, b.y - pad);
  return {
    x: Math.max(-maxX, Math.min(maxX, x)),
    y: Math.max(-maxY, Math.min(maxY, y))
  };
}

function getEffectGoalOrigin(team) {
  const b = getCurrentFieldBounds();
  try {
    const ball = room.getDiscProperties(0);
    if (ball && typeof ball.x === "number" && typeof ball.y === "number" && Math.abs(ball.x) < 1200) {
      return clampEffectPos(ball.x, ball.y, 10);
    }
  } catch (e) { }
  return { x: team === 1 ? b.goalX : -b.goalX, y: 0 };
}

function restoreTeamKits() {
  if (!rainbowKitDirty) return;
  rainbowKitDirty = false;
  try {
    const redKit = (typeof kits !== "undefined" && kits && kits.red) ? kits.red : [0, 0xFFFFFF, [0xE56E56]];
    const blueKit = (typeof kits !== "undefined" && kits && kits.blue) ? kits.blue : [0, 0xFFFFFF, [0x5689E5]];
    room.setTeamColors(1, ...redKit);
    room.setTeamColors(2, ...blueKit);
  } catch (e) { }
}

const EFFECT_PALETTES = {
  fire: [0xFFF5B8, 0xFFD700, 0xFF8C00, 0xFF4500, 0xD72600],
  ice: [0xFFFFFF, 0xD8F8FF, 0x7DF9FF, 0x38BDF8, 0x1D4ED8],
  gold: [0xFFFFFF, 0xFFF2A6, 0xFFD700, 0xF59E0B, 0xD97706],
  cosmic: [0xFFFFFF, 0xF5D0FE, 0xC084FC, 0x7C3AED, 0x4C1D95],
  neon: [0x00F5FF, 0xFF1E8E, 0xFFE600, 0x39FF14, 0xFF6B00, 0xB026FF],
  earth: [0xFFF3B0, 0xF59E0B, 0xD97706, 0x92400E, 0xEA580C],
  team(team) {
    return team === 1
      ? [0xFFFFFF, 0xFCA5A5, 0xFF4D4D, 0xDC2626]
      : [0xFFFFFF, 0xBAE6FD, 0x38BDF8, 0x2563EB];
  }
};

function isWinningGoalState() {
  try {
    const scores = room.getScores();
    if (!scores) return false;
    const hitScoreLimit = scores.scoreLimit > 0 && Math.max(scores.red, scores.blue) >= scores.scoreLimit;
    const hitGoldenGoal = scores.timeLimit > 0 && scores.time >= scores.timeLimit && scores.red !== scores.blue;
    return hitScoreLimit || hitGoldenGoal;
  } catch (e) {
    return false;
  }
}

function runLayeredFallEffect(player, avatar, colors, dirY, baseSpeed, swayAmp) {
  let pProps = room.getPlayerDiscProperties(player.id) || { x: player.position.x, y: player.position.y };
  safeSetAvatar(player.id, avatar);
  const bounds = getCurrentFieldBounds();
  const spreadX = Math.min(720, bounds.x * 1.45);
  const spreadY = Math.min(440, bounds.y * 1.35);
  const phases = new Array(EFFECT_DISC_COUNT);

  for (let i = 0; i < EFFECT_DISC_COUNT; i++) {
    let fg = i % 2 === 0;
    let speed = (baseSpeed + Math.random() * 2.0) * (fg ? 1.15 : 0.72) * dirY;
    phases[i] = { speed, phase: i * 0.65 };
    safeSetKickableEffectDisc(EFFECT_DISC_START + i, {
      x: pProps.x - spreadX * 0.5 + Math.random() * spreadX,
      y: pProps.y + (-dirY) * (35 + Math.random() * spreadY),
      xspeed: Math.sin(phases[i].phase) * swayAmp,
      yspeed: speed,
      vis: true,
      color: colors[i % colors.length],
      radius: fg ? (5.2 + Math.random() * 2.2) : (3.0 + Math.random() * 1.4),
      damping: 1.0
    });
  }

  let maxNaturalSpeed = baseSpeed * 1.15 + 2.5 + swayAmp + 1.5;
  setSafeInterval(() => {
    for (let i = 0; i < EFFECT_DISC_COUNT; i++) {
      phases[i].phase += 0.35;
      let cur = null;
      try { cur = room.getDiscProperties(EFFECT_DISC_START + i); } catch (e) { }
      if (!cur || cur.x > 9000) continue;
      if (Math.hypot(cur.xspeed || 0, cur.yspeed || 0) > maxNaturalSpeed) continue;

      const outOfBounds = (dirY > 0 && cur.y > bounds.y + 45) || (dirY < 0 && cur.y < -bounds.y - 45);
      if (outOfBounds) {
        safeSetEffectDisc(EFFECT_DISC_START + i, {
          x: Math.max(-bounds.x + 20, Math.min(bounds.x - 20, pProps.x - spreadX * 0.5 + Math.random() * spreadX)),
          y: -dirY * (bounds.y + 20 + Math.random() * 40),
          xspeed: Math.sin(phases[i].phase) * swayAmp,
          yspeed: phases[i].speed
        });
      } else {
        safeSetEffectDisc(EFFECT_DISC_START + i, {
          xspeed: Math.sin(phases[i].phase) * swayAmp,
          yspeed: phases[i].speed
        });
      }
    }
  }, 120);
}

// Thêm forceEffectId = null vào tham số
async function celebrationEffect(playerEventObj, hasScored, forceEffectId = null) {
  // FIX LỖI: Lấy dữ liệu cầu thủ ĐẦY ĐỦ từ hệ thống để có tọa độ (.position)
  let player = room.getPlayer(playerEventObj.id);

  // Nếu cầu thủ không ở trên sân (đang ở Spectator) thì không chạy hiệu ứng
  if (!player || !player.position) return;

  let auth = getAuth(player.id);

  // 👉 Lựa chọn hiệu ứng theo thứ tự ưu tiên: Lệnh test (forceEffectId) -> Hiệu ứng Clan (Lv.8+ 5v5) -> Mốc sao
  let targetEffect;
  if (forceEffectId !== null) {
    targetEffect = forceEffectId;
  } else {
    let st = auth ? getStats(auth) : null;
    let activeClanTag = (stadium && stadium.name === "5v5" && typeof activeMatchTeamClans !== "undefined") ? activeMatchTeamClans[player.team] : null;
    let clanObj = (activeClanTag && st && st.clan === activeClanTag) ? clans[activeClanTag] : null;
    if (clanObj && getClanLevel(clanObj) >= 8 && clanObj.clanEffect !== undefined && clanObj.clanEffect !== null) {
      targetEffect = (clanObj.clanEffect === -1) ? getRandomInt(30) : clanObj.clanEffect;
    } else {
      let isSuperAdmin = isSuperAdminPlayer(player, auth);
      let activeEffect = getPlayerGoalEffect(auth, isSuperAdmin);
      if (activeEffect === null || activeEffect === undefined) return;
      if (activeEffect === -1) {
        let unlocked = getUnlockedEffectIds((st && st.points) || 0, isSuperAdmin);
        if (unlocked.length === 0) return;
        targetEffect = unlocked[getRandomInt(unlocked.length)];
      } else {
        targetEffect = activeEffect;
      }
    }
  }

  const isWinningGoal = isWinningGoalState();
  const safetyCleanupMs = isWinningGoal ? 15000 : 5000;

  // 4. Thực thi hiệu ứng
  switch (targetEffect) {
    case "starter_1": {
      // --- TÂN THỦ 1 (5★): TIA SÁNG TÂN THỦ (10 tia vàng-trắng 2 lớp) ---
      safeSetAvatar(player.id, "⚽");
      const sparkColors = EFFECT_PALETTES.gold;
      const origin = clampEffectPos(player.position.x, player.position.y, 20);
      for (let i = 0; i < 10; i++) {
        let angle = (i * Math.PI * 2) / 10;
        let inner = i < 4;
        let spd = inner ? 4.5 : 8.5;
        safeSetKickableEffectDisc(EFFECT_DISC_START + i, {
          x: origin.x, y: origin.y,
          xspeed: Math.cos(angle) * spd, yspeed: Math.sin(angle) * spd,
          vis: true, color: sparkColors[inner ? 0 : (1 + (i % 3))],
          radius: inner ? 4.4 : 2.8, damping: 0.94
        });
      }
      break;
    }

    case "starter_2": {
      // --- TÂN THỦ 2 (15★): PHÁO GIẤY NHẸ (12 hạt màu sáng tung lên) ---
      safeSetAvatar(player.id, "🎉");
      const confettiColors = EFFECT_PALETTES.neon;
      const origin = clampEffectPos(player.position.x, player.position.y, 20);
      for (let i = 0; i < 12; i++) {
        safeSetKickableEffectDisc(EFFECT_DISC_START + i, {
          x: origin.x + (Math.random() * 18 - 9), y: origin.y,
          xspeed: (Math.random() - 0.5) * 7, yspeed: -(4.5 + Math.random() * 4.5),
          vis: true, color: confettiColors[i % confettiColors.length],
          radius: 2.8 + (i % 2) * 1.4, damping: 0.94
        });
      }
      break;
    }

    case "starter_3": {
      // --- TÂN THỦ 3 (25★): NHẢY MỪNG MINI (Phóng to 1.35x + 12 tia băng xanh) ---
      let pInit = room.getPlayerDiscProperties(player.id);
      if (!pInit) return;
      let originalRadius = pInit.radius;
      giantEffectDirty = true;
      safeSetAvatar(player.id, "⚡");
      try { room.setPlayerDiscProperties(player.id, { radius: originalRadius * 1.35 }); } catch (e) { }
      const origin = clampEffectPos(pInit.x, pInit.y, 20);
      for (let i = 0; i < 12; i++) {
        let angle = (i * Math.PI * 2) / 12;
        let fast = i % 2 === 0;
        safeSetKickableEffectDisc(EFFECT_DISC_START + i, {
          x: origin.x, y: origin.y,
          xspeed: Math.cos(angle) * (fast ? 8.5 : 5.0), yspeed: Math.sin(angle) * (fast ? 8.5 : 5.0),
          vis: true, color: EFFECT_PALETTES.ice[fast ? 2 : 0], radius: fast ? 3.0 : 4.2,
          damping: 0.94
        });
      }
      setSafeTimeout(() => {
        if (room.getPlayerDiscProperties(player.id)) {
          try { room.setPlayerDiscProperties(player.id, { radius: originalRadius }); } catch (e) { }
        }
        giantEffectDirty = false;
      }, 650);
      break;
    }

    case "starter_4": {
      // --- TÂN THỦ 4 (35★): VÒNG SÁNG ĐỘI BÓNG (2 vòng đồng tâm màu đội + trắng) ---
      safeSetAvatar(player.id, "✨");
      const teamPal = EFFECT_PALETTES.team(player.team);
      const origin = clampEffectPos(player.position.x, player.position.y, 20);
      for (let i = 0; i < 18; i++) {
        let outer = i >= 8;
        let count = outer ? 10 : 8;
        let idx = outer ? i - 8 : i;
        let angle = (idx * Math.PI * 2) / count + (outer ? 0.15 : 0);
        let spd = outer ? 9.0 : 5.2;
        safeSetKickableEffectDisc(EFFECT_DISC_START + i, {
          x: origin.x, y: origin.y,
          xspeed: Math.cos(angle) * spd, yspeed: Math.sin(angle) * spd,
          vis: true, color: outer ? teamPal[2] : teamPal[0],
          radius: outer ? 4.2 : 3.2, damping: 0.94
        });
      }
      break;
    }

    case 0: {
      // --- HIỆU ỨNG 0: SUPER SAIYAN (Vòng aura 60Hz + Cột lửa vàng-trắng bốc lên) ---
      let pInit = room.getPlayerDiscProperties(player.id);
      if (!pInit) return;
      let originalRadius = pInit.radius;
      giantEffectDirty = true;
      safeSetAvatar(player.id, "🔥");
      let ssjStep = 0;

      let ssjInterval = setSafeInterval(() => {
        let pProps = room.getPlayerDiscProperties(player.id);
        if (!pProps) return;
        ssjStep++;

        let pulseR = originalRadius * (1.28 + Math.sin(ssjStep * 1.1) * 0.14);
        try { room.setPlayerDiscProperties(player.id, { radius: pulseR }); } catch (e) { }

        let baseAng = ssjStep * 0.45;
        let nextAng = (ssjStep + 1) * 0.45;
        for (let i = 0; i < 12; i++) {
          let a1 = baseAng + (i * Math.PI * 2) / 12;
          let a2 = nextAng + (i * Math.PI * 2) / 12;
          let cx = pProps.x + Math.cos(a1) * 30;
          let cy = pProps.y + Math.sin(a1) * 30;
          let nx = pProps.x + Math.cos(a2) * 30;
          let ny = pProps.y + Math.sin(a2) * 30;
          safeSetEffectDisc(EFFECT_DISC_START + i, {
            x: cx, y: cy, xspeed: (nx - cx) / 4.8, yspeed: (ny - cy) / 4.8,
            vis: true, color: EFFECT_PALETTES.gold[i % 3], radius: (i % 2 === 0) ? 4.8 : 3.4,
            invMass: 0, bCoef: 0, damping: 1.0, cMask: 0, cGroup: 0
          });
        }

        for (let i = 12; i < 24; i++) {
          safeSetKickableEffectDisc(EFFECT_DISC_START + i, {
            x: pProps.x + (Math.random() * 34 - 17),
            y: pProps.y + 12,
            xspeed: (Math.random() - 0.5) * 2.2,
            yspeed: -(4.5 + Math.random() * 4.5),
            vis: true, color: EFFECT_PALETTES.fire[i % 4], radius: 3.0 + Math.random() * 2.5,
            damping: 0.96
          });
        }
      }, 80);
      break;
    }

    case 1: {
      // --- HIỆU ỨNG 1: ĐỘNG ĐẤT (Nảy sân + Sóng địa chấn đất-lửa 2 tầng) ---
      let pInit = room.getPlayerDiscProperties(player.id);
      if (!pInit) return;
      let originalRadius = pInit.radius;
      giantEffectDirty = true;
      try { room.setPlayerDiscProperties(player.id, { radius: originalRadius * 2.3 }); } catch (e) { }
      safeSetAvatar(player.id, "🦍");

      const emitQuakeWave = () => {
        let cur = room.getPlayerDiscProperties(player.id);
        if (!cur) return;
        for (let i = 0; i < 30; i++) {
          let outer = i >= 12;
          let count = outer ? 18 : 12;
          let idx = outer ? i - 12 : i;
          let ang = (idx * Math.PI * 2) / count;
          let spd = outer ? 17 : 10;
          safeSetKickableEffectDisc(EFFECT_DISC_START + i, {
            x: cur.x + Math.cos(ang) * 14, y: cur.y + Math.sin(ang) * 14,
            xspeed: Math.cos(ang) * spd, yspeed: Math.sin(ang) * spd,
            vis: true, color: EFFECT_PALETTES.earth[i % EFFECT_PALETTES.earth.length],
            radius: outer ? 4.5 : 6.0, damping: 0.93
          });
        }
      };

      emitQuakeWave();
      let quakeTick = 0;
      let quakeInterval = setSafeInterval(() => {
        quakeTick++;
        for (let p of room.getPlayerList()) {
          if (p.team === 0 || p.id === player.id || !p.position) continue;
          try { room.setPlayerDiscProperties(p.id, { yspeed: -7 + Math.random() * 14, xspeed: -3 + Math.random() * 6 }); } catch (e) { }
          safeSetAvatar(p.id, "😵");
        }
        if (quakeTick % 2 === 0) emitQuakeWave();
      }, 320);
      break;
    }

    case 2: {
      // --- HIỆU ỨNG 2: VŨ ĐIỆU CHIẾN THẮNG (Xoay đồng đội + Vòng spotlight vàng-trắng 60Hz) ---
      if (!player.position) return;
      safeSetAvatar(player.id, "🕺");
      let orbitAngle = 0;

      let danceInterval = setSafeInterval(() => {
        let pProps = room.getPlayerDiscProperties(player.id);
        if (!pProps) return;
        let nextOrbit = orbitAngle + 0.25;

        for (let i = 0; i < 16; i++) {
          let a1 = orbitAngle + (i * Math.PI * 2) / 16;
          let a2 = nextOrbit + (i * Math.PI * 2) / 16;
          let cx = pProps.x + Math.cos(a1) * 76;
          let cy = pProps.y + Math.sin(a1) * 76;
          let nx = pProps.x + Math.cos(a2) * 76;
          let ny = pProps.y + Math.sin(a2) * 76;
          safeSetEffectDisc(EFFECT_DISC_START + i, {
            x: cx, y: cy, xspeed: (nx - cx) / 4.8, yspeed: (ny - cy) / 4.8,
            vis: true, color: EFFECT_PALETTES.gold[i % 3], radius: (i % 2 === 0) ? 4.5 : 3.0,
            invMass: 0, bCoef: 0, damping: 1.0, cMask: 0, cGroup: 0
          });
        }

        let teammates = room.getPlayerList().filter(p => p.team === player.team && p.id !== player.id && p.position);
        if (teammates.length > 0) {
          let angleStep = (Math.PI * 2) / teammates.length;
          for (let i = 0; i < teammates.length; i++) {
            let tProps = room.getPlayerDiscProperties(teammates[i].id);
            if (!tProps) continue;
            let targetX = pProps.x + Math.cos(orbitAngle + i * angleStep) * 58;
            let targetY = pProps.y + Math.sin(orbitAngle + i * angleStep) * 58;
            try {
              room.setPlayerDiscProperties(teammates[i].id, {
                xspeed: (targetX - tProps.x) / 4.5,
                yspeed: (targetY - tProps.y) / 4.5
              });
            } catch (e) { }
            safeSetAvatar(teammates[i].id, "🎉");
          }
        }
        orbitAngle = nextOrbit;
      }, 80);
      break;
    }

    case 3: {
      // --- HIỆU ỨNG 3: QUẢ CẦU DISCO (Bóng blend màu neon + 4 chùm tia chong chóng xoay) ---
      let ball = room.getDiscProperties(0);
      if (!ball) return;
      let originalColor = ball.color;
      ballColorRestore = originalColor;
      const discoPal = EFFECT_PALETTES.neon;
      let step = 0;
      let discIndex = EFFECT_DISC_START;

      let discoInterval = setSafeInterval(() => {
        let currentBall = room.getDiscProperties(0);
        if (!currentBall) return;
        try { room.setDiscProperties(0, { color: blendPaletteColor(discoPal, step * 25, 0) }); } catch (e) { }

        let baseAngle = step * 0.35;
        for (let arm = 0; arm < 4; arm++) {
          let angle = baseAngle + arm * (Math.PI / 2);
          safeSetKickableEffectDisc(discIndex, {
            x: currentBall.x, y: currentBall.y,
            xspeed: Math.cos(angle) * 11, yspeed: Math.sin(angle) * 11,
            vis: true, color: discoPal[(step + arm) % discoPal.length], radius: (arm % 2 === 0) ? 4.8 : 3.4,
            damping: 0.96
          });
          discIndex++;
          if (discIndex >= EFFECT_DISC_START + EFFECT_DISC_COUNT) discIndex = EFFECT_DISC_START;
        }
        step++;
      }, 80);
      break;
    }

    case 4: {
      // --- HIỆU ỨNG 4: THẦN LA THIÊN CHINH (Tụ khí 240ms -> Bùng nổ 2 tầng đẩy đối thủ) ---
      if (!player.position) return;
      safeSetAvatar(player.id, "💢");
      let chargeStep = 0;

      let chargeInterval = setSafeInterval(() => {
        let pProps = room.getPlayerDiscProperties(player.id);
        if (!pProps) return;
        chargeStep++;
        let r = Math.max(12, 85 - chargeStep * 24);
        for (let i = 0; i < 16; i++) {
          let ang = (i * Math.PI * 2) / 16 + chargeStep * 0.3;
          safeSetEffectDisc(EFFECT_DISC_START + i, {
            x: pProps.x + Math.cos(ang) * r, y: pProps.y + Math.sin(ang) * r,
            xspeed: -Math.cos(ang) * 5, yspeed: -Math.sin(ang) * 5,
            vis: true, color: EFFECT_PALETTES.ice[i % 3], radius: 3.5,
            invMass: 0, bCoef: 0, damping: 1.0, cMask: 0, cGroup: 0
          });
        }
        if (chargeStep >= 3) {
          clearInterval(chargeInterval);
          for (let p of room.getPlayerList()) {
            if (p.team === 0 || p.id === player.id || p.team === player.team || !p.position) continue;
            let dx = p.position.x - pProps.x;
            let dy = p.position.y - pProps.y;
            let dist = Math.hypot(dx, dy) || 1;
            if (dist < 360) {
              try { room.setPlayerDiscProperties(p.id, { xspeed: (dx / dist) * 22, yspeed: (dy / dist) * 22 }); } catch (e) { }
              safeSetAvatar(p.id, "💨");
            }
          }
          for (let i = 0; i < 30; i++) {
            let outer = i < 18;
            let count = outer ? 18 : 12;
            let idx = outer ? i : i - 18;
            let ang = (idx * Math.PI * 2) / count + (outer ? 0 : 0.15);
            let spd = outer ? 24 : 15;
            safeSetKickableEffectDisc(EFFECT_DISC_START + i, {
              x: pProps.x, y: pProps.y,
              xspeed: Math.cos(ang) * spd, yspeed: Math.sin(ang) * spd,
              vis: true, color: outer ? 0xFFFFFF : EFFECT_PALETTES.ice[2],
              radius: outer ? 4.8 : 3.2, damping: 0.94
            });
          }
        }
      }, 80);
      break;
    }

    case 5: {
      // --- HIỆU ỨNG 5: KHUNG THÀNH BÙNG NỔ (3 tầng lửa trắng-vàng-cam-đỏ) ---
      if (!player.position) return;
      let goalX = (player.team == 1) ? stadium.goalLine.x : -stadium.goalLine.x;
      let dir = (player.team == 1 ? -1 : 1);

      for (let p of room.getPlayerList()) {
        if (p.team === 0 || !p.position) continue;
        if (Math.abs(p.position.x - goalX) < 250) {
          try {
            room.setPlayerDiscProperties(p.id, { xspeed: dir * 15, yspeed: (p.position.y > 0 ? 5 : -5) });
          } catch (e) { }
          safeSetAvatar(p.id, "😱");
        }
      }

      for (let i = 0; i < 30; i++) {
        let tier = i < 6 ? 0 : (i < 18 ? 1 : 2);
        let speed = (tier === 0 ? 8 : (tier === 1 ? 15 : 22)) + Math.random() * 5;
        let spreadAng = (Math.random() - 0.5) * 0.95;
        safeSetKickableEffectDisc(EFFECT_DISC_START + i, {
          x: goalX,
          y: (Math.random() * 90) - 45,
          xspeed: dir * Math.cos(spreadAng) * speed,
          yspeed: Math.sin(spreadAng) * speed,
          vis: true,
          color: EFFECT_PALETTES.fire[tier === 0 ? 0 : (tier === 1 ? 1 + (i % 2) : 3 + (i % 2))],
          radius: tier === 0 ? 7.2 : (tier === 1 ? 5.0 : 3.2),
          damping: 0.94
        });
      }
      break;
    }

    case 6: {
      // --- HIỆU ỨNG 6: MẢNH VỠ HỖN ĐỘN (Palette neon phân lớp + đá văng) ---
      let ball = room.getDiscProperties(0);
      if (!ball) return;
      let count = 30;

      for (let i = 0; i < count; i++) {
        let angle = (Math.PI * 2 * i) / count;
        let big = i % 3 === 0;
        let blastSpeed = (big ? 7 : 12) + Math.random() * 4;
        safeSetKickableEffectDisc(EFFECT_DISC_START + i, {
          x: ball.x, y: ball.y,
          xspeed: Math.cos(angle) * blastSpeed,
          yspeed: Math.sin(angle) * blastSpeed,
          vis: true, color: EFFECT_PALETTES.neon[i % EFFECT_PALETTES.neon.length],
          radius: big ? 5.8 : 3.4,
          bCoef: 0.5,
          damping: 0.91
        });
      }

      let scatterInterval = setSafeInterval(() => {
        let activePlayers = [];
        for (let p of room.getPlayerList()) {
          if (p.team !== 0 && p.position) {
            let props = room.getPlayerDiscProperties(p.id);
            if (props) activePlayers.push(props);
          }
        }
        if (activePlayers.length === 0) return;

        for (let i = 0; i < count; i++) {
          let piece = null;
          try { piece = room.getDiscProperties(EFFECT_DISC_START + i); } catch (e) { }
          if (!piece || piece.x > 9000) continue;

          for (let pProps of activePlayers) {
            let dx = piece.x - pProps.x;
            let dy = piece.y - pProps.y;
            if (dx * dx + dy * dy < 420) {
              let angle = Math.atan2(dy, dx);
              let scatterForce = (Math.hypot(pProps.xspeed, pProps.yspeed) || 0) + 4.5;
              safeSetEffectDisc(EFFECT_DISC_START + i, {
                xspeed: piece.xspeed + Math.cos(angle) * scatterForce,
                yspeed: piece.yspeed + Math.sin(angle) * scatterForce
              });
            }
          }
        }
      }, 150);
      break;
    }

    case 7: {
      // --- HIỆU ỨNG 7: PHÁO SÁNG DI ĐỘNG (Đuôi sao vàng-lửa bám sau lưng mượt) ---
      if (!player.position) return;
      let discIndex = EFFECT_DISC_START;
      let lastAngle = (player.team === 1) ? 0 : Math.PI;
      safeSetAvatar(player.id, "🎆");

      let sparklerInterval = setSafeInterval(() => {
        let pProps = room.getPlayerDiscProperties(player.id);
        if (!pProps) return;
        if (pProps.xspeed * pProps.xspeed + pProps.yspeed * pProps.yspeed > 0.5) {
          lastAngle = Math.atan2(pProps.yspeed, pProps.xspeed);
        }

        let spawnX = pProps.x - Math.cos(lastAngle) * 14;
        let spawnY = pProps.y - Math.sin(lastAngle) * 14;
        let backAng = lastAngle + Math.PI;

        for (let i = 0; i < 5; i++) {
          let angle = backAng + (i - 2) * 0.28 + (Math.random() - 0.5) * 0.15;
          let speed = 5 + Math.random() * 7;
          safeSetKickableEffectDisc(discIndex, {
            x: spawnX, y: spawnY,
            xspeed: Math.cos(angle) * speed, yspeed: Math.sin(angle) * speed,
            vis: true, color: EFFECT_PALETTES.fire[i % EFFECT_PALETTES.fire.length],
            radius: i === 2 ? 5.0 : 3.0 + Math.random() * 1.4,
            damping: 0.93
          });
          discIndex++;
          if (discIndex >= EFFECT_DISC_START + EFFECT_DISC_COUNT) discIndex = EFFECT_DISC_START;
        }
      }, 160);
      break;
    }

    case 8: {
      // --- HIỆU ỨNG 8: CƠN MƯA ĐẠN PLASMA (Tia năng lượng theo màu đội + lõi trắng) ---
      if (!player.position) return;
      let discIndex = EFFECT_DISC_START;
      let lastAngle = (player.team === 1) ? 0 : Math.PI;
      let shotCount = 0;
      const teamPal = EFFECT_PALETTES.team(player.team);
      safeSetAvatar(player.id, "🔫");

      let machineGunInterval = setSafeInterval(() => {
        let discProps = room.getPlayerDiscProperties(player.id);
        if (!discProps) return;
        if (discProps.xspeed * discProps.xspeed + discProps.yspeed * discProps.yspeed > 0.5) {
          lastAngle = Math.atan2(discProps.yspeed, discProps.xspeed);
        }

        let isCore = (shotCount % 3 === 0);
        let spread = (shotCount % 2 === 0 ? 1 : -1) * 0.06;
        let ang = lastAngle + spread;
        let spawnX = discProps.x + Math.cos(lastAngle) * 10;
        let spawnY = discProps.y + Math.sin(lastAngle) * 10;

        safeSetKickableEffectDisc(discIndex, {
          x: spawnX, y: spawnY,
          xspeed: Math.cos(ang) * 14 + discProps.xspeed * 0.65,
          yspeed: Math.sin(ang) * 14 + discProps.yspeed * 0.65,
          vis: true, color: isCore ? 0xFFFFFF : teamPal[2], radius: isCore ? 4.6 : 3.2,
          damping: 0.97
        });
        shotCount++;
        discIndex++;
        if (discIndex >= EFFECT_DISC_START + EFFECT_DISC_COUNT) discIndex = EFFECT_DISC_START;
      }, 80);
      break;
    }

    case 9: {
      // --- HIỆU ỨNG 9: SIÊU HỐ ĐEN VŨ TRỤ (Xoắn ốc tím-trắng 60Hz mượt + bùng cuối) ---
      if (!player.position) return;
      safeSetAvatar(player.id, "🌌");
      let bhAngle = 0;

      let blackHoleInterval = setSafeInterval(() => {
        let pProps = room.getPlayerDiscProperties(player.id);
        if (!pProps) return;
        let nextBh = bhAngle + 0.28;

        for (let i = 0; i < 30; i++) {
          let rCurr = 128 - ((bhAngle * 14 + i * 6) % 128);
          let rNext = 128 - ((nextBh * 14 + i * 6) % 128);
          let aCurr = bhAngle + (i * (Math.PI * 2) / 30);
          let aNext = nextBh + (i * (Math.PI * 2) / 30);
          let cx = pProps.x + Math.cos(aCurr) * rCurr;
          let cy = pProps.y + Math.sin(aCurr) * rCurr;
          let nx = pProps.x + Math.cos(aNext) * rNext;
          let ny = pProps.y + Math.sin(aNext) * rNext;
          let vx = (Math.abs(rNext - rCurr) < 40) ? (nx - cx) / 4.8 : 0;
          let vy = (Math.abs(rNext - rCurr) < 40) ? (ny - cy) / 4.8 : 0;

          safeSetEffectDisc(EFFECT_DISC_START + i, {
            x: cx, y: cy, xspeed: vx, yspeed: vy,
            vis: true,
            color: rCurr < 32 ? 0xFFFFFF : EFFECT_PALETTES.cosmic[1 + (i % 4)],
            radius: 2.6 + (rCurr / 28),
            invMass: 0, bCoef: 0, damping: 1.0, cMask: 0, cGroup: 0
          });
        }
        bhAngle = nextBh;

        for (let p of room.getPlayerList()) {
          if (p.team === 0 || p.id === player.id || !p.position) continue;
          let p2Props = room.getPlayerDiscProperties(p.id);
          if (!p2Props) continue;
          let dx = pProps.x - p2Props.x;
          let dy = pProps.y - p2Props.y;
          let dist = Math.hypot(dx, dy) || 1;
          if (dist > 55) {
            try { room.setPlayerDiscProperties(p.id, { xspeed: (dx / dist) * 7, yspeed: (dy / dist) * 7 }); } catch (e) { }
            safeSetAvatar(p.id, "😵");
          } else {
            try { room.setPlayerDiscProperties(p.id, { xspeed: (-dy / dist) * 4.5, yspeed: (dx / dist) * 4.5 }); } catch (e) { }
            safeSetAvatar(p.id, "💫");
          }
        }
      }, 80);

      setSafeTimeout(() => {
        clearInterval(blackHoleInterval);
        safeSetAvatar(player.id, "💥");
        let currentPlayers = room.getPlayerList();
        let pProps = room.getPlayerDiscProperties(player.id);
        if (pProps) {
          for (let i = 0; i < 30; i++) {
            let a = (i * Math.PI * 2) / 30;
            safeSetKickableEffectDisc(EFFECT_DISC_START + i, {
              x: pProps.x, y: pProps.y, xspeed: Math.cos(a) * 14, yspeed: Math.sin(a) * 14,
              vis: true, color: EFFECT_PALETTES.cosmic[i % 3], radius: 4.5,
              damping: 0.93
            });
          }
          for (let p of currentPlayers) {
            if (p.team === 0 || p.id === player.id) continue;
            let p2Props = room.getPlayerDiscProperties(p.id);
            if (p2Props) {
              let dx = p2Props.x - pProps.x;
              let dy = p2Props.y - pProps.y;
              let dist = Math.hypot(dx, dy) || 1;
              try { room.setPlayerDiscProperties(p.id, { xspeed: (dx / dist) * 10, yspeed: (dy / dist) * 10 }); } catch (e) { }
            }
          }
        }
      }, isWinningGoal ? 3600 : 2100);
      break;
    }

    case 10: {
      // --- HIỆU ỨNG 10: DẢI NGÂN HÀ HOÀNG KIM (3 vòng quỹ đạo 60Hz, vòng giữa quay ngược) ---
      if (!player.position) return;
      safeSetAvatar(player.id, "👑");
      let angle = 0;

      let auraInterval = setSafeInterval(() => {
        let pProps = room.getPlayerDiscProperties(player.id);
        if (!pProps) return;
        let nextAngle = angle + 0.18;
        const colors = [0xFFFFFF, 0xFFD700, 0x38BDF8];

        for (let i = 0; i < 30; i++) {
          let layer = Math.floor(i / 10);
          let orbitRadius = 24 + (layer * 17);
          let dirMult = layer === 1 ? -2.2 : (3 - layer * 0.8);
          let a1 = (angle * dirMult) + ((i % 10) * (Math.PI * 2 / 10));
          let a2 = (nextAngle * dirMult) + ((i % 10) * (Math.PI * 2 / 10));
          let cx = pProps.x + Math.cos(a1) * orbitRadius;
          let cy = pProps.y + Math.sin(a1) * orbitRadius;
          let nx = pProps.x + Math.cos(a2) * orbitRadius;
          let ny = pProps.y + Math.sin(a2) * orbitRadius;

          safeSetEffectDisc(EFFECT_DISC_START + i, {
            x: cx, y: cy, xspeed: (nx - cx) / 4.8, yspeed: (ny - cy) / 4.8,
            vis: true, color: colors[layer], radius: 4.8 - (layer * 0.6),
            invMass: 0, bCoef: 0, damping: 1.0, cMask: 0, cGroup: 0
          });
        }
        angle = nextAngle;
      }, 80);
      break;
    }

    case 11: {
      // --- HIỆU ỨNG 11: PHI LÔI THẦN THUẬT (Dịch chuyển + Vệt sét vàng-trắng nối liền) ---
      if (!player.position) return;
      safeSetAvatar(player.id, "⚡");
      let prevPos = { x: player.position.x, y: player.position.y };
      let slot = 0;

      let blinkInterval = setSafeInterval(() => {
        let pProps = room.getPlayerDiscProperties(player.id);
        if (!pProps) return;
        for (let i = 0; i < 6; i++) {
          let t = i / 5;
          let idx = EFFECT_DISC_START + ((slot * 6 + i) % EFFECT_DISC_COUNT);
          safeSetKickableEffectDisc(idx, {
            x: prevPos.x + (pProps.x - prevPos.x) * t + (Math.random() * 8 - 4),
            y: prevPos.y + (pProps.y - prevPos.y) * t + (Math.random() * 8 - 4),
            xspeed: 0, yspeed: 0, vis: true,
            color: i % 2 === 0 ? 0xFFFFFF : 0xFFD700, radius: i === 5 ? 4.5 : 3.2,
            damping: 0.99
          });
        }
        slot = (slot + 1) % 5;
        prevPos = { x: pProps.x, y: pProps.y };
        try {
          room.setPlayerDiscProperties(player.id, {
            xspeed: Math.random() * 38 - 19,
            yspeed: Math.random() * 38 - 19
          });
        } catch (e) { }
      }, 180);
      break;
    }

    case 12: {
      // --- HIỆU ỨNG 12: BOM HẠT NHÂN (Vòng siết chuyển sắc Vàng -> Cam -> Đỏ + Nổ 2 tầng) ---
      if (!player.position) return;
      let bombTimer = 3;
      safeSetAvatar(player.id, "☢️");
      let dangerRadius = 145;
      const warnColors = [0xFF0000, 0xFF8C00, 0xFFD700];

      let countdown = setSafeInterval(() => {
        let pProps = room.getPlayerDiscProperties(player.id);
        if (!pProps) return;
        bombTimer--;
        if (bombTimer > 0) {
          safeSetAvatar(player.id, bombTimer.toString());
          dangerRadius -= 42;
          let wColor = warnColors[bombTimer] || 0xFF0000;
          for (let i = 0; i < 30; i++) {
            let angle = i * (Math.PI * 2 / 30);
            safeSetEffectDisc(EFFECT_DISC_START + i, {
              x: pProps.x + Math.cos(angle) * dangerRadius,
              y: pProps.y + Math.sin(angle) * dangerRadius,
              xspeed: 0, yspeed: 0, vis: true, color: wColor, radius: 3.8,
              invMass: 0, bCoef: 0, damping: 1.0, cMask: 0, cGroup: 0
            });
          }
        }
      }, 450);

      setSafeTimeout(() => {
        clearInterval(countdown);
        safeSetAvatar(player.id, "💥");
        let pProps = room.getPlayerDiscProperties(player.id);
        if (!pProps) return;

        for (let p of room.getPlayerList()) {
          if (p.team === 0 || p.id === player.id) continue;
          let p2Props = room.getPlayerDiscProperties(p.id);
          if (!p2Props) continue;
          let dx = p2Props.x - pProps.x;
          let dy = p2Props.y - pProps.y;
          let dist = Math.hypot(dx, dy) || 1;
          try { room.setPlayerDiscProperties(p.id, { xspeed: (dx / dist) * 25, yspeed: (dy / dist) * 25 }); } catch (e) { }
          safeSetAvatar(p.id, "🚀");
        }

        for (let i = 0; i < 30; i++) {
          let outer = i < 18;
          let count = outer ? 18 : 12;
          let idx = outer ? i : i - 18;
          let angle = idx * (Math.PI * 2 / count) + (outer ? 0 : 0.17);
          let spd = outer ? 24 : 13;
          safeSetKickableEffectDisc(EFFECT_DISC_START + i, {
            x: pProps.x, y: pProps.y,
            xspeed: Math.cos(angle) * spd, yspeed: Math.sin(angle) * spd,
            vis: true, color: outer ? EFFECT_PALETTES.fire[2 + (i % 2)] : 0xFFF5B8,
            radius: outer ? 6.5 : 8.5, damping: 0.94
          });
        }
      }, 1350);
      break;
    }

    case 13: {
      // --- HIỆU ỨNG 13: MƯA SAO BĂNG CHÓI LÒA (Đầu sao trắng-vàng + 2 hạt đuôi lửa) ---
      if (!player.position) return;
      safeSetAvatar(player.id, "☄️");
      let slot = 0;
      const bounds = getCurrentFieldBounds();
      const spreadX = Math.min(760, bounds.x * 1.5);
      const startY = -bounds.y - 20;

      let meteorInterval = setSafeInterval(() => {
        let pProps = room.getPlayerDiscProperties(player.id);
        if (!pProps) return;
        for (let m = 0; m < 2; m++) {
          let randomX = pProps.x - spreadX * 0.55 + Math.random() * spreadX;
          let vx = 4.5 + Math.random() * 3.5;
          let vy = 12 + Math.random() * 5;
          for (let tail = 0; tail < 3; tail++) {
            let idx = EFFECT_DISC_START + ((slot * 3 + tail) % EFFECT_DISC_COUNT);
            safeSetKickableEffectDisc(idx, {
              x: randomX - vx * tail * 0.85,
              y: startY - vy * tail * 0.85,
              xspeed: vx, yspeed: vy,
              vis: true,
              color: tail === 0 ? 0xFFFFFF : (tail === 1 ? 0xFFD700 : 0xFF4500),
              radius: tail === 0 ? 5.8 : (tail === 1 ? 4.0 : 2.5),
              damping: 1.0
            });
          }
          slot = (slot + 1) % 10;
        }
      }, 160);
      break;
    }

    case 14: {
      // --- HIỆU ỨNG 14: BÃO CUỒNG PHONG (Phễu lốc xoáy băng-trắng 60Hz siêu mượt) ---
      if (!player.position) return;
      safeSetAvatar(player.id, "🌪️");
      let tornadoAngle = 0;

      let tornadoInterval = setSafeInterval(() => {
        let pProps = room.getPlayerDiscProperties(player.id);
        if (!pProps) return;
        let nextAngle = tornadoAngle + 0.48;

        for (let i = 0; i < 30; i++) {
          let layer = Math.floor(i / 10);
          let layerRadius = 18 + (layer * 18);
          let a1 = tornadoAngle + ((i % 10) * (Math.PI * 2 / 10)) + (layer * 0.6);
          let a2 = nextAngle + ((i % 10) * (Math.PI * 2 / 10)) + (layer * 0.6);
          let cx = pProps.x + Math.cos(a1) * layerRadius;
          let cy = pProps.y + Math.sin(a1) * layerRadius;
          let nx = pProps.x + Math.cos(a2) * layerRadius;
          let ny = pProps.y + Math.sin(a2) * layerRadius;

          safeSetEffectDisc(EFFECT_DISC_START + i, {
            x: cx, y: cy, xspeed: (nx - cx) / 4.8, yspeed: (ny - cy) / 4.8,
            vis: true, color: EFFECT_PALETTES.ice[layer], radius: 3.4 + layer * 0.9,
            invMass: 0, bCoef: 0, damping: 1.0, cMask: 0, cGroup: 0
          });
        }
        tornadoAngle = nextAngle;

        for (let p of room.getPlayerList()) {
          if (p.team === 0 || p.id === player.id || !p.position) continue;
          let p2Props = room.getPlayerDiscProperties(p.id);
          if (!p2Props) continue;
          let dx = pProps.x - p2Props.x;
          let dy = pProps.y - p2Props.y;
          let distSq = dx * dx + dy * dy;
          if (distSq < 40000) {
            let dist = Math.hypot(dx, dy) || 1;
            try {
              room.setPlayerDiscProperties(p.id, {
                xspeed: p2Props.xspeed * 0.7 + (dx / dist) * 3 + (-dy / dist) * 4,
                yspeed: p2Props.yspeed * 0.7 + (dy / dist) * 3 + (dx / dist) * 4
              });
            } catch (e) { }
            safeSetAvatar(p.id, "😵‍💫");
          }
        }
      }, 80);
      break;
    }

    case 15: {
      // --- HIỆU ỨNG 15: RAINBOW KIT (Áo cầu vồng + 2 vòng hào quang 60Hz ngược chiều) ---
      const palette = EFFECT_RAINBOW_PALETTES[getRandomInt(EFFECT_RAINBOW_PALETTES.length)];
      rainbowKitDirty = true;
      let step = 0;
      let auraAngle = 0;
      const targetTeam = player.team;

      let rainbowInterval = setSafeInterval(() => {
        if (room.getScores() === null) {
          clearInterval(rainbowInterval);
          restoreTeamKits();
          clearAllEffectDiscs();
          return;
        }
        let color1 = blendPaletteColor(palette, step, 0);
        let color2 = blendPaletteColor(palette, step, 40);
        room.setTeamColors(targetTeam, (step * 2) % 360, 0xFFFFFF, [color1, color2, color1]);

        let pProps = null;
        try { pProps = room.getPlayerDiscProperties(player.id); } catch (e) { }
        if (pProps) {
          let nextAura = auraAngle + 0.18;
          for (let i = 0; i < 16; i++) {
            let outer = i >= 8;
            let idx = outer ? i - 8 : i;
            let rad = outer ? 44 : 27;
            let dir = outer ? -1 : 1.3;
            let a1 = auraAngle * dir + (idx * Math.PI * 2) / 8;
            let a2 = nextAura * dir + (idx * Math.PI * 2) / 8;
            let cx = pProps.x + Math.cos(a1) * rad;
            let cy = pProps.y + Math.sin(a1) * rad;
            let nx = pProps.x + Math.cos(a2) * rad;
            let ny = pProps.y + Math.sin(a2) * rad;
            safeSetEffectDisc(EFFECT_DISC_START + i, {
              x: cx, y: cy, xspeed: (nx - cx) / 4.8, yspeed: (ny - cy) / 4.8,
              vis: true, color: blendPaletteColor(palette, step, idx * 25 + (outer ? 40 : 0)),
              radius: outer ? 4.2 : 5.4, invMass: 0, bCoef: 0, damping: 1.0, cMask: 0, cGroup: 0
            });
          }
          auraAngle = nextAura;
        }
        step += 10;
      }, 80);
      break;
    }

    case 16: {
      // --- HIỆU ỨNG 16: NGƯỜI KHỔNG LỒ ĐỒNG LOẠT + VÒNG HÀO QUANG VÀNG ---
      giantEffectDirty = true;
      for (let p of room.getPlayerList()) {
        if (p.team !== 0) {
          try { room.setPlayerDiscProperties(p.id, { radius: 24 }); } catch (e) { }
        }
      }
      const origin = clampEffectPos(player.position.x, player.position.y, 20);
      for (let i = 0; i < 16; i++) {
        let ang = (i * Math.PI * 2) / 16;
        safeSetKickableEffectDisc(EFFECT_DISC_START + i, {
          x: origin.x + Math.cos(ang) * 20, y: origin.y + Math.sin(ang) * 20,
          xspeed: Math.cos(ang) * 5.5, yspeed: Math.sin(ang) * 5.5,
          vis: true, color: EFFECT_PALETTES.gold[i % 3], radius: 4.5,
          damping: 0.94
        });
      }
      break;
    }

    case 17: {
      // --- HIỆU ỨNG 17: AVATAR VUI NHỘN + PHÁO GIẤY MỪNG ---
      const coolAvatars = ["😎", "👑", "💎", "💸", "🔥", "⚡", "😈"];
      const noobAvatars = ["🤡", "💩", "😭", "🤕", "👎", "🐔", "🐷"];
      const scorerTeam = player.team;
      const origin = clampEffectPos(player.position.x, player.position.y, 20);
      for (let i = 0; i < 14; i++) {
        let ang = (i * Math.PI * 2) / 14;
        safeSetKickableEffectDisc(EFFECT_DISC_START + i, {
          x: origin.x, y: origin.y,
          xspeed: Math.cos(ang) * (5 + (i % 3) * 2.5), yspeed: Math.sin(ang) * (5 + (i % 3) * 2.5),
          vis: true, color: EFFECT_PALETTES.neon[i % EFFECT_PALETTES.neon.length],
          radius: 3.8, damping: 0.94
        });
      }

      let avatarInterval = setSafeInterval(() => {
        for (let p of room.getPlayerList()) {
          if (p.team === 0) continue;
          const pool = (p.team === scorerTeam) ? coolAvatars : noobAvatars;
          safeSetAvatar(p.id, pool[getRandomInt(pool.length)]);
        }
      }, 200);
      break;
    }

    case 18: {
      // --- HIỆU ỨNG 18: SÀN TRƯỢT BĂNG NGHỆ THUẬT + TUYẾT BĂNG RƠI ---
      for (let p of room.getPlayerList()) {
        if (p.team === 0 || !p.position) continue;
        safeSetAvatar(p.id, "⛸️");
        try {
          room.setPlayerDiscProperties(p.id, {
            xspeed: Math.random() * 20 - 10,
            yspeed: Math.random() * 20 - 10
          });
        } catch (e) { }
      }
      const bounds = getCurrentFieldBounds();
      for (let i = 0; i < 18; i++) {
        safeSetKickableEffectDisc(EFFECT_DISC_START + i, {
          x: (Math.random() - 0.5) * Math.min(900, bounds.x * 1.4),
          y: -bounds.y * 0.8 + Math.random() * (bounds.y * 1.3),
          xspeed: (Math.random() - 0.5) * 1.8, yspeed: 1.5 + Math.random() * 1.8,
          vis: true, color: EFFECT_PALETTES.ice[i % 3], radius: (i % 2 === 0) ? 4.2 : 2.6,
          damping: 0.99
        });
      }
      break;
    }

    case 19: {
      // --- HIỆU ỨNG 19: TRÁI TIM LÃNG MẠN (Nhịp đập 60Hz + Tim nhỏ bay lên) ---
      let pProps = room.getPlayerDiscProperties(player.id);
      if (!pProps) return;
      safeSetAvatar(player.id, "❤️");
      const heartColors = [0xFFFFFF, 0xFF69B4, 0xFF1493, 0xFF0044];
      const origin = clampEffectPos(pProps.x, pProps.y, 45);
      const heartPts = 22;
      const bounds = getCurrentFieldBounds();
      const baseScale = bounds.x >= 600 ? 2.9 : 2.0;
      let step = 0;
      let trailIdx = EFFECT_DISC_START + heartPts;

      let heartInterval = setSafeInterval(() => {
        let pulse1 = baseScale * (1 + Math.sin(step * 0.55) * 0.12);
        let pulse2 = baseScale * (1 + Math.sin((step + 1) * 0.55) * 0.12);
        let rise1 = Math.min(step * 1.2, 36) + Math.sin(step * 0.14) * 5;
        let rise2 = Math.min((step + 1) * 1.2, 36) + Math.sin((step + 1) * 0.14) * 5;

        for (let i = 0; i < heartPts; i++) {
          let t = (i / heartPts) * Math.PI * 2;
          let dx = 16 * Math.pow(Math.sin(t), 3);
          let dy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
          let cx = origin.x + dx * pulse1;
          let cy = origin.y + dy * pulse1 - rise1;
          let nx = origin.x + dx * pulse2;
          let ny = origin.y + dy * pulse2 - rise2;
          safeSetEffectDisc(EFFECT_DISC_START + i, {
            x: cx, y: cy, xspeed: (nx - cx) / 4.8, yspeed: (ny - cy) / 4.8,
            vis: true, color: heartColors[i % heartColors.length],
            radius: i % 4 === 0 ? 5.2 : 4.0, invMass: 0, damping: 1.0, bCoef: 0, cMask: 0, cGroup: 0
          });
        }

        let curProps = room.getPlayerDiscProperties(player.id);
        if (curProps) {
          let curOrigin = clampEffectPos(curProps.x, curProps.y, 20);
          safeSetKickableEffectDisc(trailIdx, {
            x: curOrigin.x + (Math.random() * 24 - 12),
            y: curOrigin.y + (Math.random() * 14 - 7),
            xspeed: (Math.random() - 0.5) * 1.4,
            yspeed: -3.2 - Math.random() * 1.6,
            vis: true, color: heartColors[step % heartColors.length],
            radius: 3.4, damping: 0.98
          });
          trailIdx++;
          if (trailIdx >= EFFECT_DISC_START + EFFECT_DISC_COUNT) trailIdx = EFFECT_DISC_START + heartPts;
        }
        step++;
      }, 80);
      break;
    }

    case 20: {
      // --- HIỆU ỨNG 20: KHẮC CHỮ EZ SIÊU NGẦU (Chữ màu đội + Tia quét sáng trắng) ---
      let pProps = room.getPlayerDiscProperties(player.id);
      if (!pProps) return;
      safeSetAvatar(player.id, "😎");
      const E_coords = [
        [0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [0, 2], [1, 2], [2, 2], [0, 3], [0, 4], [1, 4], [2, 4], [3, 4]
      ];
      const Z_coords = [
        [0, 0], [1, 0], [2, 0], [3, 0], [2, 1], [1, 2], [0, 3], [0, 4], [1, 4], [2, 4], [3, 4]
      ];
      const origin = clampEffectPos(pProps.x, pProps.y, 65);
      const teamColor = player.team === 1 ? 0xFF3B3B : 0x38BDF8;
      const spacing = 12;
      const allPts = [
        ...E_coords.map(c => ({ x: origin.x - 42 + c[0] * spacing, y: origin.y - 28 + c[1] * spacing, col: c[0] })),
        ...Z_coords.map(c => ({ x: origin.x + 18 + c[0] * spacing, y: origin.y - 28 + c[1] * spacing, col: c[0] + 5 }))
      ];
      let step = 0;

      let ezInterval = setSafeInterval(() => {
        let waveCol = step % 10;
        let lift = Math.min(step * 1.1, 28);
        let liftVel = (step * 1.1 < 28) ? -0.25 : 0;
        for (let i = 0; i < allPts.length; i++) {
          let pt = allPts[i];
          let isLit = Math.abs(pt.col - waveCol) <= 1;
          safeSetEffectDisc(EFFECT_DISC_START + i, {
            x: pt.x, y: pt.y - lift,
            xspeed: 0, yspeed: liftVel, vis: true,
            color: isLit ? 0xFFFFFF : teamColor,
            radius: isLit ? 5.6 : 4.4, invMass: 0, damping: 1.0, bCoef: 0, cMask: 0, cGroup: 0
          });
        }
        for (let k = allPts.length; k < EFFECT_DISC_COUNT; k++) {
          let ang = step * 0.25 + k;
          safeSetEffectDisc(EFFECT_DISC_START + k, {
            x: origin.x + Math.cos(ang) * 72, y: origin.y + Math.sin(ang) * 42 - lift,
            xspeed: 0, yspeed: liftVel, vis: true, color: 0xFFD700, radius: 2.8,
            invMass: 0, damping: 1.0, bCoef: 0, cMask: 0, cGroup: 0
          });
        }
        step++;
      }, 80);
      break;
    }

    case 21: {
      // --- HIỆU ỨNG 21: PHÁO HOA ĐỒNG ĐỘI (Lõi trắng + tia màu đội 2 tốc độ) ---
      const colors = EFFECT_PALETTES.team(player.team);
      const teamPlayers = room.getPlayerList().filter(p => p.team === player.team && p.position);
      if (teamPlayers.length === 0) return;
      const discsPerPlayer = Math.max(1, Math.floor(EFFECT_DISC_COUNT / teamPlayers.length));
      let discIdx = EFFECT_DISC_START;

      for (let p of teamPlayers) {
        let ptProps = room.getPlayerDiscProperties(p.id);
        if (!ptProps) continue;
        let origin = clampEffectPos(ptProps.x, ptProps.y, 20);
        for (let i = 0; i < discsPerPlayer && discIdx < EFFECT_DISC_START + EFFECT_DISC_COUNT; i++) {
          let angle = (i * Math.PI * 2) / discsPerPlayer;
          let outer = i % 2 === 0;
          let blastSpeed = outer ? (10 + Math.random() * 4) : (5 + Math.random() * 2);
          safeSetKickableEffectDisc(discIdx++, {
            x: origin.x, y: origin.y,
            xspeed: Math.cos(angle) * blastSpeed, yspeed: Math.sin(angle) * blastSpeed,
            vis: true, color: outer ? colors[1 + (i % (colors.length - 1))] : 0xFFFFFF,
            radius: outer ? 4.4 : 2.8, damping: 0.95
          });
        }
      }
      break;
    }

    case 22: {
      // --- HIỆU ỨNG 22: SIÊU TÂN TINH (Tụ khí xoáy 60Hz -> Nổ 3 lớp + Fade-out) ---
      const goalOrigin = getEffectGoalOrigin(player.team);
      const novaColors = [0xFFFFFF, 0x00E5FF, 0xFF1493, 0xFFD700, 0xFF4500, 0x9D4EDD];
      safeSetAvatar(player.id, "🌌");
      let step = 0;

      let novaInterval = setSafeInterval(() => {
        step++;
        if (step <= 8) {
          let r1 = Math.max(16, 165 - step * 18);
          let r2 = Math.max(10, 165 - (step + 1) * 18);
          for (let i = 0; i < 16; i++) {
            let a1 = (i * Math.PI * 2) / 16 + step * 0.25;
            let a2 = (i * Math.PI * 2) / 16 + (step + 1) * 0.25;
            let cx = goalOrigin.x + Math.cos(a1) * r1;
            let cy = goalOrigin.y + Math.sin(a1) * r1;
            let nx = goalOrigin.x + Math.cos(a2) * r2;
            let ny = goalOrigin.y + Math.sin(a2) * r2;
            safeSetEffectDisc(EFFECT_DISC_START + i, {
              x: cx, y: cy, xspeed: (nx - cx) / 4.8, yspeed: (ny - cy) / 4.8,
              vis: true, color: novaColors[i % novaColors.length],
              radius: 4.2, invMass: 0, damping: 1.0, bCoef: 0, cMask: 0, cGroup: 0
            });
          }
          for (let p of room.getPlayerList()) {
            if (p.team === 0 || !p.position) continue;
            let pProps = room.getPlayerDiscProperties(p.id);
            if (!pProps) continue;
            let dx = goalOrigin.x - pProps.x;
            let dy = goalOrigin.y - pProps.y;
            let dist = Math.hypot(dx, dy) || 1;
            try {
              room.setPlayerDiscProperties(p.id, {
                xspeed: pProps.xspeed * 0.4 + (dx / dist) * 8,
                yspeed: pProps.yspeed * 0.4 + (dy / dist) * 8
              });
            } catch (e) { }
            if (p.id !== player.id) safeSetAvatar(p.id, "😱");
          }
        } else if (step === 9) {
          safeSetAvatar(player.id, "💥");
          let discIdx = EFFECT_DISC_START;
          const layers = [
            { count: 12, speed: 24, r: 5.5, offset: 0 },
            { count: 10, speed: 15, r: 7.2, offset: 1 },
            { count: 8, speed: 30, r: 3.6, offset: 0 }
          ];
          for (let layer of layers) {
            for (let i = 0; i < layer.count && discIdx < EFFECT_DISC_START + EFFECT_DISC_COUNT; i++) {
              let angle = (i * Math.PI * 2) / layer.count + (layer.offset * Math.PI / layer.count);
              safeSetKickableEffectDisc(discIdx++, {
                x: goalOrigin.x, y: goalOrigin.y,
                xspeed: Math.cos(angle) * layer.speed, yspeed: Math.sin(angle) * layer.speed,
                vis: true, color: novaColors[(i + layer.offset) % novaColors.length],
                radius: layer.r, damping: 0.94
              });
            }
          }
          for (let p of room.getPlayerList()) {
            if (p.team === 0 || !p.position) continue;
            let pProps = room.getPlayerDiscProperties(p.id);
            if (!pProps) continue;
            let dx = pProps.x - goalOrigin.x;
            let dy = pProps.y - goalOrigin.y;
            let dist = Math.hypot(dx, dy) || 1;
            try {
              room.setPlayerDiscProperties(p.id, { xspeed: (dx / dist) * 26, yspeed: (dy / dist) * 26 });
            } catch (e) { }
            if (p.id !== player.id) safeSetAvatar(p.id, "🚀");
          }
        } else if (step >= 16) {
          safeSetAvatar(player.id, "👑");
          clearInterval(novaInterval);
        }
      }, 80);
      break;
    }

    case 23: {
      // --- HIỆU ỨNG 23: LONG THẦN GIÁNG THẾ (30 Đốt Slither.io mượt 60Hz) ---
      const goalOrigin = getEffectGoalOrigin(player.team);
      const bounds = getCurrentFieldBounds();
      safeSetAvatar(player.id, "🐉");

      const dragonColors = [0xFFFFFF, 0xFFD700, 0xFFA500, 0xFF4500, 0xDC143C, 0x8B0000];
      const baseAngle = goalOrigin.x > 0 ? Math.PI : 0;
      const crawlSpeed = bounds.x >= 600 ? 14.5 : 9.0;
      const discSpacing = 9.0;

      const initialBias = (Math.random() - 0.5) * 0.7;
      const w1 = 0.16 + Math.random() * 0.10;
      const w2 = 0.05 + Math.random() * 0.05;
      const w3 = 0.28 + Math.random() * 0.12;
      const a1 = 0.42 + Math.random() * 0.30;
      const a2 = 0.35 + Math.random() * 0.28;
      const a3 = 0.12 + Math.random() * 0.10;
      const p1 = Math.random() * Math.PI * 2;
      const p2 = Math.random() * Math.PI * 2;
      const p3 = Math.random() * Math.PI * 2;
      const drift = (Math.random() - 0.5) * 0.02;

      const pathPoints = [{ x: goalOrigin.x, y: goalOrigin.y, angle: baseAngle, dist: 0 }];
      let curX = goalOrigin.x;
      let curY = goalOrigin.y;
      let cumDist = 0;

      for (let t = 0; t <= 95; t++) {
        let rawTurn = initialBias
          + Math.sin(t * w1 + p1) * a1
          + Math.sin(t * w2 + p2) * a2
          + Math.sin(t * w3 + p3) * a3
          + drift * t;
        let clampedTurn = Math.max(-1.36, Math.min(1.36, rawTurn));
        let a = baseAngle + clampedTurn;
        curX += Math.cos(a) * crawlSpeed;
        curY += Math.sin(a) * crawlSpeed;
        cumDist += crawlSpeed;
        pathPoints.push({ x: curX, y: curY, angle: a, dist: cumDist });
      }

      const getPointOnPath = (targetDist) => {
        if (targetDist <= 0) return { x: goalOrigin.x, y: goalOrigin.y, angle: baseAngle, vis: false };
        let idx = Math.floor(targetDist / crawlSpeed);
        if (idx >= pathPoints.length - 1) {
          let last = pathPoints[pathPoints.length - 1];
          return { x: last.x, y: last.y, angle: last.angle, vis: true };
        }
        let pt1 = pathPoints[idx];
        let pt2 = pathPoints[idx + 1];
        let frac = (targetDist - pt1.dist) / (pt2.dist - pt1.dist || 1);
        return {
          x: pt1.x + (pt2.x - pt1.x) * frac,
          y: pt1.y + (pt2.y - pt1.y) * frac,
          angle: pt1.angle + (pt2.angle - pt1.angle) * frac,
          vis: true
        };
      };

      const getDragonDisc = (s, index) => {
        let isHead = index < 5;
        let uHead = s * crawlSpeed;
        let u = isHead ? uHead : (uHead - (index - 4) * discSpacing);
        let pt = getPointOnPath(u);
        let x = pt.x, y = pt.y;
        let isSpike = false;
        let progress = isHead ? 0 : Math.min(1.0, (index - 5) / 24.0);

        let tx = Math.cos(pt.angle), ty = Math.sin(pt.angle);
        let nx = -ty, ny = tx;

        if (isHead) {
          if (index === 1) { x += tx * 13; y += ty * 13; }
          else if (index === 2) { x += tx * -2 + nx * 11; y += ty * -2 + ny * 11; }
          else if (index === 3) { x += tx * -2 - nx * 11; y += ty * -2 - ny * 11; }
          else if (index === 4) { x += tx * 20; y += ty * 20; }
        } else if ((index - 5) % 4 === 0 && index > 6 && index < 28) {
          let side = ((index - 5) / 4) % 2 === 0 ? 1 : -1;
          x += nx * side * 14 - tx * 3;
          y += ny * side * 14 - ty * 3;
          isSpike = true;
        }

        return { x, y, vis: pt.vis, isHead, progress, isSpike };
      };

      let step = 0;
      let dragonInterval = setSafeInterval(() => {
        step++;
        for (let i = 0; i < EFFECT_DISC_COUNT; i++) {
          const curr = getDragonDisc(step, i);
          const next = getDragonDisc(step + 1, i);
          const vx = (next.x - curr.x) / 4.8;
          const vy = (next.y - curr.y) / 4.8;

          let discSize = 10;
          let color = 0xFFFFFF;
          if (curr.isHead) {
            if (i === 0) { discSize = 15; color = 0xFFFFFF; }
            else if (i === 1) { discSize = 11; color = 0xFFD700; }
            else if (i === 2 || i === 3) { discSize = 6; color = 0xDC143C; }
            else { discSize = 4; color = 0xFFFF00; }
          } else {
            discSize = Math.max(3.8, 12 - curr.progress * 8.2);
            color = dragonColors[Math.floor(curr.progress * (dragonColors.length - 1))];
            if (curr.isSpike) { discSize = 5; color = 0xFFFF00; }
          }

          safeSetEffectDisc(EFFECT_DISC_START + i, {
            x: curr.x, y: curr.y, xspeed: vx, yspeed: vy,
            vis: curr.vis, color: color, radius: discSize,
            invMass: 0, bCoef: 0, damping: 1.0, cMask: 0, cGroup: 0
          });
        }

        if (step === 12 || step === 24 || step === 40 || step === 54) {
          let head = getDragonDisc(step, 0);
          if (head.vis) {
            for (let p of room.getPlayerList()) {
              if (p.team === 0 || p.id === player.id || !p.position) continue;
              let ptProps = room.getPlayerDiscProperties(p.id);
              if (!ptProps) continue;
              let dx = ptProps.x - head.x;
              let dy = ptProps.y - head.y;
              if (dx * dx + dy * dy < 90000) {
                let dist = Math.hypot(dx, dy) || 1;
                try {
                  room.setPlayerDiscProperties(p.id, {
                    xspeed: ptProps.xspeed * 0.5 + (dx / dist) * 16.0,
                    yspeed: ptProps.yspeed * 0.5 + (dy / dist) * 16.0
                  });
                } catch (e) { }
              }
            }
          }
        }

        if (step === 6) safeSetAvatar(player.id, "🐲");
        if (step === 16) safeSetAvatar(player.id, "🔥");
        if (step === 26) safeSetAvatar(player.id, "👑");

        if (step >= 92) {
          clearInterval(dragonInterval);
        }
      }, 80);
      break;
    }

    case 24: {
      // --- HIỆU ỨNG 24: MƯA BONG BÓNG BAY (2 lớp xa gần + lắc ngang nhẹ) ---
      runLayeredFallEffect(player, "🫧", [0xFFFFFF, 0xA5F3FC, 0xFBCFE8, 0xBAE6FD, 0xDDD6FE], -1, 3.6, 1.4);
      break;
    }

    case 25: {
      // --- HIỆU ỨNG 25: CƠN MƯA TIỀN VÀNG (2 lớp xa gần + lắc nhẹ) ---
      runLayeredFallEffect(player, "💰", EFFECT_PALETTES.gold, 1, 5.4, 0.8);
      break;
    }

    case 26: {
      // --- HIỆU ỨNG 26: SÓNG ÂM LAN TỎA (3 đợt sóng trắng -> màu đội lệch nhịp) ---
      let pProps = room.getPlayerDiscProperties(player.id) || { x: player.position.x, y: player.position.y };
      safeSetAvatar(player.id, "🔊");
      const origin = clampEffectPos(pProps.x, pProps.y, 20);
      const teamPal = EFFECT_PALETTES.team(player.team);
      const waveCount = 10;

      for (let w = 0; w < 3; w++) {
        setSafeTimeout(() => {
          let col = w === 0 ? teamPal[0] : (w === 1 ? teamPal[1] : teamPal[2]);
          let spd = 15 - w * 2.5;
          for (let i = 0; i < waveCount; i++) {
            let angle = (i * Math.PI * 2) / waveCount + w * 0.2;
            safeSetKickableEffectDisc(EFFECT_DISC_START + w * waveCount + i, {
              x: origin.x + Math.cos(angle) * 6,
              y: origin.y + Math.sin(angle) * 6,
              xspeed: Math.cos(angle) * spd, yspeed: Math.sin(angle) * spd,
              vis: true, color: col, radius: 5.0 - w * 0.6, damping: 0.94
            });
          }
        }, w * 220);
      }
      break;
    }

    case 27: {
      // --- HIỆU ỨNG 27: LÁ RƠI MÙA THU (2 lớp xa gần + gió lắc) ---
      runLayeredFallEffect(player, "🍁", EFFECT_PALETTES.earth, 1, 3.2, 2.2);
      break;
    }

    case 28: {
      // --- HIỆU ỨNG 28: KHIÊN BẢO VỆ NĂNG LƯỢNG ĐÔI (24 đĩa 2 tầng xoay ngược 60Hz) ---
      safeSetAvatar(player.id, "🛡️");
      let angle = 0;

      let shieldInterval = setSafeInterval(() => {
        let pProps = room.getPlayerDiscProperties(player.id);
        if (!pProps) return;
        let origin = clampEffectPos(pProps.x, pProps.y, 20);
        let nextAngle = angle + 0.16;

        for (let i = 0; i < 10; i++) {
          let a1 = angle + (i * Math.PI * 2) / 10;
          let a2 = nextAngle + (i * Math.PI * 2) / 10;
          let cx = origin.x + Math.cos(a1) * 26;
          let cy = origin.y + Math.sin(a1) * 26;
          let nx = origin.x + Math.cos(a2) * 26;
          let ny = origin.y + Math.sin(a2) * 26;
          safeSetEffectDisc(EFFECT_DISC_START + i, {
            x: cx, y: cy, xspeed: (nx - cx) / 4.8, yspeed: (ny - cy) / 4.8,
            vis: true, color: (i % 2 === 0) ? 0xFFFFFF : 0x38BDF8,
            radius: 4.2, invMass: 0, bCoef: 0, damping: 1.0, cMask: 0, cGroup: 0
          });
        }
        for (let j = 0; j < 14; j++) {
          let a1 = -angle * 1.25 + (j * Math.PI * 2) / 14;
          let a2 = -nextAngle * 1.25 + (j * Math.PI * 2) / 14;
          let cx = origin.x + Math.cos(a1) * 44;
          let cy = origin.y + Math.sin(a1) * 44;
          let nx = origin.x + Math.cos(a2) * 44;
          let ny = origin.y + Math.sin(a2) * 44;
          safeSetEffectDisc(EFFECT_DISC_START + 10 + j, {
            x: cx, y: cy, xspeed: (nx - cx) / 4.8, yspeed: (ny - cy) / 4.8,
            vis: true, color: (j % 3 === 0) ? 0x7DF9FF : 0x2563EB,
            radius: 3.4, invMass: 0, bCoef: 0, damping: 1.0, cMask: 0, cGroup: 0
          });
        }
        angle = nextAngle;
      }, 80);
      break;
    }

    case 29: {
      // --- HIỆU ỨNG 29: NGÔI SAO MA THUẬT (30 Đĩa ngũ giác mượt 60Hz + Fade-out) ---
      const bounds = getCurrentFieldBounds();
      const origin = player.position ? clampEffectPos(player.position.x, player.position.y, 40) : getEffectGoalOrigin(player.team);
      safeSetAvatar(player.id, "⭐");

      const starPts = [0, 2, 4, 1, 3, 0].map(i => {
        let angle = -Math.PI / 2 + i * (Math.PI * 2 / 5);
        return { x: Math.cos(angle), y: Math.sin(angle) };
      });
      const maxRadius = Math.min(260, bounds.y * 0.85);
      let step = 0;

      let starInterval = setSafeInterval(() => {
        step++;
        let t1 = Math.min(step / 28, 1.0);
        let t2 = Math.min((step + 1) / 28, 1.0);
        let r1 = 10 + (1 - Math.pow(1 - t1, 3)) * maxRadius;
        let r2 = 10 + (1 - Math.pow(1 - t2, 3)) * maxRadius;
        let spin1 = step * 0.1;
        let spin2 = (step + 1) * 0.1;

        for (let i = 0; i < EFFECT_DISC_COUNT; i++) {
          let segment = Math.floor(i / 6);
          let progress = (i % 6) / 6.0;
          let startPt = starPts[segment];
          let endPt = starPts[segment + 1];
          let localX = startPt.x + (endPt.x - startPt.x) * progress;
          let localY = startPt.y + (endPt.y - startPt.y) * progress;

          let currX = origin.x + (localX * Math.cos(spin1) - localY * Math.sin(spin1)) * r1;
          let currY = origin.y + (localX * Math.sin(spin1) + localY * Math.cos(spin1)) * r1;
          let nextX = origin.x + (localX * Math.cos(spin2) - localY * Math.sin(spin2)) * r2;
          let nextY = origin.y + (localX * Math.sin(spin2) + localY * Math.cos(spin2)) * r2;

          let color = (i % 6 === 0) ? 0xFFFFFF : ((i % 2 === 0) ? 0xFFD700 : 0xFF8C00);
          safeSetEffectDisc(EFFECT_DISC_START + i, {
            x: currX, y: currY,
            xspeed: (nextX - currX) / 4.8,
            yspeed: (nextY - currY) / 4.8,
            vis: true, color: color, radius: (i % 6 === 0) ? 6.6 : 4.8,
            invMass: 0, bCoef: 0, damping: 1.0, cMask: 0, cGroup: 0
          });
        }

        if (step === 12 || step === 22) {
          for (let p of room.getPlayerList()) {
            if (p.team === 0 || p.id === player.id || !p.position) continue;
            let ptProps = room.getPlayerDiscProperties(p.id);
            if (!ptProps) continue;
            let dx = ptProps.x - origin.x;
            let dy = ptProps.y - origin.y;
            if (dx * dx + dy * dy < 120000) {
              let dist = Math.hypot(dx, dy) || 1;
              try {
                room.setPlayerDiscProperties(p.id, {
                  xspeed: ptProps.xspeed * 0.5 + (dx / dist) * 18.0,
                  yspeed: ptProps.yspeed * 0.5 + (dy / dist) * 18.0
                });
              } catch (e) { }
            }
          }
        }

        if (step === 10) safeSetAvatar(player.id, "🌟");
        if (step === 20) safeSetAvatar(player.id, "✨");
      }, 80);
      break;
    }
  };

  setSafeTimeout(() => {
    cleanupEffectDiscs();
  }, safetyCleanupMs);
}

// === BỘ QUẢN LÝ TIẾN TRÌNH HIỆU ỨNG (CHỐNG RÒ RỈ RAM) ===
let activeEffectIntervals = [];
let activeEffectTimeouts = [];

// Hàm bao bọc an toàn để ghi nhớ tiến trình
function setSafeInterval(callback, ms) {
  let id = setInterval(callback, Math.max(ms, 80));
  activeEffectIntervals.push(id);
  return id;
}

function setSafeTimeout(callback, ms) {
  let id = setTimeout(callback, ms);
  activeEffectTimeouts.push(id);
  return id;
}

function cleanupEffectDiscs() {
  // Thêm ngoặc đơn () quanh cụm check stadium để logic AND/OR chạy chuẩn xác
  if ((stadium && stadium.name === "penalty") || isTakingPenalty) return;

  // 1. DẬP TẮT TOÀN BỘ ĐỒNG HỒ NGẦM ĐANG CHẠY (Chống tràn RAM cực mạnh)
  if (typeof activeEffectIntervals !== 'undefined') {
    activeEffectIntervals.forEach(clearInterval);
    activeEffectIntervals = [];
  }
  if (typeof activeEffectTimeouts !== 'undefined') {
    activeEffectTimeouts.forEach(clearTimeout);
    activeEffectTimeouts = [];
  }

  // 2. 🎯 Dọn 30 đĩa hiệu ứng rác (Từ ID 9 đến 38) & Chống Crash (khôi phục physics mặc định)
  clearAllEffectDiscs();

  // 3. Xóa mọi Emoji (Avatar) bị kẹt do hiệu ứng ngắt giữa chừng
  let players = room.getPlayerList();
  for (let i = 0; i < players.length; i++) {
    if (players[i].team !== 0) safeSetAvatar(players[i].id, null);
  }

  // 4. Khôi phục màu bóng, màu áo đội & kích thước cầu thủ nếu hiệu ứng bị ngắt ngang
  if (typeof ballColorRestore !== "undefined" && ballColorRestore !== null) {
    try { room.setDiscProperties(0, { color: ballColorRestore }); } catch (e) { }
    ballColorRestore = null;
  }
  if (typeof restoreTeamKits === "function") restoreTeamKits();
  if (typeof giantEffectDirty !== "undefined" && giantEffectDirty) {
    if (room.getScores() !== null && typeof resizePlayers === "function") {
      try { resizePlayers(); } catch (e) { }
    }
    giantEffectDirty = false;
  }
}

function showSpecTable() {
  if (!isPicking) return;
  const capId = captains[pickTurn];
  if (!capId) return;

  let playerList = getSpectators().map((player, index) => {
    let auth = getAuth(player.id);
    let clanPrefix = "";
    let points = 0; // Khởi tạo biến lưu số Sao

    if (auth) {
      let stats = getStats(auth);
      if (stats) {
        // Lấy số sao hiện có (nếu chưa có thì mặc định là 0)
        points = stats.points || 0;

        // Kiểm tra Clan
        if (stats.clan && clans[stats.clan]) {
          let icon = clans[stats.clan].icon || "";
          clanPrefix = `[${icon}${stats.clan}] `;
        }
      }
    }

    // Ghép số sao (★) vào trước số thứ tự (#)
    return `[#${index + 1}] ${clanPrefix}${player.name} (${points}★)`;
  });

  let table = " ".repeat(85) + "DANH SÁCH DỰ BỊ\n" + "_".repeat(150) + "\n" + playerList.join("  •  ") + "\n" + "_".repeat(150);
  room.sendAnnouncement(table, captains[pickTurn], BLUE, "small-bold", 2);
  room.sendAnnouncement("Gõ số hoặc @tên để chọn (gõ 0 để tự chọn người điểm cao nhất).", captains[pickTurn], YELLOW, "small", 0);
}

const AUTO_BAN_DIRECT_COMPACT = [
  "phanquoc", "phandong", "vnch", "vietnamconghoa", "chongcong", "dietcong",
  "gietcong", "dadaocongsan", "dadaovietnam", "fuckvietnam", "fuckvn",
  "hotac", "8keo", "tamkeo", "3que", "baque", "calicon", "bannuoc", "hochominhcho"
];

const AUTO_BAN_DIRECT_SPACED = [
  "ho cho minh", "cali con", "chong pha", "viet nam cho", "vn cho"
];

const AUTO_BAN_TARGETS = [
  "hochiminh", "ho chi minh", "bacho", "bac ho", "hcm",
  "congsan", "cong san", "dangcongsan", "dang cong san", "dcsvn", "csvn", "dcs",
  "vietnam", "viet nam", "vn"
];

const AUTO_BAN_INSULTS = [
  "ngu", "cho", "chet", "lon", "loz", "cac", "buoi", "dit", "du", "dm", "dmm",
  "dcm", "dcmm", "vl", "vcl", "cc", "cl", "suc vat", "sucvat", "rac", "thoi",
  "cut", "khung", "dien", "fuck", "shit", "bitch", "gay", "bede", "tac", "nghien",
  "da dao", "dadao", "chong", "diet", "giet", "xuc pham", "ban nuoc", "bannuoc"
];

const AUTO_BAN_DIRECT_SPACED_REGEXES = AUTO_BAN_DIRECT_SPACED.map(kw => new RegExp(`\\b${kw}\\b`));
const buildTargetMatcher = (list) => list.map(t => t.length <= 3 ? { re: new RegExp(`\\b${t}\\b`) } : { str: t });
const buildInsultMatcher = (list) => list.map(ins => ins.includes(" ") ? { spacedStr: ins } : { re: new RegExp(`\\b${ins}\\b`), compactStr: ins.length >= 4 ? ins : null });
const AUTO_BAN_TARGETS_NAME = buildTargetMatcher(AUTO_BAN_TARGETS);
const AUTO_BAN_TARGETS_CHAT = buildTargetMatcher(AUTO_BAN_TARGETS.filter(t => t !== "vn"));
const AUTO_BAN_INSULTS_NAME = buildInsultMatcher(AUTO_BAN_INSULTS);
const AUTO_BAN_INSULTS_CHAT = buildInsultMatcher(AUTO_BAN_INSULTS.filter(ins => ins !== "cho"));

function getAutoBanReason(text, isChat = false) {
  const raw = (text || "").toLowerCase();
  const normalized = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  const spaced = normalized.replace(/[^a-z0-9]+/g, " ").trim();

  if (compact.includes("haxballapp")) {
    return "Tên người chơi bị cấm (haxball.app)";
  }

  if (
    raw.includes("///") ||
    raw.includes("hồ chó") ||
    raw.includes("bác hồ chó") ||
    (!isChat && /\bho cho\b/.test(spaced)) ||
    AUTO_BAN_DIRECT_COMPACT.some(kw => compact.includes(kw)) ||
    AUTO_BAN_DIRECT_SPACED_REGEXES.some(re => re.test(spaced))
  ) {
    return "Tên người chơi vi phạm nội quy (xúc phạm lãnh tụ / Đảng / phản quốc)";
  }

  const targets = isChat ? AUTO_BAN_TARGETS_CHAT : AUTO_BAN_TARGETS_NAME;
  const hasTarget = targets.some(t =>
    t.re ? t.re.test(spaced) : (spaced.includes(t.str) || compact.includes(t.str))
  );
  if (!hasTarget) return null;

  const insults = isChat ? AUTO_BAN_INSULTS_CHAT : AUTO_BAN_INSULTS_NAME;
  const hasInsult = (isChat && (/(?:^|[\s,.\?!])chó(?=$|[\s,.\?!])/.test(raw) || /\b(con cho|thang cho)\b/.test(spaced))) || insults.some(ins =>
    ins.spacedStr
      ? spaced.includes(ins.spacedStr)
      : (ins.re.test(spaced) || (ins.compactStr && compact.includes(ins.compactStr)))
  );

  if (hasInsult) {
    return "Tên người chơi vi phạm nội quy (xúc phạm lãnh tụ / Đảng / phản quốc)";
  }

  return null;
}

const silentNameBanIds = new Set();
const afkKickedIds = new Set();
const skipQuitWarnIds = new Set();

function isPlayerValid(player) {
  if (!SUPER_ADMIN_AUTHS.includes(player.auth)) {
    const autoBanReason = getAutoBanReason(player.name);
    if (autoBanReason) {
      silentNameBanIds.add(player.id);
      room.kickPlayer(player.id, "", true);
      return false;
    }
  }
  if (player.name.trim().length == 0) {
    room.kickPlayer(player.id, "Người chơi không có tên");
    return false;
  };
  if (INVISIBLE_CHARACTERS.some(char => player.name.includes(char))) {
    room.kickPlayer(player.id, "Tên người chơi chứa kí tự không hợp lệ");
    return false;
  };

  let tag = getTag(player.name.trim());
  for (const _player of room.getPlayerList()) {
    if (_player.id == player.id) continue;
    if ((_player.id != 0) && (getConn(_player.id) == player.conn)) {
      room.kickPlayer(_player.id, "Bạn đã vào room bằng 1 tab khác");
      continue;
    };
    if (getTag(_player.name.trim()) == tag) {
      room.kickPlayer(player.id, "Bạn đã trùng tên với một người khác trong room, xin vui lòng đổi lại");
      return false;
    };
  };
  return true;
}

async function checkBan(player) {
  let bans = JSON.parse(localStorage.getItem("bans")) || [];
  for (let i = 0; i < bans.length; i++) {
    if (bans[i][0] != player.conn) continue;
    let legacyHours = bans[i][2] || 0;
    let legacyReason = bans[i][1] || "";
    bans.splice(i, 1);
    localStorage.setItem("bans", JSON.stringify(bans));
    setTimeout(() => ban(player.id, legacyReason, legacyHours), 500);
    return true;
  }

  pruneExpiredBans();
  let match = persistentBans.find(b =>
    (b.conn && b.conn === player.conn) || (b.auth && b.auth === player.auth)
  );
  if (!match) return false;

  match.id = player.id;
  savePersistentBans();

  let remainingMs = match.expiresAt > 0 ? Math.max(0, match.expiresAt - Date.now()) : 0;
  let msg = match.reason || "Bạn đang bị cấm khỏi phòng";
  if (match.expiresAt > 0) {
    let remainingMins = Math.max(1, Math.ceil(remainingMs / 60000));
    let hours = Math.floor(remainingMins / 60);
    let mins = remainingMins % 60;
    let timeStr = hours > 0 ? `${hours} giờ ${mins} phút` : `${mins} phút`;
    msg += `. Cấm sẽ hết hạn sau ${timeStr}`;
    setTimeout(() => unban(player.id), remainingMs);
  }
  room.kickPlayer(player.id, msg, true);
  return true;
}

function saveIdentities(player) {
  identities[player.id] = [player.auth, player.conn];
}

function canUseCommand(command, player) {
  if (!command[1].includes(MODE)) return false;
  if (getRole(player) < command[2]) return false;
  if (isCaptain(player.id) < command[3]) return false;
  return true;
}

function afkCallback(id) {
  delete timeouts.toAct[id];
  if (!isPlaying || isPaused || isTakingPenalty || isPicking) return;
  if (stadium && stadium.name === "training") return;
  let player = room.getPlayer(id);
  if (!player || player.team === 0) return;
  afkKickedIds.add(id);
  room.kickPlayer(id, "AFK");
}

function oversleepCallback(id) {
  let player = room.getPlayer(id);
  if (player && getRole(player) >= ROLE.ADMIN) {
    // Hủy lệnh kick nếu người đó là Admin
    delete timeouts.toQuitAfk[id];
    return;
  }
  room.kickPlayer(id, "Bạn đã AFK quá lâu");
  delete timeouts.toQuitAfk[id];
}

function penaltyTimeoutCallback() {
  if (!isTakingPenalty) return;
  room.sendChat("Cầu thủ đã không thực hiện penalty trong thời gian quy định");
  game.penalty.push(false);
  takePenalty();
}

function getGameStatus() {
  let scores = room.getScores();
  if (scores === null) return false;
  if (scores.scoreLimit > 0 && Math.max(scores.red, scores.blue) >= scores.scoreLimit) return false;
  if (scores.timeLimit > 0 && scores.red !== scores.blue && scores.time >= scores.timeLimit) return false;
  return true;
}

let isUpdatingTeams = false;
async function updateTeamPlayers() {
  // Nếu game chưa bắt đầu, hoặc đang chọn người, hoặc đang bận xếp team thì dừng
  if (getGameStatus() === false || isPicking || isUpdatingTeams) return;

  isUpdatingTeams = true; // Khóa chống spam (Anti-Race condition)
  try {
    let players = getNonAfkPlayers();
    let redPlayers = players.filter(player => player.team == 1);
    let bluePlayers = players.filter(player => player.team == 2);

    let currentMaxPlayers = MAX_PLAYERS;
    if (typeof stadium !== "undefined" && stadium.name) {
      if (stadium.name.includes("3v3")) currentMaxPlayers = 3;
      if (stadium.name.includes("1v1")) currentMaxPlayers = 2;
    }
    if (typeof isTakingPenalty !== "undefined" && isTakingPenalty) currentMaxPlayers = 1;

    // Nếu đã đủ người thì không làm gì cả
    if ((redPlayers.length >= currentMaxPlayers) && (bluePlayers.length >= currentMaxPlayers)) return;

    let missingTeam = (redPlayers.length > bluePlayers.length) ? 2 : (redPlayers.length < bluePlayers.length) ? 1 : 0;
    let subPlayers = players.filter(player => player.team == 0);

    if (subPlayers.length == 1 || (typeof isTakingPenalty !== "undefined" && isTakingPenalty)) {
      if (missingTeam == 0) return;
      room.setPlayerTeam(subPlayers[0].id, missingTeam);
    } else if (subPlayers.length > 1) {
      if (MODE === "pick" && redPlayers.length > 0 && bluePlayers.length > 0 && !(stadium && stadium.name === "training")) {
        startPickMode(); // Có >= 2 dự bị thì pause cho đội trưởng chọn người
      } else if (players.length <= currentMaxPlayers * 2 && missingTeam == 0) {
        room.setPlayerTeam(subPlayers[0].id, 1);
        room.setPlayerTeam(subPlayers[1].id, 2);
      }
    } else if (players.length > 1 && missingTeam != 0) {
      // Nếu có team bị dư người, kick người cuối cùng ra Spec
      room.setPlayerTeam(((missingTeam == 1) ? bluePlayers : redPlayers).at(-1).id, 0);
    }
  } finally {
    isUpdatingTeams = false; // Mở khóa
  }
}
function updateBallKick(player) {
  if (!isStatsTrackableMatch() || (player.team !== 1 && player.team !== 2)) return;

  const ballProps = room.getDiscProperties(0);
  if (!ballProps) return;

  const goalX = getGoalLineX();
  const auth = getAuth(player.id);
  const currKick = new Kick(ballProps, player, auth);
  const prevKick = game.ballRecords[0] || null;
  const prev2Kick = game.ballRecords[1] || null;

  game.ballRecords.unshift(currKick);
  if (game.ballRecords.length > 6) game.ballRecords.pop();

  const currStats = getGameStatsByAuth(currKick.team, currKick.auth, player.name);
  currStats.touches++;

  const scores = room.getScores();
  if (!prevKick) {
    if (currKick.isAShot) {
      currStats.shotsOnTarget++;
      currStats.xg = +(currStats.xg + currKick.xg).toFixed(3);
    }
    return;
  }

  const timeGap = Math.max(0, currKick.time - prevKick.time);
  const dx = currKick.properties.x - prevKick.properties.x;
  const dy = currKick.properties.y - prevKick.properties.y;
  const travelingDist = Math.hypot(dx, dy);
  const minPassDist = Math.max(38, (stadium.playerRadius || 15) * 2.5);
  const oppSign = (currKick.team === 1) ? 1 : -1;
  const ownGoalX = (currKick.team === 1) ? -goalX : goalX;
  const distToOwnGoal = Math.hypot(currKick.properties.x - ownGoalX, currKick.properties.y);

  const isSelfDoubleTouch = (
    prevKick.isAShot &&
    !prevKick.shotHandled &&
    prevKick.auth === currKick.auth &&
    timeGap < 1.0 &&
    travelingDist < (stadium.playerRadius || 15) * 1.2
  );
  if (isSelfDoubleTouch) {
    const pStats = getGameStatsByAuth(prevKick.team, prevKick.auth);
    pStats.shotsOnTarget = Math.max(0, pStats.shotsOnTarget - 1);
    pStats.xg = +Math.max(0, pStats.xg - (prevKick.xg || 0)).toFixed(3);
    prevKick.isAShot = false;
    prevKick.xg = 0;
    prevKick.shotHandled = true;
  }

  if (currKick.isAShot) {
    currStats.shotsOnTarget++;
    currStats.xg = +(currStats.xg + currKick.xg).toFixed(3);
  } else if (scores && scores.timeLimit !== 0 && (scores.time - scores.timeLimit > MAX_ADDED_TIME)) {
    if (Math.abs(ballProps.x + ballProps.xspeed * 100) < goalX) {
      startPenaltyShootout();
      return;
    }
  }

  if (currKick.team === prevKick.team) {
    if (timeGap <= RATING_CONFIG.PASS_MAX_GAP_SEC) {
      game.teams[currKick.team].possession += timeGap;
    }

    if (prevKick.auth !== currKick.auth && travelingDist >= minPassDist && timeGap <= RATING_CONFIG.PASS_MAX_GAP_SEC) {
      const prevStats = getGameStatsByAuth(prevKick.team, prevKick.auth);
      prevStats.passes++;

      const forwardGain = oppSign * (currKick.properties.x - prevKick.properties.x);
      if (forwardGain >= goalX * 0.22) {
        prevStats.progressivePasses++;
      }
    }

    if (prevKick.isAShot && prev2Kick && prev2Kick.team !== currKick.team && !prevKick.shotHandled) {
      prevKick.shotHandled = true;
    }
    return;
  }

  const validSaveWindow = (
    prevKick.isAShot &&
    !prevKick.shotHandled &&
    timeGap <= RATING_CONFIG.SAVE_MAX_GAP_SEC &&
    distToOwnGoal <= goalX * 0.65 &&
    (currKick.time - currStats.lastSaveAwardTime) >= 0.35
  );
  if (validSaveWindow) {
    prevKick.shotHandled = true;
    currKick.isSaveAttempt = true;
    currStats.stoppedShots++;
    currStats.xgPrevented = +(currStats.xgPrevented + (prevKick.xg || 0)).toFixed(3);
    currStats.lastSaveAwardTime = currKick.time;
  }

  if (
    distToOwnGoal <= goalX * 0.36 &&
    currKick.speed >= 3.0 &&
    (oppSign * currKick.properties.xspeed) > 1.8
  ) {
    currStats.clearances++;
    currKick.isClearance = true;
  }
}

function trackBodyBlocks() {
  const last = game.ballRecords[0];
  if (!last || !last.isAShot || last.shotHandled) return;
  if (!isStatsTrackableMatch()) return;

  const scores = room.getScores();
  const timeNow = scores ? scores.time : game.matchDuration;
  if (timeNow - last.time > RATING_CONFIG.SAVE_MAX_GAP_SEC) return;

  const ball = room.getDiscProperties(0);
  if (!ball) return;

  const defTeam = getOppositeTeamId(last.team);
  const goalX = getGoalLineX();
  const ownGoalX = (defTeam === 1) ? -goalX : goalX;
  const distToOwnGoal = Math.hypot(ball.x - ownGoalX, ball.y);
  if (distToOwnGoal > goalX * 0.65) return;

  const hitRadius = (stadium.playerRadius || 15) + (stadium.ballRadius || 5.8) + 2.5;
  const hitRadiusSq = hitRadius * hitRadius;
  const players = room.getPlayerList();
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    if (p.team !== defTeam || !p.position) continue;
    const dx = p.position.x - ball.x;
    const dy = p.position.y - ball.y;
    if (dx * dx + dy * dy > hitRadiusSq) continue;

    const dot = ball.xspeed * last.properties.xspeed + ball.yspeed * last.properties.yspeed;
    const ballSpeed = Math.hypot(ball.xspeed, ball.yspeed);
    if (dot < 0 || ballSpeed < last.speed * 0.65) {
      const defAuth = getAuth(p.id);
      const defStats = getGameStatsByAuth(defTeam, defAuth, p.name);
      if (timeNow - defStats.lastSaveAwardTime >= 0.4) {
        last.shotHandled = true;
        defStats.stoppedShots++;
        defStats.xgPrevented = +(defStats.xgPrevented + (last.xg || 0)).toFixed(3);
        defStats.lastSaveAwardTime = timeNow;
      }
      break;
    }
  }
}

async function updateCaptain(teamId, newCaptain) {
  let players = getNonAfkPlayers();
  if (!newCaptain) {
    newCaptain = (typeof isTakingPenalty !== "undefined" && isTakingPenalty && game && game.penalty) ? room.getPlayer(game.penalty.groups[teamId - 1].at(0)) : (
      players.find(player => (player.team == teamId) && !isCaptain(player.id)) ||
      players.find(player => player.team == 0 && !isCaptain(player.id)) ||
      players.find(player => (player.team == getOppositeTeamId(teamId)) && !isCaptain(player.id))
    );
    if (!newCaptain) {
      captains[teamId] = 0;
      return;
    };
  };

  let oldCaptainId = captains[teamId];
  captains[teamId] = newCaptain.id;

  if (newCaptain.team == teamId) {
    if (oldCaptainId !== 0 && room.getPlayer(oldCaptainId)) room.reorderPlayers([oldCaptainId], false);
  } else if (typeof isTakingPenalty !== "undefined" && isTakingPenalty && game && game.penalty) {
    game.penalty.groups[teamId - 1] = game.penalty.groups[teamId - 1].filter(id => id != oldCaptainId);
    game.penalty.groups[teamId - 1].includes(newCaptain.id) || game.penalty.groups[teamId - 1].unshift(newCaptain.id);
  } else {
    room.setPlayerTeam(newCaptain.id, teamId);
    // Ngăn chặn lỗi kick nhầm Player 0 (Host)
    if (oldCaptainId !== 0 && room.getPlayer(oldCaptainId)) room.setPlayerTeam(oldCaptainId, 0);
  };

  room.sendAnnouncement(`${newCaptain.name} đã được chọn làm đội trưởng của ${TEAM_NAMES[teamId]}`, null, GREEN, "bold", 0);

  if (isPicking && (pickTurn == teamId)) {
    clearTimeout(timeouts.toPick);
    requestPick();
  };
}
function checkAutoPick() {
  if (typeof isTakingPenalty !== 'undefined' && isTakingPenalty) return false;
  if (!isPicking) return false;

  let specPlayers = [];
  let redPlayersCount = 0;
  let bluePlayersCount = 0;

  room.getPlayerList().forEach(function (player) {
    if (afkList.has(player.id)) return;
    switch (player.team) {
      case 0:
        specPlayers.push(player);
        break;
      case 1:
        redPlayersCount++;
        break;
      case 2:
        bluePlayersCount++;
    };
  });

  let currentMaxPlayers = MAX_PLAYERS;
  if (stadium && stadium.name && stadium.name.includes("3v3")) currentMaxPlayers = 3;
  if (stadium && stadium.name && stadium.name.includes("1v1")) currentMaxPlayers = 2;

  if ((redPlayersCount >= currentMaxPlayers) && (bluePlayersCount >= currentMaxPlayers)) {
    endPickMode();
    return true;
  };
  if ((redPlayersCount == bluePlayersCount) && ((specPlayers.length == 1) || (redPlayersCount >= currentMaxPlayers))) {
    endPickMode();
    return true;
  };
  if (specPlayers.length == 0) {
    endPickMode();
    return true;
  };
  if (Math.abs(redPlayersCount - bluePlayersCount) < specPlayers.length) return false;

  let targetTeam = (redPlayersCount > bluePlayersCount) ? 2 : 1;
  let targetCount = (targetTeam == 1) ? redPlayersCount : bluePlayersCount;
  for (const player of specPlayers) {
    if (targetCount >= currentMaxPlayers) break;
    room.setPlayerTeam(player.id, targetTeam);
    targetCount++;
  };

  endPickMode();
  return true;
}
function endPickMode() {
  isPicking = false;
  clearTimeout(timeouts.toPick);
  let scores = room.getScores();

  // Nếu đang giữa trận thì nhả Pause, nếu đầu trận thì Start
  if (scores !== null) {
    room.pauseGame(false);
  } else {
    room.startGame();
  }
}

function requestPick() {
  if (!isPicking || checkAutoPick()) return;
  let players = room.getPlayerList().filter(p => !afkList.has(p.id));
  let redPlayersCount = players.filter(player => player.team == 1).length;
  let bluePlayersCount = players.filter(player => player.team == 2).length;
  pickTurn = (redPlayersCount > bluePlayersCount) ? 2 : 1;

  // 🎯 CHỐT CHẶN ANTI-RACE CONDITION: Đội tới lượt nhưng MẤT ĐỘI TRƯỞNG -> Cập nhật gấp
  if (!captains[pickTurn] || !room.getPlayer(captains[pickTurn])) {
    updateCaptain(pickTurn);
    return; // Hàm updateCaptain sẽ tự động gọi lại requestPick() sau khi tìm được người
  }

  room.sendAnnouncement(`${TEAM_NAMES[pickTurn]} đang chọn người chơi...`, null, YELLOW, "small", 0);
  if (typeof showSpecTable === "function") showSpecTable();
  room.sendAnnouncement("Đã đến lượt bạn chọn người chơi", captains[pickTurn], YELLOW, "bold", 2);

  clearTimeout(timeouts.toPick);
  timeouts.toPick = setTimeout(() => {
    // Chỉ kick nếu đội trưởng tồn tại và không phải là Host (0)
    if (captains[pickTurn] && captains[pickTurn] !== 0) {
      room.kickPlayer(captains[pickTurn], "Bạn đã không chọn người chơi trong thời gian quy định");
    }
  }, ((Math.min(redPlayersCount, bluePlayersCount) > 1) ? PICK_TIMEOUT : FIRST_PICK_TIMEOUT) * 1000);
}

const COMMAND_DESCRIPTIONS = {
  help: "!help [tên lệnh] — Xem danh sách lệnh hoặc hướng dẫn chi tiết",
  afk: "!afk — Chuyển sang trạng thái tạm nghỉ (AFK)",
  afks: "!afks — Xem danh sách người chơi đang AFK",
  spec: "!spec — Rời sân xuống khán giả (cooldown 60s)",
  kickafk: "!kickafk — Bỏ phiếu kick người AFK",
  predict: "!predict <đỏ>-<xanh> — Dự đoán tỉ số (VD: !predict 3-1)",
  captains: "!captains — Xem danh sách đội trưởng hiện tại",
  surrender: "!surrender — Bỏ phiếu đầu hàng cho đội",
  leavecap: "!leavecap @tên — Nhường băng đội trưởng cho đồng đội",
  adjustsize: "!adjustsize — Điều chỉnh kích thước cầu thủ",
  stat: "!stat [@tên] — Xem thống kê toàn thời gian & tháng hiện tại",
  rankcard: "!rankcard [@tên] (hoặc !rc) — Xem Rank Card chỉ số cá nhân (OVR & 6 chỉ số)",
  rank: "!rank [all] — Xem BXH tháng này (mặc định) hoặc toàn thời gian (!rank all)",
  top: "!top — Xem Bảng Vàng Đua Top trong ngày",
  role: "!role — Tùy chỉnh màu/kiểu chữ/tên Role (từ 150★)",
  seteffect: "!seteffect <ID|random> — Chọn hiệu ứng ghi bàn (từ 50★, mở dần theo bậc)",
  effects: "!effects — Xem lộ trình & danh sách hiệu ứng ghi bàn theo bậc sao",
  clan: `!clan — Quản lý Clan (hỗ trợ tiếng Việt & tiếng Anh; đủ ${STAR_CONFIG.CLAN_AUTO_CREATE_MIN_STARS}★ tự tạo ngay qua !clan tao)`,
  huongdan: "!huongdan — Xem link cẩm nang hệ thống Clan",
  web: "!web — Lấy link Web xem BXH, Rank Card, Hiệu ứng & tạo lệnh Clan",
  t: "!t <nội dung> — Chat riêng với đồng đội cùng team (Đỏ / Xanh / Khán giả)",
  discord: "!discord — Lấy link Discord của phòng",
  report: "!report <mô tả> — Báo cáo lỗi room cho Admin",
  bye: "!bye — Rời phòng nhanh",
  login: "!login <mật khẩu> — Đăng nhập quyền Admin phòng",
  yellow: "!yellow @tên [lý do] — Phạt thẻ vàng (2 thẻ = ban)",
  clearyellow: "!clearyellow @tên — Xóa thẻ vàng",
  mute: "!mute @tên [phút] [lý do] — Cấm chat (0 = vĩnh viễn)",
  unmute: "!unmute @tên — Gỡ cấm chat",
  clearmutes: "!clearmutes — Xóa toàn bộ danh sách cấm chat",
  ban: "!ban @tên <giờ> [lý do] — Cấm vào phòng (0 = vĩnh viễn)",
  bans: "!bans [tên | vv | tam] [trang] — Xem, tìm theo tên hoặc lọc danh sách ban",
  unban: "!unban <ID> — Gỡ ban theo ID",
  clearbans: "!clearbans — Xóa toàn bộ danh sách ban",
  lock: "!lock — Khóa khung chat",
  unlock: "!unlock — Mở khóa khung chat",
  assigncap: "!assigncap @tên — Chỉ định đội trưởng",
  buff: "!buff @tên <số sao> — Cộng/trừ sao (Super Admin)",
  resetday: "!resetday — Reset dữ liệu Đua Top ngày (Super Admin)",
  testdiscord: "!testdiscord [month|thang] — Test gửi bảng vinh danh ngày hoặc tổng kết tháng Discord (Super Admin)",
};

function helpFunc(value, player) {
  let available = Object.keys(commands).filter(alias => canUseCommand(commands[alias], player));
  let query = (value || "").trim().toLowerCase().replace(/^!/, "");
  if (query) {
    if (!available.includes(query)) {
      room.sendAnnouncement(`❌ Không tìm thấy lệnh "!${query}" hoặc bạn không có quyền dùng.`, player.id, RED, "small", 0);
      return false;
    }
    let desc = COMMAND_DESCRIPTIONS[query] || `!${query}`;
    room.sendAnnouncement(`💡 ${desc}`, player.id, 0x00FFFF, "small-bold", 0);
    return false;
  }

  const groups = [
    ["⚽ Thi đấu", ["afk", "afks", "spec", "kickafk", "predict", "captains", "surrender", "leavecap", "adjustsize"]],
    ["📊 Cá nhân & Clan", ["stat", "rank", "top", "role", "seteffect", "effects", "clan", "huongdan"]],
    ["💬 Khác", ["t", "web", "help", "discord", "report", "bye", "login"]],
    ["🛡️ Quản trị", ["yellow", "clearyellow", "mute", "unmute", "clearmutes", "ban", "bans", "unban", "clearbans", "lock", "unlock", "assigncap", "buff", "resetday", "testdiscord"]],
  ];

  let used = new Set();
  for (const [label, list] of groups) {
    let items = list.filter(cmd => available.includes(cmd));
    if (items.length === 0) continue;
    items.forEach(cmd => used.add(cmd));
    room.sendAnnouncement(`${label}: ${items.map(c => "!" + c).join(", ")}`, player.id, GREEN, "small", 0);
  }
  let extra = available.filter(cmd => !used.has(cmd));
  if (extra.length > 0) {
    room.sendAnnouncement(`📌 Lệnh thêm: ${extra.map(c => "!" + c).join(", ")}`, player.id, GREEN, "small", 0);
  }
  room.sendAnnouncement("💡 Gõ !help <tên lệnh> để xem cách dùng chi tiết.", player.id, YELLOW, "small-italic", 0);
  return false;
}

function discordFunc(value, player) {
  if (!DISCORD_LINK) {
    room.sendAnnouncement(`Room hiện chưa có server Discord`, player.id, YELLOW, "normal", 0);
    return false;
  };
  room.sendAnnouncement(`Vào server Discord của Admin(Dyck Gang) 🥰: ${DISCORD_LINK}`, null, GREEN, "normal", 0);
  return true;
}

function teamChatFunc(value, player) {
  let msg = (value || "").trim();
  if (!msg) {
    room.sendAnnouncement("❌ Cú pháp: !t <tin nhắn> (gửi riêng cho người cùng team).", player.id, RED, "small", 0);
    return false;
  }
  let teamCfg = (player.team === 1)
    ? { prefix: "🔴 [TEAM ĐỎ]", color: 0xFF7B7B }
    : (player.team === 2)
      ? { prefix: "🔵 [TEAM XANH]", color: 0x6BB6FF }
      : { prefix: "⚪ [KHÁN GIẢ]", color: 0xCCCCCC };
  let fullLine = `${teamCfg.prefix} ${player.name}: ${msg}`;
  for (let p of room.getPlayerList()) {
    if (p.id !== 0 && p.team === player.team) {
      room.sendAnnouncement(fullLine, p.id, teamCfg.color, "bold", 1);
    }
  }
  return false;
}

// 🚨 HÀM BÁO CÁO LỖI ROOM - Gửi webhook lên Discord và tag Admin
const reportCooldowns = new Map(); // Chống spam lệnh !report
const REPORT_COOLDOWN_MS = 60 * 1000; // 60 giây cooldown mỗi người

function reportFunc(value, player) {
  if (!value || value.trim().length < 5) {
    room.sendAnnouncement(
      "❌ Mô tả lỗi ít nhất 5 ký tự. VD: !report bóng bị kẹt",
      player.id, 0xFF4444, "bold", 0
    );
    return false;
  }

  // Kiểm tra cooldown
  let now = Date.now();
  let lastUsed = reportCooldowns.get(player.id) || 0;
  if (now - lastUsed < REPORT_COOLDOWN_MS) {
    let remaining = Math.ceil((REPORT_COOLDOWN_MS - (now - lastUsed)) / 1000);
    room.sendAnnouncement(
      `⏳ Đợi thêm ${remaining}s để gửi báo cáo tiếp.`,
      player.id, YELLOW, "bold", 0
    );
    return false;
  }
  reportCooldowns.set(player.id, now);

  // Thông báo trong phòng
  room.sendAnnouncement(
    `🚨 ${player.name} báo lỗi: "${value}"`,
    null, 0xFF6600, "bold", 0
  );

  // Gửi lên Discord webhook dạng Embed
  let payload = {
    embeds: [{ color: 0xFF4400, title: "🚨 Báo cáo lỗi room", description: `**${player.name}:** ${value}` }],
  };

  if (!DISCORD_REPORT_WEBHOOK) return true;

  fetch(DISCORD_REPORT_WEBHOOK, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }).catch(err => console.error("Report webhook error:", err));

  return true;
}

function roleFunc(value, player) {
  let auth = getAuth(player.id);
  if (!auth) return false;

  let stats = getStats(auth);
  let points = stats.points || 0;

  // CHẶN HOÀN TOÀN DƯỚI 150 SAO
  if (points < 150) {
    room.sendAnnouncement(`❌ Cần 150★ (Superstar) để tùy chỉnh Role (hiện có: ${points}★).`, player.id, 0xFF4444, "bold", 1);
    return false;
  }

  // HƯỚNG DẪN KHI GÕ THIẾU THAM SỐ
  if (!value || value.trim() === "") {
    let guideMsg = "💡 HƯỚNG DẪN TẠO ROLE TÙY CHỈNH:\n";
    guideMsg += "- 💎 150★ (Superstar): !role <MãMàuHEX> hoặc !role random\n";
    guideMsg += "- 🌟 300★ (Master): Mở khóa lệnh !role style <bold | italic | small | small-bold | small-italic | normal>\n";
    guideMsg += "- 🏆 500★ (Champion): Đổi Tên (10 ký tự). VD: !role FF0000 <Tên>\n";
    guideMsg += "- 👑 1000★ (Legend): Đổi Tên dài hơn (15 ký tự).\n";
    guideMsg += "- 🗑️ Xóa cài đặt: !role clear [name / color / style / all]";
    room.sendAnnouncement(guideMsg, player.id, 0x00FFFF, "bold", 1);
    return false;
  }

  let parts = value.trim().split(" ");
  let firstWord = parts[0].toLowerCase();

  // XỬ LÝ LỆNH XÓA (CLEAR)
  if (firstWord === "clear" || firstWord === "xoa") {
    let target = (parts[1] || "all").toLowerCase();
    if (target === "name" || target === "ten") {
      stats.customRole = null;
      room.sendAnnouncement("✅ Đã gỡ bỏ Tên Custom Role.", player.id, 0x00FF00, "bold", 2);
    } else if (target === "color" || target === "mau") {
      stats.customColor = null;
      room.sendAnnouncement("✅ Đã gỡ bỏ Màu Custom.", player.id, 0x00FF00, "bold", 2);
    } else if (target === "style" || target === "kieu") {
      stats.customFontStyle = null;
      room.sendAnnouncement("✅ Đã gỡ bỏ Kiểu chữ Custom, trở về mặc định.", player.id, 0x00FF00, "bold", 2);
    } else {
      stats.customRole = null;
      stats.customColor = null;
      stats.customFontStyle = null;
      room.sendAnnouncement("✅ Đã gỡ bỏ toàn bộ Tên, Màu và Kiểu Chữ Custom Role.", player.id, 0x00FF00, "bold", 2);
    }
    delete stats.auth;
    localStorage.setItem(auth, JSON.stringify(stats));
    return false;
  }

  // XỬ LÝ LỆNH STYLE (ĐỔI KIỂU CHỮ CHO >= 300 SAO)
  if (firstWord === "style" || firstWord === "kieu") {
    if (points < 300) {
      room.sendAnnouncement("❌ Cần 300★ (Master) để đổi kiểu chữ.", player.id, 0xFF4444, "bold", 1);
      return false;
    }
    let chosenStyle = parts[1] ? parts[1].toLowerCase() : "";
    let validStyles = ["bold", "italic", "small", "small-bold", "small-italic", "normal"];

    if (!validStyles.includes(chosenStyle)) {
      room.sendAnnouncement("❌ Kiểu chữ không hợp lệ! Vui lòng chọn 1 trong các kiểu sau:\n👉 bold, italic, small, small-bold, small-italic, normal.", player.id, 0xFF4444, "bold", 1);
      return false;
    }

    stats.customFontStyle = chosenStyle;
    delete stats.auth;
    localStorage.setItem(auth, JSON.stringify(stats));
    room.sendAnnouncement(`✅ Đã đổi kiểu chữ thành: ${chosenStyle}.`, player.id, 0x00FF00, chosenStyle, 2);
    return false;
  }

  let roleName = "";
  let isTryingToChangeColor = false;
  let newColorVal = null;

  if (firstWord === "random") {
    isTryingToChangeColor = true;
    newColorVal = Math.floor(Math.random() * 16777215);
    parts.shift();
    roleName = parts.join(" ").trim();
  } else if (/^[0-9a-f]{6}$/i.test(firstWord)) {
    isTryingToChangeColor = true;
    newColorVal = parseInt(firstWord, 16);
    parts.shift();
    roleName = parts.join(" ").trim();
  } else {
    roleName = value.trim();
  }

  // KIỂM TRA ĐIỀU KIỆN ĐỔI TÊN (PHẢI TỪ 500 SAO TRỞ LÊN)
  if (roleName !== "") {
    if (points < 500) {
      room.sendAnnouncement("❌ Cần 500★ (Champion) để đổi tên Role.", player.id, 0xFF4444, "bold", 1);
      return false;
    }
    let maxLength = points >= 1000 ? 15 : 10; // Cấp càng cao tên càng dài
    if (roleName.length > maxLength) {
      room.sendAnnouncement(`❌ Tên Role quá dài! Giới hạn hiện tại của bạn là ${maxLength} ký tự.`, player.id, 0xFF4444, "bold", 1);
      return false;
    }
    stats.customRole = roleName;
  }

  // CẬP NHẬT MÀU MỚI
  if (isTryingToChangeColor) {
    stats.customColor = newColorVal;
  }

  delete stats.auth;
  localStorage.setItem(auth, JSON.stringify(stats));
  invalidatePlayerStatsCache();

  // RENDER THÔNG BÁO CHO NGƯỜI DÙNG
  let finalRoleStr = (points >= 500 && stats.customRole) ? stats.customRole : getFootballRole(points).roleName;
  let finalColor = (stats.customColor !== null && stats.customColor !== undefined) ? stats.customColor : getFootballRole(points).color;
  let hexColorStr = "#" + finalColor.toString(16).padStart(6, '0').toUpperCase();
  let finalStyle = (points >= 300 && stats.customFontStyle) ? stats.customFontStyle : "bold";

  room.sendAnnouncement(`✅ Đã cập nhật Role: [${finalRoleStr}] (${hexColorStr}).`, player.id, finalColor, finalStyle, 2);

  return false;
}

function byeFunc(value, player) {
  room.kickPlayer(player.id, "Bye, sớm quay lại room nha 👋🏻🥺");
  return false;
}

function showStatsFunc(value, player) {
  let showPlayer;
  if (!value) {
    showPlayer = player;
  } else {
    showPlayer = getPlayerByName(value);
    if (showPlayer === undefined) {
      room.sendAnnouncement(`Không tìm thấy "${value}".`, player.id, RED);
      return false;
    };
  };
  let targetAuth = getAuth(showPlayer.id);
  let item = getStats(targetAuth);
  let monthlyDb = getMonthlyStatsDb();
  let m = monthlyDb[targetAuth] || { points: 0, games: 0, goals: 0, assists: 0 };
  let monthLabel = formatMonthLabel(getCurrentVNMonthKey());
  let mPtsStr = (m.points > 0 ? "+" : "") + m.points;
  let trophiesLine = (Array.isArray(item.trophies) && item.trophies.length > 0)
    ? `\n│🏅 ${item.trophies.slice(-3).join(" • ")}`
    : "";

  room.sendAnnouncement(`📊 ${showPlayer.name} — ${item.points}★`, player.id, BLUE, "bold", 0);
  room.sendAnnouncement(`│⚽ ${item.goals}  🤝 ${item.assists}  OG ${item.ownGoals}  🧤 ${item.cleansheets}  🏅 ${item.motms}
│Trận: ${item.games}  |  Thắng: ${item.getWinRate()}%
│T${monthLabel}: ${mPtsStr}★ | ${m.games} trận | ${m.goals}⚽ ${m.assists}👟${trophiesLine}`, player.id, BLUE, "small-bold", 0);
  return false;
}

function rankCardFunc(value, player) {
  let showPlayer;
  if (!value) {
    showPlayer = player;
  } else {
    showPlayer = getPlayerByName(value);
    if (showPlayer === undefined) {
      room.sendAnnouncement(`Không tìm thấy "${value}".`, player.id, RED);
      return false;
    }
  }
  let targetAuth = getAuth(showPlayer.id);
  let item = getStats(targetAuth);
  let card = computeCardSnapshot(item);
  let avgRating = item.ratingGames > 0 ? (item.ratingSum / item.ratingGames).toFixed(1) : "6.0";
  let webHint = WEB_API_URL ? `\nXem thẻ: ${WEB_API_URL}/cards` : "";

  room.sendAnnouncement(
    `Rank Card ${item.name || showPlayer.name}: OVR ${card.ovr} [${card.primaryPos} - ${card.topStyle}] | ${item.points || 0}★ | TB ${avgRating}/10\n` +
    `SHO ${card.stats.SHO}  PAS ${card.stats.PAS}  DEF ${card.stats.DEF}  IMP ${card.stats.IMP}  ACT ${card.stats.ACT}  CLU ${card.stats.CLU}${webHint}`,
    player.id,
    BLUE,
    "small-bold",
    0
  );
  return false;
}

function showRankingsFunc(value, player) {
  let arg = (value || "").trim().toLowerCase();
  let isAllTime = ["all", "tong", "alltime", "all-time", "full"].includes(arg);
  let playerList;
  let titleSuffix;
  let footerHint;

  if (isAllTime) {
    playerList = getPlayerStats();
    titleSuffix = "ALL-TIME";
    footerHint = "!rank = tháng";
  } else {
    let monthlyDb = getMonthlyStatsDb();
    let monthLabel = formatMonthLabel(getCurrentVNMonthKey());
    playerList = Object.keys(monthlyDb).map(auth => ({
      auth,
      name: monthlyDb[auth].name || "Ẩn danh",
      points: monthlyDb[auth].points || 0,
      goals: monthlyDb[auth].goals || 0,
      assists: monthlyDb[auth].assists || 0,
    }));
    titleSuffix = `T${monthLabel}`;
    footerHint = "!rank all = tổng";
  }

  if (playerList.length == 0) {
    room.sendAnnouncement(isAllTime ? "Chưa có dữ liệu." : "Tháng này chưa có trận (gõ !rank all).", player.id, RED);
    return false;
  };

  let myAuth = getAuth(player.id);
  const myRankText = (list) => {
    let idx = list.findIndex(stats => stats.auth == myAuth);
    return idx >= 0 ? `#${idx + 1}` : "-";
  };

  playerList.sort((a, b) => (a.points == b.points) ? (b.goals + b.assists - a.goals - a.assists) : (b.points - a.points));
  let msg = `⭐ SAO (${titleSuffix}): ${playerList.slice(0, 5).map((p, i) => `${i + 1}.${p.name} (${p.points}★)`).join(" • ")} [${myRankText(playerList)}]`;

  playerList.sort((a, b) => (a.goals == b.goals) ? (b.assists - a.assists) : (b.goals - a.goals));
  msg += `\n⚽ BÀN: ${playerList.slice(0, 5).map((p, i) => `${i + 1}.${p.name} (${p.goals})`).join(" • ")} [${myRankText(playerList)}]`;

  playerList.sort((a, b) => (a.assists == b.assists) ? (b.goals - a.goals) : (b.assists - a.assists));
  msg += `\n👟 KIẾN TẠO: ${playerList.slice(0, 5).map((p, i) => `${i + 1}.${p.name} (${p.assists})`).join(" • ")} [${myRankText(playerList)}] | ${footerHint}`;

  room.sendAnnouncement(msg, player.id, YELLOW, "small-italic", 0);
  return false;
}

function kickAfkFunc(value, player) {
  if (!isPlaying) {
    room.sendAnnouncement("Chỉ có thể báo cáo AFK khi trận đấu đang diễn ra", player.id, RED);
    return false;
  };

  trackAfk();
  room.sendAnnouncement("Đang theo dõi AFK, AFK sẽ sớm bị kick", null, GREEN);
  return true;
}

function specFunc(value, player) {
  let scores = room.getScores();
  let isSuperAdmin = (typeof getRole === "function" && getRole(player) >= ROLE.SUPER_ADMIN);

  // 👑 Nếu KHÔNG PHẢI Super Admin thì mới bị chặn
  if (!isSuperAdmin) {
    if (isPicking && scores !== null) {
      room.sendAnnouncement("⚠️ Lệnh bị khóa: Không thể ra Spec khi đang Pause Pick giữa trận!", player.id, 0xFF4444, "bold", 2);
      return false;
    }

    if (typeof isTakingPenalty !== 'undefined' && isTakingPenalty) {
      room.sendAnnouncement("⚠️ Lệnh bị khóa: Cấm đào ngũ khi đang sút Luân lưu!", player.id, 0xFF4444, "bold", 2);
      return false;
    }
  }

  if (player.team === 0) {
    room.sendAnnouncement("Bạn đã ở Spectators", player.id, 0xFF4444);
    return false;
  }

  if (!isSuperAdmin) {
    let lastSpec = specUsedAt.get(player.id) || 0;
    let elapsed = Date.now() - lastSpec;
    if (lastSpec > 0 && elapsed < SPEC_COOLDOWN_MS) {
      let remaining = Math.ceil((SPEC_COOLDOWN_MS - elapsed) / 1000);
      room.sendAnnouncement(`⏳ Đợi ${remaining}s nữa mới dùng lại !spec.`, player.id, 0xFFCC00, "small-bold", 1);
      return false;
    }
  }

  let spectatorsCount = room.getPlayerList().filter(p => p.team === 0 && !afkList.has(p.id)).length;
  // Bot cũng sẽ du di luôn cho SuperAdmin nếu muốn ra Spec dù hết người thay (nếu ngài muốn)
  if (spectatorsCount === 0 && (!isPicking || scores !== null) && !isSuperAdmin) {
    room.sendAnnouncement("Đã hết người chơi để thay vào", player.id, 0xFF4444);
    return false;
  };

  let isCap = (player.id === captains[1]) ? 1 : (player.id === captains[2]) ? 2 : 0;
  if (isCap !== 0) {
    updateCaptain(isCap);
    if (isPicking) room.sendChat(`⚠️ Đội trưởng ${TEAM_NAMES[isCap]} đã xin ra ghế dự bị. Đang chuyển quyền cho người khác...`);
  }

  room.setPlayerTeam(player.id, 0);
  specUsedAt.set(player.id, Date.now());
  room.sendAnnouncement("Bạn đã được di chuyển ra Spectators", player.id, 0x22C55E);

  if (isPicking && scores === null) {
    if (typeof checkAutoPick === "function") { checkAutoPick() || showSpecTable(); }
  }

  if (typeof punishQuitGame === "function" && !isSuperAdmin) punishQuitGame(player, "tự ý ra Spec giữa trận");
  if (typeof updateTeamPlayers === "function") updateTeamPlayers();
  return true;
}
function listCaptainsFunc(value, player) {
  for (let teamId = 1; teamId < 3; teamId++) {
    if (captains[teamId] !== 0) {
      let capPlayer = room.getPlayer(captains[teamId]);
      // Thêm lớp khiên bảo vệ: Kiểm tra xem capPlayer có bị Null (vừa thoát game) hay không
      if (capPlayer) {
        room.sendAnnouncement(`Đội trưởng của ${TEAM_NAMES[teamId]}: ${capPlayer.name}`, null, GREEN, "normal", 0);
      }
    }
  }
}

function predictFunc(prediction, player) {
  if (player.team != 0) {
    room.sendAnnouncement("Cầu thủ không được tham gia dự đoán để tránh hiện tượng bán độ", player.id, RED);
    return false;
  };
  if (!prediction) {
    room.sendAnnouncement("Vui lòng cung cấp một tỉ số hợp lệ, có dạng RED-BLUE (VD: 3-1)", player.id, RED);
    return false;
  };
  if (Object.values(predictions).some(predictors => predictors.includes(player.id))) {
    room.sendAnnouncement("Bạn chỉ có thể thực hiện một dự đoán trong một trận đấu", player.id, RED);
    return false;
  };
  let scores = room.getScores();
  if (isTakingPenalty || (scores === null) || (scores.time > PREDICTION_PERIOD) || (scores.red + scores.blue != 0)) {
    room.sendAnnouncement("Chưa thể đoán tỉ số hoặc đã hết thời hạn dự đoán tỉ số", player.id, RED);
    return false;
  };

  let score = prediction.split("-").map(goals => Number(goals));
  if ((score.length != 2) || score.some(goals => goals % 1 !== 0)) {
    room.sendAnnouncement("Tỉ số không hợp lệ, vui lòng đảm bảo tỉ số có dạng RED-BLUE (VD: 2-1)", player.id, RED);
    return false;
  };
  let scoreLimit = room.getScores().scoreLimit;
  if ((scoreLimit != 0) && (score.some(goals => goals > scoreLimit) || (score[0] + score[1] == scoreLimit * 2))) {
    room.sendAnnouncement("Tỉ số không thể xảy ra", player.id, RED);
    return false;
  };
  prediction = score.join("-");
  if (predictions[prediction] === undefined) {
    predictions[prediction] = [player.id];
  } else if ((MODE != "pick") && (predictions[prediction].length <= MAX_PLAYERS)) {
    predictions[prediction].push(player.id);
  } else {
    room.sendAnnouncement("Đã có đủ người dự đoán tỉ số này, vui lòng dự đoán tỉ số khác", player.id, RED);
    return false;
  };

  room.sendAnnouncement(`${player.name} đã dự đoán tỉ số RED ${prediction} BLUE`, null, GREEN);
  return false;
}

function surrenderFunc(value, player) {
  if (player.team == 0) {
    room.sendAnnouncement("Bạn không thể sử dụng lệnh này", player.id, RED);
    return false;
  };
  let scores = room.getScores();
  if (isTakingPenalty || (scores === null)) {
    room.sendAnnouncement("Lệnh không khả dụng lúc này", player.id, RED);
    return false;
  };
  if (scores.time < 60 * TIME_LIMIT / 2) {
    room.sendAnnouncement("Chưa đủ thời gian chơi tối thiểu để có thể đầu hàng, vui lòng đợi thêm", player.id, RED);
    return false;
  };
  if ((player.team == 1) ? (scores.red >= scores.blue) : (scores.blue >= scores.red)) {
    room.sendAnnouncement("Bạn chỉ có thể đầu hàng khi đội đang thua", player.id, RED);
    return false;
  };
  if (surrenderVoter.hasVoted(player)) {
    room.sendAnnouncement("Bạn đã bỏ phiếu đầu hàng trước đó", player.id, RED);
    return false;
  }

  surrenderVoter.vote(player);
  return false;
}

function setMsgColorFunc(value, player) {
  if (value != "normal") {
    if (!/^[0-9A-F]{6}$/i.test(value)) {
      room.sendAnnouncement('Vui lòng nhập một mã màu hợp lệ hoặc dùng "normal" để đặt lại về mặc định (VD: !msgcolor 00FFFF hoặc !msgcolor normal)', player.id, RED);
      return false;
    };
    value = `0x${value}`;
  };
  let setting = getSetting(player.id);
  setting.msgColor = value;
  saveSetting(player.id, setting);
  return false;
}

function adjustSizeFunc(value, player) {
  if (!value || isNaN(value)) {
    room.sendAnnouncement("Vui lòng cung cấp số đơn vị muốn thay đổi, dùng 0 để chỉnh lại về bình thường (VD: !adjustsize -2)", player.id, RED);
    return false;
  };
  if (value > 0) {
    room.sendAnnouncement("Bạn không thể tăng kích cỡ cầu thủ", player.id, RED);
    return false;
  };
  if (Math.abs(value) > stadium.playerRadius * MAX_SIZE_ADJUSTMENT_RATIO) {
    room.sendAnnouncement("Kích cỡ cầu thủ đã bị chỉnh tới mức không hợp lệ", player.id, RED);
    return false;
  };
  let setting = getSetting(player.id);
  let gap = value - setting.sizeAdjustment;
  setting.sizeAdjustment = value;
  saveSetting(player.id, setting);

  let playerDiscProperties = room.getPlayerDiscProperties(player.id);
  (playerDiscProperties !== null) && room.setPlayerDiscProperties(player.id, { radius: playerDiscProperties.radius + gap });
  room.sendAnnouncement("Đã chỉnh và lưu kích thước cầu thủ", player.id, GREEN);
  return false;
}

function assignCaptainFunc(value, player) {
  if (isPicking) {
    room.sendAnnouncement("⚠️ Lệnh bị từ chối: Không thể ép đổi Đội trưởng lúc đang Pause Pick!", player.id, RED, "bold");
    return false;
  }
  if (!value) {
    room.sendAnnouncement("Vui lòng cung cấp tên đội và một người chơi hợp lệ (VD: !assigncap red @32MBVRAM hoặc !assigncap blue 32)", player.id, RED);
    return false;
  };

  let teamIds = { "red": 1, "blue": 2 };
  let [team, name] = value.split(" ", 2);
  if (teamIds[team] === undefined) {
    room.sendAnnouncement("Tên đội phải là \"red\" hoặc \"blue\" (VD: !assigncap red 32)", player.id, RED);
    return false;
  };
  let assignedPlayer = getPlayerByName(name);
  if (!assignedPlayer) {
    room.sendAnnouncement(`Người chơi "${value}" không tồn tại hoặc đã rời đi`, player.id, RED);
    return false;
  };
  if (afkList.has(assignedPlayer.id)) {
    room.sendAnnouncement("Người chơi đang ở trạng thái AFK", player.id, RED);
    return false;
  };
  updateCaptain(teamIds[team], assignedPlayer);
  return true;
}

function buffStarFunc(value, player) {
  if (!value) {
    room.sendAnnouncement("Sử dụng: !buff @tên số_sao (VD: !buff @32MBVRAM 50 hoặc !buff 32 -10)", player.id, RED);
    return false;
  }

  // Tách tham số: phần cuối cùng là số sao, phần trước đó là tên người chơi
  let args = value.split(" ");
  let amount = parseInt(args.pop());
  let name = args.join(" ");

  if (isNaN(amount)) {
    room.sendAnnouncement("Lỗi: Số lượng sao phải là một con số.", player.id, RED);
    return false;
  }

  let targetPlayer = getPlayerByName(name);
  if (!targetPlayer) {
    room.sendAnnouncement(`Lỗi: Không tìm thấy người chơi "${name}" trong phòng.`, player.id, RED);
    return false;
  }

  // Lấy dữ liệu thống kê hiện tại của người chơi
  let auth = getAuth(targetPlayer.id);
  let stats = getStats(auth);

  // FIX: Cộng (hoặc trừ) sao, nhưng chốt chặn ở mức 0 để không bao giờ bị âm
  stats.points = Math.max(0, stats.points + amount);

  // Lưu lại vào localStorage (giữ nguyên logic gốc của file)
  delete stats.auth;
  localStorage.setItem(auth, JSON.stringify(stats));
  invalidatePlayerStatsCache();

  // Gửi thông báo tàng hình (chỉ người gõ lệnh mới nhìn thấy)
  // Tự động đổi chữ "thêm" thành "trừ" nếu số nhập vào là số âm cho xuôi tai
  let actionText = amount >= 0 ? "thêm" : "trừ";
  room.sendAnnouncement(`[BÍ MẬT] Đã ${actionText} ${Math.abs(amount)} sao cho ${targetPlayer.name}. Tổng sao hiện tại: ${stats.points}★`, player.id, GREEN, "bold");

  return false;
}
function leaveCaptainFunc(value, player) {
  if (isPicking) {
    room.sendAnnouncement("⚠️ Lệnh bị từ chối: Không thể đổi băng Đội trưởng khi đang chọn người!", player.id, RED, "bold");
    return false;
  }
  let assignedPlayer = getPlayerByName(value);
  if (!assignedPlayer) {
    room.sendAnnouncement(`Người chơi "${value}" không tồn tại hoặc đã rời đi`, player.id, RED);
    return false;
  };
  if (afkList.has(assignedPlayer.id)) {
    room.sendAnnouncement("Người chơi đang ở trạng thái AFK", player.id, RED);
    return false;
  };
  if (assignedPlayer.team == getOppositeTeamId(player.team)) {
    room.sendAnnouncement("Người chơi đang chơi cho đội khác", player.id, RED);
    return false;
  };
  updateCaptain(player.team, assignedPlayer);
  return true;
}

function loginFunc(password, player) {
  let key = getConn(player.id) || String(player.id);
  let now = Date.now();
  let attempt = loginAttempts.get(key);
  if (attempt && attempt.lockedUntil > now) {
    let sec = Math.ceil((attempt.lockedUntil - now) / 1000);
    room.sendAnnouncement(`⏳ Bạn nhập sai quá nhiều lần. Thử lại sau ${sec} giây.`, player.id, RED, "small", 0);
    return false;
  }

  let input = (password || "").trim();
  if (!input) {
    room.sendAnnouncement("💡 Cú pháp: !login <mật khẩu>", player.id, YELLOW, "small", 0);
    return false;
  }

  if (input === ROOM_ADMIN_PASSWORD) {
    loginAttempts.delete(key);
    let auth = getAuth(player.id);
    if (auth) adminAuths.add(auth);
    room.setPlayerAdmin(player.id, true);
    room.sendAnnouncement("🔑 Đăng nhập Admin thành công!", player.id, GREEN, "bold", 1);
    if (typeof log === "function") log(`${player.name} logged in as Admin via password`);
    return false;
  }

  let fails = (attempt && attempt.lockedUntil <= now ? attempt.fails : 0) + 1;
  if (fails >= 5) {
    loginAttempts.set(key, { fails: 0, lockedUntil: now + 60 * 1000 });
    room.sendAnnouncement("🔒 Nhập sai mật khẩu 5 lần! Vui lòng đợi 60 giây.", player.id, RED, "bold", 1);
  } else {
    loginAttempts.set(key, { fails, lockedUntil: 0 });
    room.sendAnnouncement(`❌ Sai mật khẩu Admin (${fails}/5).`, player.id, RED, "small", 0);
  }
  return false;
}

function yellowCardFunc(value, player) {
  if (!value) {
    room.sendAnnouncement("Cú pháp: !yellow @tên [lý do]", player.id, RED);
    return false;
  };

  value = value.split(" ");
  let [name, reason] = [value.shift(), value.join(" ")];
  let toPlayer = getPlayerByName(name); // Tạo biến toPlayer

  if (!toPlayer) { // Kiểm tra nếu không tìm thấy người chơi
    room.sendAnnouncement(`Không thể tìm thấy người chơi "${name}"`, player.id, RED);
    return false; // Dừng lệnh ngay lập tức
  };

  if (getRole(player) < getRole(toPlayer)) {
    room.sendAnnouncement(`Bạn không có quyền phạt thẻ vàng người chơi "${name}"`, player.id, RED);
    return false;
  };

  let yellowCards = JSON.parse(localStorage.getItem("yellow_cards")) || [];
  let index = yellowCards.indexOf(getConn(toPlayer.id));
  if (index != -1) {
    yellowCards.splice(index, 1);
    ban(toPlayer.id, "Bạn đã nhận 2 thẻ vàng", YELLOW_BAN_PERIOD);
    var msg = `🟨🟨 ${toPlayer.name} đã nhận thẻ vàng thứ 2 từ ${player.name}`;
  } else {
    yellowCards.push(getConn(toPlayer.id));
    var msg = `🟨 ${toPlayer.name} đã nhận một thẻ vàng từ ${player.name} (2 thẻ vàng = ban)`;
  };
  reason && (msg += `: ${reason}`);
  room.sendAnnouncement(msg, null, YELLOW);
  localStorage.setItem("yellow_cards", JSON.stringify(yellowCards));

  // LOG ĐƯỢC ĐẶT Ở CUỐI CÙNG (Lúc này chắc chắn toPlayer đã tồn tại)
  log(`${toPlayer.name} was given a yellow card by ${player.name} (reason: ${reason})`);
  return false;
}

function clearYellowCardFunc(value, player) {
  if (!value) {
    room.sendAnnouncement("Cú pháp: !clearyellow @tên", player.id, RED);
    return false;
  };

  let toPlayer = getPlayerByName(value);
  if (!toPlayer) {
    room.sendAnnouncement(`Không thể tìm thấy người chơi "${value}"`, player.id, RED);
    return false;
  };

  let yellowCards = JSON.parse(localStorage.getItem("yellow_cards")) || [];
  let index = yellowCards.indexOf(getConn(toPlayer.id));
  if (index == -1) {
    room.sendAnnouncement(`${toPlayer.name} chưa nhận thẻ vàng nào`, player.id, RED);
    return false;
  };
  yellowCards.splice(index, 1);
  localStorage.setItem("yellow_cards", JSON.stringify(yellowCards));
  room.sendAnnouncement(`🟨❌ ${toPlayer.name} đã được xóa thẻ vàng`, null, YELLOW);
  return false;
}

function muteFunc(value, player) {
  if (!value) {
    room.sendAnnouncement("Cú pháp: !mute @tên [phút] [lý do] (0 = vĩnh viễn)", player.id, RED);
    return false;
  };

  let parts = value.trim().split(/\s+/);
  let name = parts.shift();
  let periodRaw = parts.length > 0 ? parts.shift() : "0";
  let reason = parts.join(" ");
  let toPlayer = getPlayerByName(name);
  if (!toPlayer) {
    room.sendAnnouncement(`Không thể tìm thấy người chơi "${name}"`, player.id, RED);
    return false;
  };
  if (getRole(player) < getRole(toPlayer)) {
    room.sendAnnouncement(`Bạn không có quyền cấm chat người chơi "${name}"`, player.id, RED);
    return false;
  };

  let period = Number(periodRaw);
  if (isNaN(period) || period < 0) {
    room.sendAnnouncement("Vui lòng cung cấp một thời hạn cấm chat hợp lệ (VD: !mute @32MBVRAM 3)", player.id, RED);
    return false;
  };

  setPlayerMute(toPlayer.id, period, reason, toPlayer.name);
  let msg = period === 0
    ? `${toPlayer.name} đã bị cấm chat vĩnh viễn bởi ${player.name}`
    : `${toPlayer.name} đã bị cấm chat trong ${period} phút bởi ${player.name}`;
  log(`${toPlayer.name} was muted by ${player.name} (duration: ${period}m, reason: ${reason})`);
  if (reason) msg += `: ${reason}`;
  room.sendAnnouncement(msg, null, RED, "bold", 0);
  return false;
}

function unmuteFunc(value, player) {
  if (!value) {
    room.sendAnnouncement("Cú pháp: !unmute @tên", player.id, RED);
    return false;
  };

  let toPlayer = getPlayerByName(value);
  if (!toPlayer) {
    room.sendAnnouncement(`Không thể tìm thấy người chơi "${value}"`, player.id, RED);
    return false;
  };

  unmutePlayer(toPlayer.id);
  room.sendAnnouncement(`${toPlayer.name} đã có thể chat trở lại`, null, GREEN);
  log(`${toPlayer.name} was unmuted by ${player.name}`);
  return false;
}

function clearMutesFunc(value, player) {
  clearAllMutes();
  room.sendAnnouncement("Đã xóa toàn bộ danh sách cấm chat", null, GREEN);
  return false;
}

function lockFunc(value, player) {
  if (isChatLocked) return false;
  isChatLocked = true;
  room.sendAnnouncement(`${player.name} đã khóa khung chat`, null, YELLOW);
  log(`${player.name} locked the chat`); // hoặc unlocked
  return false;
}

function unlockFunc(value, player) {
  if (!isChatLocked) return false;
  isChatLocked = false;
  room.sendAnnouncement(`${player.name} đã mở khóa khung chat`, null, YELLOW);
  log(`${player.name} unlocked the chat`); // hoặc unlocked
  return false
}

function banFunc(value, player) {
  if (!value) {
    room.sendAnnouncement("Cú pháp: !ban @tên <giờ> [lý do] (0 = vĩnh viễn)", player.id, RED);
    return false;
  };

  value = value.split(" ");
  let [name, period, reason] = [value.shift(), value.shift(), value.join(" ")];
  let toPlayer = getPlayerByName(name);
  if (!toPlayer) {
    room.sendAnnouncement(`Không thể tìm thấy người chơi "${name}"`, player.id, RED);
    return false;
  };
  if (getRole(player) < getRole(toPlayer)) {
    room.sendAnnouncement(`Bạn không có quyền cấm người chơi "${name}"`, player.id, RED);
    return false;
  };
  if (isNaN(period) || period < 0) {
    room.sendAnnouncement("Vui lòng cung cấp một thời hạn ban hợp lệ (VD: !ban @32MBVRAM 24)", player.id, RED);
    return false;
  };
  ban(toPlayer.id, reason, +period);
  return false;
}

function showBansFunc(value, player) {
  pruneExpiredBans();
  let entries = [];
  let seenIds = new Set();
  let now = Date.now();
  for (const b of persistentBans) {
    seenIds.add(String(b.id));
    let isTemp = b.expiresAt > 0;
    let timeInfo = isTemp
      ? `còn ${Math.max(1, Math.ceil((b.expiresAt - now) / 60000))} phút`
      : "Vĩnh viễn";
    entries.push({
      id: b.id,
      name: b.name || ("ID " + b.id),
      reason: b.reason || "Không có",
      timeInfo,
      isTemp,
    });
  }
  for (const details of banList) {
    if (seenIds.has(String(details[0]))) continue;
    entries.push({
      id: details[0],
      name: details[1] || ("ID " + details[0]),
      reason: details[2] || "Không có",
      timeInfo: "Trong phiên",
      isTemp: false,
    });
  }
  if (entries.length === 0) {
    room.sendAnnouncement("Hiện không có người chơi nào bị ban.", player.id, GREEN, "small", 0);
    return false;
  }

  let tokens = String(value || "").trim().split(/\s+/).filter(Boolean);
  let rawPage = "1";
  let maxPageAll = Math.max(1, Math.ceil(entries.length / 8));
  if (tokens.length > 0 && /^\d+$/.test(tokens[tokens.length - 1])) {
    let lastNum = parseInt(tokens[tokens.length - 1], 10);
    let isSingleDigitSearch = tokens.length === 1 && lastNum > maxPageAll;
    if (!isSingleDigitSearch) {
      rawPage = tokens.pop();
    }
  }

  let typeFilter = null;
  if (tokens.length > 0) {
    let head = stripClanDiacritics(tokens[0]);
    if (head === "vv" || head === "vinhvien" || head === "perm") {
      typeFilter = "perm";
      tokens.shift();
    } else if (head === "tam" || head === "temp" || head === "thoihan") {
      typeFilter = "temp";
      tokens.shift();
    }
  }

  let rawQuery = tokens.join(" ").replace(/^@/, "").trim();
  let normQuery = stripClanDiacritics(rawQuery).replace(/_/g, " ").trim();

  let filtered = entries.filter(e => {
    if (typeFilter === "perm" && e.isTemp) return false;
    if (typeFilter === "temp" && !e.isTemp) return false;
    if (normQuery) {
      let normName = stripClanDiacritics(e.name).replace(/_/g, " ");
      let rawName = String(e.name || "").toLowerCase();
      if (!normName.includes(normQuery) && !rawName.includes(rawQuery.toLowerCase())) return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    room.sendAnnouncement("❌ Không tìm thấy người bị ban nào khớp bộ lọc.", player.id, RED, "small", 0);
    return false;
  }

  let { page, totalPages, slice } = paginateItems(filtered, rawPage, 8);
  let labelParts = [];
  if (typeFilter === "perm") labelParts.push("Vĩnh viễn");
  else if (typeFilter === "temp") labelParts.push("Có thời hạn");
  if (rawQuery) labelParts.push(`Tên: "${rawQuery}"`);
  let filterLabel = labelParts.length > 0 ? ` [${labelParts.join(" · ")}]` : "";
  let lines = slice.map(e => `• [${e.id}] ${e.name} (${e.timeInfo} | Lí do: ${e.reason})`);
  let hintParts = [];
  if (typeFilter) hintParts.push(typeFilter === "perm" ? "vv" : "tam");
  if (rawQuery) hintParts.push(rawQuery);
  let hint = totalPages > 1 ? `\n👉 !bans ${hintParts.length ? hintParts.join(" ") + " " : ""}<trang>` : "";

  sendSafeAnnouncement(
    `🚫 DANH SÁCH BAN (${filtered.length} người · Trang ${page}/${totalPages})${filterLabel}:\n${lines.join("\n")}${hint}`,
    player.id, GREEN, "small", 0
  );
  return false;
}

function unbanFunc(value, player) {
  if (!value || isNaN(value)) {
    room.sendAnnouncement("Cú pháp: !unban <ID> (xem ID bằng !bans)", player.id, RED);
    return false;
  };
  let banDetails = banList.find(details => details[0] == value);
  let persistDetails = persistentBans.find(b => b.id == value);
  if (!banDetails && !persistDetails) {
    room.sendAnnouncement(`Không tìm thấy người chơi bị cấm với ID ${value}`, player.id, RED);
    return false;
  }
  let targetId = banDetails ? banDetails[0] : persistDetails.id;
  let targetName = banDetails ? banDetails[1] : persistDetails.name;
  unban(targetId);
  room.sendAnnouncement(`Đã bỏ cấm người chơi ${targetName}`, null, GREEN);
  return false;
}

function clearBansFunc(value, player) {
  room.clearBans();
  banList.length = 0;
  persistentBans = [];
  savePersistentBans();
  localStorage.removeItem("bans");
  room.sendAnnouncement("Đã xóa toàn bộ danh sách ban", null, GREEN);
  return false;
}

function afkFunc(value, player) {
  let scores = room.getScores();
  let isSuperAdmin = (typeof getRole === "function" && getRole(player) >= ROLE.SUPER_ADMIN);

  // 👑 Nếu KHÔNG PHẢI Super Admin thì mới bị chặn
  if (!isSuperAdmin) {
    if (isPicking && scores !== null) {
      room.sendAnnouncement("⚠️ Lệnh bị khóa: Không thể bật/tắt AFK khi đang Pause Pick giữa trận!", player.id, 0xFF4444, "bold", 2);
      return false;
    }

    if (typeof isTakingPenalty !== 'undefined' && isTakingPenalty) {
      room.sendAnnouncement("⚠️ Lệnh bị khóa: Dậy mà sút đi, không AFK lúc Luân lưu được đâu!", player.id, 0xFF4444, "bold", 2);
      return false;
    }
  }

  if (afkList.has(player.id)) {
    if (!isSuperAdmin) {
      let enteredAt = afkEnteredAt.get(player.id) || 0;
      let elapsed = Date.now() - enteredAt;
      if (elapsed < AFK_RETURN_COOLDOWN_MS) {
        let remaining = Math.ceil((AFK_RETURN_COOLDOWN_MS - elapsed) / 1000);
        room.sendAnnouncement(`⏳ Bạn cần đợi ${remaining} giây nữa mới có thể thoát chế độ AFK.`, player.id, 0xFF4444);
        return false;
      }
    }

    afkList.delete(player.id);
    afkEnteredAt.delete(player.id);
    if (timeouts.toQuitAfk && timeouts.toQuitAfk[player.id]) {
      clearTimeout(timeouts.toQuitAfk[player.id]);
      delete timeouts.toQuitAfk[player.id];
    }
    room.sendAnnouncement(`${player.name} đã thoát chế độ AFK`, null, 0x22C55E);

    switch (getNonAfkPlayers().length) {
      case 8: loadStadium("5v5"); break;
      case 6: loadStadium("3v3"); break;
      case 2: loadStadium("1v1"); break;
    }
  } else {
    if (getRole(player) < ROLE.ADMIN) {
      if (afkList.size >= MAX_AFK_PLAYERS) {
        room.sendAnnouncement("Đã có quá nhiều người chơi AFK, bạn không thể AFK", player.id, 0xFF4444);
        return false;
      };
      if (!timeouts.toQuitAfk) timeouts.toQuitAfk = {};
      timeouts.toQuitAfk[player.id] = setTimeout(oversleepCallback.bind(null, player.id), AFK_TIMEOUT * 1000);
    };

    let isCap = (player.id === captains[1]) ? 1 : (player.id === captains[2]) ? 2 : 0;
    if (isCap !== 0) {
      updateCaptain(isCap);
      if (isPicking) room.sendChat(`⚠️ Đội trưởng ${TEAM_NAMES[isCap]} đã treo máy (AFK). Đang chuyển quyền cho người khác...`);
    }

    afkList.add(player.id);
    afkEnteredAt.set(player.id, Date.now());
    room.sendAnnouncement(`${player.name} đã chuyển sang chế độ AFK, dùng !afk lần nữa để thoát`, null, 0x22C55E);

    if (player.team != 0) {
      if (typeof punishQuitGame === "function" && !isSuperAdmin) punishQuitGame(player, "AFK giữa trận");
      room.setPlayerTeam(player.id, 0);
    };

    if (isPicking && scores === null) {
      if (typeof checkAutoPick === "function") { checkAutoPick() || showSpecTable(); }
    } else {
      if (typeof checkAutoPick === "function") checkAutoPick();
    }

    switch (getNonAfkPlayers().length) {
      case 7: loadStadium("3v3"); break;
      case 5: loadStadium("1v1"); break;
      case 1: loadStadium("training"); break;
    }
  };

  if (typeof updateTeamPlayers === "function") updateTeamPlayers();
  if (typeof reorderPlayers === "function") reorderPlayers();
  return false;
};

function showAfksFunc(value, player) {
  let names = Array.from(afkList)
    .filter(id => id !== 0)
    .map(id => room.getPlayer(id))
    .filter(Boolean)
    .map(p => p.name);
  if (names.length === 0) {
    room.sendAnnouncement("Hiện không có người chơi nào đang AFK.", player.id, GREEN);
  } else {
    room.sendAnnouncement(`Danh sách những người chơi đang AFK: ${names.join(", ")}`, player.id, GREEN);
  }
  return false;
}

function punishQuitGame(player, reasonLabel = "rời trận giữa chừng") {
  if (!player || getRole(player) >= ROLE.ADMIN) return;
  if (!stadium || (stadium.name !== "5v5" && stadium.name !== "penalty")) return;
  if (!isTakingPenalty && (isGameOver || getGameStatus() === false)) return;

  let banMessage = "Bạn đã mắc quá nhiều lỗi vi phạm";
  let playerConn = getConn(player.id);
  let playerAuth = getAuth(player.id);
  let warnKey = playerConn || playerAuth;
  if (!warnKey) return;

  let warnCount = addWarning(warnKey);
  room.sendAnnouncement(`${player.name} đã nhận ${warnCount}/${MAX_WARNINGS_PER_PLAYER} cảnh cáo do ${reasonLabel} (tự reset sau 24h)`, null, RED, "small-italic", 0);
  if (warnCount < MAX_WARNINGS_PER_PLAYER) return;

  clearWarnings(warnKey);
  room.sendAnnouncement(`${player.name} đã nhận hình phạt (ban ${VIOLATION_BAN_PERIOD} giờ) do mắc quá nhiều lỗi vi phạm`, null, RED, "small-bold", 0);
  if (room.getPlayer(player.id) === null) {
    addPersistentBan({
      id: player.id,
      name: player.name,
      auth: playerAuth,
      conn: playerConn,
      reason: banMessage,
      hours: VIOLATION_BAN_PERIOD,
    });
    return;
  };
  ban(player.id, banMessage, VIOLATION_BAN_PERIOD);
}

function unban(playerId) {
  room.clearBan(playerId);
  banList = banList.filter(details => details[0] != playerId);
  removePersistentBanById(playerId);
}

function ban(playerId, reason, timeout) {
  let p = room.getPlayer(playerId);
  let pAuth = getAuth(playerId);
  let pConn = (typeof identities !== "undefined" && identities[playerId]) ? identities[playerId][1] : null;
  let pName = p ? p.name : ("ID " + playerId);

  addPersistentBan({
    id: playerId,
    name: pName,
    auth: pAuth,
    conn: pConn,
    reason,
    hours: timeout,
  });

  let kickReason = reason || "";
  if (timeout != 0) {
    kickReason = kickReason.length ? kickReason + `. Cấm sẽ hết hạn sau ${timeout} giờ` : `Cấm sẽ hết hạn sau ${timeout} giờ`;
    setTimeout(() => unban(playerId), timeout * 60 * 60 * 1000);
  };
  skipQuitWarnIds.add(playerId);
  room.kickPlayer(playerId, kickReason, true);
}

var _pickLock = false;
async function pick(pickedPlayer, team) {
  if (_pickLock) return; // Chống spam click (Race condition)
  _pickLock = true;
  try {
    if (!pickedPlayer) {
      pickedPlayer = getBestSpectatorByStats();
      if (!pickedPlayer) return;
    };

    let teamCount = room.getPlayerList().filter(p => !afkList.has(p.id) && p.team == team).length;
    let currentMaxPlayers = MAX_PLAYERS;
    if (typeof stadium !== "undefined" && stadium.name) {
      if (stadium.name.includes("3v3")) currentMaxPlayers = 3;
      if (stadium.name.includes("1v1")) currentMaxPlayers = 2;
    }

    if (teamCount >= currentMaxPlayers) {
      room.sendAnnouncement(`${TEAM_NAMES[team]} đã đủ ${currentMaxPlayers} người`, captains[team], RED, "small", 0);
      requestPick();
      return;
    };

    clearTimeout(timeouts.toPick);
    await room.setPlayerTeam(pickedPlayer.id, team);
    room.sendAnnouncement(`${pickedPlayer.name} đã được chọn vào ${TEAM_NAMES[team]}`, null, GREEN, "small", 0);
    requestPick();
  } finally {
    _pickLock = false;
  }
}

function handleCommand(player, input) {
  let splitIndex = input.indexOf(" ");
  splitIndex = (splitIndex != -1) ? splitIndex : input.length;
  let [alias, value] = [input.slice(0, splitIndex).toLowerCase(), input.slice(splitIndex + 1).trim()];
  let command = commands[alias];
  if (!command || !canUseCommand(command, player)) {
    room.sendAnnouncement(`Không thể xác định lệnh !${alias}, dùng !help để xem các lệnh`, player.id, RED);
    return false;
  };

  return command[0](value, player);
}

function recordGoalStats(scoringTeam) {
  if (!stadium || stadium.name === "training" || isTakingPenalty) return { isOwnGoal: false, scorerKick: null, assistKick: null };

  const oppTeam = getOppositeTeamId(scoringTeam);
  const scores = room.getScores();
  const timeNow = scores ? scores.time : game.matchDuration;
  const timeLimit = (scores && scores.timeLimit) ? scores.timeLimit : TIME_LIMIT * 60;
  const goalX = getGoalLineX();

  const prevMy = game.scoreSnapshot[scoringTeam] || 0;
  const prevOpp = game.scoreSnapshot[oppTeam] || 0;
  const newMy = prevMy + 1;
  game.scoreSnapshot[scoringTeam] = newMy;

  let scorerKick = game.ballRecords[0] || null;
  let assistKick = game.ballRecords[1] || null;
  if (!scorerKick) return { isOwnGoal: false, scorerKick: null, assistKick: null };

  // Bóng chạm hậu vệ đổi hướng sau cú sút trúng đích sát gôn -> tính bàn cho người sút
  if (scorerKick.team !== scoringTeam) {
    if (
      assistKick &&
      assistKick.isAShot &&
      assistKick.team === scoringTeam &&
      (goalX - Math.abs(scorerKick.properties.x) < (stadium.playerRadius || 15) * 4) &&
      (scorerKick.time - assistKick.time < 3)
    ) {
      scorerKick = assistKick;
      assistKick = game.ballRecords[2] || null;
    } else {
      getGameStatsByAuth(scorerKick.team, scorerKick.auth).ownGoals++;
      for (let i = 1; i < game.ballRecords.length; i++) {
        const rec = game.ballRecords[i];
        if (rec.team !== scoringTeam) continue;
        if (timeNow - rec.time <= 4.5 && (rec.isAShot || Math.abs(rec.properties.x) > goalX * 0.2)) {
          getGameStatsByAuth(rec.team, rec.auth).attemptsLeadingToOG++;
        }
        break;
      }
      return { isOwnGoal: true, scorerKick, assistKick: null };
    }
  }

  const scorerStats = getGameStatsByAuth(scoringTeam, scorerKick.auth);
  scorerStats.goals++;
  scorerKick.shotHandled = true;

  const xOppGoal = (scoringTeam === 1) ? goalX : -goalX;
  let validAssistKick = null;
  if (
    assistKick &&
    assistKick.team === scoringTeam &&
    assistKick.auth !== scorerKick.auth &&
    (timeNow - assistKick.time) <= RATING_CONFIG.ASSIST_WINDOW_SEC
  ) {
    getGameStatsByAuth(assistKick.team, assistKick.auth).assists++;
    validAssistKick = assistKick;
  }

  for (let i = 1; i < game.ballRecords.length; i++) {
    const rec = game.ballRecords[i];
    if (rec.team !== oppTeam) continue;
    if ((timeNow - rec.time) > RATING_CONFIG.ERROR_TO_GOAL_SEC) break;
    if (rec.isSaveAttempt || rec.isClearance) break;
    const inOppHalf = (xOppGoal * rec.properties.x) > 0;
    if (inOppHalf && Math.abs(rec.properties.x) >= goalX * 0.45) {
      getGameStatsByAuth(rec.team, rec.auth).errorsLeadingToGoal++;
    }
    break;
  }

  return { isOwnGoal: false, scorerKick, assistKick: validAssistKick };
}

function recordPenaltyOutcome(shooterPlayer, gkPlayer, scored) {
  if (shooterPlayer) {
    const sStats = getGameStats(shooterPlayer);
    if (scored) sStats.penaltiesScored++;
    else sStats.penaltiesMissed++;
  }
  if (!scored && gkPlayer) {
    getGameStats(gkPlayer).penaltySaves++;
  }
}

function updateGoalStats(team) {
  let result = recordGoalStats(team);
  let shot = result.scorerKick;
  let assist = result.assistKick;
  if (!shot) return;

  if (result.isOwnGoal) {
    room.sendChat(`Một bàn phản lưới nhà do sai lầm của ${getTag(shot.player.name)}`);
    return;
  }

  let ballPosition = room.getBallPosition();
  let shooterStats = getGameStatsByAuth(team, shot.auth, shot.player.name);
  let comment = SCORER_COMMENTARIES[shooterStats.goals] || `Thật điên rồ, bàn thắng thứ ${shooterStats.goals} trong trận đấu này của`;
  comment = comment.concat(" ", getTag(shot.player.name));
  celebrationEffect(shot.player, shooterStats.goals);
  if (assist !== null) {
    let assisterStats = getGameStatsByAuth(assist.team, assist.auth, assist.player.name);
    if (assisterStats.assists != 1) {
      comment = comment.concat(", ", `${getTag(assist.player.name)} đã có cho mình kiến tạo thứ ${assisterStats.assists} trong trận đấu`);
    } else {
      comment = comment.concat(", ", `đường kiến tạo từ ${getTag(assist.player.name)}`);
    };
  };
  room.sendChat(comment);

  let speed = convertToMeters(getDistance(shot.properties.xspeed, shot.properties.yspeed) * 60);
  let distance = convertToMeters(getDistance(shot.properties.x - ballPosition.x, shot.properties.y - ballPosition.y));
  room.sendAnnouncement(`Khoảng cách: ${distance || "dưới 1"}m | Lực sút: ${speed} (m/s)`, null, 0x00FF00, "small", 0);
}

function evaluateMatch(matchTime) {
  let scoreArray = prevScore.split("-");
  let redGoals = parseInt(scoreArray[0]);
  let blueGoals = parseInt(scoreArray[1]);
  let motmData = getMotm();
  let motmAuth = motmData[0];
  let motmStats = motmData[1];
  let motmName = motmStats.name;

  let bountyClaimed = false;
  let bountyVictimNames = [];
  if (prevWinner !== 0) {
    let losingTeam = prevWinner === 1 ? 2 : 1;
    for (const auth in game.teams[losingTeam].players) {
      let st = getStats(auth);
      if ((st.winstreak || 0) >= STAR_CONFIG.BOUNTY_MIN_STREAK) {
        bountyClaimed = true;
        bountyVictimNames.push(st.name || game.teams[losingTeam].players[auth].name);
      }
    }
  }

  let teamClans = { 1: null, 2: null };
  let clanCountsObj = { 1: 0, 2: 0 };
  for (let i = 1; i <= 2; i++) {
    let clanCounts = {};
    for (let a of Object.keys(game.teams[i].players)) {
      let st = getStats(a);
      if (st.clan) clanCounts[st.clan] = (clanCounts[st.clan] || 0) + 1;
    }
    for (let ct in clanCounts) {
      if (clanCounts[ct] >= 3) {
        teamClans[i] = ct;
        clanCountsObj[i] = clanCounts[ct];
      }
    }
  }

  let isClanWar = false;
  if (teamClans[1] && teamClans[2] && teamClans[1] !== teamClans[2]) {
    let c1 = clans[teamClans[1]];
    let c2 = clans[teamClans[2]];
    isClanWar = !!(c1 && c2 && c1.members.length >= 5 && c2.members.length >= 5);
  } else if (teamClans[1] && clanCountsObj[1] >= 5 && !teamClans[2]) {
    let c1 = clans[teamClans[1]];
    isClanWar = !!(c1 && c1.members.length >= 5);
  } else if (teamClans[2] && clanCountsObj[2] >= 5 && !teamClans[1]) {
    let c2 = clans[teamClans[2]];
    isClanWar = !!(c2 && c2.members.length >= 5);
  }

  let players = {};
  let gkAuths = { 1: null, 2: null };

  for (let teamId = 1; teamId <= 2; teamId++) {
    let opponentScore = (teamId === 1) ? blueGoals : redGoals;
    let teamEntries = Object.entries(game.teams[teamId].players);
    let gkAuth = null;
    let cbAuth = null;
    if (teamEntries.length > 0) {
      let sortedDef = [...teamEntries].sort((a, b) =>
        (teamId === 1) ? (a[1].meanPosition - b[1].meanPosition) : (b[1].meanPosition - a[1].meanPosition)
      );
      gkAuth = sortedDef.length > 0 ? sortedDef[0][0] : null;
      cbAuth = sortedDef.length > 1 ? sortedDef[1][0] : null;
    }
    gkAuths[teamId] = gkAuth;

    let ratingsByAuth = {};
    for (const [auth, report] of teamEntries) {
      ratingsByAuth[auth] = computeMatchRating(report, opponentScore, { isWinner: teamId == prevWinner, matchDuration: matchTime });
    }

    for (const [auth, report] of teamEntries) {
      let item = getStats(auth);
      let prevPoints = item.points || 0;
      let prevStreak = item.winstreak || 0;
      let matchRating = ratingsByAuth[auth].rating;
      let bonusLabel = ratingsByAuth[auth].bonusLabel;
      let timePlayed = matchTime - (matchSubInTimes[auth] || 0);
      let isLateSub = (timePlayed < 60 && matchTime >= 120);
      let hasDirectImpact = (report.goals > 0 || report.assists > 0 || report.stoppedShots > 0);
      let isEligible = (stadium.name !== "5v5" && stadium.name !== "penalty") || !isLateSub || hasDirectImpact || (report.touches >= 3);

      let pointsEarned = 0;
      let nextWinstreak = prevStreak;
      let performanceMsg = "";
      let msgColor = 0xFFFF00;
      let icons = "";

      if (teamId == prevWinner) {
        if (!isEligible) {
          pointsEarned = 0;
          performanceMsg = "Vào muộn (0★)";
          msgColor = 0xAAAAAA;
        } else {
          nextWinstreak = prevStreak + 1;
          let baseWin = matchRating >= STAR_CONFIG.WIN_EXCELLENT_RATING ? 2 : 1;
          if (surrenderedTeam !== 0) {
            performanceMsg = `Thắng đầu hàng (+${baseWin}★)`;
            msgColor = baseWin === 2 ? 0x00FF00 : 0x5DB899;
          } else if (baseWin === 2) {
            performanceMsg = "Xuất sắc (+2★)";
            msgColor = 0x00FF00;
          } else {
            performanceMsg = "Thắng (+1★)";
            msgColor = 0x5DB899;
          }

          let rawEarned = baseWin;
          let isMyClanWar = !!(isClanWar && item.clan === teamClans[teamId]);
          if (isMyClanWar) {
            rawEarned += 1;
            icons += " ⚔️";
            performanceMsg += " ⚔️ +1★";
          }
          if (auth === motmAuth) {
            rawEarned += 1;
            icons += " 🏅";
            performanceMsg += " 🏅 +1★";
          }
          if (nextWinstreak >= STAR_CONFIG.STREAK_MILESTONE && nextWinstreak % STAR_CONFIG.STREAK_MILESTONE === 0) {
            rawEarned += 1;
            icons += " 🔥";
            performanceMsg += ` 🔥 x${nextWinstreak}`;
          }
          if (bountyClaimed) {
            rawEarned += 1;
            icons += " 🎯";
            performanceMsg += " 🎯 +1★";
          }

          let cap = isMyClanWar ? STAR_CONFIG.MAX_CLAN_WAR_STARS : STAR_CONFIG.MAX_WIN_STARS;
          pointsEarned = Math.min(rawEarned, cap);
          if (rawEarned > cap) performanceMsg += ` (max +${cap}★)`;
        }
      } else {
        if (!isLateSub && prevWinner !== 0) nextWinstreak = 0;
        let penalty = 0;
        if (surrenderedTeam !== 0) {
          if (surrenderByCaptain === teamId && auth === getAuth(captains[teamId])) {
            penalty = 3;
            performanceMsg = "C tự đầu hàng (-3★)";
            msgColor = 0xFF0000;
          } else if (surrenderByCaptain === teamId) {
            penalty = 1;
            performanceMsg = "C đầu hàng (-1★)";
            msgColor = 0xF1CC81;
          } else {
            penalty = 2;
            performanceMsg = "Vote đầu hàng (-2★)";
            msgColor = 0xFF4444;
          }
        } else if (isLateSub) {
          penalty = 0;
          performanceMsg = "Vào muộn (0★)";
          msgColor = 0xAAAAAA;
        } else if (auth === motmAuth) {
          penalty = 0;
          performanceMsg = "MOTM đội thua (0★) 🏅";
          msgColor = 0x00FFFF;
        } else if (matchRating >= STAR_CONFIG.LOSS_OK_RATING) {
          penalty = 1;
          performanceMsg = "Thua (-1★)";
          msgColor = 0xF1CC81;
        } else {
          penalty = 2;
          performanceMsg = "Thua (-2★)";
          msgColor = 0xFF4444;
        }
        pointsEarned = -Math.min(penalty, prevPoints);
        if (auth === motmAuth && surrenderedTeam !== 0) {
          icons += " 🏅";
          performanceMsg += " 🏅";
        }
      }

      players[auth] = {
        teamId,
        report,
        matchRating,
        bonusLabel,
        isLateSub,
        isEligible,
        pointsEarned,
        finalPoints: prevPoints + pointsEarned,
        performanceMsg,
        msgColor,
        icons,
        nextWinstreak,
      };
    }
  }

  return {
    redGoals,
    blueGoals,
    motmAuth,
    motmName,
    motmStats,
    bountyClaimed,
    bountyVictimNames,
    teamClans,
    isClanWar,
    gkAuths,
    players,
  };
}

function saveStats(matchEval, matchTimeArg = null) {
  let evalData = matchEval || evaluateMatch(room.getScores() ? room.getScores().time : 0);
  let { redGoals, blueGoals, motmAuth, bountyClaimed, bountyVictimNames, teamClans, isClanWar, gkAuths, players } = evalData;
  let dailyDb = JSON.parse(localStorage.getItem("daily_stats")) || {};
  let monthlyDb = getMonthlyStatsDb();

  for (let teamId = 1; teamId < 3; teamId++) {
    let opponentScore = (teamId === 1) ? blueGoals : redGoals;

    for (const [auth, report] of Object.entries(game.teams[teamId].players)) {
      let ev = players[auth];
      let item = getStats(auth);
      item.name = report.name;
      item.goals += report.goals;
      item.assists += report.assists;
      item.ownGoals += report.ownGoals;
      item.games++;
      if (teamId == prevWinner && ev.isEligible) item.wins++;
      item.winstreak = ev.nextWinstreak;
      item.points = ev.finalPoints;
      item.ratingSum = +((item.ratingSum || 0) + ev.matchRating).toFixed(2);
      item.ratingGames = (item.ratingGames || 0) + 1;
      if (auth === motmAuth) item.motms++;

      let playerInRoom = room.getPlayerList().find(p => p.id !== 0 && getAuth(p.id) === auth);
      if (playerInRoom) {
        room.sendAnnouncement(`📊 Phong độ: ${ev.matchRating.toFixed(1)}/10${ev.bonusLabel} | ${ev.performanceMsg} | Tổng: ${item.points}★`, playerInRoom.id, ev.msgColor, "bold", 1);
      }

      delete item.auth;
      localStorage.setItem(auth, JSON.stringify(item));

      if (!dailyDb[auth]) dailyDb[auth] = { name: report.name, goals: 0, assists: 0, motms: 0, points: 0, cleansheets: 0, games: 0 };
      dailyDb[auth].name = report.name;
      dailyDb[auth].goals += report.goals;
      dailyDb[auth].assists += report.assists;
      dailyDb[auth].games++;
      dailyDb[auth].points += ev.pointsEarned;
      if (auth === motmAuth) dailyDb[auth].motms++;

      if (!monthlyDb[auth]) monthlyDb[auth] = { name: report.name, goals: 0, assists: 0, ownGoals: 0, motms: 0, points: 0, cleansheets: 0, games: 0, wins: 0 };
      monthlyDb[auth].name = report.name;
      monthlyDb[auth].goals += report.goals;
      monthlyDb[auth].assists += report.assists;
      monthlyDb[auth].ownGoals = (monthlyDb[auth].ownGoals || 0) + report.ownGoals;
      monthlyDb[auth].games++;
      if (teamId == prevWinner && ev.isEligible) monthlyDb[auth].wins = (monthlyDb[auth].wins || 0) + 1;
      monthlyDb[auth].points += ev.pointsEarned;
      if (auth === motmAuth) monthlyDb[auth].motms++;
    }

    let gkAuth = gkAuths[teamId];
    if (gkAuth !== null && opponentScore === 0) {
      let stats = getStats(gkAuth);
      stats.cleansheets++;
      delete stats.auth;
      localStorage.setItem(gkAuth, JSON.stringify(stats));
      if (dailyDb[gkAuth]) dailyDb[gkAuth].cleansheets = (dailyDb[gkAuth].cleansheets || 0) + 1;
      if (monthlyDb[gkAuth]) monthlyDb[gkAuth].cleansheets = (monthlyDb[gkAuth].cleansheets || 0) + 1;
    }
  }

  if (bountyClaimed) {
    room.sendAnnouncement(`🎯 Phá chuỗi ${bountyVictimNames.join(", ")}! Đội ${TEAM_NAMES[prevWinner]} +1★.`, null, 0xFFD700, "bold", 2);
  }

  let newBounties = [];
  for (const auth in game.teams[prevWinner].players) {
    let st = getStats(auth);
    if (st.winstreak === STAR_CONFIG.BOUNTY_MIN_STREAK) {
      newBounties.push(st.name || game.teams[prevWinner].players[auth].name);
    }
  }
  if (newBounties.length > 0) {
    room.sendAnnouncement(`🔥 ${newBounties.join(", ")} đạt chuỗi ${STAR_CONFIG.BOUNTY_MIN_STREAK} thắng — đội hạ họ nhận +1★.`, null, 0xFF4444, "bold", 2);
  }

  const updateClanExp = (clanTag, earnedExp) => {
    let c = clans[clanTag];
    if (!c) return;

    c.exp = c.exp || 0;
    c.level = Math.max(c.level || 1, getClanLevelByExp(c.exp));
    c.exp += earnedExp;
    c.lastActive = Date.now();

    let newLevel = getClanLevelByExp(c.exp);
    if (newLevel > c.level) {
      c.level = newLevel;
      let unlockText = (newLevel <= CLAN_LEVELS.length) ? CLAN_LEVELS[newLevel - 1].unlock : "Cấp Huyền Thoại vô hạn";
      room.sendAnnouncement(`🎉 Clan ${formatClanTagDisplay(clanTag, c)} lên Level ${newLevel}! Mở khóa: ${unlockText}`, null, 0xFFD700, "bold", 2);
    }
  };

  for (let teamId = 1; teamId <= 2; teamId++) {
    let isWin = (teamId == prevWinner);
    let clanMembersCount = {};

    for (const auth in game.teams[teamId].players) {
      let st = getStats(auth);
      if (st && st.clan && clans[st.clan]) {
        clanMembersCount[st.clan] = (clanMembersCount[st.clan] || 0) + 1;
      }
    }

    for (const auth in game.teams[teamId].players) {
      let st = getStats(auth);
      if (!st || !st.clan || !clans[st.clan]) continue;
      let clanTag = st.clan;
      let count = clanMembersCount[clanTag] || 1;
      let memberExp = (isWin ? 10 : 5) + (count >= 2 ? 5 : 0) + (teamClans[teamId] === clanTag ? (isWin ? 15 : 5) : 0);
      let c = clans[clanTag];
      c.contrib = c.contrib || {};
      if (!c.contrib[auth]) c.contrib[auth] = { exp: 0, games: 0, wins: 0, goals: 0 };
      let cb = c.contrib[auth];
      cb.exp = (cb.exp || 0) + memberExp;
      cb.games = (cb.games || 0) + 1;
      if (isWin && players[auth] && players[auth].isEligible) cb.wins = (cb.wins || 0) + 1;
      cb.goals = (cb.goals || 0) + ((game.teams[teamId].players[auth] && game.teams[teamId].players[auth].goals) || 0);
    }

    for (let clanTag in clanMembersCount) {
      let count = clanMembersCount[clanTag];
      let baseExp = count * (isWin ? 10 : 5);
      updateClanExp(clanTag, baseExp);

      if (count >= 2) {
        let partyBonus = count * 5;
        updateClanExp(clanTag, partyBonus);
      }
    }
  }

  if (teamClans[1]) {
    let bonusExp = 15;
    if (prevWinner === 1) bonusExp += 20;
    if (isClanWar) bonusExp += 30;
    updateClanExp(teamClans[1], bonusExp);
  }
  if (teamClans[2]) {
    let bonusExp = 15;
    if (prevWinner === 2) bonusExp += 20;
    if (isClanWar) bonusExp += 30;
    updateClanExp(teamClans[2], bonusExp);
  }

  let clan1 = teamClans[1];
  let clan2 = teamClans[2];

  if (clan1 && clans[clan1]) {
    clans[clan1].stats = clans[clan1].stats || { games: 0, wins: 0, goals: 0 };
    clans[clan1].stats.games++;
    clans[clan1].stats.goals += redGoals;
    if (prevWinner === 1) clans[clan1].stats.wins++;
  }
  if (clan2 && clans[clan2]) {
    clans[clan2].stats = clans[clan2].stats || { games: 0, wins: 0, goals: 0 };
    clans[clan2].stats.games++;
    clans[clan2].stats.goals += blueGoals;
    if (prevWinner === 2) clans[clan2].stats.wins++;
  }

  // 🎯 TÍNH ELO: Hỗ trợ Đội Mix với mốc 1200 Elo
  if (isClanWar) {
    // 1. Xác định Elo hiện tại (Đội Mix mặc định lấy 1200)
    let elo1 = (clan1 && clans[clan1]) ? (clans[clan1].elo || CLAN_DEFAULT_ELO) : CLAN_DEFAULT_ELO;
    let elo2 = (clan2 && clans[clan2]) ? (clans[clan2].elo || CLAN_DEFAULT_ELO) : CLAN_DEFAULT_ELO;

    // 2. Kẻ thù truyền kiếp (Chỉ xét khi cả 2 bên đều là Clan hợp lệ)
    let isRivalry = false;
    if (clan1 && clan2 && clans[clan1] && clans[clan2]) {
      isRivalry = (clans[clan1].rivals && clans[clan1].rivals.includes(clan2));
    }
    let K = isRivalry ? 64 : 32;

    // 3. Công thức tính xác suất Elo
    let ea = 1 / (1 + Math.pow(10, (elo2 - elo1) / 400));
    let eb = 1 / (1 + Math.pow(10, (elo1 - elo2) / 400));

    let sa = prevWinner === 1 ? 1 : 0;
    let sb = prevWinner === 2 ? 1 : 0;

    let newElo1 = Math.round(elo1 + K * (sa - ea));
    let newElo2 = Math.round(elo2 + K * (sb - eb));

    let diff1 = newElo1 - elo1;
    let diff2 = newElo2 - elo2;

    room.sendAnnouncement(`⚔️ KẾT QUẢ CLAN WAR (TÍNH ELO) ⚔️`, null, 0xFFD700, "bold", 2);

    // 4. In thông báo hiển thị (Thay 'null' bằng chữ 'Đội MIX' cho đẹp)
    let name1 = clan1 ? clan1 : "Đội MIX";
    let name2 = clan2 ? clan2 : "Đội MIX";

    let msgTeam1 = `[${name1}] ${newElo1} Elo (${diff1 > 0 ? '+' + diff1 : diff1})`;
    let msgTeam2 = `[${name2}] ${newElo2} Elo (${diff2 > 0 ? '+' + diff2 : diff2})`;
    room.sendAnnouncement(`${msgTeam1}  🆚  ${msgTeam2}`, null, 0xFFFFFF, "bold", 1);

    // 5. Cập nhật lại Elo, H2H & chuỗi thắng Clan War
    if (clan1 && clans[clan1]) clans[clan1].elo = newElo1;
    if (clan2 && clans[clan2]) clans[clan2].elo = newElo2;

    if (clan1 && clan2 && clan1 !== clan2 && clans[clan1] && clans[clan2]) {
      clans[clan1].h2h = clans[clan1].h2h || {};
      clans[clan2].h2h = clans[clan2].h2h || {};
      if (!clans[clan1].h2h[clan2]) clans[clan1].h2h[clan2] = { wins: 0, losses: 0, goalsFor: 0, goalsAgainst: 0 };
      if (!clans[clan2].h2h[clan1]) clans[clan2].h2h[clan1] = { wins: 0, losses: 0, goalsFor: 0, goalsAgainst: 0 };
      clans[clan1].h2h[clan2].goalsFor += redGoals;
      clans[clan1].h2h[clan2].goalsAgainst += blueGoals;
      clans[clan2].h2h[clan1].goalsFor += blueGoals;
      clans[clan2].h2h[clan1].goalsAgainst += redGoals;
      if (prevWinner === 1) {
        clans[clan1].h2h[clan2].wins++;
        clans[clan2].h2h[clan1].losses++;
      } else {
        clans[clan2].h2h[clan1].wins++;
        clans[clan1].h2h[clan2].losses++;
      }
      room.sendAnnouncement(
        `📊 Đối đầu [${clan1}] ${clans[clan1].h2h[clan2].wins} - ${clans[clan1].h2h[clan2].losses} [${clan2}]`,
        null, 0x00FFFF, "small-bold", 0
      );
    }

    let winClan = (prevWinner === 1) ? clan1 : clan2;
    let loseClan = (prevWinner === 1) ? clan2 : clan1;
    if (winClan && clans[winClan]) {
      clans[winClan].warStreak = (clans[winClan].warStreak || 0) + 1;
      clans[winClan].bestWarStreak = Math.max(clans[winClan].bestWarStreak || 0, clans[winClan].warStreak);
      if (clans[winClan].warStreak >= 2) {
        room.sendAnnouncement(`🔥 [${winClan}] nối dài chuỗi ${clans[winClan].warStreak} trận thắng Clan War!`, null, 0xFFA500, "bold", 1);
      }
    }
    if (loseClan && clans[loseClan]) {
      clans[loseClan].warStreak = 0;
    }
  }

  saveClans();
  localStorage.setItem("daily_stats", JSON.stringify(dailyDb));
  localStorage.setItem("monthly_stats", JSON.stringify(monthlyDb));
  if (!localStorage.getItem("current_month_key")) {
    localStorage.setItem("current_month_key", getCurrentVNMonthKey());
  }
  invalidatePlayerStatsCache();
  if (typeof syncMatchToWeb === "function") {
    let resolvedTime = matchTimeArg !== null ? matchTimeArg : ((typeof game !== "undefined" && game && game.matchDuration) || (room.getScores() ? room.getScores().time : 0));
    syncMatchToWeb(evalData, resolvedTime);
  }
}

let isRecordingActive = false;
function stopRecordingIfActive() {
  if (!isRecordingActive) return null;
  isRecordingActive = false;
  try {
    return room.stopRecording();
  } catch (e) {
    console.log("Lỗi xả RAM ghi hình: ", e);
    return null;
  }
}

function reportStats(matchEval) {
  let recordData = stopRecordingIfActive();

  let scoreline = ` RED ${prevScore} BLUE`;
  let time;
  if (game.penalty.results[0].length != 0) {
    scoreline += ` (Luân lưu: ${game.penalty.results.map(results => results.filter(Boolean).length).join("-")})`;
    time = 60 * TIME_LIMIT + MAX_ADDED_TIME;
  } else {
    time = room.getScores().time;
  };
  let minutes = Math.floor(time / 60);
  let elapsedTime = `${minutes}:${Math.round(time - minutes * 60).toString().padStart(2, "0")}`;
  room.sendAnnouncement(scoreline, null, YELLOW, "bold", 0);

  let stats = game.getStats();
  let evalData = matchEval || evaluateMatch(time);
  let motm = evalData.motmName;

  let inGameContributions = [[], []];
  let discordContributions = [[], []];

  let playerStats = [["Người chơi                       ", "Đội ", "Bàn", "Kiến tạo", "Phản lưới", "Đường chuyền", "Sút trúng đích", "Chặn cú sút", "Nỗ lực tạo ra bàn thắng phản lưới", "Sai lầm dẫn đến bàn thua", "Penalty thành công", "Penalty không thành công", "Chạm bóng"]];
  playerStats.push(["-".repeat(playerStats[0].reduce((length, name) => length + name.length + 3, 0) - 3)]);

  for (let i = 0; i < 2; i++) {
    let teamId = i + 1;
    for (const [auth, player] of Object.entries(game.teams[teamId].players)) {
      playerStats.push([
        player.name.padEnd(33 + player.name.length - getDisplayLength(player.name), " "),
        TEAM_NAMES[teamId].padEnd(4, " "),
        player.goals.toString().padEnd(playerStats[0][2].length, " "),
        player.assists.toString().padEnd(playerStats[0][3].length, " "),
        player.ownGoals.toString().padEnd(playerStats[0][4].length, " "),
        player.passes.toString().padEnd(playerStats[0][5].length, " "),
        player.shotsOnTarget.toString().padEnd(playerStats[0][6].length, " "),
        player.stoppedShots.toString().padEnd(playerStats[0][7].length, " "),
        player.attemptsLeadingToOG.toString().padEnd(playerStats[0][8].length, " "),
        player.errorsLeadingToGoal.toString().padEnd(playerStats[0][9].length, " "),
        player.penaltiesScored.toString().padEnd(playerStats[0][10].length, " "),
        player.penaltiesMissed.toString().padEnd(playerStats[0][11].length, " "),
        player.touches.toString().padEnd(playerStats[0][12].length, " ")
      ]);

      let ev = evalData.players[auth];
      let signStr = ev.pointsEarned > 0
        ? `+${ev.pointsEarned}★${ev.icons}`
        : ev.pointsEarned < 0
          ? `${ev.pointsEarned}★`
          : ev.isEligible ? `Miễn trừ${ev.icons}` : "Vào muộn";

      let statsStr = "";
      if (player.goals == 1) statsStr += "⚽"; else if (player.goals > 1) statsStr += `${player.goals}⚽`;
      if (player.assists == 1) statsStr += "👟"; else if (player.assists > 1) statsStr += `${player.assists}👟`;
      if (player.ownGoals == 1) statsStr += "🥅"; else if (player.ownGoals > 1) statsStr += `${player.ownGoals}🥅`;

      if (statsStr !== "") inGameContributions[i].push(`${player.name} (${statsStr})`);

      let discordPlayerStr = player.name;
      if (statsStr !== "") discordPlayerStr += ` (${statsStr})`;

      discordPlayerStr += ` [Rating: ${ev.matchRating.toFixed(1)}/10${ev.bonusLabel} | ${signStr} | Tổng: ${ev.finalPoints}★]`;
      discordContributions[i].push(discordPlayerStr);
    };
  };
  playerStats.push([""], [`Man of the Match: ${motm}`]);

  let statsMsg = `Kiểm soát: 🔴 ${stats.possession.map(p => p + "%").join(" - ")} 🔵 | xG: ${stats.xg.map(v => v.toFixed(2)).join(" - ")} | Sút: ${stats.shotsOnTarget.join(" - ")} | Chuyền: ${stats.passes.join(" - ")}`;

  if (inGameContributions[0].length != 0) {
    statsMsg += `\n🔴 ${inGameContributions[0].join(" • ")}`;
  };
  if (inGameContributions[1].length != 0) {
    statsMsg += `\n🔵 ${inGameContributions[1].join(" • ")}`;
  };
  let motmLine = formatMotmSummary(evalData.motmStats) || motm;
  statsMsg += `\n🏅 MOTM: ${motmLine}`;
  statsMsg += `\n🔥 Chuỗi thắng: ${winningStreak}`;

  room.sendAnnouncement(statsMsg, null, 0xFFFFFF, "small-bold", 0);

  let capRed = room.getPlayer(captains[1]) ? room.getPlayer(captains[1]).name : "Ẩn danh";
  let capBlue = room.getPlayer(captains[2]) ? room.getPlayer(captains[2]).name : "Ẩn danh";

  let discordMsg = `**RED (captain: ${capRed})**\n\`\`\`ansi\n\x1b[1;31m${discordContributions[0].join("\n")}\`\`\`\n**BLUE (captain: ${capBlue})**\n\`\`\`ansi\n\x1b[1;34m${discordContributions[1].join("\n")}\`\`\``;

  let discordFields = [
    { name: "Chỉ số", value: "**Kiểm soát**\n**xG**\n**Sút trúng**\n**Chuyền**", inline: true },
    { name: "🔴 **RED**", value: `${stats.possession[0]}%\n${stats.xg[0].toFixed(2)}\n${stats.shotsOnTarget[0]}\n${stats.passes[0]}`, inline: true },
    { name: "🔵 **BLUE**", value: `${stats.possession[1]}%\n${stats.xg[1].toFixed(2)}\n${stats.shotsOnTarget[1]}\n${stats.passes[1]}`, inline: true },
    { name: "📺 Replay", value: `MOTM: ${motmLine} | ${elapsedTime} | Chuỗi: ${winningStreak}\nKéo file \`.hbr2\` vào [Haxball Replay Analyzer](https://haxball-replay-analyzer.github.io/)`, inline: false }
  ];

  if (typeof sendWebhook === "function" && recordData) {
    sendWebhook(`🌟 ${scoreline}`, discordMsg, discordFields, [[new Date().toString().slice(0, 21).replace(":", "h") + ".hbr2", recordData], ["players_report.txt", playerStats.map(arr => arr.join(" | ")).join("\n")]]);
  }

  if (DISCORD_WEBHOOK && recordData) {
    room.sendAnnouncement("📺 Replay đã lưu trên Discord (gõ !discord để xem).", null, 0x00FFFF, "small", 0);
  }
}
// =========================================================================
// 📅 HỆ THỐNG THỐNG KÊ THÁNG (TÁCH BIỆT VỚI TOÀN THỜI GIAN — GIỮ NGUYÊN SAO & ELO CLAN)
// =========================================================================
function getCurrentVNMonthKey() {
  let vnTime = new Date(Date.now() + (7 * 60 * 60 * 1000));
  let y = vnTime.getUTCFullYear();
  let m = String(vnTime.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function formatMonthLabel(monthKey) {
  if (!monthKey || typeof monthKey !== "string" || !monthKey.includes("-")) return monthKey || "";
  let [y, m] = monthKey.split("-");
  return `${m}/${y}`;
}

function syncAllTimeToDec2026IfNeeded() {
  if (getCurrentVNMonthKey() !== "2026-12") return;
  if (localStorage.getItem("monthly_seeded_2026_12") === "1") return;
  const seeded = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || key.length !== 43) continue;
    try {
      const data = JSON.parse(localStorage.getItem(key));
      if (!data || typeof data !== "object" || !data.name) continue;
      const games = data.games || 0;
      const points = data.points || 0;
      if (games === 0 && points === 0 && !(data.goals || 0) && !(data.assists || 0)) continue;
      seeded[key] = {
        name: data.name,
        goals: data.goals || 0,
        assists: data.assists || 0,
        ownGoals: data.ownGoals || 0,
        motms: data.motms || 0,
        points,
        cleansheets: data.cleansheets || 0,
        games,
        wins: data.wins || 0,
      };
    } catch (e) { }
  }
  localStorage.setItem("monthly_stats", JSON.stringify(seeded));
  localStorage.setItem("current_month_key", "2026-12");
  localStorage.setItem("monthly_seeded_2026_12", "1");
  console.log(`Đã đồng bộ ${Object.keys(seeded).length} hồ sơ All-Time sang BXH tháng 12/2026.`);
}

function getMonthlyStatsDb() {
  try {
    let raw = localStorage.getItem("monthly_stats");
    if (!raw) return {};
    let parsed = JSON.parse(raw);
    return (parsed && typeof parsed === "object") ? parsed : {};
  } catch (e) {
    return {};
  }
}

function buildMonthlyReportText(monthlyDb, monthKey, updateLastRanks = false) {
  let monthLabel = formatMonthLabel(monthKey);
  let allMonthly = Object.keys(monthlyDb).map(auth => ({ auth, ...monthlyDb[auth] }));
  if (allMonthly.length === 0) return null;

  let lastRanks = {};
  if (updateLastRanks) {
    try {
      let rawRanks = localStorage.getItem("last_monthly_ranks");
      if (rawRanks) lastRanks = JSON.parse(rawRanks) || {};
    } catch (e) { }
  }
  let currentRanks = {};
  const getRankChangeStr = (auth, currentRank, category) => {
    if (!updateLastRanks) return `#${String(currentRank).padStart(3, " ")}`;
    if (!lastRanks[auth] || lastRanks[auth][category] === undefined) return "🆕 Mới   ";
    let diff = lastRanks[auth][category] - currentRank;
    if (diff > 0) return `⬆️ (+${diff})`.padEnd(8, " ");
    if (diff < 0) return `⬇️ (${diff})`.padEnd(8, " ");
    return "➖      ";
  };

  let sortByPoints = [...allMonthly].sort((a, b) => (b.points || 0) - (a.points || 0)).slice(0, 100);
  let sortByGoals = [...allMonthly].sort((a, b) => (b.goals || 0) - (a.goals || 0)).slice(0, 100);
  let sortByAssists = [...allMonthly].sort((a, b) => (b.assists || 0) - (a.assists || 0)).slice(0, 100);
  let sortByMotm = [...allMonthly].sort((a, b) => (b.motms || 0) - (a.motms || 0)).slice(0, 100);
  let sortByGK = [...allMonthly].sort((a, b) => (b.cleansheets || 0) - (a.cleansheets || 0)).slice(0, 100);
  let sortByOG = [...allMonthly].sort((a, b) => (b.ownGoals || 0) - (a.ownGoals || 0)).slice(0, 100);

  if (updateLastRanks) {
    sortByPoints.forEach((p, i) => { (currentRanks[p.auth] ||= {}).points = i + 1; });
    sortByGoals.forEach((p, i) => { (currentRanks[p.auth] ||= {}).goals = i + 1; });
    sortByAssists.forEach((p, i) => { (currentRanks[p.auth] ||= {}).assists = i + 1; });
    sortByMotm.forEach((p, i) => { (currentRanks[p.auth] ||= {}).motm = i + 1; });
    sortByGK.forEach((p, i) => { (currentRanks[p.auth] ||= {}).gk = i + 1; });
    sortByOG.forEach((p, i) => { (currentRanks[p.auth] ||= {}).og = i + 1; });
    localStorage.setItem("last_monthly_ranks", JSON.stringify(currentRanks));
  }

  let eligiblePlayers = allMonthly.filter(p => (p.games || 0) >= STAR_CONFIG.MONTHLY_MIN_GAMES_FOR_MVP);
  if (eligiblePlayers.length === 0) eligiblePlayers = allMonthly;
  const getFairRank = (list, key, value) => list.findIndex(x => (x[key] || 0) === (value || 0)) + 1;
  let rGoals = [...eligiblePlayers].sort((a, b) => (b.goals || 0) - (a.goals || 0));
  let rAssists = [...eligiblePlayers].sort((a, b) => (b.assists || 0) - (a.assists || 0));
  let rMotms = [...eligiblePlayers].sort((a, b) => (b.motms || 0) - (a.motms || 0));
  let rPoints = [...eligiblePlayers].sort((a, b) => (b.points || 0) - (a.points || 0));
  let rClean = [...eligiblePlayers].sort((a, b) => (b.cleansheets || 0) - (a.cleansheets || 0));
  eligiblePlayers.forEach(p => {
    p.avgRank = (
      getFairRank(rGoals, "goals", p.goals) +
      getFairRank(rAssists, "assists", p.assists) +
      getFairRank(rMotms, "motms", p.motms) +
      getFairRank(rPoints, "points", p.points) +
      getFairRank(rClean, "cleansheets", p.cleansheets)
    ) / 5;
  });
  let top3MVP = [...eligiblePlayers].sort((a, b) => a.avgRank - b.avgRank).slice(0, 3);

  let txtContent = `🏆 TOP 100 THÁNG ${monthLabel}\n`;
  txtContent += `========================================================\n`;
  txtContent += `\n👑 TOP 3 MVP (${STAR_CONFIG.MONTHLY_MIN_GAMES_FOR_MVP}+ trận):\n`;
  top3MVP.forEach((p, i) => {
    txtContent += `  ${["🥇", "🥈", "🥉"][i]} ${p.name} — Hạng TB: Top ${p.avgRank.toFixed(1)} (${p.games || 0} trận | ${p.points || 0}★)\n`;
  });

  txtContent += `\n⭐ TOP 100 SAO THÁNG ${monthLabel} ⭐\n`;
  sortByPoints.forEach((p, i) => {
    let ch = getRankChangeStr(p.auth, i + 1, "points");
    let ptsStr = (p.points > 0 ? "+" : "") + (p.points || 0);
    txtContent += `[${ch}] ${String(i + 1).padStart(3, " ")}. ${p.name} - ${ptsStr}★ (${p.games || 0} trận)\n`;
  });

  txtContent += `\n⚽ TOP 100 BÀN THẮNG THÁNG ${monthLabel} ⚽\n`;
  sortByGoals.forEach((p, i) => {
    let ch = getRankChangeStr(p.auth, i + 1, "goals");
    txtContent += `[${ch}] ${String(i + 1).padStart(3, " ")}. ${p.name} - ${p.goals || 0} bàn\n`;
  });

  txtContent += `\n👟 TOP 100 KIẾN TẠO THÁNG ${monthLabel} 👟\n`;
  sortByAssists.forEach((p, i) => {
    let ch = getRankChangeStr(p.auth, i + 1, "assists");
    txtContent += `[${ch}] ${String(i + 1).padStart(3, " ")}. ${p.name} - ${p.assists || 0} kiến tạo\n`;
  });

  txtContent += `\n🏅 TOP 100 MOTM THÁNG ${monthLabel} 🏅\n`;
  sortByMotm.forEach((p, i) => {
    let ch = getRankChangeStr(p.auth, i + 1, "motm");
    txtContent += `[${ch}] ${String(i + 1).padStart(3, " ")}. ${p.name} - ${p.motms || 0} lần MOTM\n`;
  });

  txtContent += `\n🧤 TOP 100 GĂNG TAY VÀNG THÁNG ${monthLabel} 🧤\n`;
  sortByGK.forEach((p, i) => {
    if ((p.cleansheets || 0) > 0) {
      let ch = getRankChangeStr(p.auth, i + 1, "gk");
      txtContent += `[${ch}] ${String(i + 1).padStart(3, " ")}. ${p.name} - ${p.cleansheets} trận sạch lưới\n`;
    }
  });

  txtContent += `\n🤡 TOP 100 PHẢN LƯỚI NHÀ THÁNG ${monthLabel} 🤡\n`;
  sortByOG.forEach((p, i) => {
    if ((p.ownGoals || 0) > 0) {
      let ch = getRankChangeStr(p.auth, i + 1, "og");
      txtContent += `[${ch}] ${String(i + 1).padStart(3, " ")}. ${p.name} - ${p.ownGoals} quả phản lưới\n`;
    }
  });

  return { txtContent, top3MVP, sortByPoints, sortByGoals, sortByAssists, sortByMotm, sortByGK, sortByOG };
}

let isFinalizingMonth = false;
async function finalizeMonthlyStats(monthKeyToClose, isAutoReset = true) {
  if (isAutoReset && isFinalizingMonth) return;
  if (isAutoReset) isFinalizingMonth = true;
  try {
  let monthKey = monthKeyToClose || localStorage.getItem("current_month_key") || getCurrentVNMonthKey();
  let monthLabel = formatMonthLabel(monthKey);
  let monthlyDb = getMonthlyStatsDb();
  let report = buildMonthlyReportText(monthlyDb, monthKey, false);

  if (!report) {
    if (!isAutoReset) {
      room.sendChat(`⚠️ Discord: Chưa có dữ liệu tháng ${monthLabel} để test tổng kết!`);
    } else {
      localStorage.removeItem("monthly_stats");
      localStorage.removeItem("last_monthly_ranks");
      localStorage.setItem("current_month_key", getCurrentVNMonthKey());
      room.sendChat(`♻️ Đã mở mùa giải tháng ${formatMonthLabel(getCurrentVNMonthKey())} (tháng ${monthLabel} chưa có dữ liệu).`);
    }
    return;
  }

  let { txtContent, top3MVP, sortByPoints, sortByGoals, sortByAssists, sortByMotm, sortByGK, sortByOG } = report;
  let rewards = STAR_CONFIG.MONTHLY_MVP_REWARDS;

  // 1. Trao thưởng cộng thêm vào Sao Toàn thời gian & huy chương cho Top 3 MVP tháng (chỉ khi chốt thật)
  if (isAutoReset) {
    top3MVP.forEach((p, idx) => {
      let bonus = rewards[idx] || 0;
      let pStats = getStats(p.auth);
      pStats.name = p.name || pStats.name;
      pStats.points = (pStats.points || 0) + bonus;
      pStats.trophies = Array.isArray(pStats.trophies) ? pStats.trophies : [];
      pStats.trophies.push(`${["🥇", "🥈", "🥉"][idx]} MVP T${monthLabel}`);
      delete pStats.auth;
      localStorage.setItem(p.auth, JSON.stringify(pStats));
    });
  }

  // 2. Vinh danh Top 3 Clan (>= 5 thành viên) — GIỮ NGUYÊN ELO CLAN VĨNH VIỄN
  let eligibleClans = Object.keys(clans)
    .map(tag => ({ tag, data: clans[tag] }))
    .filter(c => c.data && Array.isArray(c.data.members) && c.data.members.length >= 5)
    .sort((a, b) => (b.data.elo || CLAN_DEFAULT_ELO) - (a.data.elo || CLAN_DEFAULT_ELO));

  let top3Clans = eligibleClans.slice(0, 3);
  if (isAutoReset && top3Clans.length > 0) {
    top3Clans.forEach((c, idx) => {
      c.data.trophies = Array.isArray(c.data.trophies) ? c.data.trophies : [];
      c.data.trophies.push(`${["🏆", "🥈", "🥉"][idx]} Top ${idx + 1} Clan T${monthLabel}`);
    });
    saveClans();
  }

  let topClanText = top3Clans.length > 0
    ? top3Clans.map((c, i) => `${["🥇", "🥈", "🥉"][i]} [${c.data.icon || ""}${c.tag}] ${c.data.name} (Elo: ${c.data.elo || CLAN_DEFAULT_ELO})`).join("\n")
    : "_Không có Clan nào đủ 5 thành viên_";

  // 3. Thông báo trong phòng
  if (isAutoReset) {
    room.sendAnnouncement(`🎊 TỔNG KẾT THÁNG ${monthLabel} — GIỮ NGUYÊN SAO & ELO TOÀN THỜI GIAN 🎊`, null, 0xFFD700, "bold", 2);
    top3MVP.forEach((p, idx) => {
      let color = idx === 0 ? 0xFFFF00 : (idx === 1 ? 0xC0C0C0 : 0xCD7F32);
      room.sendAnnouncement(`${["🥇", "🥈", "🥉"][idx]} MVP Tháng: ${p.name} (+${rewards[idx]}★ cộng vào tổng sao)`, null, color, "bold", 1);
    });
    if (top3Clans.length > 0) {
      room.sendAnnouncement(`🏰 Top Clan Tháng ${monthLabel}:\n${topClanText}`, null, 0x00FFFF, "small-bold", 1);
    }
  }

  // 4. Gửi Webhook tổng kết tháng (kèm file .txt)
  if (DISCORD_MONTHLY_WEBHOOK) {
    try {
      const fmtTop5 = (list, fn) => list.slice(0, 5).map((p, i) => `${i + 1}. ${p.name} — ${fn(p)}`).join("\n") || "_Chưa có_";
      let payload = {
        content: isAutoReset
          ? `🎊 **TỔNG KẾT THÁNG ${monthLabel}**`
          : `🧪 **[TEST] Tổng kết Tháng ${monthLabel}**`,
        embeds: [{
          title: `🏆 TỔNG KẾT THÁNG ${monthLabel}`,
          color: 0xFFD700,
          fields: [
            {
              name: "👑 TOP 3 MVP",
              value: top3MVP.map((p, i) => `${["🥇", "🥈", "🥉"][i]} **${p.name}** (TB ${p.avgRank.toFixed(1)} | +${rewards[i]}★)`).join("\n") || "_Chưa có_"
            },
            { name: "🏰 TOP 3 CLAN", value: topClanText },
            { name: "⭐ Sao", value: fmtTop5(sortByPoints, p => `${(p.points > 0 ? "+" : "")}${p.points || 0}★`) },
            { name: "⚽ Bàn", value: fmtTop5(sortByGoals, p => `${p.goals || 0}`) },
            { name: "👟 Kiến tạo", value: fmtTop5(sortByAssists, p => `${p.assists || 0}`) },
            { name: "🏅 MOTM", value: fmtTop5(sortByMotm, p => `${p.motms || 0}`) },
            { name: "🧤 Sạch lưới", value: fmtTop5(sortByGK.filter(p => (p.cleansheets || 0) > 0), p => `${p.cleansheets}`) },
            { name: "🤡 OG", value: fmtTop5(sortByOG.filter(p => (p.ownGoals || 0) > 0), p => `${p.ownGoals}`) }
          ],
          footer: { text: "Chỉ reset monthly_stats • All-time & Elo Clan giữ nguyên" }
        }]
      };

      let safeMonth = monthKey.replace(/[^0-9-]/g, "");
      let fullTxt = `${txtContent}\n🏰 TOP 3 CLAN (ELO GIỮ NGUYÊN VĨNH VIỄN)\n${topClanText}\n`;
      let formData = new FormData();
      formData.append("payload_json", JSON.stringify(payload));
      formData.append("files[0]", new Blob([fullTxt], { type: "text/plain" }), `TongKet_Thang_${safeMonth}.txt`);

      await fetch(DISCORD_MONTHLY_WEBHOOK, { method: "POST", body: formData });
    } catch (err) {
      console.error("Lỗi gửi Discord Monthly Webhook:", err);
    }
  } else if (!isAutoReset) {
    room.sendChat("⚠️ Chưa điền DISCORD_MONTHLY_WEBHOOK trong codehaxballfinal.js!");
  }

  // 5. Reset bảng tháng mới (giữ nguyên toàn bộ All-Time & Elo Clan)
  if (isAutoReset) {
    localStorage.removeItem("monthly_stats");
    localStorage.removeItem("last_monthly_ranks");
    localStorage.setItem("current_month_key", getCurrentVNMonthKey());
    invalidatePlayerStatsCache();
    room.sendChat(`♻️ Đã reset BXH tháng sang ${formatMonthLabel(getCurrentVNMonthKey())}. Toàn bộ sao tích lũy & Elo Clan được giữ nguyên!`);
  }
  } finally {
    if (isAutoReset) isFinalizingMonth = false;
  }
}

// =========================================================================
// 🏆 HỆ THỐNG XUẤT BÁO CÁO & TÌM MVP TOÀN DIỆN (RESET LÚC 23:59)
// =========================================================================

let hasSentDailyReport = false;

async function sendDailyStatsToDiscord(isAutoReset = false) {
  if (!DISCORD_STATS_WEBHOOK) {
    if (!isAutoReset) room.sendChat("⚠️ Discord: Chưa cài đặt Webhook cho Bảng Vinh Danh!");
    return;
  }

  try {
    let rawData = localStorage.getItem("daily_stats");

    // =========================================================
    // 🛡️ 1. XỬ LÝ KHI PHÒNG TRỐNG (KHÔNG CÓ DỮ LIỆU CẢ NGÀY)
    // =========================================================
    if (!rawData || rawData === "{}") {
      if (!isAutoReset) room.sendChat("⚠️ Discord: Chưa có dữ liệu thi đấu nào trong ngày hôm nay!");

      if (isAutoReset) {
        localStorage.removeItem("last_daily_mvp");
        localStorage.removeItem("last_daily_gk");
        localStorage.removeItem("daily_stats");
        room.sendChat("♻️ Hôm nay không có ai thi đấu. Đã reset đồng hồ sang ngày mới!");
      }
      return; // Dừng lại sau khi dọn sạch
    }

    let parsedData = JSON.parse(rawData);

    // 🎯 Gắn thẻ ID (auth) và chỉ xét những ai đá từ 5 trận trở lên
    let players = Object.keys(parsedData).map(k => ({ ...parsedData[k], auth: k })).filter(p => p.games >= 3);

    // =========================================================
    // 🛡️ 2. XỬ LÝ KHI CÓ NGƯỜI ĐÁ NHƯNG CHƯA AI ĐỦ 3 TRẬN (VÁ LỖI Ở ĐÂY)
    // =========================================================
    if (players.length === 0) {
      if (!isAutoReset) room.sendChat("⚠️ Discord: Hôm nay chưa có ai đá đủ 3 trận để lên Bảng Vinh Danh!");

      // Dù không đủ 5 trận nhưng nếu đến giờ (23:59) thì VẪN PHẢI RESET!
      if (isAutoReset) {
        localStorage.removeItem("last_daily_mvp");
        localStorage.removeItem("last_daily_gk");
        localStorage.removeItem("daily_stats");
        room.sendChat("♻️ Dữ liệu hôm nay chưa đủ tiêu chuẩn vinh danh. Đã tự động reset sang ngày mới!");
      }
      return; // Dừng lại sau khi dọn sạch
    }

    // =========================================================
    // 👑 TÌM MVP TOÀN DIỆN CỦA NGÀY (VỊ TRÍ TRUNG BÌNH CAO NHẤT)
    // =========================================================
    let rankByGoals = [...players].sort((a, b) => (b.goals || 0) - (a.goals || 0));
    let rankByAssists = [...players].sort((a, b) => (b.assists || 0) - (a.assists || 0));
    let rankByMotms = [...players].sort((a, b) => (b.motms || 0) - (a.motms || 0));
    let rankByPoints = [...players].sort((a, b) => (b.points || 0) - (a.points || 0));
    let rankByCleanSheets = [...players].sort((a, b) => (b.cleansheets || 0) - (a.cleansheets || 0));

    // ⚖️ LUẬT CÔNG LÝ: Đồng điểm thì đồng hạng (Đặc biệt là những người có số 0)
    const getFairRank = (list, key, value) => {
      return list.findIndex(x => (x[key] || 0) === (value || 0)) + 1;
    };

    players.forEach(p => {
      let rGoals = getFairRank(rankByGoals, 'goals', p.goals);
      let rAssists = getFairRank(rankByAssists, 'assists', p.assists);
      let rMotms = getFairRank(rankByMotms, 'motms', p.motms);
      let rPoints = getFairRank(rankByPoints, 'points', p.points);
      let rCleanSheets = getFairRank(rankByCleanSheets, 'cleansheets', p.cleansheets);

      p.avgRank = (rGoals + rAssists + rMotms + rPoints + rCleanSheets) / 5;
    });

    let dailyMVP = [...players].sort((a, b) => a.avgRank - b.avgRank)[0];
    let topGK = rankByCleanSheets[0];

    let topGoals = rankByGoals.slice(0, 10);
    let topAssists = rankByAssists.slice(0, 10);
    let topMotms = rankByMotms.slice(0, 10);
    let topPoints = rankByPoints.slice(0, 10);
    let topCleanSheets = rankByCleanSheets.slice(0, 10);

    const formatList = (list, key, suffix = "") => {
      return list.length > 0
        ? list.map((p, i) => `**${i + 1}.** ${p.name} - ${p[key] || 0}${suffix}`).join('\n')
        : "_Chưa có dữ liệu_";
    };

    let discordFields = [
      { name: "⚽ TOP 10 VUA PHÁ LƯỚI", value: formatList(topGoals, 'goals', ' bàn'), inline: true },
      { name: "👟 TOP 10 VUA KIẾN TẠO", value: formatList(topAssists, 'assists', ' kiến tạo'), inline: true },
      { name: "🏅 TOP 10 ĐẠT NHIỀU MOTM NHẤT", value: formatList(topMotms, 'motms', ' lần'), inline: true },
      { name: "⭐ TOP 10 BÚ NHIỀU SAO NHẤT", value: formatList(topPoints, 'points', ' ★'), inline: true },
      { name: "🧤 TOP 10 BÀN TAY VÀNG", value: formatList(topCleanSheets, 'cleansheets', ' trận sạch lưới'), inline: true }
    ];

    let now = new Date();
    let vnTime = new Date(now.getTime() + (7 * 60 * 60 * 1000));
    let dateStr = `${String(vnTime.getUTCDate()).padStart(2, '0')}/${String(vnTime.getUTCMonth() + 1).padStart(2, '0')}/${vnTime.getUTCFullYear()}`;

    let mvpText = "";
    if (dailyMVP) {
      if (isAutoReset) {
        mvpText = `\n\n👑 **MVP TOÀN DIỆN CỦA NGÀY:** \`${dailyMVP.name}\` với phong độ áp đảo trên TẤT CẢ các BXH (Vị trí Trung Bình: Top ${dailyMVP.avgRank.toFixed(1)}) đã được hệ thống thưởng nóng **+${STAR_CONFIG.DAILY_MVP_BONUS}★** (trần thưởng ngày: ${STAR_CONFIG.DAILY_MAX_BONUS}★)!`;
      } else {
        mvpText = `\n\n👑 **(DỰ KIẾN) MVP TOÀN DIỆN:** \`${dailyMVP.name}\` đang dẫn đầu mọi BXH với Vị trí Trung Bình là Top ${dailyMVP.avgRank.toFixed(1)}. Cố gắng giữ vững ngôi vương nhé!`;
      }
    }

    let payload = {
      content: `🎉 **BẢNG VINH DANH LỎ ROOM - NGÀY ${dateStr}** 🎉\nDữ liệu 24h qua đã được tổng hợp.${mvpText}`,
      embeds: [{
        color: 16766720,
        title: `🏆 THỐNG KÊ ROOM TRONG NGÀY 🏆`,
        description: `_Dữ liệu tổng hợp trong ngày ${dateStr} (Đá từ 3 trận trở lên)_`,
        fields: discordFields,
        footer: { text: "Hệ thống tự động Reset vào 00:00 mỗi ngày" },
        timestamp: new Date().toISOString()
      }]
    };

    await fetch(DISCORD_STATS_WEBHOOK, {
      method: "POST",
      body: JSON.stringify(payload),
      headers: { "Content-Type": "application/json" }
    });

    room.sendChat("✅ Đã xuất báo cáo Bảng Vinh Danh Ngày sang Discord!");

    // =========================================================
    // 💰 PHÁT THƯỞNG CHO TOP 3, LẬP SỔ BƯU ĐIỆN & RESET (LÚC 23:59)
    // =========================================================
    if (isAutoReset) {
      let dailyVips = {};

      // 1. TRẢ THƯỞNG MVP TOÀN DIỆN (tối đa theo trần ngày)
      if (dailyMVP && dailyMVP.auth) {
        let originalStats = JSON.parse(localStorage.getItem(dailyMVP.auth));
        if (originalStats) {
          let mvpReward = Math.min(STAR_CONFIG.DAILY_MVP_BONUS, STAR_CONFIG.DAILY_MAX_BONUS);
          originalStats.points = (originalStats.points || 0) + mvpReward;
          localStorage.setItem(dailyMVP.auth, JSON.stringify(originalStats));

          dailyVips[dailyMVP.auth] = {
            name: dailyMVP.name,
            mvp: true,
            titles: ["MVP Toàn Diện"],
            totalBonus: mvpReward,
            notified: false
          };

          room.sendChat(`👑 MVP ngày: ${dailyMVP.name} (+${mvpReward}★).`);
        }
      }

      // 2. TRẢ THƯỞNG CHO TOP 3 CÁC HẠNG MỤC (Áp trần DAILY_MAX_BONUS mỗi người/ngày)
      let topCategories = [
        { list: rankByGoals, stat: 'goals', title: 'Vua Phá Lưới' },
        { list: rankByAssists, stat: 'assists', title: 'Vua Kiến Tạo' },
        { list: rankByMotms, stat: 'motms', title: 'Nhiều MOTM Nhất' },
        { list: rankByPoints, stat: 'points', title: 'Cầu Thủ Bú Sao' },
        { list: rankByCleanSheets, stat: 'cleansheets', title: 'Găng Tay Vàng' }
      ];

      let rewardTiers = STAR_CONFIG.DAILY_CAT_REWARDS;

      topCategories.forEach(cat => {
        let top3 = cat.list.slice(0, 3);

        top3.forEach((player, index) => {
          if (player && player.auth && player[cat.stat] > 0) {
            let auth = player.auth;
            let pStats = JSON.parse(localStorage.getItem(auth));
            let rewardPoint = rewardTiers[index];
            let rankTitle = `Top ${index + 1} ${cat.title}`;

            if (pStats) {
              if (!dailyVips[auth]) {
                dailyVips[auth] = { name: player.name, mvp: false, titles: [], totalBonus: 0, notified: false };
              }
              let prevBonus = dailyVips[auth].totalBonus || 0;
              let actualAdd = Math.min(rewardPoint, Math.max(0, STAR_CONFIG.DAILY_MAX_BONUS - prevBonus));

              if (actualAdd > 0) {
                pStats.points = (pStats.points || 0) + actualAdd;
                localStorage.setItem(auth, JSON.stringify(pStats));
                dailyVips[auth].totalBonus = prevBonus + actualAdd;
              }
              dailyVips[auth].titles.push(rankTitle);

              if (index === 0 && actualAdd > 0) {
                room.sendChat(`🥇 ${rankTitle}: ${player.name} (+${actualAdd}★).`);
              }
            }
          }
        });
      });

      // Lưu sổ Bưu Điện lại để sáng mai anh em vào game thì phát thư riêng
      localStorage.setItem("daily_vip_guests", JSON.stringify(dailyVips));

      // Dọn rác
      localStorage.removeItem("last_daily_mvp");
      localStorage.removeItem("last_daily_gk");
      localStorage.removeItem("daily_stats");
      // ... (Đoạn code reset dữ liệu ngày ngài đã làm trước đó)
      room.sendChat("♻️ Đã reset Đua Top sang ngày mới.");

      // =========================================================
      // 📁 TRÍCH XUẤT VÀ GỬI FILE TEXT TOP 100 ALL-TIME (BẢN FULL CATEGORY)
      // =========================================================
      try {
        let allPlayers = [];
        for (let i = 0; i < localStorage.length; i++) {
          let key = localStorage.key(i);
          if (["daily_stats", "last_daily_mvp", "last_daily_gk", "daily_vip_guests", "last_alltime_ranks", "monthly_stats", "current_month_key", "last_monthly_ranks", "last_month_winners", "monthly_seeded_2026_12"].includes(key)) continue;

          try {
            let data = JSON.parse(localStorage.getItem(key));
            if (data && data.name) {
              allPlayers.push({ auth: key, ...data });
            }
          } catch (e) { }
        }

        if (allPlayers.length > 0) {
          let lastRanksRaw = localStorage.getItem("last_alltime_ranks");
          let lastRanks = lastRanksRaw ? JSON.parse(lastRanksRaw) : {};
          let currentRanks = {};

          const getRankChangeStr = (auth, currentRank, category) => {
            if (!lastRanks[auth] || lastRanks[auth][category] === undefined) return "🆕 Mới   ";
            let oldRank = lastRanks[auth][category];
            let diff = oldRank - currentRank;
            if (diff > 0) return `⬆️ (+${diff})`.padEnd(8, ' ');
            if (diff < 0) return `⬇️ (${diff})`.padEnd(8, ' ');
            return `➖      `;
          };

          // 1. Phân loại và Sắp xếp tất cả các hạng mục
          let sortByPoints = [...allPlayers].sort((a, b) => (b.points || 0) - (a.points || 0)).slice(0, 100);
          let sortByGoals = [...allPlayers].sort((a, b) => (b.goals || 0) - (a.goals || 0)).slice(0, 100);
          let sortByAssists = [...allPlayers].sort((a, b) => (b.assists || 0) - (a.assists || 0)).slice(0, 100);

          // Thêm: MOTM
          let sortByMotm = [...allPlayers].sort((a, b) => (b.motm || b.motms || 0) - (a.motm || a.motms || 0)).slice(0, 100);

          // Thêm: Găng Tay Vàng (Chỉ tính số trận giữ sạch lưới)
          let sortByGK = [...allPlayers].sort((a, b) => (b.cleansheets || 0) - (a.cleansheets || 0)).slice(0, 100);


          // Thêm: Phản Lưới Nhà
          let sortByOG = [...allPlayers].sort((a, b) => (b.ownGoals || 0) - (a.ownGoals || 0)).slice(0, 100);

          // 2. Cập nhật hạng hôm nay vào Rổ
          sortByPoints.forEach((p, i) => { if (!currentRanks[p.auth]) currentRanks[p.auth] = {}; currentRanks[p.auth].points = i + 1; });
          sortByGoals.forEach((p, i) => { if (!currentRanks[p.auth]) currentRanks[p.auth] = {}; currentRanks[p.auth].goals = i + 1; });
          sortByAssists.forEach((p, i) => { if (!currentRanks[p.auth]) currentRanks[p.auth] = {}; currentRanks[p.auth].assists = i + 1; });
          sortByMotm.forEach((p, i) => { if (!currentRanks[p.auth]) currentRanks[p.auth] = {}; currentRanks[p.auth].motm = i + 1; });
          sortByGK.forEach((p, i) => { if (!currentRanks[p.auth]) currentRanks[p.auth] = {}; currentRanks[p.auth].gk = i + 1; });
          sortByOG.forEach((p, i) => { if (!currentRanks[p.auth]) currentRanks[p.auth] = {}; currentRanks[p.auth].og = i + 1; });

          localStorage.setItem("last_alltime_ranks", JSON.stringify(currentRanks));

          // 3. Xây dựng Báo Cáo Text
          let txtContent = `🏆 TOP 100 ALL-TIME (${dateStr})\n`;
          txtContent += `========================================================\n\n`;

          txtContent += `⭐ TOP 100 SAO (POINTS) ⭐\n`;
          sortByPoints.forEach((p, i) => {
            let changeStr = getRankChangeStr(p.auth, i + 1, 'points');
            txtContent += `[${changeStr}] ${(i + 1).toString().padStart(3, ' ')}. ${p.name} - ${p.points || 0}★\n`;
          });

          txtContent += `\n⚽ TOP 100 BÀN THẮNG ⚽\n`;
          sortByGoals.forEach((p, i) => {
            let changeStr = getRankChangeStr(p.auth, i + 1, 'goals');
            txtContent += `[${changeStr}] ${(i + 1).toString().padStart(3, ' ')}. ${p.name} - ${p.goals || 0} bàn\n`;
          });

          txtContent += `\n👟 TOP 100 KIẾN TẠO 👟\n`;
          sortByAssists.forEach((p, i) => {
            let changeStr = getRankChangeStr(p.auth, i + 1, 'assists');
            txtContent += `[${changeStr}] ${(i + 1).toString().padStart(3, ' ')}. ${p.name} - ${p.assists || 0} kiến tạo\n`;
          });

          txtContent += `\n🏅 TOP 100 MOTM (ĐẠT NHIỀU MOTM NHẤT) 🏅\n`;
          sortByMotm.forEach((p, i) => {
            let changeStr = getRankChangeStr(p.auth, i + 1, 'motm');
            txtContent += `[${changeStr}] ${(i + 1).toString().padStart(3, ' ')}. ${p.name} - ${p.motm || p.motms || 0} lần MOTM\n`;
          });

          txtContent += `\n🧤 TOP 100 GĂNG TAY VÀNG (SẠCH LƯỚI) 🧤\n`;
          sortByGK.forEach((p, i) => {
            let changeStr = getRankChangeStr(p.auth, i + 1, 'gk');
            // Chỉ hiện nếu có ít nhất 1 trận sạch lưới
            if ((p.cleansheets || 0) > 0) {
              txtContent += `[${changeStr}] ${(i + 1).toString().padStart(3, ' ')}. ${p.name} - 🛡️ ${p.cleansheets} trận sạch lưới\n`;
            }
          });


          txtContent += `\n🤡 TOP 100 PHẢN LƯỚI NHÀ (QUÁ NGU) 🤡\n`;
          sortByOG.forEach((p, i) => {
            let changeStr = getRankChangeStr(p.auth, i + 1, 'og');
            // Chỉ hiện những ông nào có phản lưới > 0 để tránh bảng dài toàn số 0
            if ((p.ownGoals || 0) > 0) {
              txtContent += `[${changeStr}] ${(i + 1).toString().padStart(3, ' ')}. ${p.name} - ❌ ${p.ownGoals} quả phản lưới\n`;
            }
          });

          // Gói File .txt All-Time (kèm File Top Tháng nếu có) và gửi qua DISCORD_STATS_WEBHOOK
          let blob = new Blob([txtContent], { type: "text/plain" });
          let formData = new FormData();
          let monthKey = localStorage.getItem("current_month_key") || getCurrentVNMonthKey();
          let monthLabel = formatMonthLabel(monthKey);
          let monthlyReport = buildMonthlyReportText(getMonthlyStatsDb(), monthKey, true);

          formData.append("payload_json", JSON.stringify({
            content: monthlyReport
              ? `📁 **BXH All-Time & Tháng ${monthLabel}** (${dateStr})`
              : `📁 **BXH All-Time** (${dateStr})`
          }));

          let safeDateStr = dateStr.replace(/\//g, "-");
          formData.append("files[0]", blob, `Top100_FullStats_${safeDateStr}.txt`);
          if (monthlyReport) {
            let safeMonth = monthKey.replace(/[^0-9-]/g, "");
            formData.append("files[1]", new Blob([monthlyReport.txtContent], { type: "text/plain" }), `Top100_Monthly_${safeMonth}.txt`);
          }

          await fetch(DISCORD_STATS_WEBHOOK, {
            method: "POST",
            body: formData
          });
        }
      } catch (err) {
        console.error("Lỗi khi xuất file Text All-time:", err);
      }
    }

  } catch (error) {
    console.error("Lỗi gửi Discord Daily:", error);
  }
}
// =========================================================================
// 🧹 HỆ THỐNG TỰ ĐỘNG GIẢI TÁN CLAN THIẾU THÀNH VIÊN (CHẠY NGẦM)
// =========================================================================
function checkAndDisbandClans() {
  let currentTime = Date.now();
  let clansToDelete = [];
  let isDataUpdated = false;

  for (let tag in clans) {
    let c = clans[tag];
    let memberCount = c.members.length;

    // NẾU THIẾU NGƯỜI (< 5) -> Bắt đầu đếm ngày tử hình
    if (memberCount < 5) {
      if (!c.understaffedSince) {
        c.understaffedSince = currentTime;
        isDataUpdated = true;
      }
      let daysUnderstaffed = (currentTime - c.understaffedSince) / (1000 * 60 * 60 * 24);

      // Hết thời gian ân hạn tuyển quân -> Đưa vào danh sách trảm
      if (
        (memberCount <= 1 && daysUnderstaffed >= 3) ||
        (memberCount <= 3 && daysUnderstaffed >= 5) ||
        (memberCount <= 4 && daysUnderstaffed >= 7)
      ) {
        clansToDelete.push(tag);
      }
    }
    // NẾU ĐÃ ĐỦ 5 NGƯỜI -> Xóa mốc đếm nếu từng thiếu, tránh ghi đè saveClans() mỗi 30 phút
    else {
      if (c.understaffedSince !== undefined) {
        delete c.understaffedSince;
        isDataUpdated = true;
      }
    }
  }

  // ==========================================
  // XỬ LÝ GIẢI TÁN CLAN
  // ==========================================
  if (clansToDelete.length > 0) {
    for (let tag of clansToDelete) {
      // 1. Gỡ Tag Clan khỏi các thành viên
      for (let memberAuth of clans[tag].members) {
        let memberStats = getStats(memberAuth);
        memberStats.clan = null;
        delete memberStats.auth;
        localStorage.setItem(memberAuth, JSON.stringify(memberStats));
      }
      // 2. Xóa Tag Clan khỏi danh sách kẻ thù của các Clan khác
      for (let t in clans) {
        if (clans[t].rivals) clans[t].rivals = clans[t].rivals.filter(r => r !== tag);
        if (clans[t].rivalRequests) clans[t].rivalRequests = clans[t].rivalRequests.filter(r => r !== tag);
      }
      // 3. Xóa Clan khỏi Database
      delete clans[tag];
    }

    saveClans();
    room.sendAnnouncement(`Đã giải tán ${clansToDelete.length} Clan không đủ thành viên tối thiểu.`, null, 0xFF4444, "small-bold", 0);
  } else if (isDataUpdated) {
    saveClans();
  }
}

// Chạy tự động kiểm tra mỗi 30 phút một lần
setInterval(checkAndDisbandClans, 30 * 60 * 1000);
setTimeout(checkAndDisbandClans, 5000); // Chạy 1 lần ngay khi khởi động
// 🕒 HỆ THỐNG KIỂM TRA ĐỒNG HỒ (MỖI 30s)
let pendingDailyReport = false;
let pendingMonthlyReport = null;
function isLiveCompetitiveMatch() {
  return isPlaying && stadium && stadium.name !== "training";
}
function checkDailyReportTimer() {
  let now = new Date();
  let vnTime = new Date(now.getTime() + (7 * 60 * 60 * 1000));
  let hours = vnTime.getUTCHours();
  let minutes = vnTime.getUTCMinutes();
  let currentMonthKey = `${vnTime.getUTCFullYear()}-${String(vnTime.getUTCMonth() + 1).padStart(2, "0")}`;

  if (hours === 23 && minutes === 59) {
    if (!hasSentDailyReport) {
      if (isLiveCompetitiveMatch()) {
        pendingDailyReport = true;
      } else {
        pendingDailyReport = false;
        hasSentDailyReport = true;
        sendDailyStatsToDiscord(true); // Gửi xong là Chốt sổ Trả thưởng & Reset
      }
    }
  } else if (pendingDailyReport) {
    if (!isLiveCompetitiveMatch()) {
      pendingDailyReport = false;
      hasSentDailyReport = true;
      sendDailyStatsToDiscord(true);
    }
  } else {
    hasSentDailyReport = false;
  }

  // Kiểm tra sang tháng mới (UTC+7): chỉ reset monthly_stats, giữ nguyên All-time & Elo Clan
  let savedMonthKey = localStorage.getItem("current_month_key");
  if (!savedMonthKey) {
    localStorage.setItem("current_month_key", currentMonthKey);
  } else if (savedMonthKey !== currentMonthKey) {
    if (isLiveCompetitiveMatch()) {
      pendingMonthlyReport = savedMonthKey;
    } else {
      pendingMonthlyReport = null;
      finalizeMonthlyStats(savedMonthKey, true);
    }
  } else if (pendingMonthlyReport && !isLiveCompetitiveMatch()) {
    let closeKey = pendingMonthlyReport;
    pendingMonthlyReport = null;
    finalizeMonthlyStats(closeKey, true);
  }
}
setInterval(checkDailyReportTimer, 30000);

// LỆNH TEST DÀNH CHO SUPER ADMIN (!testdiscord [month|thang])
function testDiscordFunc(value, player) {
  let arg = (value || "").trim().toLowerCase();
  if (arg === "month" || arg === "thang") {
    let mk = localStorage.getItem("current_month_key") || getCurrentVNMonthKey();
    room.sendAnnouncement(`⏳ Đang gửi thử Tổng kết tháng ${formatMonthLabel(mk)} sang Discord...`, player.id, GREEN);
    finalizeMonthlyStats(mk, false);
    return false;
  }
  room.sendAnnouncement("⏳ Đang thu thập số liệu Ngày và bắn sang Discord...", player.id, GREEN);
  sendDailyStatsToDiscord(false); // Chỉ Test, Không Reset, Không trả thưởng!
  return false;
}
// =========================================================================
// 📢 HỆ THỐNG PHÁT THANH ĐUA TOP TRONG NGÀY (TRỰC TIẾP TRONG GAME)
// =========================================================================
function announceDailyLeaders(playerId = null, isFullTop = false) {
  let rawData = localStorage.getItem("daily_stats");
  if (!rawData) {
    if (playerId) room.sendAnnouncement("⚠️ Chưa có dữ liệu thi đấu nào trong ngày hôm nay!", playerId, 0xFF4444, "italic", 1);
    return;
  }

  let parsedData = JSON.parse(rawData);
  // 🎯 Đã sửa thành >= 3 trận để đồng bộ với lúc chốt sổ cuối ngày
  let players = Object.keys(parsedData).map(k => ({ ...parsedData[k], auth: k })).filter(p => p.games >= 3);

  if (players.length === 0) {
    if (playerId) room.sendAnnouncement("⚠️ Hôm nay chưa có ai đá đủ 3 trận để lên Bảng Vinh Danh!", playerId, 0xFF4444, "italic", 1);
    return;
  }

  let rankByGoals = [...players].sort((a, b) => (b.goals || 0) - (a.goals || 0));
  let rankByAssists = [...players].sort((a, b) => (b.assists || 0) - (a.assists || 0));
  let rankByMotms = [...players].sort((a, b) => (b.motms || 0) - (a.motms || 0));
  let rankByPoints = [...players].sort((a, b) => (b.points || 0) - (a.points || 0));
  let rankByCleanSheets = [...players].sort((a, b) => (b.cleansheets || 0) - (a.cleansheets || 0));

  // ⚖️ LUẬT CÔNG LÝ: Đồng điểm thì đồng hạng
  const getFairRank = (list, key, value) => {
    return list.findIndex(x => (x[key] || 0) === (value || 0)) + 1;
  };

  players.forEach(p => {
    let rGoals = getFairRank(rankByGoals, 'goals', p.goals);
    let rAssists = getFairRank(rankByAssists, 'assists', p.assists);
    let rMotms = getFairRank(rankByMotms, 'motms', p.motms);
    let rPoints = getFairRank(rankByPoints, 'points', p.points);
    let rCleanSheets = getFairRank(rankByCleanSheets, 'cleansheets', p.cleansheets);

    p.avgRank = (rGoals + rAssists + rMotms + rPoints + rCleanSheets) / 5;
  });

  let currentMVP = [...players].sort((a, b) => a.avgRank - b.avgRank)[0];

  // Hàm hỗ trợ in ra Top 3 trên cùng 1 dòng cho gọn gàng
  const getTop3Str = (list, key, suffix) => {
    let top3 = list.slice(0, 3).filter(p => p[key] > 0);
    if (top3.length === 0) return "_Chưa có_";
    let medals = ["🥇", "🥈", "🥉"];
    return top3.map((p, i) => `${medals[i]} ${p.name} (${p[key]}${suffix})`).join("   ");
  };

  // 🎯 PHÂN LUỒNG THÔNG BÁO
  if (isFullTop) {
    // LUỒNG 1: KHI GÕ LỆNH !top -> Báo cáo Top 3 đầy đủ mọi hạng mục
    room.sendAnnouncement(`📊 BẢNG VÀNG HIỆN TẠI (Đá 3 trận trở lên) 📊`, playerId, 0x00FF00, "bold", 1);
    room.sendAnnouncement(`⚽ Vua Phá Lưới: ${getTop3Str(rankByGoals, 'goals', '')}`, playerId, 0xFFFFFF, "normal", 1);
    room.sendAnnouncement(`👟 Vua Kiến Tạo: ${getTop3Str(rankByAssists, 'assists', '')}`, playerId, 0xFFFFFF, "normal", 1);
    room.sendAnnouncement(`🏅 Nhiều MOTM Nhất: ${getTop3Str(rankByMotms, 'motms', '')}`, playerId, 0xFFFFFF, "normal", 1);
    room.sendAnnouncement(`⭐ Bú Sao Nhiều Nhất: ${getTop3Str(rankByPoints, 'points', '★')}`, playerId, 0xFFFFFF, "normal", 1);
    room.sendAnnouncement(`🧤 Găng Tay Vàng: ${getTop3Str(rankByCleanSheets, 'cleansheets', '')}`, playerId, 0xFFFFFF, "normal", 1);
    if (currentMVP) room.sendAnnouncement(`👑 MVP TOÀN DIỆN DẪN ĐẦU: ${currentMVP.name} (Hạng TB: Top ${currentMVP.avgRank.toFixed(1)})`, playerId, 0xFFD700, "bold", 2);

  } else {
    let highlights = [];
    if (rankByGoals[0] && rankByGoals[0].goals > 0) highlights.push(`⚽ ${rankByGoals[0].name} (${rankByGoals[0].goals})`);
    if (rankByAssists[0] && rankByAssists[0].assists > 0) highlights.push(`👟 ${rankByAssists[0].name} (${rankByAssists[0].assists})`);
    if (rankByPoints[0] && rankByPoints[0].points > 0) highlights.push(`⭐ ${rankByPoints[0].name} (${rankByPoints[0].points}★)`);
    if (currentMVP) highlights.push(`👑 MVP: ${currentMVP.name}`);
    if (highlights.length > 0) {
      room.sendAnnouncement(`📊 TOP NGÀY (gõ !top): ${highlights.join(" | ")}`, null, 0x00FFFF, "small-bold", 0);
    }
  }
}

// 🕒 TỰ ĐỘNG PHÁT THANH CHO CẢ PHÒNG XEM MỖI 30 PHÚT (isFullTop = false)
setInterval(() => {
  if (room.getPlayerList().length > 0) {
    announceDailyLeaders(null, false);
  }
}, 30 * 60 * 1000);

// HÀM CHO LỆNH !top (isFullTop = true)
function checkTopFunc(value, player) {
  announceDailyLeaders(player.id, true);
  return false;
}
function resetDayFunc(value, player) {
  localStorage.removeItem("daily_stats");
  room.sendAnnouncement("♻️ Admin đã reset bảng Đua Top ngày.", null, 0xFF4444, "bold", 2);
  return false;
}

function celebrateGoal(team) {
  let scores = room.getScores();
  let goalDiff = scores.red - scores.blue;
  if (team == 2) goalDiff = -goalDiff;
  let scoreline = `${scores.red}-${scores.blue}`;

  // Tiếng hô ghi bàn nay chỉ còn là tiếng thở dài...
  var scream = "VÀO!";
  var comment = "Pha dứt điểm thành công. Bàn thắng được công nhận.";

  if (
    ((scores.scoreLimit != 0) && [scores.red, scores.blue].includes(scores.scoreLimit)) ||
    ((scores.timeLimit != 0) && (scores.time > scores.timeLimit - 7.5))
  ) {
    scream = "BÀN THẮNG ẤN ĐỊNH TRẬN ĐẤU!"; // Thông báo dứt khoát cho bàn thắng chốt hạ hoặc phút cuối
    comment = randomChoice(WINNING_GOAL_COMMENTARIES);
  } else {
    if ((scores.timeLimit != 0) && (scores.time > scores.timeLimit - 10)) goalDiff = -3;
    var comments = GOAL_COMMENTARIES[goalDiff];
    if (comments) comment = comments[Math.floor(Math.random() * comments.length)];
  };

  room.sendChat(`⚽ ${scream} [${scoreline}] - ${comment}`);
}


function celebratePenalty(team) {
  if (team == 1) {
    room.sendChat(randomChoice(PENALTY_GOAL_COMMENTARIES));
  } else {
    room.sendChat(randomChoice(PENALTY_MISS_COMMENTARIES));
  };
}

function checkSpam(player, message) {
  let time = new Date().getTime();
  if (
    (lastMessages.length >= 4) &&
    (message === lastMessages[0][0]) &&
    (message === lastMessages[1][0]) &&
    (message === lastMessages[2][0]) &&
    (message === lastMessages[3][0]) &&
    (time - lastMessages[0][2] < 8000)
  ) {
    muteFunc(`${getTag(player.name)} 1 Spam`, room.getPlayer(0));
    return true;
  } else if (
    (lastMessages.length == 4) &&
    (lastMessages.every(message => message[1] == player.id)) &&
    (time - lastMessages[3][2] < 8000)
  ) {
    muteFunc(`${getTag(player.name)} 1 Nhắn quá nhanh`, room.getPlayer(0));
    return true;
  };
  lastMessages.unshift([message, player.id, time]);
  if (lastMessages.length > 5) lastMessages.pop();
  return false;
}

function trackAfk() {
  if (!isPlaying || isPaused || isTakingPenalty || isPicking) return;
  if (stadium && stadium.name === "training") return;

  room.getPlayerList().forEach(function (player) {
    if (player.team == 0) return;
    if (timeouts.toAct[player.id] !== undefined) return;
    timeouts.toAct[player.id] = setTimeout(afkCallback.bind(null, player.id), ACTIVITY_TIMEOUT * 1000);
  });
}

function clearAfkRecords() {
  for (const id of Object.keys(timeouts.toAct)) {
    clearTimeout(timeouts.toAct[id]);
    delete timeouts.toAct[id];
  }
}

function clearAfkRecord(id) {
  if (!timeouts.toAct[id]) return;
  clearTimeout(timeouts.toAct[id]);
  delete timeouts.toAct[id];
}

function initiateChat(player) {
  let _auth = getAuth(player.id);
  if (_auth) {
    let _stats = getStats(_auth);
    let _pts = _stats.points || 0;

    let roleObj = getFootballRole(_pts);
    let displayRole = roleObj.roleName;
    let displayColor = roleObj.color;

    if (_pts >= 150 && _stats.customColor !== undefined && _stats.customColor !== null) {
      displayColor = _stats.customColor;
    }
    if (_pts >= 500 && _stats.customRole) {
      displayRole = _stats.customRole;
    }

    room.sendAnnouncement(`✨ Chào mừng [${displayRole}] (${_pts}★) | Gõ !help xem lệnh | Discord: ${DISCORD_LINK}`, player.id, displayColor, "bold", 0);
  } else {
    room.sendAnnouncement(`Gõ !help để xem lệnh | Discord: ${DISCORD_LINK}`, player.id, GREEN, "normal", 0);
  }

  if (WEB_API_URL) {
    room.sendAnnouncement(`🌐 Web BXH, Rank Card, Hiệu ứng & tạo lệnh Clan: ${WEB_API_URL} (gõ !web)`, player.id, 0x00E5FF, "small-bold", 0);
  }

  let warnCount = getWarningCount(player.conn || getAuth(player.id));
  if (warnCount > 0) {
    room.sendAnnouncement(`⚠️ Cảnh cáo: ${warnCount}/${MAX_WARNINGS_PER_PLAYER} (tự reset sau 24h)`, player.id, YELLOW, "small-italic", 0);
  }
}

async function startPenaltyShootout() {
  isTakingPenalty = true;
  prevScore = Array(2).fill(room.getScores().red).join("-");

  // FIX LỖI TÌM THỦ MÔN: Dùng Number.MAX_VALUE và -Number.MAX_VALUE
  // thay vì MAX_NUMBER (chữ này không tồn tại trong JS)
  let deepestPositions = [Number.MAX_VALUE, -Number.MAX_VALUE];

  room.getPlayerList().forEach(function (player) {
    if (player.team == 0) return;
    let group = game.penalty.groups[player.team - 1];
    if (
      (group.length == 0) ||
      ((player.position.x - deepestPositions[player.team - 1]) * (player.team * 2 - 3) > 0)
    ) {
      group.push(player.id);
      deepestPositions[player.team - 1] = player.position.x;
    } else {
      group.unshift(player.id);
    };
  });
  await room.stopGame();
  loadStadium("penalty");
  room.sendChat("Thời gian thi đấu chính thức đã kết thúc. Hai đội sẽ phân định thắng thua trên chấm luân lưu 11m!");
  await new Promise(r => setTimeout(r, AFTER_GAME_REST * 1000));
  takePenalty();
}

async function swapWinningTeamAfterMatch() {
  if (!postGameHandled || stadium.name === "training" || (prevWinner !== 1 && prevWinner !== 2)) return null;
  const nonAfkCount = getNonAfkPlayers().length;
  let currentMaxPlayers = MAX_PLAYERS;
  if (stadium && stadium.name && stadium.name.includes("3v3")) currentMaxPlayers = 3;
  if (stadium && stadium.name && stadium.name.includes("1v1")) currentMaxPlayers = 2;
  if (nonAfkCount <= currentMaxPlayers * 2 + 1 && nonAfkCount < 12) return null;
  const oldWinner = prevWinner;
  const newWinner = getOppositeTeamId(oldWinner);
  const list = room.getPlayerList();
  const winnerIds = new Set();
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    if (p.team === oldWinner) {
      winnerIds.add(p.id);
      await room.setPlayerTeam(p.id, newWinner);
    } else if (p.team === newWinner) {
      await room.setPlayerTeam(p.id, oldWinner);
    }
  }
  const tmpCap = captains[1];
  captains[1] = captains[2];
  captains[2] = tmpCap;
  prevWinner = newWinner;
  room.sendAnnouncement(`🔄 Đội thắng tự động đổi phe sang ${TEAM_NAMES[prevWinner]}!`, null, YELLOW, "bold", 0);
  return winnerIds;
}

async function endPenaltyShootout(winner) {
  // 1. DỪNG TRẬN ĐẤU NGAY LẬP TỨC: Ngăn không cho bất kỳ cầu thủ nào bị spawn vào sân penalty
  room.stopGame();
  isPlaying = false;

  // 2. Trả cầu thủ về đúng đội ở sảnh chờ (Lúc này trận đã dừng, KHÔNG ai bị spawn vào sân)
  for (let i = 0; i < 2; i++) {
    for (const id of game.penalty.groups[i]) {
      await room.setPlayerTeam(id, i + 1);
    };
  };

  room.reorderPlayers(Object.values(captains), true);

  // 3. Cập nhật người thắng chung cuộc và tổng kết trận đấu
  handlePostGame(winner);

  isTakingPenalty = false;
  isPicking = false;

  // 4. Load lại map phù hợp
  let playerCount = getNonAfkPlayers().length;
  if (playerCount >= 8) await loadStadium("5v5");
  else if (playerCount >= 6) await loadStadium("3v3");
  else if (playerCount >= 2) await loadStadium("1v1");
  else await loadStadium("training");

  // 5. Đợi một chút để mọi người nhìn kết quả rồi chuyển sang Pick / Rand
  await new Promise(r => setTimeout(r, AFTER_GAME_REST * 1000));

  if (room.getScores() !== null || isPicking) return;

  const winnerIds = await swapWinningTeamAfterMatch();

  if (MODE == "rand") {
    randPlayers(winnerIds);
  } else {
    if (stadium.name !== "training") {
      pickPlayers(winnerIds);
    }
  };
}

async function takePenalty() {
  let winner = game.penalty.getPenaltyWinner();
  if (winner !== null) {
    room.sendChat(`Loạt sút luân lưu kết thúc. Đội ${TEAM_NAMES[winner]} giành chiến thắng chung cuộc!`);
    endPenaltyShootout(winner);
    return;
  };

  room.stopGame();
  for (const player of room.getPlayerList()) {
    await room.setPlayerTeam(player.id, 0);
  };
  switch (game.penalty.getTurn()) {
    case 0:
      room.setTeamColors(1, ...kits.red);
      room.setTeamColors(2, ...GOALKEEPER_COLORS.blue);
      break;
    case 1:
      room.setTeamColors(1, ...kits.blue);
      room.setTeamColors(2, ...GOALKEEPER_COLORS.red);
  };

  let [penaltyTaker, goalkeeper] = game.penalty.getPenaltyTakers();
  await room.setPlayerTeam(penaltyTaker, 1);
  await room.setPlayerTeam(goalkeeper, 2);
  room.startGame();
  room.setPlayerDiscProperties(penaltyTaker, { invMass: 9999 });

  let penResults = [[], []];
  for (let i = 0; i < 2; i++) {
    game.penalty.results[i].forEach(function (result) {
      switch (result) {
        case (true):
          penResults[i].push("🟢");
          break;
        case (false):
          penResults[i].push("🔴");
      };
    });
    if (penResults[i].length < 5) {
      penResults[i].push("⚪".repeat(5 - penResults[i].length));
    } else if (game.penalty.getTurn() <= i) {
      penResults[i].push("⚪");
    };
  };
  room.sendAnnouncement(` RED ${penResults[0].reverse().join("")} - ${penResults[1].join("")} BLUE`, null, BLUE, "bold", 0);
  if (game.penalty.results.flat(1).length == 10) {
    room.sendChat('Hai đội bước vào loạt sút "Sudden Death" (Cái chết bất ngờ). Mỗi cú sút từ bây giờ đều mang tính chất quyết định!');
  };
  room.sendChat(`Cầu thủ ${getTag(room.getPlayer(penaltyTaker).name)} bước lên thực hiện quả luân lưu.`);
  room.sendAnnouncement(`Bạn có ${PENALTY_TIMEOUT} giây để thực hiện cú sút.`, penaltyTaker, 0x00FFFF, "bold", 2);
  timeouts.toTakePenalty = setTimeout(penaltyTimeoutCallback, PENALTY_TIMEOUT * 1000);
}

async function randPlayers(winnerIds = null) {
  let predictionWinners = getPredictionWinners();
  (predictionWinners.length != 0) && room.sendChat(`Chúc mừng ${predictionWinners.map(winner => getTag(winner.name)).join(", ")} đã dự đoán đúng tỉ số và nhận được 1 suất đá chính`);

  let players = getNonAfkPlayers();
  const isPrevWin = (p) => winnerIds ? winnerIds.has(p.id) : p.team == prevWinner;

  // Tự động lấy số người tối đa tùy Map
  let currentMaxPlayers = MAX_PLAYERS;
  if (stadium && stadium.name && stadium.name.includes("3v3")) currentMaxPlayers = 3;
  if (stadium && stadium.name && stadium.name.includes("1v1")) currentMaxPlayers = 2;

  let idList = players.sort(function (player1, player2) {
    if (players.length <= currentMaxPlayers * 2 + 1) return Math.random() - 0.5;
    if (isPrevWin(player1)) return -1;
    if (isPrevWin(player2)) return 1;
    for (const winner of predictionWinners) {
      if (player1.id == winner.id) return -1;
      if (player2.id == winner.id) return 1;
    };
    return Math.random() - 0.5;
  }).map(player => player.id);

  let maxIndex = Math.min(idList.length, currentMaxPlayers * 2);
  let winnerMaxIndex = ~~(maxIndex / 2);

  idList.forEach(function (id, index) {
    if (index < winnerMaxIndex) {
      room.setPlayerTeam(id, prevWinner);
    } else if (index < maxIndex) {
      room.setPlayerTeam(id, getOppositeTeamId(prevWinner));
    } else {
      room.setPlayerTeam(id, 0);
    };
  });

  room.startGame();
}
function startPickMode() {
  if (room.getScores() != null) {
    isPaused = true;
    isPlaying = false;
    clearAfkRecords();
    room.pauseGame(true);
  }
  isPicking = true;
  requestPick();
}
async function pickPlayers(winnerIds = null) {
  if (isPicking) return;
  let players = getNonAfkPlayers();
  const isPrevWin = (p) => winnerIds ? winnerIds.has(p.id) : p.team == prevWinner;

  let currentMaxPlayers = MAX_PLAYERS;
  if (stadium && stadium.name && stadium.name.includes("3v3")) currentMaxPlayers = 3;
  if (stadium && stadium.name && stadium.name.includes("1v1")) currentMaxPlayers = 2;

  // Đổi đội trưởng cho đội thua
  let captain = getPredictionWinners()[0];
  if (captain !== undefined) {
    room.sendChat(`Chúc mừng ${getTag(captain.name)} đã dự đoán đúng tỉ số và nhận được chiếc băng đội trưởng`);
  } else {
    captain = (afkList.has(selectedCaptain) ? null : room.getPlayer(selectedCaptain)) || players.find(player => player.team == 0);
    selectedCaptain = null;
  };
  await updateCaptain(getOppositeTeamId(prevWinner), captain);

  // Đưa tất cả ra ghế dự bị trừ đội thắng
  for (const player of players) {
    if (
      isCaptain(player.id) ||
      ((players.length > currentMaxPlayers * 2 + 1) && isPrevWin(player))
    ) continue;
    await room.setPlayerTeam(player.id, 0);
  };

  startPickMode();
}

function getFootballRole(points) {
  if (points >= 1000) return { roleName: "👑 Legend", color: 0xFF4500 };    // Đỏ cam (Cao nhất - Được custom tên & màu)
  if (points >= 500) return { roleName: "🏆 Champion", color: 0xFF0000 };   // Đỏ
  if (points >= 300) return { roleName: "🌟 Master", color: 0xFF00FF };     // Hồng / Tím
  if (points >= 150) return { roleName: "💎 Superstar", color: 0x00FFFF };  // Xanh Neon (Bắt đầu được custom màu)
  if (points >= 100) return { roleName: "🥇 Pro", color: 0xFFD700 };        // Vàng Gold
  if (points >= 50) return { roleName: "🥈 Semi-Pro", color: 0xFFFFFF };   // Trắng
  return { roleName: "🥉 Rookie", color: 0xAAAAAA };                         // Xám
}
function personalizeMsg(message, player) {
  const role = getRole(player);
  const stats = getStats(getAuth(player.id));
  const points = stats.points || 0;

  // 1. LẤY THÔNG TIN CLAN
  let clanTag = "";
  let clanColor = null;
  let useClanColor = (stats.useClanColor !== false); // Mặc định là True

  if (stats.clan && clans[stats.clan]) {
    let myClan = clans[stats.clan];
    let displayIcon = myClan.icon ? myClan.icon : "";
    clanTag = displayIcon + (myClan.tag || stats.clan);
    clanColor = (myClan.color !== null && myClan.color !== undefined) ? myClan.color : 0xFFFFFF;
  }

  // 2. LẤY RANK MẶC ĐỊNH THEO SAO
  let defaultRoleObj = getFootballRole(points);
  let baseColor = defaultRoleObj.color;
  let finalRoleName = defaultRoleObj.roleName;

  // 3. ĐIỀU KIỆN GHI ĐÈ TÊN VÀ MÀU TÙY CHỈNH (MỚI)
  // 💎 150★: Được đổi màu
  if (points >= 150 && stats.customColor !== undefined && stats.customColor !== null) {
    baseColor = stats.customColor;
  }
  // 🏆 500★: Được đổi tên
  if (points >= 500 && stats.customRole) {
    finalRoleName = stats.customRole;
  }

  // 4. LẤY KIỂU CHỮ (🌟 300★ MỚI ĐƯỢC DÙNG)
  let chatStyle = null; // Mặc định là normal
  if (points >= 300 && stats.customFontStyle && stats.customFontStyle !== "normal") {
    chatStyle = stats.customFontStyle;
  }

  // 5. QUYẾT ĐỊNH MÀU CUỐI CÙNG (Dùng màu Clan hay Cá nhân)
  let finalColor = (clanColor !== null && useClanColor) ? clanColor : baseColor;
  let myClanObj = (stats.clan && clans[stats.clan]) ? clans[stats.clan] : null;
  let [fOpen, fClose] = getClanFramePair(myClanObj);

  let rolePart = clanTag ? `${fOpen}${clanTag} | ${finalRoleName} | ${points}★${fClose}` : `[${finalRoleName} | ${points}★]`;

  if (role === ROLE.SUPER_ADMIN) {
    rolePart = clanTag ? `${fOpen}${clanTag} | 👑 LỎ | ${points}★${fClose}` : `[👑 LỎ | ${points}★]`;
    finalColor = 0xFBFC92;
  } else if (role === ROLE.ADMIN) {
    rolePart = clanTag ? `${fOpen}${clanTag} | 🐦‍🔥 PHÓ VUA | ${points}★${fClose}` : `[🐦‍🔥 PHÓ VUA | ${points}★]`;
    finalColor = 0x2ECC71;
  }

  const newMessage = `${rolePart} ${player.name.trim()}: ${message}`;

  if (message.includes("@")) {
    for (const _player of room.getPlayerList()) {
      const tag = (typeof getTag === "function") ? getTag(_player.name) : `@${_player.name.replace(/ /g, "_")}`;
      const isTagged = message.includes(tag);

      // Nếu bị tag thì ưu tiên in đậm (bold) và hú còi, còn không thì dùng kiểu chữ của người chat
      let finalStyle = isTagged ? "bold" : chatStyle;
      room.sendAnnouncement(newMessage, _player.id, finalColor, finalStyle, isTagged ? 2 : null);
    }
    return;
  }

  // Xuất tin nhắn bình thường ra màn hình kèm Font Style
  room.sendAnnouncement(newMessage, null, finalColor, chatStyle);
}

function reset() {
  game.reset();
  surrenderVoter.reset();
  predictions = {};
  surrenderedTeam = 0;
  surrenderByCaptain = 0;
  matchSubInTimes = {};
  activeMatchTeamClans = { 1: null, 2: null };
}

function handlePostGame(winner) {
  if (postGameHandled) return; // Chặn gọi lại
  postGameHandled = true;
  if (winner == prevWinner) {
    winningStreak++;
  } else {
    winningStreak = 1;
    prevWinner = winner;
  };

  let scores = room.getScores();
  let matchTime = scores ? scores.time : 0;
  let MIN_MATCH_TIME = 40; // Tối thiểu 40s mới tính trận

  if (matchTime < MIN_MATCH_TIME && stadium.name !== "penalty") {
    room.sendChat(`Trận kết thúc quá sớm (${Math.floor(matchTime)}s), không tính kết quả.`);
    stopRecordingIfActive(); // 🛡️ VÁ LỖI TRÀN RAM: Xả RAM khi trận hủy sớm
    return;
  }

  // Loại bỏ bản ghi trùng đội (nếu 1 auth nằm ở cả Red lẫn Blue khi đổi phe / thay người)
  const scoreEntry = (s) => (s.playSeconds || 0) * 10 + (s.goals || 0) * 500 + (s.assists || 0) * 300 + (s.stoppedShots || 0) * 200 + (s.touches || 0);
  const currentList = room.getPlayerList();
  for (const auth of Object.keys(game.teams[1].players)) {
    if (!game.teams[2].players[auth]) continue;
    const w1 = scoreEntry(game.teams[1].players[auth]);
    const w2 = scoreEntry(game.teams[2].players[auth]);
    if (w1 > w2) {
      delete game.teams[2].players[auth];
    } else if (w2 > w1) {
      delete game.teams[1].players[auth];
    } else {
      const pOnPitch = currentList.find(p => p.id !== 0 && getAuth(p.id) === auth && (p.team === 1 || p.team === 2));
      if (pOnPitch && pOnPitch.team === 2) delete game.teams[1].players[auth];
      else delete game.teams[2].players[auth];
    }
  }

  let initialParticipantsCount = Object.keys(game.teams[1].players).length + Object.keys(game.teams[2].players).length;
  let timeRatio = Math.min(1, matchTime / (TIME_LIMIT * 60));
  let reqTouchesL1 = Math.max(1, Math.round(3 * timeRatio));

  let filteredPlayersToNotify = [];

  for (let i = 1; i <= 2; i++) {
    let scoreArray = prevScore.split("-");
    let opponentScore = (i === 1) ? parseInt(scoreArray[1]) : parseInt(scoreArray[0]);
    let teamEntries = Object.entries(game.teams[i].players).sort((a, b) =>
      (i === 1) ? (a[1].meanPosition - b[1].meanPosition) : (b[1].meanPosition - a[1].meanPosition)
    );
    let gkAuth = teamEntries.length > 0 ? teamEntries[0][0] : null;
    let cbAuth = teamEntries.length > 1 ? teamEntries[1][0] : null;

    for (const auth in game.teams[i].players) {
      let pStats = game.teams[i].players[auth];

      if (auth === gkAuth || auth === cbAuth) continue;
      if (stadium.name === "penalty") continue;

      let timePlayed = matchTime - (matchSubInTimes[auth] || 0);
      let isLateSub = (timePlayed < 60 && matchTime >= 120);

      // 🛡️ VÁ LỖI 1: KHÔNG XÓA CẦU THỦ ĐỘI THUA ĐỂ TRÁNH TRỐN PHẠT / GIỮ CHUỖI
      // Nếu đội thua, cầu thủ thi đấu thiếu tích cực vẫn PHẢI GIỮ LẠI để chịu phạt trừ sao & reset winstreak!
      // Chỉ xóa nếu là người vào sân thay người quá muộn (late sub)
      if (i !== winner) {
        if (isLateSub) {
          delete game.teams[i].players[auth];
          let pInRoom = room.getPlayerList().find(p => p.id !== 0 && getAuth(p.id) === auth);
          if (pInRoom) filteredPlayersToNotify.push({ id: pInRoom.id, reason: `vào sân muộn (${Math.round(timePlayed)}s)` });
        }
        continue;
      }

      // 🛡️ VÁ LỖI 2: ĐỘI THẮNG: KHÔNG XÓA HẬU VỆ KHI ĐỘI GIỮ SẠCH LƯỚI / LỌT ÍT BÀN
      if (opponentScore <= 1 && pStats.touches >= 1) continue;

      let hasDirectImpact = (pStats.goals > 0 || pStats.assists > 0 || pStats.stoppedShots > 0);
      let isLateSubNoImpact = (isLateSub && !hasDirectImpact);
      let isTooLittlePlay = (pStats.touches < reqTouchesL1 && !hasDirectImpact);

      if (isLateSubNoImpact || isTooLittlePlay) {
        delete game.teams[i].players[auth];

        let pInRoom = room.getPlayerList().find(p => p.id !== 0 && getAuth(p.id) === auth);
        if (pInRoom) {
          let reasonMsg = isLateSubNoImpact
            ? `vào sân muộn (${Math.round(timePlayed)}s)`
            : `chỉ chạm bóng ${pStats.touches} lần (không đủ thời lượng tham gia)`;

          filteredPlayersToNotify.push({ id: pInRoom.id, reason: reasonMsg });
        }
      }
    }
  }

  let validRed = Object.keys(game.teams[1].players).length;
  let validBlue = Object.keys(game.teams[2].players).length;
  let isBalanced = (validRed >= 1 && validBlue >= 1);

  if ((stadium.name === "5v5" || stadium.name === "penalty") && initialParticipantsCount >= MIN_PLAYERS_FOR_STATS * 2) {
    if (isBalanced) {
      let evalTime = (game.penalty.results[0].length != 0)
        ? (60 * TIME_LIMIT + MAX_ADDED_TIME)
        : (room.getScores() ? room.getScores().time : 0);
      let matchEval = evaluateMatch(evalTime);
      reportStats(matchEval);
      saveStats(matchEval, evalTime);

      filteredPlayersToNotify.forEach(p => {
        room.sendAnnouncement(`Trận này không tính cho bạn (${p.reason}).`, p.id, 0xFFFFFF, "italic", 0);
      });

    } else {
      room.sendChat("Trận bị hủy do không đủ người hợp lệ.");
      stopRecordingIfActive(); // 🛡️ VÁ LỖI TRÀN RAM: Xả RAM khi team bị unbalance
    }
  } else {
    if (stadium.name === "5v5" || stadium.name === "penalty") {
      room.sendChat("Không đủ người chơi tối thiểu để tính trận.");
    }
    stopRecordingIfActive(); // 🛡️ VÁ LỖI TRÀN RAM: Xả RAM cho map 1v1, 3v3, training
  }
}
room.onPlayerJoin = async function (player) {
  if (!isPlayerValid(player)) return;
  saveIdentities(player);
  if (await checkBan(player)) return;

  if (SUPER_ADMIN_AUTHS.includes(player.auth)) {
    room.setPlayerAdmin(player.id, true);
    setTimeout(() => {
      room.sendAnnouncement(`👑 NHA VUA ${player.name} DA DEN! SAY HI TO NHÀ VUA! 👑`, null, 0xFBFC92, "bold", 2);
    }, 500);
  }
  initiateChat(player);
  let joinAuth = getAuth(player.id);
  let joinStats = joinAuth ? getStats(joinAuth) : null;
  if (joinStats && joinStats.clan && clans[joinStats.clan] && clans[joinStats.clan].motd) {
    let cTag = joinStats.clan;
    let motdText = clans[cTag].motd;
    setTimeout(() => {
      if (room.getPlayer(player.id)) {
        room.sendAnnouncement(`📢 [${cTag}] ${motdText}`, player.id, 0x00FFFF, "small-bold", 1);
      }
    }, 1200);
  }
  const wasPicking = isPicking;
  await updateTeamPlayers();
  reorderPlayers();

  if (MODE == "pick") {
    for (let teamId = 1; teamId < 3; teamId++) {
      if (captains[teamId] == 0) {
        updateCaptain(teamId, player);
        break;
      };
    };
    if (wasPicking) showSpecTable();
  };

  // 🎯 CƠ CHẾ ĐỔI MAP CHUẨN CỦA ROOM3.JS (Lúc người vào)
  switch (getNonAfkPlayers().length) {
    case 8: loadStadium("5v5"); break;
    case 6: loadStadium("3v3"); break;
    case 2: loadStadium("1v1"); break;
  }
  // =========================================================================
  // 👑 TRẢI THẢM ĐỎ ĐÓN MVP & PHÁT TÍN THƯ CHO TOÀN BỘ TOP 1 (CHỈ 1 LẦN)
  // =========================================================================
  let vipDataStr = localStorage.getItem("daily_vip_guests");
  if (vipDataStr) {
    try {
      let vips = JSON.parse(vipDataStr);
      let auth = getAuth(player.id);

      if (vips[auth]) {
        let vip = vips[auth];
        setTimeout(() => {
          // Đặc quyền trải thảm đỏ cho cả phòng thấy CHỈ DÀNH CHO MVP
          if (vip.mvp) {
            room.sendAnnouncement(`👑 MVP hôm qua ${player.name} đã vào phòng!`, null, 0xFFD700, "bold", 2);
          }

          // Phát thư báo riêng (Private) cho BẤT KỲ AI lọt Top 1
          if (!vip.notified) {
            let titleStr = vip.titles.join(", "); // Gộp tên các danh hiệu lại

            room.sendAnnouncement(`🎁 Thưởng Top hôm qua: +${vip.totalBonus}★ (${titleStr}).`, player.id, 0x00FF00, "bold", 2);

            // Cập nhật cờ để không báo lại lần 2
            vip.notified = true;
            localStorage.setItem("daily_vip_guests", JSON.stringify(vips));
          }
        }, 2000);
      }
    } catch (e) { console.log(e); }
  }
}

room.onPlayerLeave = async function (player) {
  let wasAfkKick = afkKickedIds.delete(player.id);
  let skipWarn = skipQuitWarnIds.delete(player.id);
  if (player.team != 0) {
    if (!skipWarn) {
      punishQuitGame(player, wasAfkKick ? "AFK trên sân" : "rời trận giữa chừng");
    }
    await updateTeamPlayers();
  } else if (afkList.has(player.id)) {
    afkList.delete(player.id);
    if (timeouts.toQuitAfk && timeouts.toQuitAfk[player.id]) {
      clearTimeout(timeouts.toQuitAfk[player.id]);
      delete timeouts.toQuitAfk[player.id];
    }
  };
  clearAfkRecord(player.id);
  afkEnteredAt.delete(player.id);
  specUsedAt.delete(player.id);
  delete identities[player.id];

  if (typeof isTakingPenalty !== "undefined" && isTakingPenalty) {
    for (let i = 0; i < 2; i++) {
      let index = game.penalty.groups[i].indexOf(player.id);
      if (index == -1) continue;
      game.penalty.groups[i].splice(index, 1);
      if (game.penalty.groups[i].length == 0) {
        room.sendChat(`Toàn bộ cầu thủ sút luân lưu của ${TEAM_NAMES[i + 1]} đã rời phòng, ${TEAM_NAMES[i + 1]} đã bị xử thua`);
        await endPenaltyShootout(2 - i);
        break;
      };
    };
  } else {
    switch (getNonAfkPlayers().length) {
      case 7:
        loadStadium("3v3");
        break;
      case 5:
        loadStadium("1v1");
        break;
      case 1:
        loadStadium("training");
    };
  };

  // A captain left, assign another one (LOGIC CHUẨN ROOM3.JS)
  let isCaptainOf = (player.id == captains[1]) ? 1 : (player.id == captains[2]) ? 2 : 0;
  if (isCaptainOf != 0) {
    await updateCaptain(isCaptainOf);
  };
  checkAutoPick() || showSpecTable();
};
room.onPlayerTeamChange = async function (changedPlayer, byPlayer) {

  if (typeof isTakingPenalty !== "undefined" && isTakingPenalty) {
    // Nếu cầu thủ đang sút penalty bị Admin chuyển sang Spectators, coi như sút hỏng
    if ((changedPlayer.team == 0) && (byPlayer.id != 0) && Object.values(game.penalty.groups).some(group => group.includes(changedPlayer.id))) {
      clearTimeout(timeouts.toTakePenalty);
      penaltyTimeoutCallback();
    };
    return;
  };

  if (changedPlayer.team == 0) {
    // Khi người chơi ra Spectators
    clearAfkRecord(changedPlayer.id);
    reorderPlayers();
    if (MODE == "pick") {
      // Nếu Đội trưởng ra sân, chọn Đội trưởng mới
      let isCaptainOf = (changedPlayer.id == captains[1]) ? 1 : (changedPlayer.id == captains[2]) ? 2 : 0;
      if (isCaptainOf != 0) {
        updateCaptain(isCaptainOf);
      } else {
        showSpecTable();
      };
    };

    // 🎯 FIX ĐIỂM MÙ 2: Khi Admin kéo một người từ sân ra Spec (gây ra 4v5), Bot lập tức đếm lại và bốc 1 Spec khác lấp vào
    setTimeout(updateTeamPlayers, 100);

  } else if (afkList.has(changedPlayer.id)) {
    // Nếu người AFK bị kéo vào sân, đẩy ngược ra lại
    room.setPlayerTeam(changedPlayer.id, 0);
    room.sendAnnouncement("Người chơi đang ở trạng thái AFK", byPlayer.id, RED);
  } else {
    // Khi người chơi vào sân
    let scores = room.getScores();
    if (scores === null) return;
    resizePlayer(changedPlayer.id);

    // Ghi nhận sự tham gia của cầu thủ để cộng sao lúc hết trận (Không bấm giờ)
    getGameStats(changedPlayer);
    let pAuth = getAuth(changedPlayer.id);
    if (pAuth && matchSubInTimes[pAuth] === undefined && scores) {
      matchSubInTimes[pAuth] = scores.time;
    }

    room.sendAnnouncement("Bạn đã được thay vào sân", changedPlayer.id, BLUE, "small", 2);

    if (isPlaying && !isPaused && !(stadium && stadium.name === "training")) {
      clearAfkRecord(changedPlayer.id);
      timeouts.toAct[changedPlayer.id] = setTimeout(afkCallback.bind(null, changedPlayer.id), ACTIVITY_TIMEOUT * 1000);
    };

    // 🎯 VÁ LỖI 3: Nếu Admin tự tay ném người vào sân, đánh thức Bộ Cân Bằng Dọn Dẹp ngay lập tức
    if (byPlayer !== null && byPlayer.id !== 0) {
      setTimeout(updateTeamPlayers, 100);
    }
  };
}

room.onPlayerBallKick = function (player) {
  if (isTakingPenalty) return;
  clearAfkRecord(player.id);
  updateBallKick(player);
}

room.onTeamGoal = function (team) {
  if (isTakingPenalty) {
    clearTimeout(timeouts.toTakePenalty);
    let list = room.getPlayerList();
    recordPenaltyOutcome(list.find(p => p.team == 1), list.find(p => p.team == 2), team == 1);
    celebratePenalty(team);
    game.penalty.push(team == 1);
    return;
  };
  cleanupEffectDiscs(); // ✅ Thêm vào đây — dọn ngay lập tức khi có bàn
  isPlaying = false;
  celebrateGoal(team);
  updateGoalStats(team);
}

room.onPositionsReset = function () {
  playerBlockCache = {};
  cleanupEffectDiscs(); // <--- THÊM DÒNG NÀY VÀO ĐÂY
  // --- CÁC TÍNH NĂNG CŨ BÊN DƯỚI GIỮ NGUYÊN ---
  if (isTakingPenalty) {
    takePenalty();
    return;
  };

  resizePlayers();
  if (!isPaused) isPlaying = true;
  game.resetBallRecords();

  room.getPlayerList().forEach(player => {
    if (player.team === 1 || player.team === 2) {
      getGameStats(player);
    }
  });
}
// 💬 Webhook Discord để theo dõi Chat của người chơi trong room
const DISCORD_CHAT_WEBHOOK = getEnv("DISCORD_CHAT_WEBHOOK");
var isDiscordChatEnabled = false; // Mặc định là TẮT

async function sendChatToDiscord(playerName, message) {
  if (!isDiscordChatEnabled) return; // Chỉ đẩy lên Discord khi lệnh !xemchat được bật
  if (!DISCORD_CHAT_WEBHOOK || DISCORD_CHAT_WEBHOOK === "") return;
  try {
    await fetch(DISCORD_CHAT_WEBHOOK, {
      method: "POST",
      body: JSON.stringify({
        content: `**[${playerName}]**: ${message}`
      }),
      headers: {
        "Content-Type": "application/json",
      },
    });
  } catch (error) {
    console.error("Lỗi gửi chat webhook: ", error);
  }
}

room.onPlayerChat = function (player, message) {
  if (player.id == 0) return;
  message = message.trim();
  if (!message) return false;

  // Gửi tin nhắn lên Discord Webhook (không gửi mật khẩu !login)
  if (!message.toLowerCase().startsWith("!login ")) {
    sendChatToDiscord(player.name, message);
  }

  clearAfkRecord(player.id); // Tránh bị kick AFK khi đang thao tác

  // =========================================================================
  // 👑 ĐẶC QUYỀN ĐỘI TRƯỞNG: ĐƯỢC PHÉP GÕ SỐ PICK NGƯỜI NGAY CẢ KHI BỊ MUTE
  // =========================================================================

  // --- 1. DÀNH CHO PICK ĐẦU TRẬN ---
  if (typeof isPicking !== 'undefined' && isPicking && isCaptain(player.id) && !message.includes(" ") && (Number.isInteger(+message) || message.startsWith("@"))) {
    if (player.team != pickTurn) {
      room.sendAnnouncement("Chưa đến lượt bạn chọn", player.id, 0xFF0000);
      return false;
    }
    let pickedPlayer;
    switch (message[0]) {
      case "0": pick(null, player.team); return false;
      case "@": pickedPlayer = getPlayerByName(message); break;
      default: pickedPlayer = getPlayerByPos(message);
    }

    if (pickedPlayer === undefined) {
      room.sendAnnouncement("Người chơi không tồn tại hoặc đã rời đi", player.id, 0xFF0000);
    } else if (afkList.has(pickedPlayer.id)) {
      room.sendAnnouncement("Người chơi đang ở trạng thái AFK", player.id, 0xFF0000);
    } else if (pickedPlayer.team != 0) {
      room.sendAnnouncement("Người chơi không ở Spectators", player.id, 0xFF0000);
    } else {
      pick(pickedPlayer, player.team);
    }
    return false;
  }

  let playerKey = getAuth(player.id) || getConn(player.id) || player.id;

  // =========================================================================
  // 🛑 AUTO-BAN TIN NHẮN QUẢNG CÁO (haxball.app) / XÚC PHẠM LÃNH TỤ / PHẢN QUỐC
  // =========================================================================
  if (!SUPER_ADMIN_AUTHS.includes(getAuth(player.id)) && !message.toLowerCase().startsWith("!login ")) {
    const chatBanReason = getAutoBanReason(message, true);
    if (chatBanReason) {
      ban(player.id, chatBanReason.replace("Tên người chơi", "Tin nhắn"), 0);
      return false;
    }
  }

  // =========================================================================
  // 🛑 BỘ LỌC TỪ NGỮ CHỬI BẬY & AUTO-MUTE
  // =========================================================================
  let containsBadWord = containsBadWords(message);

  if (containsBadWord) {
    if (typeof badWordCounts === 'undefined') badWordCounts = {};
    let now = Date.now();
    let bwEntry = badWordCounts[playerKey];
    if (!bwEntry || (now - bwEntry.lastWarnedAt >= WARNING_RESET_MS)) {
      bwEntry = { count: 0, lastWarnedAt: now };
    }
    bwEntry.count += 1;
    bwEntry.lastWarnedAt = now;
    badWordCounts[playerKey] = bwEntry;
    let count = bwEntry.count;
    let maxBadWords = typeof MAX_BAD_WORDS !== 'undefined' ? MAX_BAD_WORDS : 3;

    if (count > maxBadWords) {
      setPlayerMute(player.id, 10, "Chửi bậy", player.name);
      room.sendAnnouncement(`🔇 ${player.name} bị cấm chat 10 phút vì chửi bậy.`, null, 0xFF0000, "bold", 2);
      delete badWordCounts[playerKey];
    } else {
      room.sendAnnouncement(`⚠️ Cảnh báo ngôn từ (${count}/${maxBadWords}): không chửi bậy.`, player.id, 0xFFCC00, "bold", 2);
      if (count === maxBadWords) {
        room.sendAnnouncement("⚠️ Lần cuối! Thêm 1 lần nữa sẽ bị cấm chat 10 phút.", player.id, 0xFF0000, "bold", 2);
      }
    }
    return false;
  }

  const chatCmdAlias = message.startsWith("!") ? message.substring(1).split(/\s+/)[0].toLowerCase() : "";
  if (!message.startsWith("!") || (typeof COMMANDS_TO_VALIDATE !== 'undefined' && COMMANDS_TO_VALIDATE.includes(chatCmdAlias))) {
    let muteEntry = getMuteEntry(player.id);
    if (muteEntry) {
      if (muteEntry.expiresAt > 0) {
        let remainingMinutes = Math.max(1, Math.ceil((muteEntry.expiresAt - Date.now()) / 60000));
        room.sendAnnouncement(`🔇 Bạn đang bị cấm chat. Thời gian còn lại: ${remainingMinutes} phút.`, player.id, 0xFF0000, "bold", 2);
      } else {
        room.sendAnnouncement("🔇 Bạn đang bị cấm chat vĩnh viễn.", player.id, 0xFF0000, "bold", 2);
      }
      return false;
    }
    if (typeof getRole === 'function' && getRole(player) < (typeof ROLE !== 'undefined' ? ROLE.ADMIN : 1)) {
      if (typeof isChatLocked !== 'undefined' && isChatLocked) {
        room.sendAnnouncement("Khung chat hiện đang bị khóa", player.id, typeof RED !== 'undefined' ? RED : 0xFF0000);
        return false;
      }
      if (typeof isTakingPenalty !== 'undefined' && isTakingPenalty && (player.team == 0)) {
        room.sendAnnouncement("Bạn chưa thể chat vào lúc này", player.id, typeof RED !== 'undefined' ? RED : 0xFF0000);
        return false;
      };
      if (typeof checkSpam === 'function' && checkSpam(player, message)) return false;
    };
  };

  // =========================================================================
  // 🎯 LỆNH !logout (DÀNH CHO SUPER ADMIN & ADMIN)
  // =========================================================================
  if (message.toLowerCase() === "!logout") {
    let currentAuth = getAuth(player.id);
    if (typeof SUPER_ADMIN_AUTHS !== 'undefined' && SUPER_ADMIN_AUTHS.includes(currentAuth)) {
      room.setPlayerAdmin(player.id, false);
      room.sendAnnouncement(`👋 nha vua [${player.name}] đã cởi bỏ hoàng bào và trở lại làm người thường!`, null, 0x00FF00, "bold", 2);
    } else if (player.admin || (currentAuth && adminAuths.has(currentAuth))) {
      if (currentAuth) adminAuths.delete(currentAuth);
      room.setPlayerAdmin(player.id, false);
      room.sendAnnouncement("🔓 Bạn đã đăng xuất khỏi quyền Admin.", player.id, GREEN, "small", 0);
    } else {
      room.sendAnnouncement("❌ Bạn chưa đăng nhập quyền Admin!", player.id, RED, "small", 0);
    }
    return false;
  }

  // 🛑 CHỐT CHẶN !afk / !spec TRONG TRẬN 5v5 & PENALTY (chặn ngay từ giây đầu)
  let msgLower = message.trim().toLowerCase();
  if (msgLower === "!afk" || msgLower.startsWith("!afk ") || msgLower === "!spec" || msgLower.startsWith("!spec ")) {
    let scores = room.getScores();
    let isSuperAdmin = (typeof getRole === "function" && getRole(player) >= ROLE.SUPER_ADMIN);

    // Chặn người đang thi đấu (Red/Blue) trong map 5v5 hoặc Penalty suốt trận (kể cả 10s đầu, lúc ăn mừng bàn thắng và lúc pause)
    if (!isSuperAdmin && scores !== null && !isGameOver && stadium && (stadium.name === "5v5" || stadium.name === "penalty") && player.team !== 0 && !isPicking) {
      room.sendAnnouncement("❌ Không thể dùng !afk/!spec khi trận đang diễn ra.", player.id, 0xFF4444, "bold", 2);
      return false;
    }
  }

  // =========================================================================
  // 🎯 BỘ XỬ LÝ TẤT CẢ CÁC LỆNH KHÁC (!help, !afk, !clan...) - KHÔNG ĐƯỢC XÓA
  // =========================================================================
  if (message.startsWith("!") && typeof handleCommand === 'function' && !handleCommand(player, message.slice(1))) {
    return false;
  };

  if (typeof personalizeMsg === 'function') personalizeMsg(message, player);
  if (typeof log === 'function') log(`[${player.name}]: ${message}`);
  else console.log(`${player.name}: ${message}`);

  return false;
}

room.onPlayerActivity = function (player) {
  clearAfkRecord(player.id);
}
room.onPlayerKicked = function (kickedPlayer, reason, banned, byPlayer) {
  let action = "kicked";
  if (banned) {
    if (!banList.some(details => details[0] == kickedPlayer.id)) {
      banList.push([kickedPlayer.id, kickedPlayer.name, reason]);
    }
    action = "banned";
  };
  if (silentNameBanIds.has(kickedPlayer.id)) {
    silentNameBanIds.delete(kickedPlayer.id);
    return;
  }
  if (byPlayer !== null && byPlayer.id !== 0) {
    skipQuitWarnIds.add(kickedPlayer.id);
  }
  let actorName = byPlayer ? byPlayer.name : "Hệ thống";
  console.log(`${kickedPlayer.name} was ${action} by ${actorName} (reason: ${reason})`);
  log(`${kickedPlayer.name} was ${action} by ${actorName} (Lý do: ${reason})`);
}

room.onTeamVictory = function (scores) {
  // 🛡️ BUG FIX: Bỏ qua khi đang đá penalty shootout.
  // Nếu không có guard này, khi tỉ số thực trên map "penalty" đạt SCORE_LIMIT,
  // onTeamVictory sẽ bắn ra, gọi handlePostGame lần 2, ghi đè prevScore sai
  // và hiện thêm 1 dòng phong độ thừa.
  if (isTakingPenalty) return;

  isPlaying = false;
  isGameOver = true; // <--- KHÓA BOT LẠI: Trận đấu đã an bài!
  prevScore = `${scores.red}-${scores.blue}`;
  handlePostGame((scores.red > scores.blue) ? 1 : 2);
}

room.onGameStart = function (byPlayer) {
  isPlaying = true;
  isPaused = false;
  isPicking = false;
  isGameOver = false;
  surrenderedTeam = 0;
  surrenderByCaptain = 0;
  matchSubInTimes = {};
  postGameHandled = false;
  activeMatchTeamClans = { 1: null, 2: null };

  resizePlayers();
  if (isTakingPenalty) return;
  reset();
  clearTimeout(timeouts.toPick);
  setRandomColors();
  clearAfkRecords();
  trackAfk();
  let players = getNonAfkPlayers();
  if (isRecordingActive) stopRecordingIfActive();
  if (DISCORD_WEBHOOK && SAVE_RECORDINGS && stadium && stadium.name === "5v5" && players.length >= MIN_PLAYERS_FOR_STATS * 2) {
    room.startRecording();
    isRecordingActive = true;
  }

  // ==========================================
  // ⚔️ TỰ ĐỘNG NHẬN DIỆN VÀ THÔNG BÁO CLAN WAR / FULL TEAM
  // ==========================================
  if (stadium && stadium.name === "5v5") {
    let redTeam = players.filter(p => p.team === 1);
    let blueTeam = players.filter(p => p.team === 2);

    // Hàm trả về Tag Clan đại diện VÀ Số lượng người của Clan đó
    let getTeamClanInfo = (teamPlayers) => {
      let clanCounts = {};
      if (teamPlayers.length === 0) return { tag: null, count: 0 };
      for (let p of teamPlayers) {
        let auth = getAuth(p.id);
        if (auth) {
          let st = getStats(auth);
          if (st && st.clan) clanCounts[st.clan] = (clanCounts[st.clan] || 0) + 1;
        }
      }
      for (let ct in clanCounts) {
        if (clanCounts[ct] >= 3) {
          return { tag: ct, count: clanCounts[ct] };
        }
      }
      return { tag: null, count: 0 };
    };

    let redClanInfo = getTeamClanInfo(redTeam);
    let blueClanInfo = getTeamClanInfo(blueTeam);

    let clan1 = redClanInfo.tag;
    let clan2 = blueClanInfo.tag;
    activeMatchTeamClans[1] = (clan1 && clans[clan1]) ? clan1 : null;
    activeMatchTeamClans[2] = (clan2 && clans[clan2]) ? clan2 : null;
    applyClanKits(activeMatchTeamClans[1], activeMatchTeamClans[2]);

    // 1. THÔNG BÁO CLAN 🆚 CLAN (Mỗi bên đều có >= 3 người cùng Clan)
    if (clan1 && clan2 && clan1 !== clan2 && clans[clan1] && clans[clan2]) {
      let c1Data = clans[clan1];
      let c2Data = clans[clan2];
      let icon1 = c1Data.icon ? c1Data.icon : "";
      let icon2 = c2Data.icon ? c2Data.icon : "";

      let isRivalry = (c1Data.rivals && c1Data.rivals.includes(clan2));
      let h2hRec = c1Data.h2h && c1Data.h2h[clan2];
      let h2hStr = (h2hRec && (h2hRec.wins + h2hRec.losses) > 0) ? ` | H2H: ${h2hRec.wins}-${h2hRec.losses}` : "";

      setTimeout(() => {
        if (c1Data.members.length >= 5 && c2Data.members.length >= 5) {
          if (isRivalry) {
            room.sendAnnouncement(`⚡ Clan War x2 Elo: [${icon1}${clan1}] (${c1Data.elo || CLAN_DEFAULT_ELO}) vs [${icon2}${clan2}] (${c2Data.elo || CLAN_DEFAULT_ELO})${h2hStr}`, null, 0xFFD700, "bold", 2);
          } else {
            room.sendAnnouncement(`⚔️ Clan War: [${icon1}${clan1}] (${c1Data.elo || CLAN_DEFAULT_ELO}) vs [${icon2}${clan2}] (${c2Data.elo || CLAN_DEFAULT_ELO})${h2hStr}`, null, 0xFFD700, "bold", 2);
          }
          if ((c1Data.warStreak || 0) >= 2) {
            room.sendAnnouncement(`🔥 [${clan1}] đang giữ chuỗi ${c1Data.warStreak} thắng Clan War!`, null, 0xFFA500, "small-bold", 0);
          }
          if ((c2Data.warStreak || 0) >= 2) {
            room.sendAnnouncement(`🔥 [${clan2}] đang giữ chuỗi ${c2Data.warStreak} thắng Clan War!`, null, 0xFFA500, "small-bold", 0);
          }
        } else {
          room.sendAnnouncement(`⚔️ Giao hữu Clan: [${icon1}${clan1}] vs [${icon2}${clan2}] (không tính Elo)`, null, 0x00FFFF, "bold", 1);
        }
      }, 500);
    }
    // 2. THÔNG BÁO CLAN 🆚 ĐỘI MIX (1 bên có ĐỦ 5 NGƯỜI, bên kia là Mix)
    else if (clan1 && redClanInfo.count >= 5 && !clan2) {
      let cIcon = clans[clan1].icon || "";
      setTimeout(() => {
        room.sendAnnouncement(`⚔️ Clan War: Full 5 [${cIcon}${clan1}] vs Mix (tính Elo)`, null, 0xFF4444, "bold", 2);
      }, 1000);
    }
    else if (clan2 && blueClanInfo.count >= 5 && !clan1) {
      let cIcon = clans[clan2].icon || "";
      setTimeout(() => {
        room.sendAnnouncement(`⚔️ Clan War: Full 5 [${cIcon}${clan2}] vs Mix (tính Elo)`, null, 0x00FFFF, "bold", 2);
      }, 1000);
    }
    // 3. THÔNG BÁO EXODIA (Nếu có Clan gom đủ 5 người khi đá Clan vs Clan)
    else {
      setTimeout(() => {
        if (redClanInfo.count >= 5 && clans[redClanInfo.tag]) {
          let cIcon = clans[redClanInfo.tag].icon || "";
          room.sendAnnouncement(`⚔️ Đội Đỏ ra sân full 5 [${cIcon}${redClanInfo.tag}]!`, null, 0xFF4444, "bold", 2);
        }
        if (blueClanInfo.count >= 5 && clans[blueClanInfo.tag]) {
          let cIcon = clans[blueClanInfo.tag].icon || "";
          room.sendAnnouncement(`⚔️ Đội Xanh ra sân full 5 [${cIcon}${blueClanInfo.tag}]!`, null, 0x00FFFF, "bold", 2);
        }
      }, 1500);
    }

    if (redClanInfo.count >= 5 && clan1 && clans[clan1] && getClanLevel(clans[clan1]) >= 10) {
      let l1 = getClanLevel(clans[clan1]);
      setTimeout(() => {
        room.sendAnnouncement(`👑 Clan Huyền Thoại ${formatClanTagDisplay(clan1, clans[clan1])} (Lv.${l1}) ra sân full 5!`, null, 0xFFD700, "bold", 1);
      }, 1600);
    }
    if (blueClanInfo.count >= 5 && clan2 && clans[clan2] && getClanLevel(clans[clan2]) >= 10) {
      let l2 = getClanLevel(clans[clan2]);
      setTimeout(() => {
        room.sendAnnouncement(`👑 Clan Huyền Thoại ${formatClanTagDisplay(clan2, clans[clan2])} (Lv.${l2}) ra sân full 5!`, null, 0xFFD700, "bold", 1);
      }, 1700);
    }
  }
  // ==========================================

  if (players.some(p => p.team === 0)) {
    room.sendAnnouncement(`🎯 Khán giả có ${PREDICTION_PERIOD}s dự đoán tỉ số (!predict).`, null, YELLOW, "small", 0);
  }

  if (players.length >= 8) {
    let points = [0, 0];
    for (const player of players) {
      if (player.team == 0) continue;
      points[player.team - 1] += getStats(getAuth(player.id)).points;
    };
    let red_chance = ~~((50 + points[0]) / (100 + points[0] + points[1]) * 100);
    setTimeout(
      room.sendAnnouncement.bind(
        null,
        `Máy tính dự đoán tỉ lệ thắng: ${red_chance}% ${"🟥".repeat(Math.round(red_chance / 10))}${"🟦".repeat(10 - Math.round(red_chance / 10))} ${100 - red_chance}%`,
        null,
        YELLOW,
        "small",
        0
      ),
      3000,
    );
  };
}


room.onGameStop = async function (byPlayer) {
  isPlaying = false;
  isPaused = false;
  isGameOver = true; // <--- CHỐT CHẶN: Game đã dừng hoàn toàn
  clearAfkRecords();
  cleanupEffectDiscs(); // <--- THÊM DÒNG NÀY VÀO ĐÂY
  if (!isTakingPenalty) stopRecordingIfActive();
  activeMatchTeamClans = { 1: null, 2: null };

  // Nếu Admin chủ động bấm Stop bằng tay thì hủy ghi hình và dừng
  if ((byPlayer !== null) && (byPlayer.id != 0)) {
    room.sendChat("Trận đấu đã bị hủy bỏ bởi Admin");
    stopRecordingIfActive();
    postGameHandled = false;
    return; // Đã xóa dòng midGamePick.active thừa ở đây vì đã dọn dẹp ở trên
  };

  // Nếu đang trong quá trình chuyển giao Penalty thì không chạy lệnh pick ở đây
  if (isTakingPenalty) return;

  if (pendingDailyReport) {
    pendingDailyReport = false;
    hasSentDailyReport = true;
    sendDailyStatsToDiscord(true);
  }
  if (pendingMonthlyReport) {
    let closeKey = pendingMonthlyReport;
    pendingMonthlyReport = null;
    finalizeMonthlyStats(closeKey, true);
  }

  // Đợi một chút để mọi người nhìn kết quả
  await new Promise(r => setTimeout(r, AFTER_GAME_REST * 1000));

  if (room.getScores() !== null || isPicking) return;

  // Tự động đổi phe cho đội vừa thắng sau khi kết thúc trận hợp lệ (Red -> Blue, Blue -> Red)
  const winnerIds = await swapWinningTeamAfterMatch();

  // Kích hoạt chế độ chọn người hoặc chia team ngẫu nhiên
  if (MODE == "rand") {
    randPlayers(winnerIds);
  } else {
    // Chỉ vào chế độ Pick nếu không phải đang ở map tập luyện
    if (stadium.name !== "training") {
      pickPlayers(winnerIds);
    }
  };
}


room.onGamePause = function (byPlayer) {
  isPaused = true;
  isPlaying = false;
  clearAfkRecords();
}

room.onGameUnpause = function (byPlayer) {
  isPaused = false;
  isPlaying = true;
}

room.onTeamsLockChange = function (locked, byPlayer) {
  // 🎯 MỞ KHÓA TỰ DO: Không ép khóa Team nếu đang ở map Training hoặc phòng chỉ có 1 người
  let activeCount = room.getPlayerList().filter(p => !afkList.has(p.id)).length;
  let isFreeMode = (stadium && stadium.name === "training") || activeCount <= 1;

  if (!isFreeMode && !locked) {
    room.setTeamsLock(true); // Chỉ khóa lại khi bắt đầu đá giải
  }
};
// =========================================================================
// 🛠️ TỰ ĐỘNG BÙ ĐẮP DỮ LIỆU CHO CÁC CLAN CŨ (CHẠY 1 LẦN KHI MỞ ROOM)
// =========================================================================
setTimeout(() => {
  let isDataPatched = false;

  for (let tag in clans) {
    let c = clans[tag];

    // 1. Cập nhật Icon mặc định nếu Clan cũ chưa từng có thuộc tính này
    // Dùng strict check (=== undefined) để không đè lên các Clan đã cố tình clear Icon ("")
    if (c.icon === undefined) {
      c.icon = "🔰";
      isDataPatched = true;
    }

    // 2. Cập nhật Level, EXP & các trường mới nếu Clan cũ chưa có
    if (c.exp === undefined) {
      c.exp = 0;
      isDataPatched = true;
    }
    let syncedLvl = Math.max(c.level || 1, getClanLevelByExp(c.exp || 0));
    if (c.level !== syncedLvl) {
      c.level = syncedLvl;
      isDataPatched = true;
    }
    if (c.contrib === undefined) { c.contrib = {}; isDataPatched = true; }
    if (c.h2h === undefined) { c.h2h = {}; isDataPatched = true; }
    if (c.warStreak === undefined) { c.warStreak = 0; isDataPatched = true; }
    if (c.bestWarStreak === undefined) { c.bestWarStreak = 0; isDataPatched = true; }
    if (c.lastActive === undefined) { c.lastActive = Date.now(); isDataPatched = true; }
  }

  // Nếu có phát hiện và sửa Clan cũ, lập tức lưu lại vào Database
  if (isDataPatched) {
    saveClans();
    console.log("Đã cập nhật Icon & Level mặc định cho các Clan cũ.");
  }

  // Đồng bộ 1 lần dữ liệu All-Time sang tháng 12/2026 (room host từ 11/12)
  syncAllTimeToDec2026IfNeeded();
}, 3000); // Chạy sau khi room khởi động 3 giây

// =========================================================================
// 🌐 ĐỒNG BỘ DỮ LIỆU ROOM VPS -> WEBSITE (VERCEL + SUPABASE)
// =========================================================================
var lastRoomSyncAt = 0;
var clanSyncTimer = null;

async function postToWebApi(endpoint, payload) {
  if (!WEB_API_URL || !SYNC_API_KEY || typeof fetch !== "function") return null;
  let timer = null;
  try {
    let opts = {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-sync-key": SYNC_API_KEY,
      },
      body: JSON.stringify(payload),
    };
    if (typeof AbortController !== "undefined") {
      let controller = new AbortController();
      timer = setTimeout(() => controller.abort(), 8000);
      opts.signal = controller.signal;
    }
    let res = await fetch(`${WEB_API_URL}${endpoint}`, opts);
    if (!res.ok) {
      let errText = "";
      try { errText = await res.text(); } catch (_) {}
      console.warn(`[WebSync] ${endpoint} HTTP ${res.status}: ${errText.slice(0, 120)}`);
      return null;
    }
    return await res.json().catch(() => ({ ok: true }));
  } catch (e) {
    console.warn(`[WebSync] ${endpoint} error:`, e && e.message ? e.message : e);
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function getTeamAvgStars(teamId) {
  if (typeof room === "undefined" || !room.getPlayerList) return 0;
  let players = room.getPlayerList().filter((p) => p.id !== 0 && p.team === teamId);
  if (players.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < players.length; i++) {
    let auth = getAuth(players[i].id);
    if (!auth) continue;
    let st = getStats(auth);
    sum += Number((st && st.points) || 0);
  }
  return Math.max(0, Math.round(sum / players.length));
}

function getClanDivision(c) {
  let elo = Number(c && c.elo !== undefined ? c.elo : CLAN_DEFAULT_ELO);
  let count = Array.isArray(c && c.members) ? c.members.length : 0;
  if (count >= 5 && elo >= 1500) return "Elite";
  if (count >= 5 && elo >= 1350) return "Premier";
  if (count >= 5 && elo >= 1200) return "Challenger";
  return "Open";
}

function clanColorToHex(colorVal) {
  if (typeof colorVal === "string" && /^#[0-9a-fA-F]{6}$/.test(colorVal)) return colorVal;
  if (typeof colorVal === "number" && Number.isFinite(colorVal)) {
    return "#" + (colorVal & 0xffffff).toString(16).padStart(6, "0");
  }
  return "#facc15";
}

function inferPosFromDepth(meanPos, teamId) {
  let goalX = getGoalLineX();
  if (!goalX || !Number.isFinite(meanPos) || (teamId !== 1 && teamId !== 2)) return "CM";
  let attDepth = ((teamId === 1 ? 1 : -1) * meanPos) / goalX;
  if (attDepth <= -0.62) return "GK";
  if (attDepth <= -0.30) return "CB";
  if (attDepth <= -0.10) return "CDM";
  if (attDepth <= 0.12) return "CM";
  if (attDepth <= 0.30) return "CAM";
  if (attDepth <= 0.48) return "CF";
  return "ST";
}

function clampCardStat(v) {
  return Math.max(50, Math.min(99, Math.round(v)));
}

function computeCardSnapshot(item, posOverride = null) {
  let games = Math.max(0, Number(item && item.games) || 0);
  let wins = Math.max(0, Number(item && item.wins) || 0);
  let goals = Math.max(0, Number(item && item.goals) || 0);
  let assists = Math.max(0, Number(item && item.assists) || 0);
  let cs = Math.max(0, Number(item && item.cleansheets) || 0);
  let motms = Math.max(0, Number(item && item.motms) || 0);
  let streak = Math.max(0, Number(item && item.winstreak) || 0);
  let stars = Math.max(0, Number(item && item.points) || 0);
  let avgRating = item && item.ratingGames > 0 ? item.ratingSum / item.ratingGames : 6.0;
  let validPos = new Set(["GK", "CB", "CDM", "CM", "CAM", "CF", "ST"]);
  let rawPos = (item && item.lastPos) || posOverride || "CM";
  let primaryPos = validPos.has(rawPos) ? rawPos : "CM";

  let denom = Math.max(5, games);
  let winRate = games > 0 ? wins / games : 0.5;
  let sho = clampCardStat(56 + (goals / denom) * 28 + Math.min(12, stars / 80));
  let pas = clampCardStat(56 + (assists / denom) * 30 + (avgRating - 5.6) * 4);
  let act = clampCardStat(58 + Math.min(24, games * 0.6) + Math.min(10, avgRating - 4));
  let def = clampCardStat(56 + (cs / denom) * 42 + (primaryPos === "GK" || primaryPos === "CB" ? 10 : 0));
  let imp = clampCardStat(56 + (avgRating - 5.2) * 8 + (motms / denom) * 30);
  let clu = clampCardStat(55 + winRate * 20 + Math.min(14, streak * 2.5) + (motms / denom) * 18);

  let ovr = clampCardStat(
    primaryPos === "GK" || primaryPos === "CB"
      ? def * 0.32 + imp * 0.22 + pas * 0.16 + clu * 0.12 + act * 0.12 + sho * 0.06
      : primaryPos === "ST" || primaryPos === "CF"
        ? sho * 0.34 + imp * 0.22 + clu * 0.16 + pas * 0.14 + act * 0.09 + def * 0.05
        : pas * 0.26 + imp * 0.20 + act * 0.18 + sho * 0.14 + def * 0.12 + clu * 0.10
  );

  let topStyle =
    primaryPos === "GK" ? (cs >= 3 ? "Người Nhện" : "Thủ Môn Quét")
    : primaryPos === "CB" ? (def >= pas ? "Bức Tường Thép" : "Trung Vệ Phát Động")
    : primaryPos === "CDM" ? "Máy Quét"
    : primaryPos === "ST" || primaryPos === "CF" ? "Sát Thủ Vòng Cấm"
    : primaryPos === "CAM" ? "Số 10 Cổ Điển"
    : (pas >= def ? "Nhạc Trưởng" : "Box-to-Box");

  return { ovr, primaryPos, topStyle, stats: { SHO: sho, PAS: pas, ACT: act, DEF: def, IMP: imp, CLU: clu } };
}

async function syncRoomStatusToWeb(force = false) {
  if (!WEB_API_URL || !SYNC_API_KEY || typeof room === "undefined" || !room.getPlayerList) return;
  let now = Date.now();
  if (!force && now - lastRoomSyncAt < 2000) return;
  lastRoomSyncAt = now;

  let players = room.getPlayerList().filter((p) => p.id !== 0);
  let scores = typeof room.getScores === "function" ? room.getScores() : null;
  let activePlayers = players.filter((p) => p.team === 1 || p.team === 2).length;
  let afkPlayers = typeof afkList !== "undefined" ? players.filter((p) => afkList.has(p.id)).length : 0;
  let spectators = players.filter((p) => p.team === 0 && (typeof afkList === "undefined" || !afkList.has(p.id))).length;
  let stadiumName = (typeof stadium !== "undefined" && stadium && stadium.name) ? stadium.name : "5v5";
  let liveUrl = (typeof global !== "undefined" && global.LIVE_ROOM_URL) ? global.LIVE_ROOM_URL : null;

  await postToWebApi("/api/room-status", {
    room_name: ROOM_NAME,
    room_url: liveUrl,
    mode: typeof MODE !== "undefined" ? MODE : "pick",
    stadium: stadiumName,
    is_playing: Boolean(scores),
    red_score: scores ? scores.red : 0,
    blue_score: scores ? scores.blue : 0,
    elapsed_seconds: scores ? Math.round(scores.time || 0) : 0,
    active_players: activePlayers,
    spectators,
    afk_players: afkPlayers,
    red_avg_elo: getTeamAvgStars(1),
    blue_avg_elo: getTeamAvgStars(2),
  });
}

async function syncClansToWeb() {
  if (!WEB_API_URL || !SYNC_API_KEY || typeof clans === "undefined") return;
  let list = Object.keys(clans).map((tag) => {
    let c = clans[tag] || {};
    let members = Array.isArray(c.members) ? c.members : [];
    return {
      tag,
      name: c.name || tag,
      icon: c.icon || "🔰",
      color_hex: clanColorToHex(c.color),
      division: getClanDivision(c),
      elo: Math.round(Number(c.elo ?? CLAN_DEFAULT_ELO)),
      legacy_stars: Math.max(0, Math.round(Number(c.exp ?? 0))),
      leader_auth: c.leader || "system",
      member_count: members.length,
      rivals: Array.isArray(c.rivals) ? c.rivals : [],
      trophies: Array.isArray(c.trophies) ? c.trophies : [],
      slogan: c.motd || c.slogan || null,
    };
  });
  if (list.length > 0) {
    await postToWebApi("/api/clans/sync", { clans: list });
  }
}

function scheduleClanSync() {
  if (!WEB_API_URL || !SYNC_API_KEY) return;
  if (clanSyncTimer) clearTimeout(clanSyncTimer);
  clanSyncTimer = setTimeout(() => { syncClansToWeb(); }, 2000);
}

async function syncAllPlayersToWeb() {
  if (!WEB_API_URL || !SYNC_API_KEY || typeof localStorage === "undefined") return;
  const skipPrefixes = ["setting_", "last_"];
  const skipExact = new Set([
    "bans", "daily_stats", "monthly_stats", "current_month_key", "monthly_seeded_2026_12",
    "haxball_clans", "haxball_clan_proposals", "yellow_cards", "starting_month",
    "player_mutes", "player_bans", "player_warnings", "daily_vip_guests"
  ]);
  let batch = [];

  for (let i = 0; i < localStorage.length; i++) {
    let key = localStorage.key(i);
    if (!key || skipExact.has(key) || skipPrefixes.some((p) => key.startsWith(p))) continue;
    try {
      let raw = localStorage.getItem(key);
      if (!raw || raw[0] !== "{") continue;
      let parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || typeof parsed.points !== "number" || typeof parsed.name !== "string" || !parsed.name) continue;
      let stars = Math.max(0, Math.round(parsed.points || 0));
      let eloProxy = Math.max(100, 1200 + stars);
      let avgRating = parsed.ratingGames > 0 ? Number((parsed.ratingSum / parsed.ratingGames).toFixed(1)) : 6.0;
      let card = computeCardSnapshot(parsed);
      let cs = card.stats;
      let fullUnlock = isSuperAdminPlayer(null, key);

      batch.push({
        auth: key,
        name: parsed.name,
        elo: eloProxy,
        peak_elo: eloProxy,
        stars,
        owned_effects: getUnlockedEffectIds(stars, fullUnlock),
        equipped_effect: typeof parsed.goalEffect === "number" ? parsed.goalEffect : null,
        clan_tag: parsed.clan || null,
        primary_pos: card.primaryPos,
        top_style: card.topStyle,
        card_ovr: card.ovr,
        stat_sho: cs.SHO,
        stat_pas: cs.PAS,
        stat_act: cs.ACT,
        stat_def: cs.DEF,
        stat_imp: cs.IMP,
        stat_clu: cs.CLU,
        games_5v5: Math.max(0, Math.round(parsed.games || 0)),
        wins: Math.max(0, Math.round(parsed.wins || 0)),
        goals: Math.max(0, Math.round(parsed.goals || 0)),
        assists: Math.max(0, Math.round(parsed.assists || 0)),
        clean_sheets: Math.max(0, Math.round(parsed.cleansheets || 0)),
        motms: Math.max(0, Math.round(parsed.motms || 0)),
        winstreak: Math.max(0, Math.round(parsed.winstreak || 0)),
        avg_rating: avgRating,
      });
    } catch (_) {}
  }

  for (let i = 0; i < batch.length; i += 100) {
    await postToWebApi("/api/players/sync", { players: batch.slice(i, i + 100) });
  }
}

async function syncMatchToWeb(evalData, matchTime) {
  if (!WEB_API_URL || !SYNC_API_KEY || !evalData || !evalData.players) return;
  let teamStats = typeof game !== "undefined" && game.getStats ? game.getStats() : { xg: [0, 0] };
  let enrichedPlayers = Object.entries(evalData.players).map(([auth, ev]) => {
    let report = ev.report || {};
    let updated = getStats(auth);
    let pos = inferPosFromDepth(report.meanPosition, ev.teamId);
    if (updated) {
      updated.lastPos = pos;
      delete updated.auth;
      localStorage.setItem(auth, JSON.stringify(updated));
    }
    let stars = Math.max(0, Math.round((updated && updated.points) || ev.finalPoints || 0));
    let eloAfter = Math.max(100, 1200 + stars);
    let eloBefore = Math.max(100, eloAfter - Math.round(ev.pointsEarned || 0));
    let avgRating = updated && updated.ratingGames > 0
      ? Number((updated.ratingSum / updated.ratingGames).toFixed(1))
      : Number(ev.matchRating.toFixed(1));
    let card = computeCardSnapshot(updated || {}, pos);
    let fullUnlock = isSuperAdminPlayer(null, auth);

    return {
      auth,
      name: report.name || (updated && updated.name) || auth,
      team: ev.teamId,
      clan: (updated && updated.clan) || null,
      eloBefore,
      eloDelta: Math.round(ev.pointsEarned || 0),
      eloAfter,
      position: pos,
      mainZone: pos === "GK" ? "Vòng cấm nhà" : pos === "CB" || pos === "CDM" ? "Sân nhà" : pos === "ST" || pos === "CF" ? "Sân khách" : "Giữa sân",
      playstyle: card.topStyle,
      rating: Number(ev.matchRating.toFixed(1)),
      starsEarned: Math.round(ev.pointsEarned || 0),
      totalStars: stars,
      peakElo: eloAfter,
      games5v5: Math.max(0, Math.round((updated && updated.games) || 0)),
      wins: Math.max(0, Math.round((updated && updated.wins) || 0)),
      goals: Math.max(0, Math.round((updated && updated.goals) || 0)),
      assists: Math.max(0, Math.round((updated && updated.assists) || 0)),
      cleanSheets: Math.max(0, Math.round((updated && updated.cleansheets) || 0)),
      motms: Math.max(0, Math.round((updated && updated.motms) || 0)),
      winstreak: Math.max(0, Math.round((updated && updated.winstreak) || 0)),
      avgRating,
      ownedEffects: getUnlockedEffectIds(stars, fullUnlock),
      equippedEffect: updated && typeof updated.goalEffect === "number" ? updated.goalEffect : null,
      card,
      stats: {
        goals: report.goals || 0,
        assists: report.assists || 0,
        preAssists: 0,
        passes: report.passes || 0,
        progressivePasses: report.progressivePasses || 0,
        stoppedShots: report.stoppedShots || 0,
        interceptions: 0,
        clearances: report.clearances || 0,
        touches: report.touches || 0,
        xg: Number((report.xg || 0).toFixed(2)),
        xgPrevented: Number((report.xgPrevented || 0).toFixed(2)),
      },
    };
  });

  await postToWebApi("/api/matches/sync", {
    timestamp: new Date().toISOString(),
    stadium: (stadium && stadium.name) || "5v5",
    score: prevScore,
    winner: prevWinner,
    matchTime: Math.round(matchTime || 0),
    isClanWar: Boolean(evalData.isClanWar),
    teamClans: evalData.teamClans || {},
    teamAvgElos: { 1: getTeamAvgStars(1), 2: getTeamAvgStars(2) },
    xg: teamStats.xg || [0, 0],
    motmAuth: evalData.motmAuth || null,
    players: enrichedPlayers,
  });
  await syncClansToWeb();
  await syncRoomStatusToWeb(true);
}

if (typeof global !== "undefined") {
  global.syncRoomStatusToWeb = syncRoomStatusToWeb;
}

if (WEB_API_URL && SYNC_API_KEY && typeof process !== "undefined") {
  setTimeout(() => {
    syncRoomStatusToWeb(true);
    syncClansToWeb();
    syncAllPlayersToWeb();
  }, 5000);
  setInterval(() => {
    syncRoomStatusToWeb(false);
  }, 10000);
}

// =========================================================================
// 🌐 TÍNH NĂNG NHẬN TIN NHẮN TỪ DISCORD VÀO GAME
// =========================================================================
const DISCORD_BOT_TOKEN = getEnv("DISCORD_BOT_TOKEN");
const DISCORD_CHANNEL_ID = getEnv("DISCORD_CHANNEL_ID");

try {
  if (typeof process !== "undefined") {
    const { Client, GatewayIntentBits, Options } = require('discord.js');
    const clientOpts = {
      intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent]
    };
    if (Options && typeof Options.cacheWithLimits === "function") {
      clientOpts.makeCache = Options.cacheWithLimits({
        ...Options.DefaultMakeCacheSettings,
        MessageManager: 0,
        PresenceManager: 0,
        ReactionManager: 0,
        ReactionUserManager: 0,
        GuildMemberManager: 0,
        UserManager: 0,
        ThreadManager: 0,
        VoiceStateManager: 0,
        StageInstanceManager: 0,
        GuildScheduledEventManager: 0,
      });
    }
    const discordClient = new Client(clientOpts);

    discordClient.on('messageCreate', message => {
      if (message.author.bot) return; // Bỏ qua tin nhắn của bot
      if (message.channelId === DISCORD_CHANNEL_ID) {
        const text = message.content.trim().toLowerCase();
        if (text === '!xemchat') {
          isDiscordChatEnabled = true;
          message.reply('✅ Đã BẬT theo dõi chat: Tin nhắn trong game sẽ được chuyển tiếp lên đây!');
          return;
        }
        if (text === '!tatchat') {
          isDiscordChatEnabled = false;
          message.reply('🚫 Đã TẮT theo dõi chat: Dừng nhận tin nhắn từ game.');
          return;
        }

        if (typeof room !== 'undefined' && room.sendChat) {
          // Đẩy tin nhắn vào Haxball
          room.sendAnnouncement(`[ADMIN]: ${message.content}`, null, 0xFFD700, "bold", 2);
        }
      }
    });

    if (DISCORD_BOT_TOKEN && DISCORD_BOT_TOKEN !== "") {
      discordClient.login(DISCORD_BOT_TOKEN).then(() => {
        console.log("✅ Đã kết nối Discord Bot (Nhận tin nhắn) thành công!");
      }).catch(err => {
        console.error("❌ Lỗi đăng nhập Discord Bot:", err);
      });
    }
  }
} catch (e) {
  console.log("⚠️ Bạn chưa cài discord.js, hãy mở CMD chạy lệnh: npm install discord.js");
}

