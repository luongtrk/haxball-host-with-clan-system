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
const WEB_SITE_URL = getEnv("WEB_SITE_URL", "https://haxlor.vercel.app").replace(/\/+$/, "");
const SYNC_ALL_ON_BOOT = getEnv("SYNC_ALL_ON_BOOT") === "true";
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
const ROOM_NAME = `⚪ 𝙃𝘼𝙓𝙇𝙊𝙍 5v5 | Futsal Lỏ`;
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

const STREAK_MILESTONE = 3;
const BOUNTY_MIN_STREAK = 4;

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
    this.elo = 1200;
    this.peakElo = 1200;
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
    this.saveHighlights = [];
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
    this.saveHighlights = [];
    this.penalty.clear();
    this.teams[1].resetStats();
    this.teams[2].resetStats();
    this.scoreSnapshot = { 1: 0, 2: 0 };
    this.matchDuration = 0;
  }
};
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
  kit: [kitFunc, ["rand", "pick"], ROLE.PLAYER, false],
  kt: [kitFunc, ["rand", "pick"], ROLE.PLAYER, false],
  top: [checkTopFunc, ["rand", "pick"], ROLE.PLAYER, false],
  report: [reportFunc, ["rand", "pick"], ROLE.PLAYER, false], // Lệnh báo cáo lỗi room

  web: [webFunc, ["rand", "pick"], ROLE.PLAYER, false],
  link: [linkFunc, ["rand", "pick"], ROLE.PLAYER, false],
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
var kitLockedByTeam = { 1: false, 2: false };
var lastPreMatchKitTimeByTeam = { 1: 0, 2: 0 };
const RS_KIT_EARLY_WINDOW_SECONDS = 30;
const RS_KIT_PREMATCH_COOLDOWN_MS = 15000;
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
var chatSpamState = new Map();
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
var currentStadium = null;

var room = HBInit({
  roomName: ROOM_NAME,
  maxPlayers: 30,
  playerName: "BLV Niko Bellic",
  public: PUBLIC,
  geo: { "code": "VN", "lat": 21.0285, "lon": 105.8542 },
  token: window.HAXBALL_TOKEN // <--- SỬA LẠI ĐÚNG NHƯ THẾ NÀY
});

// Shared RS LOR cosmetics/effect engine (self-contained inside ./rs/)
const rsGameState = typeof require === "function" ? require("./rs/gameState") : null;
const rsSettings = typeof require === "function" ? require("./rs/settings") : null;
const rsGoalEffect = typeof require === "function" ? require("./rs/goalEffect") : null;
const rsKitEffect = typeof require === "function" ? require("./rs/kitEffect") : null;
const rsRoomEntry = typeof require === "function" ? require("./rs/roomEntry") : null;
const rsUtils = typeof require === "function" ? require("./rs/utils") : null;
if (rsGameState) rsGameState.room = room;

function syncRsPenaltyFlag() {
  if (rsGameState) rsGameState.isTakingPenalty = Boolean(typeof isTakingPenalty !== "undefined" && isTakingPenalty);
}

function cleanupEffectDiscs() {
  if (rsGoalEffect && typeof rsGoalEffect.cleanupEffects === "function") {
    rsGoalEffect.cleanupEffects(true);
  }
  if (rsKitEffect && typeof rsKitEffect.cleanupKitEffects === "function") {
    rsKitEffect.cleanupKitEffects(true);
  }
}

function applyCurrentTeamKits() {
  if (!rsGameState || typeof room === "undefined" || !room.setTeamColors) return;
  const r = rsGameState.currentRedKit;
  const b = rsGameState.currentBlueKit;
  if (r) room.setTeamColors(1, r.angle, r.textColor, r.colors);
  if (b) room.setTeamColors(2, b.angle, b.textColor, b.colors);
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

  if (typeof isRecordingActive !== "undefined" && isRecordingActive && !isPaused) {
    futsalRecordingTicks++;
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
  if (!WEB_SITE_URL || room.getPlayerList().length === 0) return;
  room.sendAnnouncement(
    `🌐 Web HAXLOR (${WEB_SITE_URL}) — Đăng ký tài khoản & gõ "!link <mã>" để nhận Xu, Battle Pass, Shop & Clan dùng chung cả 5v5 và 6v6! (gõ !web)`,
    null, 0x00E5FF, "small-bold", 0
  );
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

  // Phân tích Stadium và đệm thêm disc ảo 30..79 cho hiệu ứng bàn thắng RS LOR (giữ nguyên toàn bộ hình học & vật lý sân)
  let parsedStadium = JSON.parse(_stadium[0]);
  if (name !== "training" && name !== "penalty") {
    if (!Array.isArray(parsedStadium.discs)) parsedStadium.discs = [];
    while (parsedStadium.discs.length < 80) {
      parsedStadium.discs.push({
        pos: [10000, 10000],
        radius: 0,
        invMass: 0,
        bCoef: 0,
        cMask: [],
        cGroup: [],
        color: "transparent"
      });
    }
    room.setCustomStadium(JSON.stringify(parsedStadium));
  } else {
    room.setCustomStadium(_stadium[0]);
  }
  room.setScoreLimit(_stadium[1]);
  room.setTimeLimit(_stadium[2]);

  currentStadium = name;
  stadium.name = name;

  if (parsedStadium.goals && parsedStadium.goals.length != 0) {
    stadium.goalLine.x = Math.abs(parsedStadium.goals[0].p0[0]);
    stadium.goalLine.y = Math.abs(parsedStadium.goals[0].p0[1]);
  };
  stadium.ballRadius = (parsedStadium.ballPhysics && parsedStadium.ballPhysics.radius) || 10;
  stadium.playerRadius = (parsedStadium.playerPhysics && parsedStadium.playerPhysics.radius) || 15;

  if (rsSettings) {
    rsSettings.mapBounds.x = stadium.goalLine.x || (parsedStadium.bg && parsedStadium.bg.width) || 800;
    rsSettings.mapBounds.y = (parsedStadium.bg && parsedStadium.bg.height) || 350;
    rsSettings.defaults.playerRadius = stadium.playerRadius;
    rsSettings.defaults.ballRadius = stadium.ballRadius;
  }
  if (name !== "penalty") {
    applyCurrentTeamKits();
  }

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
    let elo = getPlayerElo(getStats(getAuth(player.id)));
    if (elo < highest) continue;
    bestPlayer = player;
    highest = elo;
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

function webFunc(value, player) {
  if (!WEB_SITE_URL) {
    room.sendAnnouncement("❌ Web hiện chưa được cấu hình.", player.id, 0xFF4444, "small-bold", 0);
    return false;
  }
  room.sendAnnouncement(
    `🌐 WEB HAXLOR: ${WEB_SITE_URL} (Đăng ký & gõ !link <mã> để nhận Xu, Shop & Battle Pass)\n🃏 Rank Card: ${WEB_SITE_URL}/stats/cards?mode=futsal | 🛡️ Clan: ${WEB_SITE_URL}/clans | 🏆 Vinh Danh: ${WEB_SITE_URL}/hall-of-fame?mode=futsal | ✨ Shop: ${WEB_SITE_URL}/shop`,
    player.id, 0x00E5FF, "bold", 1
  );
  return false;
}
function formatEloSup(elo) {
  const val = String(Math.round(Number.isFinite(elo) ? elo : DEFAULT_ELO));
  if (typeof rsUtils !== "undefined" && rsUtils && typeof rsUtils.toSuperscript === "function") {
    return rsUtils.toSuperscript(val);
  }
  const map = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻" };
  return val.replace(/[0-9-]/g, (ch) => map[ch] || ch);
}

function showSpecTable() {
  if (!isPicking) return;
  const capId = captains[pickTurn];
  if (!capId) return;

  let playerList = getSpectators().map((player, index) => {
    let auth = getAuth(player.id);
    let clanPrefix = "";
    let elo = DEFAULT_ELO;

    if (auth) {
      let stats = getStats(auth);
      elo = getPlayerElo(stats);
      const wpSpec = webProfileByAuth.get(auth);
      if (wpSpec && wpSpec.cosmetics && wpSpec.cosmetics.clanTag) {
        clanPrefix = `${formatFutsalClanTag(wpSpec.cosmetics.clanTag, wpSpec.cosmetics.clanTagFrame, wpSpec.cosmetics.clanTagEmblem)} `;
      }
    }

    return `[#${index + 1}] ${clanPrefix}${player.name}${formatEloSup(elo)}`;
  });

  let table = " ".repeat(85) + "DANH SÁCH DỰ BỊ\n" + "_".repeat(150) + "\n" + playerList.join("  •  ") + "\n" + "_".repeat(150);
  room.sendAnnouncement(table, captains[pickTurn], BLUE, "small-bold", 2);
  room.sendAnnouncement("Gõ số hoặc @tên để chọn (gõ 0 để tự chọn người ELO cao nhất).", captains[pickTurn], YELLOW, "small", 0);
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
const AUTO_BAN_INSULTS_NAME = buildInsultMatcher(AUTO_BAN_INSULTS);

function getAutoBanReason(text) {
  const raw = (text || "").toLowerCase();
  const normalized = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  const spaced = normalized.replace(/[^a-z0-9]+/g, " ").trim();

  if (compact.includes("haxballapp") || compact.includes("haxballstore") || compact.includes("universalhax")) {
    return "Tên người chơi bị cấm (haxball.app / haxball.store / universalhax)";
  }

  if (
    raw.includes("///") ||
    raw.includes("hồ chó") ||
    raw.includes("bác hồ chó") ||
    /\bho cho\b/.test(spaced) ||
    AUTO_BAN_DIRECT_COMPACT.some(kw => compact.includes(kw)) ||
    AUTO_BAN_DIRECT_SPACED_REGEXES.some(re => re.test(spaced))
  ) {
    return "Tên người chơi vi phạm nội quy (xúc phạm lãnh tụ / Đảng / phản quốc)";
  }

  const hasTarget = AUTO_BAN_TARGETS_NAME.some(t =>
    t.re ? t.re.test(spaced) : (spaced.includes(t.str) || compact.includes(t.str))
  );
  if (!hasTarget) return null;

  const hasInsult = AUTO_BAN_INSULTS_NAME.some(ins =>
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
  room.sendAnnouncement("Cầu thủ đã không thực hiện penalty trong thời gian quy định", null, YELLOW, "small", 0);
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
function recordFutsalSaveHighlight(keeperName, defTeam, shotSpeedPxPerTick, distToOwnGoal) {
  if (!isRecordingActive || !game || !Array.isArray(game.saveHighlights) || game.saveHighlights.length >= 15) return;
  const shotSpeedKmh = Math.round(((shotSpeedPxPerTick * 60) / 37) * 3.6 * 10) / 10;
  if (!Number.isFinite(shotSpeedKmh) || shotSpeedKmh < 60 || distToOwnGoal > 260) return;
  const scores = typeof room.getScores === "function" ? room.getScores() : null;
  const timeNow = scores ? scores.time : game.matchDuration;
  const seekSec = Math.max(0, Math.floor(futsalRecordingTicks / 60) - 5);
  game.saveHighlights.push({
    type: "big_save",
    title: "Cứu thua xuất thần",
    player: String(keeperName || "Thủ môn").slice(0, 40),
    assist: null,
    team: defTeam,
    timeSec: Math.max(0, Math.floor(timeNow || 0)),
    seekSec,
    speedKmh: shotSpeedKmh,
    distMeters: null,
    scoreText: scores ? `${scores.red}-${scores.blue}` : null,
    hypeScore: Math.min(95, 72 + Math.round((shotSpeedKmh - 60) * 0.5)),
  });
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
    recordFutsalSaveHighlight(player.name, currKick.team, prevKick.speed, distToOwnGoal);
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
        recordFutsalSaveHighlight(p.name, defTeam, last.speed, distToOwnGoal);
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

  room.sendAnnouncement(`${newCaptain.name} đã được chọn làm đội trưởng của ${TEAM_NAMES[teamId]}`, null, GREEN, "small", 0);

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
  top: "!top — Lấy link Vinh Danh Tuần & Tháng 5v5 trên Web HAXLOR",
  kit: "!kit (kt) — Đổi áo đấu (Kit) đã trang bị từ Shop Web HAXLOR",
  kt: "!kt — Viết tắt của !kit (đổi áo đấu từ Shop Web HAXLOR)",

  web: "!web — Lấy link Web HAXLOR xem BXH, Rank Card, Shop, Replay & Clan",
  link: "!link <mã 6 số> — Liên kết tài khoản Web HAXLOR (chỉ cần link 1 lần cho cả 6v6 & 5v5)",
  t: "!t <nội dung> — Chat riêng với đồng đội cùng team (Đỏ / Xanh / Khán giả)",
  discord: "!discord — Lấy link Discord của phòng",
  report: "!report <mô tả> — Báo cáo lỗi room cho Admin",
  bye: "!bb — Rời phòng nhanh",
  bb: "!bb — Rời phòng nhanh",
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
    ["📊 Cá nhân", ["stat", "rankcard", "rc", "rank", "top", "kit", "kt", "link"]],
    ["💬 Khác", ["t", "web", "help", "discord", "report", "bb", "login"]],
    ["🛡️ Quản trị", ["yellow", "clearyellow", "mute", "unmute", "clearmutes", "ban", "bans", "unban", "clearbans", "lock", "unlock", "assigncap"]],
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

function applyResolvedKit(targetTeam, kitItem) {
  if (!rsKitEffect || !rsGameState) return null;
  const opponentKit = targetTeam === 1 ? rsGameState.currentBlueKit : rsGameState.currentRedKit;
  const resolved = rsKitEffect.resolveSingleTeamKit(kitItem, targetTeam, opponentKit);
  const defaultStyle =
    kitItem.rarity === "Legendary" ? "royal_legend"
    : kitItem.rarity === "Epic" ? "flash_invert"
    : kitItem.rarity === "Rare" ? "sweep"
    : "pulse";
  const effectStyle = (kitItem.kitEffect && kitItem.kitEffect.style) || defaultStyle;
  const hasDisc = Boolean(kitItem.kitEffect && kitItem.kitEffect.hasDisc);

  const nextKit = {
    name: resolved.displayName,
    angle: resolved.kit.angle,
    textColor: resolved.kit.textColor,
    colors: resolved.kit.colors,
    isCustom: true,
    clanId: null,
    rarity: kitItem.rarity,
    effectStyle,
    hasDisc,
    sourceKitItem: kitItem,
  };
  const nextGk = {
    name: "GK " + resolved.displayName,
    angle: resolved.gkKit.angle,
    textColor: resolved.gkKit.textColor,
    colors: resolved.gkKit.colors,
  };

  if (targetTeam === 1) {
    rsGameState.currentRedKit = nextKit;
    rsGameState.currentRedGkKit = nextGk;
  } else {
    rsGameState.currentBlueKit = nextKit;
    rsGameState.currentBlueGkKit = nextGk;
  }

  rsKitEffect.cancelTeamKitEffect(targetTeam);
  room.setTeamColors(targetTeam, resolved.kit.angle, resolved.kit.textColor, resolved.kit.colors);
  return { resolved, hasDisc };
}

function kitFunc(value, player) {
  const auth = getAuth(player.id);
  if (!auth) return false;
  if (player.team !== 1 && player.team !== 2) {
    room.sendAnnouncement("❌ Hãy vào đội Đỏ hoặc đội Xanh trước khi dùng !kit để đổi áo cho đội mình.", player.id, RED, "small-bold", 0);
    return false;
  }

  (async () => {
    try {
      let wp = webProfileByAuth.get(auth);
      if (!wp || !wp._fetchedAt || Date.now() - wp._fetchedAt > 15000) {
        const refreshed = await fetchWebProfile(auth, null);
        if (refreshed) wp = refreshed;
      }
      if (!room.getPlayer(player.id)) return;
      if (!wp || !wp.linked) {
        room.sendAnnouncement("Bạn cần liên kết tài khoản Web (!link <mã 6 số>) để sử dụng trang phục (Kit).", player.id, YELLOW, "small-bold", 0);
        return;
      }
      const kitItem = wp.cosmetics && wp.cosmetics.kit ? wp.cosmetics.kit : null;
      if (!kitItem || !kitItem.kitData) {
        room.sendAnnouncement("Bạn chưa trang bị bộ Kit nào từ Kho đồ Web HAXLOR.", player.id, YELLOW, "small-bold", 0);
        return;
      }

      const curP = room.getPlayer(player.id);
      if (!curP || (curP.team !== 1 && curP.team !== 2)) {
        room.sendAnnouncement("❌ Hãy vào đội Đỏ hoặc đội Xanh trước khi dùng !kit để đổi áo cho đội mình.", player.id, RED, "small-bold", 0);
        return;
      }
      const activeTeam = curP.team;
      const activeLabel = activeTeam === 1 ? "ĐỎ" : "XANH";
      const scores = room.getScores();
      const inMatch = scores !== null && (!stadium || stadium.name !== "training");
      if (isTakingPenalty) {
        room.sendAnnouncement("❌ Không thể đổi Kit trong loạt sút luân lưu (Penalty).", player.id, RED, "small-bold", 0);
        return;
      }
      if (inMatch) {
        if (kitLockedByTeam[activeTeam]) {
          room.sendAnnouncement(`❌ Màu áo đội ${activeLabel} đã được chọn trong trận này rồi.`, player.id, RED, "small-bold", 0);
          return;
        }
        const inPlay = isPlaying && !isPaused;
        if (scores.time > RS_KIT_EARLY_WINDOW_SECONDS && inPlay) {
          room.sendAnnouncement("❌ Chỉ được đổi Kit trong 30 giây đầu trận hoặc khi bóng chết (vừa ghi bàn / tạm dừng).", player.id, RED, "small-bold", 0);
          return;
        }
      } else {
        const remMs = RS_KIT_PREMATCH_COOLDOWN_MS - (Date.now() - lastPreMatchKitTimeByTeam[activeTeam]);
        if (remMs > 0) {
          room.sendAnnouncement(`⏳ Đợi ${Math.ceil(remMs / 1000)}s nữa trước khi đổi lại áo đội ${activeLabel}.`, player.id, YELLOW, "small-bold", 0);
          return;
        }
      }

      const applied = applyResolvedKit(activeTeam, kitItem);
      if (!applied) {
        room.sendAnnouncement("❌ Lỗi khi thay đổi màu áo.", player.id, RED, "small-bold", 0);
        return;
      }
      if (inMatch) kitLockedByTeam[activeTeam] = true;
      else lastPreMatchKitTimeByTeam[activeTeam] = Date.now();

      const clashNote =
        applied.resolved.reason === "alternate" ? " (tự đổi bản phụ chống trùng màu đối thủ)"
        : applied.resolved.reason === "fallback" ? " (tự đổi màu tương phản chống trùng màu đối thủ)"
        : "";
      const discNote = applied.hasDisc ? " • ✦ Kit + Disc" : "";
      room.sendAnnouncement(
        `👕 ${curP.name} đã đổi áo đội ${activeLabel} thành [${applied.resolved.displayName}]${clashNote} • GK Pen đã cập nhật${discNote}!`,
        null, 0xD6CEDB, "small", 0
      );
    } catch (e) {
      if (room.getPlayer(player.id)) {
        room.sendAnnouncement("❌ Lỗi khi thay đổi màu áo.", player.id, RED, "small-bold", 0);
      }
    }
  })();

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

  room.sendAnnouncement(`📊 ${showPlayer.name} — ${getPlayerElo(item)} ELO (${getEloRank(getPlayerElo(item)).label})`, player.id, BLUE, "bold", 0);
  room.sendAnnouncement(`│⚽ ${item.goals}  🤝 ${item.assists}  OG ${item.ownGoals}  🧤 ${item.cleansheets}  🏅 ${item.motms}
│Trận: ${item.games}  |  Thắng: ${item.getWinRate()}%  |  Đỉnh: ${item.peakElo || getPlayerElo(item)} ELO
│Vinh danh Tuần/Tháng: ${WEB_SITE_URL}/hall-of-fame?mode=futsal`, player.id, BLUE, "small-bold", 0);
  return false;
}

const rcCooldowns = new Map();

function rankCardFunc(value, player) {
  const now = Date.now();
  const prevAt = rcCooldowns.get(player.id) || 0;
  if (now - prevAt < 5000) {
    room.sendAnnouncement("⏳ Vui lòng đợi vài giây trước khi dùng lại !rc.", player.id, YELLOW, "small", 0);
    return false;
  }
  rcCooldowns.set(player.id, now);
  if (rcCooldowns.size > 200) {
    const oldest = rcCooldowns.keys().next().value;
    if (oldest !== undefined) rcCooldowns.delete(oldest);
  }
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
  let displayName = item.name || showPlayer.name;
  let webHint = WEB_API_URL ? `\nXem thẻ: ${WEB_SITE_URL}/stats/cards?mode=futsal` : "";

  const sendCard = (name, card, eloVal, avgRatingVal) => {
    if (!room.getPlayer(player.id)) return;
    const avgStr = Number.isFinite(Number(avgRatingVal)) ? Number(avgRatingVal).toFixed(1) : "6.0";
    room.sendAnnouncement(
      `Rank Card ${name}: OVR ${card.ovr} [${card.primaryPos} - ${card.topStyle}] | ${Math.round(eloVal)} ELO | TB ${avgStr}/10\n` +
      `SHO ${card.stats.SHO}  PAS ${card.stats.PAS}  ACT ${card.stats.ACT}  DEF ${card.stats.DEF}  IMP ${card.stats.IMP}  CLU ${card.stats.CLU}${webHint}`,
      player.id,
      BLUE,
      "small-bold",
      0
    );
  };

  const sendLocalFallback = () => {
    let card = computeCardSnapshot(item);
    let avgRating = item.ratingGames > 0 ? item.ratingSum / item.ratingGames : 6.0;
    sendCard(displayName, card, getPlayerElo(item), avgRating);
  };

  const cachedWp = webProfileByAuth.get(targetAuth);
  if (!WEB_API_URL || !SYNC_API_KEY || typeof fetch !== "function" || (cachedWp && cachedWp.linked === false)) {
    sendLocalFallback();
    return false;
  }

  // Giữ rankCardFunc đồng bộ trả về false để ẩn !rc khỏi chat công khai
  (async () => {
    let timer = null;
    try {
      if (!syncedLinkedAuths.has(targetAuth)) {
        const syncRes = await postToWebApi("/api/players/sync", {
          players: [buildFutsalPlayerSyncPayload(targetAuth, item, showPlayer.name)],
        });
        if (syncRes && syncRes.ok) {
          if (syncedLinkedAuths.size > 5000) syncedLinkedAuths.clear();
          syncedLinkedAuths.add(targetAuth);
        }
      }
      let opts = { headers: { "x-sync-key": SYNC_API_KEY } };
      if (typeof AbortController !== "undefined") {
        let controller = new AbortController();
        timer = setTimeout(() => controller.abort(), 2500);
        opts.signal = controller.signal;
      }
      const res = await fetch(
        `${WEB_API_URL}/api/player-profile?auth=${encodeURIComponent(targetAuth)}&name=${encodeURIComponent(showPlayer.name || "")}`,
        opts
      );
      if (res.ok) {
        const data = await res.json();
        data._fetchedAt = Date.now();
        webProfileByAuth.set(targetAuth, data);
        if (data && data.linked && data.futsalCard) {
          sendCard(displayName, data.futsalCard, data.futsalCard.elo, data.futsalCard.avgRating);
          return;
        }
      }
    } catch (_) {
    } finally {
      if (timer) clearTimeout(timer);
    }
    if (cachedWp && cachedWp.linked && cachedWp.futsalCard) {
      sendCard(displayName, cachedWp.futsalCard, cachedWp.futsalCard.elo, cachedWp.futsalCard.avgRating);
      return;
    }
    sendLocalFallback();
  })();
  return false;
}

function showRankingsFunc(value, player) {
  let playerList = getPlayerStats();
  if (playerList.length == 0) {
    room.sendAnnouncement("Chưa có dữ liệu.", player.id, RED);
    return false;
  };

  let myAuth = getAuth(player.id);
  const myRankText = (list) => {
    let idx = list.findIndex(stats => stats.auth == myAuth);
    return idx >= 0 ? `#${idx + 1}` : "-";
  };

  playerList.sort((a, b) => {
    const ea = getPlayerElo(a);
    const eb = getPlayerElo(b);
    return ea == eb ? (b.goals + b.assists - a.goals - a.assists) : (eb - ea);
  });
  let msg = `🏆 ELO (5v5 FUTSAL): ${playerList.slice(0, 5).map((p, i) => `${i + 1}.${p.name} (${getPlayerElo(p)})`).join(" • ")} [${myRankText(playerList)}]`;

  playerList.sort((a, b) => (a.goals == b.goals) ? (b.assists - a.assists) : (b.goals - a.goals));
  msg += `\n⚽ BÀN: ${playerList.slice(0, 5).map((p, i) => `${i + 1}.${p.name} (${p.goals})`).join(" • ")} [${myRankText(playerList)}]`;

  playerList.sort((a, b) => (a.assists == b.assists) ? (b.goals - a.goals) : (b.assists - a.assists));
  msg += `\n👟 KIẾN TẠO: ${playerList.slice(0, 5).map((p, i) => `${i + 1}.${p.name} (${p.assists})`).join(" • ")} [${myRankText(playerList)}] | Vinh danh Tuần/Tháng: ${WEB_SITE_URL}/hall-of-fame?mode=futsal`;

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
    if (isPicking) room.sendAnnouncement(`⚠️ Đội trưởng ${TEAM_NAMES[isCap]} đã xin ra ghế dự bị. Đang chuyển quyền cho người khác...`, null, YELLOW, "small", 0);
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
  room.sendAnnouncement(msg, null, RED, "small-bold", 0);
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

  const stripDiacritics = (s) =>
    String(s || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/gi, "d")
      .toLowerCase();

  let typeFilter = null;
  if (tokens.length > 0) {
    let head = stripDiacritics(tokens[0]);
    if (head === "vv" || head === "vinhvien" || head === "perm") {
      typeFilter = "perm";
      tokens.shift();
    } else if (head === "tam" || head === "temp" || head === "thoihan") {
      typeFilter = "temp";
      tokens.shift();
    }
  }

  let rawQuery = tokens.join(" ").replace(/^@/, "").trim();
  let normQuery = stripDiacritics(rawQuery).replace(/_/g, " ").trim();

  let filtered = entries.filter(e => {
    if (typeFilter === "perm" && e.isTemp) return false;
    if (typeFilter === "temp" && !e.isTemp) return false;
    if (normQuery) {
      let normName = stripDiacritics(e.name).replace(/_/g, " ");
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
      if (isPicking) room.sendAnnouncement(`⚠️ Đội trưởng ${TEAM_NAMES[isCap]} đã treo máy (AFK). Đang chuyển quyền cho người khác...`, null, YELLOW, "small", 0);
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
    room.sendAnnouncement(`Một bàn phản lưới nhà do sai lầm của ${getTag(shot.player.name)}`, null, 0xF87171, "small", 0);
    return;
  }

  let ballPosition = room.getBallPosition();
  let shooterStats = getGameStatsByAuth(team, shot.auth, shot.player.name);
  let comment = SCORER_COMMENTARIES[shooterStats.goals] || `Thật điên rồ, bàn thắng thứ ${shooterStats.goals} trong trận đấu này của`;
  comment = comment.concat(" ", getTag(shot.player.name));
  syncRsPenaltyFlag();
  if (rsGoalEffect && typeof rsGoalEffect.playGoalEffectDirect === "function") {
    const scorerWp = shot.auth ? webProfileByAuth.get(shot.auth) : null;
    const effId = scorerWp && scorerWp.cosmetics ? scorerWp.cosmetics.goalEffectId : null;
    const effCfg = scorerWp && scorerWp.cosmetics ? scorerWp.cosmetics.goalEffectConfig : undefined;
    if (typeof effId === "number" && effId >= 0) {
      rsGoalEffect.playGoalEffectDirect(shot.player, effId, effCfg, ballPosition, game);
    }
  }
  if (assist !== null) {
    let assisterStats = getGameStatsByAuth(assist.team, assist.auth, assist.player.name);
    if (assisterStats.assists != 1) {
      comment = comment.concat(", ", `${getTag(assist.player.name)} đã có cho mình kiến tạo thứ ${assisterStats.assists} trong trận đấu`);
    } else {
      comment = comment.concat(", ", `đường kiến tạo từ ${getTag(assist.player.name)}`);
    };
  };
  room.sendAnnouncement(comment, null, 0xE2E8F0, "small", 0);

  let speed = convertToMeters(getDistance(shot.properties.xspeed, shot.properties.yspeed) * 60);
  let distance = convertToMeters(getDistance(shot.properties.x - ballPosition.x, shot.properties.y - ballPosition.y));
  const sNum = Number(speed) || 0;
  const dNum = Number(distance) || 0;
  if (sNum > matchFastestShot) matchFastestShot = sNum;
  if (dNum > matchLongestGoal) matchLongestGoal = dNum;
  if (shot.auth) {
    if (sNum > (playerFastestShotByAuth[shot.auth] || 0)) playerFastestShotByAuth[shot.auth] = sNum;
    if (dNum > (playerLongestGoalByAuth[shot.auth] || 0)) playerLongestGoalByAuth[shot.auth] = dNum;
  }
  room.sendAnnouncement(`Khoảng cách: ${distance || "dưới 1"}m | Lực sút: ${speed} (m/s)`, null, 0x00FF00, "small", 0);
}

function evaluateMatch(matchTime, switchedSidesAuths = null) {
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
      if ((st.winstreak || 0) >= BOUNTY_MIN_STREAK) {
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
      const wpC = webProfileByAuth.get(a);
      const tag = wpC && wpC.cosmetics ? wpC.cosmetics.clanTag : null;
      if (tag) clanCounts[tag] = (clanCounts[tag] || 0) + 1;
    }
    for (let ct in clanCounts) {
      if (clanCounts[ct] >= 3) {
        teamClans[i] = ct;
        clanCountsObj[i] = clanCounts[ct];
      }
    }
  }
  let isClanWar = Boolean(teamClans[1] && teamClans[2] && teamClans[1] !== teamClans[2]);

  let players = {};
  let gkAuths = { 1: null, 2: null };
  let cbAuths = { 1: null, 2: null };
  const isRankedStadium = Boolean(stadium && (stadium.name === "5v5" || stadium.name === "penalty"));
  const teamAvgElo = { 1: DEFAULT_ELO, 2: DEFAULT_ELO };
  for (let t = 1; t <= 2; t++) {
    const entries = Object.keys(game.teams[t].players);
    if (entries.length > 0) {
      let wSum = 0;
      let eloSum = 0;
      for (const a of entries) {
        const w = Math.max(1, (game.teams[t].players[a] && game.teams[t].players[a].playSeconds) || 1);
        eloSum += getPlayerElo(getStats(a)) * w;
        wSum += w;
      }
      teamAvgElo[t] = wSum > 0 ? eloSum / wSum : DEFAULT_ELO;
    }
  }

  for (let teamId = 1; teamId <= 2; teamId++) {
    let opponentScore = (teamId === 1) ? blueGoals : redGoals;
    let oppAvgElo = teamAvgElo[teamId === 1 ? 2 : 1];
    let myAvgElo = teamAvgElo[teamId];
    let expectedScore = 1 / (1 + Math.pow(10, (oppAvgElo - myAvgElo) / 400));
    let teamEntries = Object.entries(game.teams[teamId].players);
    let teamPositions = assignTeamOrderPositions(teamEntries, teamId);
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
    cbAuths[teamId] = cbAuth;

    let ratingsByAuth = {};
    for (const [auth, report] of teamEntries) {
      ratingsByAuth[auth] = computeMatchRating(report, opponentScore, { isWinner: teamId == prevWinner, matchDuration: matchTime });
    }

    for (const [auth, report] of teamEntries) {
      let item = getStats(auth);
      let eloBefore = getPlayerElo(item);
      let prevStreak = item.winstreak || 0;
      let matchRating = ratingsByAuth[auth].rating;
      let bonusLabel = ratingsByAuth[auth].bonusLabel;
      let actualPlaySec = Math.max(0, Number(report.playSeconds) || 0);
      let clockPlayed = Math.max(0, matchTime - (matchSubInTimes[auth] || 0));
      let timePlayed = actualPlaySec > 0 ? Math.min(matchTime, actualPlaySec) : clockPlayed;
      let isLateSub = (timePlayed < 60 && matchTime >= 120);
      let hasDirectImpact = (report.goals > 0 || report.assists > 0 || report.stoppedShots > 0);
      let isEligible = !isRankedStadium || !isLateSub || hasDirectImpact || (report.touches >= 3);

      let eloDelta = 0;
      let nextWinstreak = prevStreak;
      let performanceMsg = "";
      let msgColor = 0xFFFF00;
      let icons = "";
      let isWin = teamId == prevWinner;

      if (!isRankedStadium || prevWinner === 0) {
        eloDelta = 0;
        performanceMsg = "Giao hữu / Hòa (0 ELO)";
        msgColor = 0xAAAAAA;
      } else if (!isEligible) {
        eloDelta = 0;
        performanceMsg = "Vào muộn (0 ELO)";
        msgColor = 0xAAAAAA;
      } else {
        const isSurrenderLoser = surrenderedTeam === teamId && !isWin;
        const switchedSide = Boolean(switchedSidesAuths && switchedSidesAuths.has(auth));
        let timeRatio = 1.0;
        if (!isSurrenderLoser && matchTime > 0 && (isWin || isLateSub || switchedSide)) {
          const rawRatio = timePlayed / matchTime;
          timeRatio = rawRatio >= 0.9 ? 1.0 : Math.max(0.1, rawRatio);
        }
        let rawDelta = Math.round(ELO_K * ((isWin ? 1 : 0) - expectedScore) * timeRatio);

        if (isWin) {
          nextWinstreak = prevStreak + 1;
          performanceMsg = surrenderedTeam !== 0 ? `Thắng đầu hàng (+${rawDelta} ELO)` : `Thắng (+${rawDelta} ELO)`;
          msgColor = 0x00FF00;
          if (auth === motmAuth) { icons += " 🏅"; performanceMsg += " 🏅"; }
          const wpClan = webProfileByAuth.get(auth);
          const myClanTag = wpClan && wpClan.cosmetics ? wpClan.cosmetics.clanTag : null;
          if (isClanWar && myClanTag && myClanTag === teamClans[teamId]) { icons += " ⚔️"; performanceMsg += " ⚔️"; }
          if (nextWinstreak >= STREAK_MILESTONE && nextWinstreak % STREAK_MILESTONE === 0) {
            icons += " 🔥";
            performanceMsg += ` 🔥 x${nextWinstreak}`;
          }
          if (bountyClaimed) { icons += " 🎯"; performanceMsg += " 🎯"; }
        } else {
          if (!isLateSub) nextWinstreak = 0;
          if (auth === motmAuth && surrenderedTeam === 0) {
            rawDelta = Math.round(rawDelta * 0.5);
            icons += " 🏅";
            performanceMsg = `MOTM đội thua (${rawDelta} ELO · giảm 50%)`;
            msgColor = 0x00FFFF;
          } else if (surrenderByCaptain === teamId && auth === getAuth(captains[teamId])) {
            rawDelta -= 5;
            performanceMsg = `C tự đầu hàng (${rawDelta} ELO)`;
            msgColor = 0xFF0000;
          } else if (surrenderedTeam !== 0) {
            performanceMsg = `Đầu hàng (${rawDelta} ELO)`;
            msgColor = 0xFF4444;
          } else {
            performanceMsg = `Thua (${rawDelta} ELO)`;
            msgColor = 0xF1CC81;
          }
        }
        eloDelta = rawDelta;
      }

      let eloAfter = Math.max(0, eloBefore + eloDelta);
      eloDelta = eloAfter - eloBefore;

      players[auth] = {
        teamId,
        report,
        matchRating,
        bonusLabel,
        isLateSub,
        isEligible,
        eloBefore,
        eloDelta,
        eloAfter,
        pointsEarned: eloDelta,
        finalPoints: eloAfter,
        performanceMsg,
        msgColor,
        icons,
        nextWinstreak,
        matchPos: teamPositions[auth] || inferPosFromDepth(report.meanPosition, teamId),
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
    cbAuths,
    players,
  };
}

function saveStats(matchEval, matchTimeArg = null) {
  let evalData = matchEval || evaluateMatch(room.getScores() ? room.getScores().time : 0);
  let { redGoals, blueGoals, motmAuth, bountyClaimed, bountyVictimNames, teamClans, isClanWar, gkAuths, cbAuths, players } = evalData;

  for (let teamId = 1; teamId < 3; teamId++) {
    let opponentScore = (teamId === 1) ? blueGoals : redGoals;

    for (const [auth, report] of Object.entries(game.teams[teamId].players)) {
      let ev = players[auth];
      let item = getStats(auth);
      item.name = report.name;
      item.goals += report.goals;
      item.assists += report.assists;
      item.ownGoals += report.ownGoals;
      item.passes = (item.passes || 0) + (report.passes || 0);
      item.shotsOnTarget = (item.shotsOnTarget || 0) + (report.shotsOnTarget || 0);
      item.saves = (item.saves || 0) + (report.stoppedShots || 0);
      item.clearances = (item.clearances || 0) + (report.clearances || 0);
      item.touches = (item.touches || 0) + (report.touches || 0);
      item.games++;
      if (teamId == prevWinner && ev.isEligible) item.wins++;
      item.winstreak = ev.nextWinstreak;
      item.maxWinstreak = Math.max(item.maxWinstreak || 0, ev.nextWinstreak || 0);
      let matchPos = (ev && ev.matchPos) || inferPosFromDepth(report.meanPosition, teamId);
      if (!item.posCounts || typeof item.posCounts !== "object") item.posCounts = {};
      item.posCounts[matchPos] = (item.posCounts[matchPos] || 0) + 1;
      item.lastPos = matchPos;
      item.elo = ev.eloAfter;
      item.peakElo = Math.max(item.peakElo || DEFAULT_ELO, ev.eloAfter);
      item.points = Math.max(0, (item.points || 0) + (ev.eloDelta > 0 ? 1 : 0));
      item.ratingSum = +((item.ratingSum || 0) + ev.matchRating).toFixed(2);
      item.ratingGames = (item.ratingGames || 0) + 1;
      item.recentRatings = Array.isArray(item.recentRatings) ? item.recentRatings.slice(-4) : [];
      item.recentRatings.push(Number(ev.matchRating.toFixed(1)));
      if (auth === motmAuth) item.motms++;

      if (!WEB_API_URL || !SYNC_API_KEY) {
        let playerInRoom = room.getPlayerList().find(p => p.id !== 0 && getAuth(p.id) === auth);
        if (playerInRoom) {
          room.sendAnnouncement(`📊 ${ev.matchRating.toFixed(1)}/10${ev.bonusLabel} | ${ev.performanceMsg} | ${item.elo} ELO`, playerInRoom.id, ev.msgColor, "bold", 1);
        }
      }

      delete item.auth;
      localStorage.setItem(auth, JSON.stringify(item));
    }

    if (opponentScore === 0) {
      let csAuths = [gkAuths[teamId], cbAuths && cbAuths[teamId]].filter((a, i, arr) => a !== null && a !== undefined && arr.indexOf(a) === i);
      for (const csAuth of csAuths) {
        let stats = getStats(csAuth);
        stats.cleansheets++;
        delete stats.auth;
        localStorage.setItem(csAuth, JSON.stringify(stats));
      }
    }
  }

  if (bountyClaimed) {
    room.sendAnnouncement(`🎯 Phá chuỗi ${bountyVictimNames.join(", ")}! Đội ${TEAM_NAMES[prevWinner]} thắng trận!`, null, 0xFFD700, "small-bold", 2);
  }

  let newBounties = [];
  for (const auth in game.teams[prevWinner].players) {
    let st = getStats(auth);
    if (st.winstreak === BOUNTY_MIN_STREAK) {
      newBounties.push(st.name || game.teams[prevWinner].players[auth].name);
    }
  }
  if (newBounties.length > 0) {
    room.sendAnnouncement(`🔥 ${newBounties.join(", ")} đạt chuỗi ${BOUNTY_MIN_STREAK} thắng liên tiếp!`, null, 0xFF4444, "small-bold", 2);
  }

  // Local Clan & Daily/Monthly stats removed; managed centrally on Web HAXLOR.
  invalidatePlayerStatsCache();
  if (typeof syncMatchToWeb === "function") {
    let resolvedTime = matchTimeArg !== null ? matchTimeArg : ((typeof game !== "undefined" && game && game.matchDuration) || (room.getScores() ? room.getScores().time : 0));
    syncMatchToWeb(evalData, resolvedTime);
  }
}

let isRecordingActive = false;
let pendingMatchReplay = null;
let matchFastestShot = 0;
let matchLongestGoal = 0;
let playerFastestShotByAuth = {};
let playerLongestGoalByAuth = {};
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
    time = (room.getScores() && room.getScores().time) || 0;
  };
  room.sendAnnouncement(scoreline, null, YELLOW, "small-bold", 0);

  let stats = game.getStats();
  let evalData = matchEval || evaluateMatch(time);
  let motm = evalData.motmName;

  let inGameContributions = [[], []];

  for (let i = 0; i < 2; i++) {
    let teamId = i + 1;
    for (const [auth, player] of Object.entries(game.teams[teamId].players)) {
      let statsStr = "";
      if (player.goals == 1) statsStr += "⚽"; else if (player.goals > 1) statsStr += `${player.goals}⚽`;
      if (player.assists == 1) statsStr += "👟"; else if (player.assists > 1) statsStr += `${player.assists}👟`;
      if (player.ownGoals == 1) statsStr += "🥅"; else if (player.ownGoals > 1) statsStr += `${player.ownGoals}🥅`;

      if (statsStr !== "") inGameContributions[i].push(`${player.name} (${statsStr})`);
    };
  };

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

  pendingMatchReplay = recordData || pendingMatchReplay || null;
}
// Daily & Monthly Discord webhook stats removed; Weekly/Monthly honors are managed on Web HAXLOR.
function checkTopFunc(value, player) {
  room.sendAnnouncement(`🏆 Vinh danh Tuần & Tháng 5v5 Futsal đã chuyển lên Web HAXLOR: ${WEB_SITE_URL}/hall-of-fame?mode=futsal`, player.id, 0x00E5FF, "bold", 1);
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

  room.sendAnnouncement(`⚽ ${scream} [${scoreline}] - ${comment}`, null, 0x34D399, "small-bold", 0);
}


function celebratePenalty(team) {
  if (team == 1) {
    room.sendAnnouncement(randomChoice(PENALTY_GOAL_COMMENTARIES), null, 0x34D399, "small", 0);
  } else {
    room.sendAnnouncement(randomChoice(PENALTY_MISS_COMMENTARIES), null, 0xF87171, "small", 0);
  };
}

function checkSpam(player, message) {
  const now = Date.now();
  const key = getAuth(player.id) || getConn(player.id) || String(player.id);
  let st = chatSpamState.get(key);
  if (!st) {
    if (chatSpamState.size > 500) {
      const oldestKey = chatSpamState.keys().next().value;
      if (oldestKey !== undefined) chatSpamState.delete(oldestKey);
    }
    st = { times: [], lastNorm: "", lastDupAt: 0, dupCount: 0, strikes: 0, lastStrikeAt: 0 };
    chatSpamState.set(key, st);
  }
  if (st.lastStrikeAt && now - st.lastStrikeAt > 5 * 60 * 1000) {
    st.strikes = 0;
  }

  const norm = String(message || "").toLowerCase().replace(/\s+/g, " ").trim();
  const isLongOrFloodChar = norm.length > 180 || /(.)\1{14,}/.test(norm);

  st.times = st.times.filter(t => now - t < 6000);
  st.times.push(now);

  if (norm && norm === st.lastNorm && now - st.lastDupAt < 15000) {
    st.dupCount++;
  } else {
    st.lastNorm = norm;
    st.dupCount = 1;
  }
  st.lastDupAt = now;

  let reason = "";
  if (isLongOrFloodChar) reason = "Tin nhắn quá dài / spam ký tự";
  else if (st.times.length >= 5) reason = "Nhắn quá nhanh";
  else if (st.dupCount >= 3) reason = "Spam lặp lại nội dung";
  if (!reason) return false;

  st.times = [];
  st.dupCount = 0;
  st.strikes++;
  st.lastStrikeAt = now;

  if (st.strikes >= 2) {
    setPlayerMute(player.id, 3, `Spam (${reason})`, player.name);
    room.sendAnnouncement(`🔇 ${player.name} bị cấm chat 3 phút vì ${reason.toLowerCase()}.`, null, RED, "small-bold", 2);
    st.strikes = 0;
  } else {
    room.sendAnnouncement(`⚠️ ${reason}! Vui lòng chậm lại (tái phạm sẽ bị cấm chat 3 phút).`, player.id, YELLOW, "bold", 2);
  }
  return true;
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
    let _elo = getPlayerElo(_stats);
    let _rankObj = getEloRank(_elo);
    room.sendAnnouncement(`✨ Chào mừng [${_rankObj.label} | ${_elo} ELO] | Gõ !help xem lệnh | Discord: ${DISCORD_LINK}`, player.id, _rankObj.color, "bold", 0);
  } else {
    room.sendAnnouncement(`Gõ !help để xem lệnh | Discord: ${DISCORD_LINK}`, player.id, GREEN, "normal", 0);
  }

  if (WEB_SITE_URL) {
    room.sendAnnouncement(
      `🌐 Web HAXLOR: ${WEB_SITE_URL} — Đăng ký tài khoản & gõ "!link <mã>" để nhận Xu, Battle Pass, Shop & Clan (gõ !web)`,
      player.id, 0x00E5FF, "small-bold", 0
    );
  }

  let warnCount = getWarningCount(player.conn || getAuth(player.id));
  if (warnCount > 0) {
    room.sendAnnouncement(`⚠️ Cảnh cáo: ${warnCount}/${MAX_WARNINGS_PER_PLAYER} (tự reset sau 24h)`, player.id, YELLOW, "small-italic", 0);
  }
}

async function startPenaltyShootout() {
  isTakingPenalty = true;
  syncRsPenaltyFlag();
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
  if (rsGameState) {
    const defaultRed = { name: "Đỏ", angle: 0, textColor: 0xffffff, colors: [0xe56e56], isCustom: false, clanId: null };
    const defaultRedGk = { name: "GK Đỏ", angle: 0, textColor: 0xffffff, colors: [0x111827] };
    const defaultBlue = { name: "Xanh", angle: 0, textColor: 0xffffff, colors: [0x5689e5], isCustom: false, clanId: null };
    const defaultBlueGk = { name: "GK Xanh", angle: 0, textColor: 0xffffff, colors: [0xf8fafc] };
    const winKit = oldWinner === 1 ? rsGameState.currentRedKit : rsGameState.currentBlueKit;
    const winGkKit = oldWinner === 1 ? rsGameState.currentRedGkKit : rsGameState.currentBlueGkKit;
    const oppDefault = newWinner === 1 ? defaultBlue : defaultRed;
    let nextWinKit = newWinner === 1 ? defaultRed : defaultBlue;
    let nextWinGkKit = newWinner === 1 ? defaultRedGk : defaultBlueGk;
    if (winKit && winKit.isCustom) {
      if (winKit.sourceKitItem && rsKitEffect) {
        const reResolved = rsKitEffect.resolveSingleTeamKit(winKit.sourceKitItem, newWinner, oppDefault);
        nextWinKit = {
          ...winKit,
          name: reResolved.displayName,
          angle: reResolved.kit.angle,
          textColor: reResolved.kit.textColor,
          colors: reResolved.kit.colors,
        };
        nextWinGkKit = {
          name: "GK " + reResolved.displayName,
          angle: reResolved.gkKit.angle,
          textColor: reResolved.gkKit.textColor,
          colors: reResolved.gkKit.colors,
        };
      } else if (!rsKitEffect || !rsKitEffect.kitsClash(winKit, oppDefault)) {
        nextWinKit = winKit;
        if (winGkKit) nextWinGkKit = winGkKit;
      }
    }
    if (newWinner === 1) {
      rsGameState.currentRedKit = nextWinKit;
      rsGameState.currentRedGkKit = nextWinGkKit;
      rsGameState.currentBlueKit = defaultBlue;
      rsGameState.currentBlueGkKit = defaultBlueGk;
    } else {
      rsGameState.currentBlueKit = nextWinKit;
      rsGameState.currentBlueGkKit = nextWinGkKit;
      rsGameState.currentRedKit = defaultRed;
      rsGameState.currentRedGkKit = defaultRedGk;
    }
    if (rsKitEffect) {
      rsKitEffect.cancelTeamKitEffect(1);
      rsKitEffect.cancelTeamKitEffect(2);
    }
    applyCurrentTeamKits();
  }
  room.sendAnnouncement(`🔄 Đội thắng tự động đổi phe sang ${TEAM_NAMES[prevWinner]}!`, null, YELLOW, "small-bold", 0);
  return winnerIds;
}

async function endPenaltyShootout(winner) {
  if (!isTakingPenalty) return;
  if (timeouts.toTakePenalty) {
    clearTimeout(timeouts.toTakePenalty);
    delete timeouts.toTakePenalty;
  }

  // 1. DỪNG TRẬN ĐẤU NGAY LẬP TỨC: Ngăn không cho bất kỳ cầu thủ nào bị spawn vào sân penalty
  room.stopGame();
  isPlaying = false;

  // 2. Trả cầu thủ về đúng đội ở sảnh chờ (Lúc này trận đã dừng, KHÔNG ai bị spawn vào sân)
  for (let i = 0; i < 2; i++) {
    for (const id of game.penalty.groups[i]) {
      await room.setPlayerTeam(id, i + 1);
    };
  };

  room.reorderPlayers(Object.values(captains).filter(id => id && room.getPlayer(id)), true);

  // 3. Cập nhật người thắng chung cuộc và tổng kết trận đấu
  handlePostGame(winner);

  isTakingPenalty = false;
  syncRsPenaltyFlag();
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
    case 0: {
      const r = (rsGameState && rsGameState.currentRedKit) || { angle: 0, textColor: 0xFFFFFF, colors: [0xE56E56] };
      const bgk = (rsGameState && rsGameState.currentBlueGkKit) || { angle: 0, textColor: 0xFFFFFF, colors: [0x2ECC71] };
      room.setTeamColors(1, r.angle, r.textColor, r.colors);
      room.setTeamColors(2, bgk.angle, bgk.textColor, bgk.colors);
      break;
    }
    case 1: {
      const b = (rsGameState && rsGameState.currentBlueKit) || { angle: 0, textColor: 0xFFFFFF, colors: [0x5689E5] };
      const rgk = (rsGameState && rsGameState.currentRedGkKit) || { angle: 0, textColor: 0xFFFFFF, colors: [0x222222] };
      room.setTeamColors(1, b.angle, b.textColor, b.colors);
      room.setTeamColors(2, rgk.angle, rgk.textColor, rgk.colors);
    }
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
  room.sendAnnouncement(`Cầu thủ ${getTag(room.getPlayer(penaltyTaker).name)} bước lên thực hiện quả luân lưu.`, null, 0xCBD5E1, "small", 0);
  room.sendAnnouncement(`Bạn có ${PENALTY_TIMEOUT} giây để thực hiện cú sút.`, penaltyTaker, 0x00FFFF, "bold", 2);
  timeouts.toTakePenalty = setTimeout(penaltyTimeoutCallback, PENALTY_TIMEOUT * 1000);
}

async function randPlayers(winnerIds = null) {
  let predictionWinners = getPredictionWinners();
  (predictionWinners.length != 0) && room.sendAnnouncement(`Chúc mừng ${predictionWinners.map(winner => getTag(winner.name)).join(", ")} đã dự đoán đúng tỉ số và nhận được 1 suất đá chính`, null, GREEN, "small", 0);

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
    room.sendAnnouncement(`Chúc mừng ${getTag(captain.name)} đã dự đoán đúng tỉ số và nhận được chiếc băng đội trưởng`, null, GREEN, "small", 0);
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

const RS_RAINBOW_CHAT_COLORS = [0xFF0000, 0xFF7F00, 0xFFFF00, 0x00FF00, 0x0000FF, 0x4B0082, 0x9400D3];
const RS_VALID_CHAT_STYLES = new Set(["normal", "bold", "italic", "small", "small-bold", "small-italic"]);
const RS_CLAN_TAG_FRAMES = {
  default: ["[", "]"],
  bold: ["【", "】"],
  corner: ["『", "』"],
  guillemet: ["«", "»"],
  angle: ["⟨", "⟩"],
};
const RS_CLAN_TAG_EMBLEMS = {
  none: "",
  bolt: "⚡",
  fire: "🔥",
  shield: "🛡️",
  crown: "👑",
  eagle: "🦅",
  swords: "⚔️",
  gem: "💎",
  star: "🌟",
};
function formatFutsalClanTag(tag, frameId, emblemId) {
  if (!tag) return "";
  const pair = RS_CLAN_TAG_FRAMES[frameId] || RS_CLAN_TAG_FRAMES.default;
  const emblem = (emblemId && RS_CLAN_TAG_EMBLEMS[emblemId]) ? RS_CLAN_TAG_EMBLEMS[emblemId] : "";
  return `${pair[0]}${emblem}${tag}${pair[1]}`;
}

function personalizeMsg(message, player) {
  const auth = getAuth(player.id);
  const stats = auth ? getStats(auth) : { elo: DEFAULT_ELO };
  const elo = getPlayerElo(stats);
  const wp = (typeof webProfileByAuth !== "undefined" && auth) ? webProfileByAuth.get(auth) : null;
  if (auth && wp && wp._fetchedAt && Date.now() - wp._fetchedAt > 60000 && WEB_API_URL && SYNC_API_KEY) {
    fetchWebProfile(auth, null);
  }
  const cosm = wp && wp.cosmetics ? wp.cosmetics : null;

  // 1. ELO gradient color (exact RS LOR formula)
  const pct = (1 / (1 + Math.E ** -((elo - 1200) / 100))) * 100;
  const defaultEloColor = (rsUtils && typeof rsUtils.blendColorsInt === "function")
    ? rsUtils.blendColorsInt(0x636363, 0xfff7f2, pct)
    : 0xD6CEDB;

  // 2. Priority: Admin gold #FBFC92 -> Shop name_color -> Clan tag color -> ELO gradient
  const isRoomAdmin = typeof getRole === "function" ? getRole(player) >= ROLE.ADMIN : Boolean(player.admin);
  let finalColor = defaultEloColor;
  if (isRoomAdmin) {
    finalColor = 0xFBFC92;
  } else if (cosm && Array.isArray(cosm.colorCycle) && cosm.colorCycle.length >= 2) {
    const idx = (chatColorIdxByAuth.get(auth) || 0) % cosm.colorCycle.length;
    finalColor = typeof cosm.colorCycle[idx] === "number" ? cosm.colorCycle[idx] : defaultEloColor;
    if (chatColorIdxByAuth.size > 500 && !chatColorIdxByAuth.has(auth)) {
      const oldest = chatColorIdxByAuth.keys().next().value;
      if (oldest !== undefined) chatColorIdxByAuth.delete(oldest);
    }
    chatColorIdxByAuth.set(auth, idx + 1);
  } else if (cosm && cosm.nameColor === -1) {
    finalColor = RS_RAINBOW_CHAT_COLORS[Math.floor(Math.random() * RS_RAINBOW_CHAT_COLORS.length)];
  } else if (cosm && typeof cosm.nameColor === "number") {
    finalColor = cosm.nameColor;
  } else if (cosm && typeof cosm.clanTagColor === "number") {
    finalColor = cosm.clanTagColor;
  }

  const rawTitleIcon = cosm ? (cosm.titleIcon || cosm.webTitleRoomIcon || "") : "";
  const titlePrefix = rawTitleIcon ? `${rawTitleIcon} ` : "";
  const shopPrefix = (cosm && cosm.chatPrefix) ? `${cosm.chatPrefix} ` : "";
  const clanTag = (cosm && cosm.clanTag) ? cosm.clanTag : "";
  const clanTagFrame = (cosm && cosm.clanTagFrame) ? cosm.clanTagFrame : null;
  const clanTagEmblem = (cosm && cosm.clanTagEmblem) ? cosm.clanTagEmblem : null;
  const clanPrefix = clanTag ? `${formatFutsalClanTag(clanTag, clanTagFrame, clanTagEmblem)} ` : "";
  const chatStyle = (cosm && RS_VALID_CHAT_STYLES.has(cosm.chatStyle)) ? cosm.chatStyle : "normal";

  let badgePrefix;
  if (isRoomAdmin) {
    const cleanAdminIcon = rawTitleIcon.replace(/👑/g, "").trim();
    const adminTitlePrefix = cleanAdminIcon ? `${cleanAdminIcon} ` : "";
    badgePrefix = (wp && wp.linked)
      ? `[👑 LỎ | ${adminTitlePrefix}Lv.${Math.max(1, Math.round(Number(wp.level) || 1))}] `
      : "[👑 LỎ] ";
  } else {
    badgePrefix = (wp && wp.linked)
      ? `[${titlePrefix}Lv.${Math.max(1, Math.round(Number(wp.level) || 1))}] `
      : (titlePrefix ? `[${titlePrefix.trim()}] ` : "");
  }
  const newMessage = `${badgePrefix}${shopPrefix}${clanPrefix}${player.name.trim()}: ${message}`;

  if (message.includes("@")) {
    for (const _player of room.getPlayerList()) {
      const tag = (typeof getTag === "function") ? getTag(_player.name) : `@${_player.name.replace(/ /g, "_")}`;
      const isTagged = _player.id !== player.id && message.includes(tag);
      room.sendAnnouncement(newMessage, _player.id, finalColor, isTagged ? "bold" : chatStyle, isTagged ? 2 : 1);
    }
    return;
  }

  room.sendAnnouncement(newMessage, null, finalColor, chatStyle, 1);
}

function reset() {
  game.reset();
  surrenderVoter.reset();
  predictions = {};
  surrenderedTeam = 0;
  surrenderByCaptain = 0;
  matchSubInTimes = {};
  matchFastestShot = 0;
  matchLongestGoal = 0;
  playerFastestShotByAuth = {};
  playerLongestGoalByAuth = {};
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
    room.sendAnnouncement(`Trận kết thúc quá sớm (${Math.floor(matchTime)}s), không tính kết quả.`, null, YELLOW, "small", 0);
    stopRecordingIfActive(); // 🛡️ VÁ LỖI TRÀN RAM: Xả RAM khi trận hủy sớm
    return;
  }

  // Loại bỏ bản ghi trùng đội (nếu 1 auth nằm ở cả Red lẫn Blue khi đổi phe / thay người)
  const switchedSidesAuths = new Set();
  const scoreEntry = (s) => (s.playSeconds || 0) * 10 + (s.goals || 0) * 500 + (s.assists || 0) * 300 + (s.stoppedShots || 0) * 200 + (s.touches || 0);
  const currentList = room.getPlayerList();
  for (const auth of Object.keys(game.teams[1].players)) {
    if (!game.teams[2].players[auth]) continue;
    switchedSidesAuths.add(auth);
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

      let actualPlaySec = Math.max(0, Number(pStats.playSeconds) || 0);
      let clockPlayed = Math.max(0, matchTime - (matchSubInTimes[auth] || 0));
      let timePlayed = actualPlaySec > 0 ? Math.min(matchTime, actualPlaySec) : clockPlayed;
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
        : (room.getScores()
            ? room.getScores().time
            : (stadium.name === "penalty" ? Math.max(60 * TIME_LIMIT, game.matchDuration || 0) : 0));
      let matchEval = evaluateMatch(evalTime, switchedSidesAuths);
      reportStats(matchEval);
      saveStats(matchEval, evalTime);

      filteredPlayersToNotify.forEach(p => {
        room.sendAnnouncement(`Trận này không tính cho bạn (${p.reason}).`, p.id, 0xFFFFFF, "italic", 0);
      });

    } else {
      room.sendAnnouncement("Trận bị hủy do không đủ người hợp lệ.", null, YELLOW, "small", 0);
      stopRecordingIfActive(); // 🛡️ VÁ LỖI TRÀN RAM: Xả RAM khi team bị unbalance
    }
  } else {
    if (stadium.name === "5v5" || stadium.name === "penalty") {
      room.sendAnnouncement("Không đủ người chơi tối thiểu để tính trận.", null, YELLOW, "small", 0);
    }
    stopRecordingIfActive(); // 🛡️ VÁ LỖI TRÀN RAM: Xả RAM cho map 1v1, 3v3, training
  }
}
room.onPlayerJoin = async function (player) {
  if (rsUtils && typeof rsUtils.isBannedSpamName === "function" && rsUtils.isBannedSpamName(player.name)) {
    silentNameBanIds.add(player.id);
    room.kickPlayer(player.id, "", true);
    return;
  }
  if (!isPlayerValid(player)) return;
  saveIdentities(player);
  if (await checkBan(player)) return;

  if (SUPER_ADMIN_AUTHS.includes(player.auth)) {
    room.setPlayerAdmin(player.id, true);
    setTimeout(() => {
      room.sendAnnouncement(`👑 NHA VUA ${player.name} DA DEN! SAY HI TO NHÀ VUA! 👑`, null, 0xFBFC92, "small-bold", 2);
    }, 500);
  }
  initiateChat(player);
  let joinAuth = getAuth(player.id);
  if (joinAuth && WEB_API_URL && SYNC_API_KEY) {
    fetchWebProfile(joinAuth, player);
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
}

room.onPlayerLeave = async function (player) {
  let wasAfkKick = afkKickedIds.delete(player.id);
  let skipWarn = skipQuitWarnIds.delete(player.id);
  if (player.team != 0) {
    if (!skipWarn) {
      punishQuitGame(player, wasAfkKick ? "AFK trên sân" : "rời trận giữa chừng");
    }
    if (!isTakingPenalty) await updateTeamPlayers();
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
  let leaveAuth = getAuth(player.id);
  if (leaveAuth) {
    const leaveWp = webProfileByAuth.get(leaveAuth);
    if (leaveWp && leaveWp.linked && leaveWp.cosmetics && leaveWp.cosmetics.roomEntry && leaveWp.cosmetics.roomEntry.item && rsRoomEntry) {
      try {
        const re = leaveWp.cosmetics.roomEntry;
        const isRageQuit = Boolean(player.team !== 0 && !skipWarn && typeof isStatsTrackableMatch === "function" && isStatsTrackableMatch());
        if (isRageQuit || rsRoomEntry.canAnnounceRoomEntry(leaveWp.username, "leave")) {
          const leaveStats = getStats(leaveAuth);
          const rendered = rsRoomEntry.renderRoomEntryMessages({
            item: re.item,
            kind: "leave",
            name: player.name,
            elo: getPlayerElo(leaveStats),
            clanTag: leaveWp.cosmetics.clanTag || null,
            titles: leaveWp.cosmetics.webTitle || null,
            isPremium: Boolean(re.isPremium),
            customJoinMsg: re.customJoinMsg || null,
            customLeaveMsg: re.customLeaveMsg || null,
            isRageQuit,
          });
          if (rendered && Array.isArray(rendered.lines)) {
            for (const line of rendered.lines) {
              room.sendAnnouncement(line, null, rendered.color, rendered.style, rendered.sound);
            }
          }
        }
      } catch (_) {}
    }
    webProfileByAuth.delete(leaveAuth);
    chatColorIdxByAuth.delete(leaveAuth);
  }
  delete identities[player.id];

  let isCaptainOf = (player.id == captains[1]) ? 1 : (player.id == captains[2]) ? 2 : 0;

  if (typeof isTakingPenalty !== "undefined" && isTakingPenalty) {
    let leftPenaltyGroup = false;
    let emptiedTeam = -1;
    for (let i = 0; i < 2; i++) {
      let index = game.penalty.groups[i].indexOf(player.id);
      if (index == -1) continue;
      game.penalty.groups[i].splice(index, 1);
      leftPenaltyGroup = true;
      if (game.penalty.groups[i].length == 0) {
        emptiedTeam = i;
      };
      break;
    };

    if (isCaptainOf != 0) {
      await updateCaptain(isCaptainOf);
    };

    if (emptiedTeam !== -1) {
      room.sendChat(`Toàn bộ cầu thủ sút luân lưu của ${TEAM_NAMES[emptiedTeam + 1]} đã rời phòng, ${TEAM_NAMES[emptiedTeam + 1]} đã bị xử thua`);
      await endPenaltyShootout(2 - emptiedTeam);
      return;
    };

    if (leftPenaltyGroup && player.team != 0) {
      if (timeouts.toTakePenalty) {
        clearTimeout(timeouts.toTakePenalty);
        delete timeouts.toTakePenalty;
      }
      takePenalty();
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

    // A captain left, assign another one (LOGIC CHUẨN ROOM3.JS)
    if (isCaptainOf != 0) {
      await updateCaptain(isCaptainOf);
    };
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
  if (rsKitEffect && rsGameState && rsGoalEffect) {
    const k = team === 1 ? rsGameState.currentRedKit : rsGameState.currentBlueKit;
    if (k && k.isCustom && !(rsGoalEffect.isRainbowKitEffectActive && rsGoalEffect.isRainbowKitEffectActive())) {
      const origin = room.getBallPosition ? room.getBallPosition() : { x: 0, y: 0 };
      rsKitEffect.playKitEffect(team, "goal", k, { origin, allowDisc: !rsGoalEffect.isGoalEffectActive() });
    }
  }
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
  const victoryWinner = (scores.red > scores.blue) ? 1 : 2;
  if (rsKitEffect && rsGameState) {
    const vk = victoryWinner === 1 ? rsGameState.currentRedKit : rsGameState.currentBlueKit;
    if (vk && vk.isCustom) {
      rsKitEffect.playKitEffect(victoryWinner, "victory", vk, { allowDisc: true });
    }
  }
  handlePostGame(victoryWinner);
}

var futsalMatchStartGen = 0;
var futsalRecordingTicks = 0;

room.onGameStart = function (byPlayer) {
  futsalMatchStartGen++;
  const curMatchGen = futsalMatchStartGen;
  isPlaying = true;
  isPaused = false;
  isPicking = false;
  isGameOver = false;
  surrenderedTeam = 0;
  surrenderByCaptain = 0;
  matchSubInTimes = {};
  postGameHandled = false;

  resizePlayers();
  if (isTakingPenalty) return;
  reset();
  for (const pl of room.getPlayerList()) {
    if (pl.id !== 0 && (pl.team === 1 || pl.team === 2)) {
      const a = getAuth(pl.id);
      if (a) matchSubInTimes[a] = 0;
    }
  }
  clearTimeout(timeouts.toPick);
  kitLockedByTeam = { 1: false, 2: false };
  if (rsGameState) {
    if (rsGameState.currentRedKit && rsGameState.currentRedKit.clanId) {
      rsGameState.currentRedKit = { name: "Đỏ", angle: 0, textColor: 0xffffff, colors: [0xe56e56], isCustom: false, clanId: null };
      rsGameState.currentRedGkKit = { name: "GK Đỏ", angle: 0, textColor: 0xffffff, colors: [0x111827] };
    }
    if (rsGameState.currentBlueKit && rsGameState.currentBlueKit.clanId) {
      rsGameState.currentBlueKit = { name: "Xanh", angle: 0, textColor: 0xffffff, colors: [0x5689e5], isCustom: false, clanId: null };
      rsGameState.currentBlueGkKit = { name: "GK Xanh", angle: 0, textColor: 0xffffff, colors: [0xf8fafc] };
    }
  }
  applyCurrentTeamKits();
  if (rsKitEffect && rsGameState && (!stadium || stadium.name !== "training")) {
    const teamPlayers = room.getPlayerList();
    const pickDominantFutsalClan = (teamId) => {
      const counts = new Map();
      for (const pl of teamPlayers) {
        if (pl.team !== teamId) continue;
        const a = getAuth(pl.id);
        const wpC = a && typeof webProfileByAuth !== "undefined" ? webProfileByAuth.get(a) : null;
        const cosmC = wpC && wpC.cosmetics ? wpC.cosmetics : null;
        if (!cosmC || !cosmC.clanId) continue;
        const cid = Number(cosmC.clanId);
        const cur = counts.get(cid) || { count: 0, info: cosmC };
        cur.count++;
        counts.set(cid, cur);
      }
      let best = null;
      for (const v of counts.values()) {
        if (v.count >= 3 && (!best || v.count > best.count)) best = v;
      }
      return best ? best.info : null;
    };
    const redClan = pickDominantFutsalClan(1);
    const blueClan = pickDominantFutsalClan(2);
    const applyFutsalClanKit = (teamId, clanInfo) => {
      if (!clanInfo || !clanInfo.clanKit || !clanInfo.clanKit.primary || kitLockedByTeam[teamId]) return;
      const oppKit = teamId === 1 ? rsGameState.currentBlueKit : rsGameState.currentRedKit;
      const primary = clanInfo.clanKit.primary;
      const away = clanInfo.clanKit.away || primary;
      const resolved = rsKitEffect.resolveSingleTeamKit(
        {
          name: `${formatFutsalClanTag(clanInfo.clanTag, clanInfo.clanTagFrame, clanInfo.clanTagEmblem)} ${clanInfo.clanName || clanInfo.clanTag}`,
          kitData: teamId === 1 ? { red: primary, blue: away } : { red: away, blue: primary },
        },
        teamId,
        oppKit,
      );
      const nextKit = {
        name: resolved.displayName,
        angle: resolved.kit.angle,
        textColor: resolved.kit.textColor,
        colors: resolved.kit.colors,
        isCustom: true,
        clanId: Number(clanInfo.clanId),
        effectStyle: "sweep",
        hasDisc: false,
      };
      const nextGk = {
        name: "GK " + (clanInfo.clanTag || "CLAN"),
        angle: resolved.gkKit.angle,
        textColor: resolved.gkKit.textColor,
        colors: resolved.gkKit.colors,
      };
      if (teamId === 1) {
        rsGameState.currentRedKit = nextKit;
        rsGameState.currentRedGkKit = nextGk;
      } else {
        rsGameState.currentBlueKit = nextKit;
        rsGameState.currentBlueGkKit = nextGk;
      }
      rsKitEffect.cancelTeamKitEffect(teamId);
      room.setTeamColors(teamId, resolved.kit.angle, resolved.kit.textColor, resolved.kit.colors);
      room.sendAnnouncement(
        `🛡️ Đội ${teamId === 1 ? "ĐỎ" : "XANH"} ra sân với áo đấu CLB ${formatFutsalClanTag(clanInfo.clanTag, clanInfo.clanTagFrame, clanInfo.clanTagEmblem)} ${clanInfo.clanName || ""}!`,
        null,
        0x34D399,
        "small-bold",
        0,
      );
    };
    applyFutsalClanKit(1, redClan);
    applyFutsalClanKit(2, blueClan);
    if (redClan && blueClan && Number(redClan.clanId) !== Number(blueClan.clanId)) {
      const redLbl = formatFutsalClanTag(redClan.clanTag, redClan.clanTagFrame, redClan.clanTagEmblem);
      const blueLbl = formatFutsalClanTag(blueClan.clanTag, blueClan.clanTagFrame, blueClan.clanTagEmblem);
      if (WEB_API_URL && SYNC_API_KEY && typeof fetch === "function") {
        const h2hCtrl = typeof AbortController !== "undefined" ? new AbortController() : null;
        const h2hTimer = h2hCtrl ? setTimeout(() => h2hCtrl.abort(), 5000) : null;
        fetch(`${WEB_API_URL}/api/clan-h2h?clanA=${encodeURIComponent(redClan.clanId)}&clanB=${encodeURIComponent(blueClan.clanId)}`, {
          headers: { "x-sync-key": SYNC_API_KEY },
          ...(h2hCtrl ? { signal: h2hCtrl.signal } : {}),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((h2h) => {
            if (curMatchGen !== futsalMatchStartGen || !isPlaying) return;
            if (h2h && h2h.isDerby) {
              room.sendAnnouncement(
                `🔥 DERBY CLAN WAR 5v5: ${redLbl} vs ${blueLbl} | Lịch sử đối đầu: ${h2h.winsA || 0}–${h2h.winsB || 0} (Trận #${(h2h.total || 0) + 1})!`,
                null,
                0xFBBF24,
                "bold",
                2,
              );
            } else {
              room.sendAnnouncement(`⚔️ CLAN WAR 5v5: ${redLbl} vs ${blueLbl} chính thức khởi tranh!`, null, 0x34D399, "bold", 2);
            }
          })
          .catch(() => {
            if (curMatchGen !== futsalMatchStartGen || !isPlaying) return;
            room.sendAnnouncement(`⚔️ CLAN WAR 5v5: ${redLbl} vs ${blueLbl} chính thức khởi tranh!`, null, 0x34D399, "bold", 2);
          })
          .finally(() => {
            if (h2hTimer) clearTimeout(h2hTimer);
          });
      } else {
        room.sendAnnouncement(`⚔️ CLAN WAR 5v5: ${redLbl} vs ${blueLbl} chính thức khởi tranh!`, null, 0x34D399, "bold", 2);
      }
    }
    if (rsGameState.currentRedKit && rsGameState.currentRedKit.isCustom) {
      rsKitEffect.playKitEffect(1, "start", rsGameState.currentRedKit, { allowDisc: true });
    }
    if (rsGameState.currentBlueKit && rsGameState.currentBlueKit.isCustom) {
      rsKitEffect.playKitEffect(2, "start", rsGameState.currentBlueKit, { allowDisc: true });
    }
  }
  clearAfkRecords();
  trackAfk();
  let players = getNonAfkPlayers();
  if (!isTakingPenalty) {
    if (isRecordingActive) stopRecordingIfActive();
    pendingMatchReplay = null;
    if (WEB_API_URL && SYNC_API_KEY && SAVE_RECORDINGS && stadium && stadium.name === "5v5" && players.length >= MIN_PLAYERS_FOR_STATS * 2) {
      futsalRecordingTicks = 0;
      room.startRecording();
      isRecordingActive = true;
    }
  }

  if (players.some(p => p.team === 0)) {
    room.sendAnnouncement(`🎯 Khán giả có ${PREDICTION_PERIOD}s dự đoán tỉ số (!predict).`, null, YELLOW, "small", 0);
  }

  if (players.length >= 8) {
    let eloSum = [0, 0];
    let eloCnt = [0, 0];
    for (const player of players) {
      if (player.team !== 1 && player.team !== 2) continue;
      eloSum[player.team - 1] += getPlayerElo(getStats(getAuth(player.id)));
      eloCnt[player.team - 1]++;
    }
    let avgRed = eloCnt[0] > 0 ? eloSum[0] / eloCnt[0] : DEFAULT_ELO;
    let avgBlue = eloCnt[1] > 0 ? eloSum[1] / eloCnt[1] : DEFAULT_ELO;
    let red_chance = Math.round((1 / (1 + Math.pow(10, (avgBlue - avgRed) / 400))) * 100);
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

  // Nếu Admin chủ động bấm Stop bằng tay thì hủy ghi hình và dừng
  if ((byPlayer !== null) && (byPlayer.id != 0)) {
    room.sendAnnouncement("Trận đấu đã bị hủy bỏ bởi Admin", null, YELLOW, "small", 0);
    stopRecordingIfActive();
    postGameHandled = false;
    return; // Đã xóa dòng midGamePick.active thừa ở đây vì đã dọn dẹp ở trên
  };

  // Nếu đang trong quá trình chuyển giao Penalty thì không chạy lệnh pick ở đây
  if (isTakingPenalty) return;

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
// 🌐 ĐỒNG BỘ DỮ LIỆU ROOM VPS -> HUB API (HAXLOR)
// =========================================================================
var lastRoomSyncAt = 0;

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

const DEFAULT_ELO = 1200;
const ELO_K = 32;
var webProfileByAuth = new Map();
var fetchingWebProfiles = new Set();
var syncedLinkedAuths = new Set();
var chatColorIdxByAuth = new Map();

function getPlayerElo(item) {
  if (item && Number.isFinite(item.elo)) return Math.round(item.elo);
  return DEFAULT_ELO;
}

function getEloRank(elo) {
  if (elo >= 1800) return { label: "👑 Thách Đấu", color: 0xFBBF24 };
  if (elo >= 1600) return { label: "💎 Cao Thủ", color: 0xC084FC };
  if (elo >= 1450) return { label: "🔷 Kim Cương", color: 0x60A5FA };
  if (elo >= 1300) return { label: "🛡️ Bạch Kim", color: 0x34D399 };
  if (elo >= 1200) return { label: "🥇 Vàng", color: 0xFDE047 };
  if (elo >= 1100) return { label: "🥈 Bạc", color: 0xCBD5E1 };
  return { label: "🥉 Đồng", color: 0xB48A5A };
}

async function fetchWebProfile(auth, player) {
  if (!WEB_API_URL || !SYNC_API_KEY || !auth || typeof fetch !== "function") return null;
  if (fetchingWebProfiles.has(auth)) return webProfileByAuth.get(auth) || null;
  fetchingWebProfiles.add(auth);
  let timer = null;
  try {
    let opts = { headers: { "x-sync-key": SYNC_API_KEY } };
    if (typeof AbortController !== "undefined") {
      let controller = new AbortController();
      timer = setTimeout(() => controller.abort(), 6000);
      opts.signal = controller.signal;
    }
    let res = await fetch(`${WEB_API_URL}/api/player-profile?auth=${encodeURIComponent(auth)}&name=${encodeURIComponent(player && player.name ? player.name : "")}`, opts);
    if (!res.ok) return null;
    let data = await res.json();
    data._fetchedAt = Date.now();
    webProfileByAuth.set(auth, data);
    if (data && data.linked) {
      let st = getStats(auth);
      if (Number.isFinite(data.futsalElo) && data.futsalElo > 0) {
        const nextPeak = Math.max(st.peakElo || 0, data.futsalPeakElo || data.futsalElo, data.futsalElo);
        if (st.elo !== data.futsalElo || st.peakElo !== nextPeak) {
          st.elo = data.futsalElo;
          st.peakElo = nextPeak;
          delete st.auth;
          localStorage.setItem(auth, JSON.stringify(st));
          invalidatePlayerStatsCache();
        }
      }
      if (!syncedLinkedAuths.has(auth)) {
        postToWebApi("/api/players/sync", {
          players: [buildFutsalPlayerSyncPayload(auth, st, player && player.name)],
        }).then((syncRes) => {
          if (syncRes && syncRes.ok) {
            if (syncedLinkedAuths.size > 5000) syncedLinkedAuths.clear();
            syncedLinkedAuths.add(auth);
          }
        });
      }
      if (player && room.getPlayer(player.id) && data.cosmetics && data.cosmetics.clanMotd && data.cosmetics.clanTag) {
        room.sendAnnouncement(
          `🛡️ ${formatFutsalClanTag(data.cosmetics.clanTag, data.cosmetics.clanTagFrame, data.cosmetics.clanTagEmblem)} ${data.cosmetics.clanMotd}`,
          player.id,
          0x34D399,
          "small-bold",
          1,
        );
      }
      if (player && room.getPlayer(player.id) && data.cosmetics && data.cosmetics.roomEntry && data.cosmetics.roomEntry.item && rsRoomEntry) {
        const re = data.cosmetics.roomEntry;
        if (rsRoomEntry.canAnnounceRoomEntry(data.username, "join")) {
          const rendered = rsRoomEntry.renderRoomEntryMessages({
            item: re.item,
            kind: "join",
            name: player.name,
            elo: getPlayerElo(st),
            clanTag: data.cosmetics.clanTag || null,
            titles: data.cosmetics.webTitle || null,
            isPremium: Boolean(re.isPremium),
            customJoinMsg: re.customJoinMsg || null,
            customLeaveMsg: re.customLeaveMsg || null,
          });
          if (rendered && Array.isArray(rendered.lines)) {
            for (const line of rendered.lines) {
              room.sendAnnouncement(line, null, rendered.color, rendered.style, rendered.sound);
            }
          }
        }
      }
    } else if (player && room.getPlayer(player.id)) {
      room.sendAnnouncement(
        `💡 Chưa liên kết Web HAXLOR! Đăng ký tài khoản tại ${WEB_SITE_URL} → vào Hồ Sơ lấy mã 6 số rồi gõ "!link <mã>" để nhận Xu, Battle Pass & dùng chung đồ Shop cho cả 5v5 và 6v6!`,
        player.id,
        0xFDE047,
        "small-bold",
        0
      );
    }
    return data;
  } catch (_) {
    return null;
  } finally {
    fetchingWebProfiles.delete(auth);
    if (timer) clearTimeout(timer);
  }
}

function linkFunc(value, player) {
  if (player.team !== 0) {
    room.sendAnnouncement("❌ Vui lòng ra Spec (khán giả) trước khi dùng lệnh !link.", player.id, 0xFF4444, "bold", 1);
    return false;
  }
  let code = (value || "").trim();
  if (!/^\d{6}$/.test(code)) {
    room.sendAnnouncement("Cú pháp: !link <mã 6 số> (lấy mã trong tab Hồ Sơ trên Web HAXLOR).", player.id, 0xFF4444, "bold", 1);
    return false;
  }
  let auth = getAuth(player.id);
  if (!auth) return false;
  if (!WEB_API_URL || !SYNC_API_KEY) {
    room.sendAnnouncement("❌ Chưa cấu hình kết nối Web API.", player.id, 0xFF4444, "bold", 1);
    return false;
  }
  postToWebApi("/api/link", {
    auth,
    name: player.name,
    code,
    player: buildFutsalPlayerSyncPayload(auth, getStats(auth), player.name),
  }).then((res) => {
    if (!room.getPlayer(player.id)) return;
    if (!res || !res.success) {
      room.sendAnnouncement("❌ Mã liên kết không đúng, đã hết hạn hoặc thiết bị đã gắn tài khoản khác.", player.id, 0xFF4444, "bold", 1);
      return;
    }
    res._fetchedAt = Date.now();
    webProfileByAuth.set(auth, res);
    syncedLinkedAuths.add(auth);
    if (Number.isFinite(res.futsalElo) && res.futsalElo > 0) {
      let st = getStats(auth);
      st.elo = res.futsalElo;
      st.peakElo = Math.max(st.peakElo || 0, res.futsalPeakElo || res.futsalElo, res.futsalElo);
      delete st.auth;
      localStorage.setItem(auth, JSON.stringify(st));
      invalidatePlayerStatsCache();
    }
    room.sendAnnouncement(
      `✅ Liên kết thành công tài khoản Web "${res.username}"! Xu, Khung Avatar & Đồ Shop đã đồng bộ cho cả 6v6 và 5v5.`,
      player.id,
      0x00FF00,
      "bold",
      2
    );
  });
  return false;
}

function getTeamAvgStars(teamId) {
  if (typeof room === "undefined" || !room.getPlayerList) return DEFAULT_ELO;
  let players = room.getPlayerList().filter((p) => p.id !== 0 && p.team === teamId);
  if (players.length === 0) return DEFAULT_ELO;
  let sum = 0;
  for (let i = 0; i < players.length; i++) {
    let auth = getAuth(players[i].id);
    if (!auth) continue;
    sum += getPlayerElo(getStats(auth));
  }
  return Math.max(0, Math.round(sum / players.length));
}

function inferPosFromDepth(meanPos, teamId) {
  let goalX = getGoalLineX();
  if (!goalX || !Number.isFinite(meanPos) || (teamId !== 1 && teamId !== 2)) return "CM";
  let attDepth = ((teamId === 1 ? 1 : -1) * meanPos) / goalX;
  if (attDepth <= -0.60) return "GK";
  if (attDepth <= -0.28) return "CB";
  if (attDepth <= -0.08) return "CDM";
  if (attDepth <= 0.10) return "CM";
  if (attDepth <= 0.22) return "CAM";
  return "ST";
}

function assignTeamOrderPositions(teamEntries, teamId) {
  const out = {};
  if (!Array.isArray(teamEntries) || teamEntries.length === 0 || (teamId !== 1 && teamId !== 2)) return out;
  const active = teamEntries.filter(([, r]) => r && (r.positionTicks || 0) >= 15 && Number.isFinite(r.meanPosition));
  if (active.length <= 1) {
    for (const [auth, r] of teamEntries) {
      out[auth] = inferPosFromDepth(r && r.meanPosition, teamId);
    }
    return out;
  }
  active.sort((a, b) => (teamId === 1 ? a[1].meanPosition - b[1].meanPosition : b[1].meanPosition - a[1].meanPosition));
  const n = active.length;
  const goalX = getGoalLineX();
  for (let i = 0; i < n; i++) {
    const [auth, r] = active[i];
    let pos = "CM";
    if (n === 2) {
      pos = i === 0 ? "GK" : "ST";
    } else if (n === 3) {
      pos = i === 0 ? "GK" : i === 2 ? "ST" : "CM";
    } else if (n === 4) {
      pos = i === 0 ? "GK" : i === 1 ? "CB" : i === 3 ? "ST" : "CM";
    } else {
      if (i === 0) pos = "GK";
      else if (i === 1) pos = "CB";
      else if (i === n - 1) pos = "ST";
      else {
        const attDepth = goalX ? (((teamId === 1 ? 1 : -1) * r.meanPosition) / goalX) : 0;
        pos = i === n - 2 ? (attDepth >= 0.05 ? "CAM" : "CM") : (attDepth < 0 ? "CDM" : "CM");
      }
    }
    out[auth] = pos;
  }
  for (const [auth, r] of teamEntries) {
    if (!out[auth]) out[auth] = inferPosFromDepth(r && r.meanPosition, teamId);
  }
  return out;
}

function clampCardStat(v) {
  return Math.max(50, Math.min(99, Math.round(v)));
}

function computeCardSnapshot(item, posOverride = null) {
  let games = Math.max(0, Number(item && item.games) || 0);
  let wins = Math.max(0, Number(item && item.wins) || 0);
  let goals = Math.max(0, Number(item && item.goals) || 0);
  let assists = Math.max(0, Number(item && item.assists) || 0);
  let passes = Math.max(0, Number(item && item.passes) || 0);
  let shotsOnTarget = Math.max(0, Number(item && item.shotsOnTarget) || 0);
  let saves = Math.max(0, Number(item && item.saves) || 0);
  let clearances = Math.max(0, Number(item && item.clearances) || 0);
  let touches = Math.max(0, Number(item && item.touches) || 0);
  let cs = Math.max(0, Number(item && item.cleansheets) || 0);
  let motms = Math.max(0, Number(item && item.motms) || 0);
  let streak = Math.max(0, Number(item && item.winstreak) || 0);
  let maxStreak = Math.max(streak, Math.max(0, Number(item && item.maxWinstreak) || 0));
  let elo = getPlayerElo(item);
  let ratingGames = Math.max(0, Number(item && item.ratingGames) || 0);
  let ratingSum = Number(item && item.ratingSum) || 0;

  let validPos = new Set(["GK", "CB", "CDM", "CM", "CAM", "CF", "ST"]);
  let rawLastPos = item && validPos.has(item.lastPos) ? item.lastPos : null;
  let lastPos = rawLastPos === "CF" ? "ST" : rawLastPos;
  let primaryPos = null;
  if (item && item.posCounts && typeof item.posCounts === "object") {
    const mergedCounts = {};
    for (const [k, rawCnt] of Object.entries(item.posCounts)) {
      if (!validPos.has(k)) continue;
      const normK = k === "CF" ? "ST" : k;
      mergedCounts[normK] = (mergedCounts[normK] || 0) + Math.max(0, Number(rawCnt) || 0);
    }
    let bestCount = 0;
    for (const [k, cnt] of Object.entries(mergedCounts)) {
      if (cnt > bestCount || (cnt > 0 && cnt === bestCount && k === lastPos)) {
        bestCount = cnt;
        primaryPos = k;
      }
    }
  }
  if (!primaryPos) {
    let fallback = lastPos || posOverride || "CM";
    primaryPos = validPos.has(fallback) ? fallback : "CM";
  }

  const PRIOR_GAMES = 12;
  const BASE = 63;
  let denom = games + PRIOR_GAMES;
  let winRate = (wins + PRIOR_GAMES * 0.5) / denom;
  let smoothedRating = (ratingSum + PRIOR_GAMES * 6.0) / (ratingGames + PRIOR_GAMES);
  let eloBonus = Math.max(-6, Math.min(18, (elo - 1200) / 28));

  let hasShots = shotsOnTarget > 0;
  let hasPasses = passes > 0;
  let hasDefEvents = saves > 0 || clearances > 0;
  let hasTouches = touches > 0;
  let defRoleBonus = (primaryPos === "GK" || primaryPos === "CB") ? 5 : primaryPos === "CDM" ? 3 : 0;

  let sho = clampCardStat(
    hasShots
      ? BASE + (goals / denom) * 44 + (shotsOnTarget / denom) * 5.0
      : BASE + (goals / denom) * 52
  );
  let pas = clampCardStat(
    hasPasses
      ? BASE + (assists / denom) * 40 + Math.min(20, (passes / denom) * 2.4) + (smoothedRating - 6.0) * 3.8
      : BASE + (assists / denom) * 48 + (smoothedRating - 6.0) * 5.2
  );
  let act = clampCardStat(
    hasTouches
      ? BASE + Math.min(34, (touches / denom) * 1.55) + (smoothedRating - 6.0) * 3.2
      : BASE + Math.min(20, games * 0.45) + (smoothedRating - 6.0) * 5
  );
  let def = clampCardStat(
    hasDefEvents
      ? BASE + (saves / denom) * 14 + (clearances / denom) * 12 + (cs / denom) * 34 + defRoleBonus
      : BASE + (cs / denom) * 50 + (defRoleBonus > 0 ? defRoleBonus * 2 : 0)
  );
  let imp = clampCardStat(BASE + (smoothedRating - 6.0) * 8.2 + (motms / denom) * 38 + eloBonus);
  let clu = clampCardStat(BASE + (winRate - 0.5) * 38 + Math.min(17, maxStreak * 2.5) + (motms / denom) * 26);

  let ovr = clampCardStat(
    primaryPos === "GK" || primaryPos === "CB"
      ? def * 0.40 + imp * 0.22 + pas * 0.13 + clu * 0.12 + act * 0.10 + sho * 0.03
      : primaryPos === "CDM"
        ? def * 0.28 + pas * 0.24 + imp * 0.20 + act * 0.13 + clu * 0.11 + sho * 0.04
        : primaryPos === "ST" || primaryPos === "CF"
          ? sho * 0.40 + imp * 0.22 + clu * 0.14 + pas * 0.13 + act * 0.09 + def * 0.02
          : pas * 0.34 + imp * 0.22 + act * 0.15 + sho * 0.14 + clu * 0.11 + def * 0.04
  );

  const ovrCap = games < 5 ? 74 : games < 10 ? 80 : games < 20 ? 86 : games < 30 ? 91 : 99;
  ovr = Math.min(ovr, ovrCap);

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
  let redNames = players.filter((p) => p.team === 1).map((p) => p.name);
  let blueNames = players.filter((p) => p.team === 2).map((p) => p.name);
  let afkNames = typeof afkList !== "undefined" ? players.filter((p) => afkList.has(p.id)).map((p) => p.name) : [];
  let specNames = players.filter((p) => p.team === 0 && (typeof afkList === "undefined" || !afkList.has(p.id))).map((p) => p.name);
  let activePlayers = redNames.length + blueNames.length;
  let afkPlayers = afkNames.length;
  let spectators = specNames.length;
  let stadiumName = (typeof stadium !== "undefined" && stadium && stadium.name) ? stadium.name : "5v5";
  let liveUrl = (typeof global !== "undefined" && global.LIVE_ROOM_URL) ? global.LIVE_ROOM_URL : null;

  let redKit = (rsGameState && rsGameState.currentRedKit) || { name: "Đỏ", angle: 0, textColor: 0xffffff, colors: [0xe56e56] };
  let blueKit = (rsGameState && rsGameState.currentBlueKit) || { name: "Xanh", angle: 0, textColor: 0xffffff, colors: [0x5689e5] };
  let inPenalty = Boolean(typeof isTakingPenalty !== "undefined" && isTakingPenalty);
  let shootoutRounds = inPenalty && game && game.penalty && game.penalty.results
    ? { red: [...(game.penalty.results[0] || [])], blue: [...(game.penalty.results[1] || [])] }
    : null;

  const statusRes = await postToWebApi("/api/room-status", {
    room_name: ROOM_NAME,
    room_url: liveUrl,
    mode: typeof MODE !== "undefined" ? MODE : "pick",
    stadium: stadiumName,
    is_playing: Boolean(scores),
    is_penalty: inPenalty,
    shootout_rounds: shootoutRounds,
    red_score: scores ? scores.red : 0,
    blue_score: scores ? scores.blue : 0,
    elapsed_seconds: scores ? Math.round(scores.time || 0) : 0,
    active_players: activePlayers,
    spectators,
    afk_players: afkPlayers,
    red_avg_elo: getTeamAvgStars(1),
    blue_avg_elo: getTeamAvgStars(2),
    teamsInfo: {
      red: {
        name: redKit.name || "Đỏ",
        colors: Array.isArray(redKit.colors) && redKit.colors.length > 0 ? redKit.colors : [0xe56e56],
        textColor: Number.isFinite(redKit.textColor) ? redKit.textColor : 0xffffff,
        angle: Number.isFinite(redKit.angle) ? redKit.angle : 0,
      },
      blue: {
        name: blueKit.name || "Xanh",
        colors: Array.isArray(blueKit.colors) && blueKit.colors.length > 0 ? blueKit.colors : [0x5689e5],
        textColor: Number.isFinite(blueKit.textColor) ? blueKit.textColor : 0xffffff,
        angle: Number.isFinite(blueKit.angle) ? blueKit.angle : 0,
      },
    },
    roster: {
      red: redNames,
      blue: blueNames,
      spec: specNames,
      afk: afkNames,
    },
  });
  if (statusRes && Array.isArray(statusRes.roomAnnouncements)) {
    for (const ann of statusRes.roomAnnouncements) {
      if (ann && ann.msg) {
        room.sendAnnouncement(ann.msg, null, ann.color || 0x34D399, ann.style || "bold", ann.sound ?? 1);
      }
    }
  }
}

function buildFutsalPlayerSyncPayload(auth, parsed, fallbackName) {
  let elo = getPlayerElo(parsed);
  let peakElo = Math.max(elo, Number.isFinite(parsed && parsed.peakElo) ? Math.round(parsed.peakElo) : elo);
  let stars = Math.max(0, Math.round((parsed && parsed.points) || 0));
  let avgRating = parsed && parsed.ratingGames > 0 ? Number((parsed.ratingSum / parsed.ratingGames).toFixed(1)) : 6.0;
  let card = computeCardSnapshot(parsed || {});
  let cs = card.stats;
  let wpItem = webProfileByAuth.get(auth);
  let eqEff = wpItem && wpItem.cosmetics && typeof wpItem.cosmetics.goalEffectId === "number" ? wpItem.cosmetics.goalEffectId : null;
  let displayName = (parsed && typeof parsed.name === "string" && parsed.name.trim()) || fallbackName || auth;

  return {
    auth,
    name: displayName,
    elo,
    peak_elo: peakElo,
    stars,
    owned_effects: [],
    equipped_effect: eqEff,
    clan_tag: (wpItem && wpItem.cosmetics && wpItem.cosmetics.clanTag) || null,
    primary_pos: card.primaryPos,
    top_style: card.topStyle,
    card_ovr: card.ovr,
    stat_sho: cs.SHO,
    stat_pas: cs.PAS,
    stat_act: cs.ACT,
    stat_def: cs.DEF,
    stat_imp: cs.IMP,
    stat_clu: cs.CLU,
    games_5v5: Math.max(0, Math.round((parsed && parsed.games) || 0)),
    wins: Math.max(0, Math.round((parsed && parsed.wins) || 0)),
    goals: Math.max(0, Math.round((parsed && parsed.goals) || 0)),
    assists: Math.max(0, Math.round((parsed && parsed.assists) || 0)),
    clean_sheets: Math.max(0, Math.round((parsed && parsed.cleansheets) || 0)),
    motms: Math.max(0, Math.round((parsed && parsed.motms) || 0)),
    winstreak: Math.max(0, Math.round(Math.max((parsed && parsed.winstreak) || 0, (parsed && parsed.maxWinstreak) || 0))),
    avg_rating: avgRating,
    posCounts: (parsed && parsed.posCounts && typeof parsed.posCounts === "object") ? parsed.posCounts : null,
    recentRatings: Array.isArray(parsed && parsed.recentRatings) ? parsed.recentRatings.slice(-5) : [],
  };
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
      batch.push(buildFutsalPlayerSyncPayload(key, parsed, parsed.name));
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
    let pos = (ev && ev.matchPos) || inferPosFromDepth(report.meanPosition, ev.teamId);
    let eloAfter = Number.isFinite(ev.eloAfter) ? ev.eloAfter : getPlayerElo(updated);
    let eloDelta = Number.isFinite(ev.eloDelta) ? ev.eloDelta : Math.round(ev.pointsEarned || 0);
    let eloBefore = Number.isFinite(ev.eloBefore) ? ev.eloBefore : Math.max(0, eloAfter - eloDelta);
    let peakElo = Math.max(eloAfter, Number.isFinite(updated && updated.peakElo) ? Math.round(updated.peakElo) : eloAfter);
    let stars = Math.max(0, Math.round((updated && updated.points) || 0));
    let avgRating = updated && updated.ratingGames > 0
      ? Number((updated.ratingSum / updated.ratingGames).toFixed(1))
      : Number(ev.matchRating.toFixed(1));
    let card = computeCardSnapshot(updated || {}, pos);
    let wpItem = webProfileByAuth.get(auth);
    let eqEff = wpItem && wpItem.cosmetics && typeof wpItem.cosmetics.goalEffectId === "number" ? wpItem.cosmetics.goalEffectId : null;

    return {
      auth,
      name: report.name || (updated && updated.name) || auth,
      team: ev.teamId,
      clan: (wpItem && wpItem.cosmetics && wpItem.cosmetics.clanTag) || null,
      isEligible: ev.isEligible !== false,
      hasCleanSheet: Boolean(
        (ev.teamId === 1 ? evalData.blueGoals === 0 : evalData.redGoals === 0) &&
        ((evalData.gkAuths && evalData.gkAuths[ev.teamId] === auth) ||
          (evalData.cbAuths && evalData.cbAuths[ev.teamId] === auth))
      ),
      eloBefore,
      eloDelta,
      eloAfter,
      fastestShot: playerFastestShotByAuth[auth] || 0,
      longestGoal: playerLongestGoalByAuth[auth] || 0,
      position: pos,
      mainZone: pos === "GK" ? "Vòng cấm nhà" : pos === "CB" || pos === "CDM" ? "Sân nhà" : pos === "ST" || pos === "CF" ? "Sân khách" : "Giữa sân",
      playstyle: card.topStyle,
      rating: Number(ev.matchRating.toFixed(1)),
      starsEarned: eloDelta,
      totalStars: stars,
      peakElo,
      games5v5: Math.max(0, Math.round((updated && updated.games) || 0)),
      wins: Math.max(0, Math.round((updated && updated.wins) || 0)),
      goals: Math.max(0, Math.round((updated && updated.goals) || 0)),
      assists: Math.max(0, Math.round((updated && updated.assists) || 0)),
      cleanSheets: Math.max(0, Math.round((updated && updated.cleansheets) || 0)),
      motms: Math.max(0, Math.round((updated && updated.motms) || 0)),
      winstreak: Math.max(0, Math.round(Math.max((updated && updated.winstreak) || 0, (updated && updated.maxWinstreak) || 0))),
      avgRating,
      posCounts: (updated && updated.posCounts && typeof updated.posCounts === "object") ? updated.posCounts : null,
      recentRatings: Array.isArray(updated && updated.recentRatings) ? updated.recentRatings.slice(-5) : [],
      ownedEffects: [],
      equippedEffect: eqEff,
      card,
      stats: {
        goals: report.goals || 0,
        assists: report.assists || 0,
        preAssists: 0,
        passes: report.passes || 0,
        progressivePasses: report.progressivePasses || 0,
        shotsOnTarget: report.shotsOnTarget || 0,
        stoppedShots: report.stoppedShots || 0,
        ownGoals: report.ownGoals || 0,
        interceptions: 0,
        clearances: report.clearances || 0,
        touches: report.touches || 0,
        xg: Number((report.xg || 0).toFixed(2)),
        xgPrevented: Number((report.xgPrevented || 0).toFixed(2)),
      },
    };
  });

  const matchUid = `${Date.now()}_${prevScore}_${(stadium && stadium.name) || "5v5"}`;
  const hasPenResults = Boolean(
    game &&
    game.penalty &&
    Array.isArray(game.penalty.results) &&
    ((game.penalty.results[0] && game.penalty.results[0].length > 0) ||
      (game.penalty.results[1] && game.penalty.results[1].length > 0))
  );
  const isPenMatch = Boolean((stadium && stadium.name === "penalty") || hasPenResults);
  const penRedScore = isPenMatch && game && game.penalty ? game.penalty.results[0].filter(Boolean).length : 0;
  const penBlueScore = isPenMatch && game && game.penalty ? game.penalty.results[1].filter(Boolean).length : 0;
  const [regRedScore, regBlueScore] = String(prevScore || "0-0").split("-").map((v) => parseInt(v, 10) || 0);
  const penaltyPayload = isPenMatch
    ? {
        isPenalty: true,
        regularTimeScore: { red: regRedScore, blue: regBlueScore },
        shootoutScore: { red: penRedScore, blue: penBlueScore },
        winner: prevWinner,
        shootoutRounds: {
          red: [...((game && game.penalty && game.penalty.results[0]) || [])],
          blue: [...((game && game.penalty && game.penalty.results[1]) || [])],
        },
      }
    : null;

  const redKit = (rsGameState && rsGameState.currentRedKit) || { name: "Đỏ", angle: 0, textColor: 0xffffff, colors: [0xe56e56] };
  const blueKit = (rsGameState && rsGameState.currentBlueKit) || { name: "Xanh", angle: 0, textColor: 0xffffff, colors: [0x5689e5] };
  const teamsInfoPayload = {
    red: {
      name: redKit.name || "Đỏ",
      colors: Array.isArray(redKit.colors) && redKit.colors.length > 0 ? redKit.colors : [0xe56e56],
      textColor: Number.isFinite(redKit.textColor) ? redKit.textColor : 0xffffff,
      angle: Number.isFinite(redKit.angle) ? redKit.angle : 0,
    },
    blue: {
      name: blueKit.name || "Xanh",
      colors: Array.isArray(blueKit.colors) && blueKit.colors.length > 0 ? blueKit.colors : [0x5689e5],
      textColor: Number.isFinite(blueKit.textColor) ? blueKit.textColor : 0xffffff,
      angle: Number.isFinite(blueKit.angle) ? blueKit.angle : 0,
    },
  };

  const syncRes = await postToWebApi("/api/matches/sync", {
    matchUid,
    timestamp: new Date().toISOString(),
    stadium: (stadium && stadium.name) || "5v5",
    score: prevScore,
    winner: prevWinner,
    matchTime: Math.round(matchTime || 0),
    isPenalty: isPenMatch,
    penRedScore,
    penBlueScore,
    penalty: penaltyPayload,
    teamsInfo: teamsInfoPayload,
    isClanWar: Boolean(evalData.isClanWar),
    teamClans: evalData.teamClans || {},
    teamAvgElos: { 1: getTeamAvgStars(1), 2: getTeamAvgStars(2) },
    xg: teamStats.xg || [0, 0],
    fastestShot: matchFastestShot,
    longestGoal: matchLongestGoal,
    highlights: Array.isArray(game.saveHighlights) ? game.saveHighlights : [],
    motmAuth: evalData.motmAuth || null,
    players: enrichedPlayers,
  });

  if (evalData && evalData.players) {
    const coinsByAuth = (syncRes && syncRes.coinsAwardedByAuth) || {};
    const rewardsByAuth = (syncRes && syncRes.rewardsByAuth) || {};
    for (const p of room.getPlayerList()) {
      const a = getAuth(p.id);
      const ev = a ? evalData.players[a] : null;
      if (!ev) continue;
      const rw = rewardsByAuth[a];
      if (rw && Number.isFinite(rw.level)) {
        const wpUp = webProfileByAuth.get(a);
        if (wpUp) wpUp.level = rw.level;
      }
      const earned = rw ? rw.coins : (coinsByAuth[a] || 0);
      const rewardParts = [];
      if (earned > 0) rewardParts.push(`+${earned} Xu 🪙`);
      if (rw && rw.xp > 0) rewardParts.push(`+${rw.xp} XP${rw.clanBoost ? " ⚡CLB" : ""} (Lv.${rw.level})`);
      const rewardPart = rewardParts.length > 0 ? ` | ${rewardParts.join(" · ")}` : "";
      room.sendAnnouncement(
        `📊 ${ev.matchRating.toFixed(1)}/10${ev.bonusLabel} | ${ev.performanceMsg} | ${ev.eloAfter} ELO${rewardPart}`,
        p.id,
        ev.msgColor,
        "bold",
        1
      );
    }
    const eloEntries = Object.entries(evalData.players)
      .filter(([, ev]) => ev && ev.eloDelta !== 0)
      .map(([auth, ev]) => {
        const name = (ev.report && ev.report.name) || (getStats(auth) && getStats(auth).name) || auth;
        const sign = ev.eloDelta > 0 ? "+" : "";
        return { teamId: ev.teamId, text: `${name} ${ev.eloBefore}→${ev.eloAfter}(${sign}${ev.eloDelta})` };
      });
    const redElo = eloEntries.filter(e => e.teamId === 1).map(e => e.text);
    const blueElo = eloEntries.filter(e => e.teamId === 2).map(e => e.text);
    const eloLines = [];
    if (redElo.length > 0) eloLines.push(`📊 ELO 🔴 ${redElo.join(" · ")}`);
    if (blueElo.length > 0) eloLines.push(`${eloLines.length === 0 ? "📊 ELO " : ""}🔵 ${blueElo.join(" · ")}`);
    if (eloLines.length > 0) {
      room.sendAnnouncement(eloLines.join("\n"), null, 0xD6CEDB, "small", 0);
    }
  }
  if (syncRes && Array.isArray(syncRes.clanAnnouncements)) {
    for (const ann of syncRes.clanAnnouncements) {
      if (ann && ann.msg) {
        room.sendAnnouncement(ann.msg, null, ann.color || 0x34D399, ann.style || "bold", ann.sound || 2);
      }
    }
  }

  const replayBuf = pendingMatchReplay;
  pendingMatchReplay = null;
  if (syncRes && syncRes.ok && replayBuf && typeof fetch === "function") {
    let upTimer = null;
    try {
      const payload = typeof Buffer !== "undefined" ? Buffer.from(replayBuf) : replayBuf;
      const upOpts = {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
          "x-sync-key": SYNC_API_KEY,
          "x-match-uid": matchUid,
        },
        body: payload,
      };
      if (typeof AbortController !== "undefined") {
        const upCtrl = new AbortController();
        upTimer = setTimeout(() => upCtrl.abort(), 15000);
        upOpts.signal = upCtrl.signal;
      }
      const upRes = await fetch(`${WEB_API_URL}/api/replays/upload`, upOpts);
      if (upRes.ok) {
        room.sendAnnouncement(`📺 Replay trận 5v5 đã lưu lên Web: ${WEB_SITE_URL}/replays?mode=futsal`, null, 0x00FFFF, "small-bold", 0);
      } else {
        const errBody = await upRes.text().catch(() => "");
        console.error(`[Replay Upload] HTTP ${upRes.status}: ${errBody.slice(0, 200)}`);
      }
    } catch (e) {
      console.error("[Replay Upload] Lỗi gửi replay:", e && e.message ? e.message : e);
    } finally {
      if (upTimer) clearTimeout(upTimer);
    }
  }
  await syncRoomStatusToWeb(true);
}

if (typeof global !== "undefined") {
  global.syncRoomStatusToWeb = syncRoomStatusToWeb;
}

if (WEB_API_URL && SYNC_API_KEY && typeof process !== "undefined") {
  setTimeout(() => {
    syncRoomStatusToWeb(true);
    if (SYNC_ALL_ON_BOOT) syncAllPlayersToWeb();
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

