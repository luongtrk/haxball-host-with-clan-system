"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.playGoalEffectDirect = exports.celebrateGoal = exports.getPlayerEffectId = exports.getPlayerGoalEffectProfile = exports.cleanupEffects = exports.isRainbowKitEffectActive = exports.isGoalEffectActive = exports.EFFECT_NAMES = void 0;
const gameState_1 = require("./gameState");
const db_1 = require("./db");
const settings_1 = require("./settings");
const shop_1 = require("./shop");
// ==========================================
// HIỆU ỨNG BÀN THẮNG (Goal Effects - Clean & Balanced 60FPS)
// ==========================================
exports.EFFECT_NAMES = [
    "Nhịp Đập Phóng Thu", // 0
    "Attack On Titan", // 1
    "Vòng tròn đồng đội", // 2
    "Bóng 7 sắc cầu vồng", // 3
    "Bom đẩy lùi đối thủ", // 4
    "Công Phá Khung Thành", // 5
    "Bóng Nổ Mảnh Quang", // 6
    "Pháo hoa di động", // 7
    "Súng máy (Machine Gun)", // 8
    "Hố đen vũ trụ", // 9
    "Vệ tinh hoàng kim", // 10
    "Phi lôi thần thuật", // 11
    "Quả Bom hẹn giờ", // 12
    "Mưa sao băng", // 13
    "Lốc xoáy cuồng phong", // 14
    "Rainbow Kit (Cầu Vồng)", // 15 (Legendary)
    "Người khổng lồ đồng loạt", // 16
    "Biểu Cảm Ăn Mừng", // 17
    "Sàn trượt băng nghệ thuật", // 18
    "Trái tim lãng mạn", // 19
    "Khắc chữ EZ siêu ngầu", // 20
    "Pháo hoa đồng đội", // 21
    "Siêu Tân Tinh", // 22 (Legendary)
    "Long Thần Giáng Thế", // 23 (Legendary)
    "Mưa bong bóng bay", // 24
    "Cơn mưa tiền vàng", // 25
    "Sóng âm lan tỏa", // 26
    "Lá rơi mùa thu", // 27
    "Khiên bảo vệ", // 28
    "Ngôi Sao Ma Thuật", // 29 (Legendary)
    "Lốc Tuyết Băng Giá", // 30
    "Mưa Sao Lấp Lánh", // 31
    "Tia Sét Thiên Lôi", // 32
    "Vòng Xoáy DNA", // 33
    "Đèn Sân Khấu Laser", // 34
    "Vũ Điệu Kiếm Khí", // 35
    "Đám Mây Sấm Sét", // 36
    "Đôi Cánh Phượng Hoàng", // 37
    "Ngân Hà Xoáy Vô Cực", // 38 (Legendary)
    "Ngưng Đọng Thời Gian" // 39 (Legendary)
];
// Disc indices for effects (30-79 in rs5.hbs)
const DISC_START = 30;
const DISC_COUNT = 50;
const getRandomInt = (max) => Math.floor(Math.random() * max);
const RAINBOW_PALETTES = [
    // 1. Classic Spectrum Rainbow
    [0xFF0000, 0xFF7F00, 0xFFFF00, 0x00FF00, 0x00FFFF, 0x0000FF, 0xFF00FF],
    // 2. Cyberpunk Neon
    [0xFF007F, 0x7F00FF, 0x00FFFF, 0xFF00FF, 0x0000FF, 0x00FF7F],
    // 3. Sunset Fire & Passion
    [0xFF1493, 0xFF4500, 0xFF8C00, 0xFFD700, 0xFF0055, 0x9900FF],
    // 4. Deep Ocean & Crystal Cyan
    [0x00FFFF, 0x00BFFF, 0x1E90FF, 0x0000FF, 0x7B68EE, 0x00FA9A],
    // 5. Golden Dynasty & Imperial Red
    [0xFFD700, 0xFF4500, 0xFFD700, 0x8B0000, 0xFFA500, 0xFFFF00],
    // 6. Emerald Forest & Electric Lime
    [0x00FF66, 0x00FF00, 0xADFF2F, 0x008000, 0x00FFFF, 0x32CD32],
    // 7. Galactic Nebula (Magenta, Purple, Sky Blue, Pink)
    [0xDA70D6, 0x8A2BE2, 0x4B0082, 0x00BFFF, 0xFF69B4, 0xFF00FF],
    // 8. Ice & Plasma Fire
    [0xFF3300, 0xFF9900, 0x00FFFF, 0x33CCFF, 0xFFFFFF, 0xFF00AA],
    // 9. Soft Pastel Dreams
    [0xFFB7B2, 0xFFDAC1, 0xE2F0CB, 0xB5EAD7, 0xC7CEEA, 0xF3C4FB]
];
const PALETTE_MAP = {
    fire: [0xFF1400, 0xFF4500, 0xFF8C00, 0xFFD700, 0xFF3300],
    ice: [0xE0F7FF, 0x7DD3FC, 0x00FFFF, 0x1E90FF, 0x38BDF8],
    gold: [0xFFF7CC, 0xFFD700, 0xF59E0B, 0xFFA500, 0xFFE55C],
    neon: RAINBOW_PALETTES[1],
    emerald: RAINBOW_PALETTES[5],
    galaxy: RAINBOW_PALETTES[6],
    pastel: RAINBOW_PALETTES[8],
    rainbow: RAINBOW_PALETTES[0],
};
let currentRainbowPalette = RAINBOW_PALETTES[0];
let activeGoalEffectConfig = Object.assign({}, shop_1.DEFAULT_GOAL_EFFECT_CONFIG);
const AURA_RESERVED_START = DISC_START + 44; // Discs 74..79 reserved for Legendary bonus aura
const randomizeRainbowPalette = () => {
    currentRainbowPalette = RAINBOW_PALETTES[Math.floor(Math.random() * RAINBOW_PALETTES.length)];
};
const getScaleMultiplier = () => {
    if (activeGoalEffectConfig.scale === "compact")
        return 0.75;
    if (activeGoalEffectConfig.scale === "mega")
        return 1.35;
    return 1;
};
const getSpeedMultiplier = () => {
    if (activeGoalEffectConfig.speed === "slow")
        return 0.75;
    if (activeGoalEffectConfig.speed === "fast")
        return 1.35;
    return 1;
};
const pickPaletteColor = (index, fallbackColor) => {
    const pal = activeGoalEffectConfig.palette;
    if (pal === "default")
        return fallbackColor;
    const colors = PALETTE_MAP[pal];
    if (pal === "rainbow") {
        const st = Math.floor(Date.now() / 16) + index * 18;
        const cIndex = Math.floor(st / 100) % colors.length;
        const ncIndex = (cIndex + 1) % colors.length;
        const pct = (st % 100) / 100;
        const c1 = colors[cIndex];
        const c2 = colors[ncIndex];
        const r = Math.round(((c1 >> 16) & 0xff) + (((c2 >> 16) & 0xff) - ((c1 >> 16) & 0xff)) * pct);
        const g = Math.round(((c1 >> 8) & 0xff) + (((c2 >> 8) & 0xff) - ((c1 >> 8) & 0xff)) * pct);
        const b = Math.round((c1 & 0xff) + ((c2 & 0xff) - (c1 & 0xff)) * pct);
        return (r << 16) | (g << 8) | b;
    }
    return colors[Math.abs(index + (fallbackColor % 7)) % colors.length];
};
const EFFECT_SAFETY_CAP_MS = 12000;
let activeRainbowInterval = null;
let activeGoalEffectId = null;
let goalEffectGeneration = 0;
const isGoalEffectActive = () => activeGoalEffectId !== null;
exports.isGoalEffectActive = isGoalEffectActive;
const isRainbowKitEffectActive = () => activeGoalEffectId === 15;
exports.isRainbowKitEffectActive = isRainbowKitEffectActive;
const activeEffectTimers = new Set();
const trackTimer = (timer) => {
    activeEffectTimers.add(timer);
    return timer;
};
const trackEffectInterval = (fn, ms) => {
    // Floor at 32ms (~31 FPS max) so 'fast' never spikes WebRTC or CPU
    const adjustedMs = Math.max(32, Math.round(ms / getSpeedMultiplier()));
    return trackTimer(setInterval(fn, adjustedMs));
};
const setDisc = (index, props, raw = false) => {
    if (!raw && activeGoalEffectConfig.aura !== "none" && index >= AURA_RESERVED_START) {
        return;
    }
    let finalProps = props;
    if (!raw && props && props.vis !== false) {
        const pal = activeGoalEffectConfig.palette;
        const scaleMul = getScaleMultiplier();
        const speedMul = getSpeedMultiplier();
        const needsColor = pal !== "default" && typeof props.color === "number";
        const needsScale = scaleMul !== 1 && index >= DISC_START && typeof props.radius === "number" && props.radius > 0;
        const needsSpeed = speedMul !== 1 && index >= DISC_START && (typeof props.xspeed === "number" || typeof props.yspeed === "number");
        // Allow players to kick free-flying goal effect particles (cMask stays 0 so nothing blocks movement/ball)
        const needsKickable = index >= DISC_START &&
            index < AURA_RESERVED_START &&
            typeof props.invMass === "number" &&
            props.invMass > 0 &&
            (props.cGroup === 0 || props.cGroup === undefined) &&
            (props.cMask === 0 || props.cMask === undefined);
        if (needsColor || needsScale || needsSpeed || needsKickable) {
            finalProps = Object.assign({}, props);
            if (needsKickable) {
                finalProps.cGroup = 64; // CollisionFlags.kick
            }
            if (needsColor) {
                finalProps.color = pickPaletteColor(index, props.color);
            }
            if (needsScale) {
                finalProps.radius = Math.max(1.5, Math.min(28, props.radius * scaleMul));
            }
            if (needsSpeed) {
                if (typeof props.xspeed === "number") {
                    finalProps.xspeed = Math.max(-42, Math.min(42, props.xspeed * speedMul));
                }
                if (typeof props.yspeed === "number") {
                    finalProps.yspeed = Math.max(-42, Math.min(42, props.yspeed * speedMul));
                }
            }
        }
    }
    try {
        gameState_1.room.setDiscProperties(index, finalProps);
    }
    catch (_) { }
};
// 🎯 Helper: Giới hạn vị trí gốc nổ (X, Y) nằm hoàn toàn trong sân thi đấu
const clampToField = (x, y, marginX = 1140, marginY = 580) => {
    const maxX = Math.min(marginX, Math.max(200, ((settings_1.mapBounds === null || settings_1.mapBounds === void 0 ? void 0 : settings_1.mapBounds.x) || 1150) - 10));
    const maxY = Math.min(marginY, Math.max(150, ((settings_1.mapBounds === null || settings_1.mapBounds === void 0 ? void 0 : settings_1.mapBounds.y) || 590) - 10));
    let cx = x;
    let cy = y;
    if (Math.abs(cx) > maxX)
        cx = Math.sign(cx) * maxX;
    if (Math.abs(cy) > maxY)
        cy = Math.sign(cy) * maxY;
    return { x: cx, y: cy };
};
// ⚡ TỐC ĐỘ CHUYỂN MÀU RAINBOW TỐC ĐỘ VỪA PHẢI, MƯỢT MÀ
const startRainbowColoring = (start, count, duration, paletteIndex = 0) => {
    if (activeRainbowInterval)
        clearInterval(activeRainbowInterval);
    const colors = activeGoalEffectConfig.palette !== "default"
        ? currentRainbowPalette
        : (RAINBOW_PALETTES[paletteIndex] || RAINBOW_PALETTES[0]);
    let elapsed = 0;
    let step = 0;
    const intervalTime = 80; // ~12.5 FPS giảm tải WebRTC
    const maxEnd = activeGoalEffectConfig.aura !== "none" ? Math.min(start + count, AURA_RESERVED_START) : start + count;
    activeRainbowInterval = trackTimer(setInterval(() => {
        elapsed += intervalTime;
        if (elapsed >= duration) {
            if (activeRainbowInterval) {
                clearInterval(activeRainbowInterval);
                activeRainbowInterval = null;
            }
            return;
        }
        const getColor = (offset) => {
            let st = step + offset;
            let cIndex = Math.floor(st / 100) % colors.length;
            let ncIndex = (cIndex + 1) % colors.length;
            let pct = st % 100;
            const extractRGB = (c) => ({ r: (c >> 16) & 0xff, g: (c >> 8) & 0xff, b: c & 0xff });
            const c1 = extractRGB(colors[cIndex]);
            const c2 = extractRGB(colors[ncIndex]);
            const r = Math.round(c1.r + (c2.r - c1.r) * (pct / 100));
            const g = Math.round(c1.g + (c2.g - c1.g) * (pct / 100));
            const b = Math.round(c1.b + (c2.b - c1.b) * (pct / 100));
            return (r << 16) | (g << 8) | b;
        };
        for (let idx = start; idx < maxEnd; idx++) {
            // Pass raw=true so smooth gradient isn't clobbered by pickPaletteColor's color%7
            setDisc(idx, { color: getColor((idx - start) * 15) }, true);
        }
        step += 24;
    }, intervalTime));
};
let savedBallColorBeforeEffect = null;
const cleanupEffects = (force = true) => {
    // Các timer riêng trong từng effect gọi cleanupEffects(false) — chờ onPositionsReset / onGameStop mới dọn dẹp
    if (!force && activeGoalEffectId !== null)
        return;
    const wasRainbowKit = activeGoalEffectId === 15;
    goalEffectGeneration++;
    activeGoalEffectId = null;
    activeGoalEffectConfig = Object.assign({}, shop_1.DEFAULT_GOAL_EFFECT_CONFIG);
    try {
        const { cleanupKitEffects } = require("./kitEffect");
        if (typeof cleanupKitEffects === "function")
            cleanupKitEffects(false);
    }
    catch (_) { }
    if (activeRainbowInterval) {
        clearInterval(activeRainbowInterval);
        activeRainbowInterval = null;
    }
    for (const timer of activeEffectTimers) {
        clearInterval(timer);
        clearTimeout(timer);
    }
    activeEffectTimers.clear();
    // 🛡️ DỌN DẸP TUYỆT ĐỐI: Quét dọn toàn bộ 50 discs hiệu ứng từ index 30 đến 79 trên map rs5.hbs
    for (let i = DISC_START; i < DISC_START + DISC_COUNT; i++) {
        try {
            gameState_1.room.setDiscProperties(i, {
                x: 10000, y: 10000, vis: false, xspeed: 0, yspeed: 0, radius: 0, invMass: 0, bCoef: 0, cMask: 0, cGroup: 0
            });
        }
        catch (_) { }
    }
    // Chỉ khôi phục màu bóng gốc khi hiệu ứng đổi màu bóng (case 3) vừa chạy
    if (savedBallColorBeforeEffect !== null) {
        try {
            gameState_1.room.setDiscProperties(0, { color: savedBallColorBeforeEffect });
        }
        catch (_) { }
        savedBallColorBeforeEffect = null;
    }
    // 🛡️ KHÔI PHỤC KÍCH THƯỚC & AVATAR CẦU THỦ VỀ TRẠNG THÁI GỐC
    if (gameState_1.room && typeof gameState_1.room.getPlayerList === "function") {
        try {
            const defaultRadius = settings_1.defaults.playerRadius || 14;
            const allPlayers = gameState_1.room.getPlayerList();
            for (let i = 0; i < allPlayers.length; i++) {
                const p = allPlayers[i];
                if (p.id !== 0) {
                    gameState_1.room.setPlayerAvatar(p.id, null);
                    if (p.team !== 0) {
                        try {
                            gameState_1.room.setPlayerDiscProperties(p.id, { radius: defaultRadius });
                        }
                        catch (_) { }
                    }
                }
            }
        }
        catch (_) { }
    }
    // 🛡️ KHÔI PHỤC MÀU ÁO ĐỘI (Chỉ cần gọi khi Rainbow Kit vừa chạy)
    if (wasRainbowKit && gameState_1.room && typeof gameState_1.room.setTeamColors === "function") {
        try {
            const { currentRedKit, currentBlueKit } = require("./gameState");
            if (currentRedKit) {
                gameState_1.room.setTeamColors(1, currentRedKit.angle, currentRedKit.textColor, currentRedKit.colors);
            }
            if (currentBlueKit) {
                gameState_1.room.setTeamColors(2, currentBlueKit.angle, currentBlueKit.textColor, currentBlueKit.colors);
            }
        }
        catch (_) { }
    }
};
exports.cleanupEffects = cleanupEffects;
// 👑 LEGENDARY: RAINBOW KIT + CLEAN AURA HALO
const applyRainbowKitEffect = (player, durationMs) => {
    try {
        const { currentRedKit, currentBlueKit } = require("./gameState");
        const rainbowColors = currentRainbowPalette;
        let step = 0;
        let auraAngle = 0;
        let interval = trackEffectInterval(() => {
            if (gameState_1.room.getScores() === null) {
                clearInterval(interval);
                if (player.team === 1)
                    gameState_1.room.setTeamColors(1, currentRedKit.angle, currentRedKit.textColor, currentRedKit.colors);
                if (player.team === 2)
                    gameState_1.room.setTeamColors(2, currentBlueKit.angle, currentBlueKit.textColor, currentBlueKit.colors);
                return;
            }
            const getColor = (offset) => {
                let st = step + offset;
                let cIndex = Math.floor(st / 100) % rainbowColors.length;
                let ncIndex = (cIndex + 1) % rainbowColors.length;
                let pct = st % 100;
                const extractRGB = (c) => ({ r: (c >> 16) & 0xff, g: (c >> 8) & 0xff, b: c & 0xff });
                const c1 = extractRGB(rainbowColors[cIndex]);
                const c2 = extractRGB(rainbowColors[ncIndex]);
                const r = Math.round(c1.r + (c2.r - c1.r) * (pct / 100));
                const g = Math.round(c1.g + (c2.g - c1.g) * (pct / 100));
                const b = Math.round(c1.b + (c2.b - c1.b) * (pct / 100));
                return (r << 16) | (g << 8) | b;
            };
            const color1 = getColor(0);
            const color2 = getColor(40);
            let angle = (step * 2) % 360;
            // 👕 ÁO KẺ SỌC 3 DẢI MÀU RAINBOW CỰC ĐẸP [color1, color2, color1]
            gameState_1.room.setTeamColors(player.team, angle, 0xFFFFFF, [color1, color2, color1]);
            // 👑 VÒNG HÀO QUANG RAINBOW AURA HALO ĐA SẮC RỰC RỠ (Disc 5.5px, Bán kính 38px)
            let pProps = null;
            try {
                pProps = gameState_1.room.getPlayerDiscProperties(player.id);
            }
            catch (_) { }
            if (!pProps)
                return;
            const posX = pProps.x;
            const posY = pProps.y;
            auraAngle += 0.04;
            const auraCount = 8;
            const scaledR = Math.max(2, Math.min(18, 5.5 * getScaleMultiplier()));
            for (let i = 0; i < auraCount; i++) {
                const a = auraAngle + (i * Math.PI * 2) / auraCount;
                // Pass raw=true so halo keeps smooth gradient from currentRainbowPalette
                setDisc(DISC_START + i, {
                    x: posX + Math.cos(a) * 38,
                    y: posY + Math.sin(a) * 38,
                    vis: true,
                    color: getColor(i * 20),
                    radius: scaledR,
                    invMass: 0, bCoef: 0, cMask: 0, cGroup: 0
                }, true);
            }
            step += 5;
        }, 40); // 25 FPS: Tối ưu giảm tải disc theo người chơi
        trackTimer(setTimeout(() => {
            clearInterval(interval);
            (0, exports.cleanupEffects)(false);
        }, durationMs));
    }
    catch (e) {
        console.error("Failed to apply rainbow kit effect:", e);
    }
};
const startBonusAura = (player, config) => {
    var _a, _b, _c, _d, _e, _f;
    const accentColor = config.palette !== "default" ? PALETTE_MAP[config.palette][0] : 0xFACC15;
    if (config.shout && gameState_1.room && typeof gameState_1.room.sendAnnouncement === "function") {
        try {
            gameState_1.room.sendAnnouncement(`✨ ${player.name}: "${config.shout}"`, undefined, accentColor, "bold", 0);
        }
        catch (_) { }
    }
    if (config.aura === "none")
        return;
    const auraCount = 6; // Discs 74..79 (AURA_RESERVED_START .. AURA_RESERVED_START + 5)
    let tick = 0;
    if (config.aura === "shockwave") {
        // Gentle outward impulse once at burst start
        let pProps = null;
        try {
            pProps = gameState_1.room.getPlayerDiscProperties(player.id);
        }
        catch (_) { }
        const ox = (_c = (_a = pProps === null || pProps === void 0 ? void 0 : pProps.x) !== null && _a !== void 0 ? _a : (_b = player.position) === null || _b === void 0 ? void 0 : _b.x) !== null && _c !== void 0 ? _c : 0;
        const oy = (_f = (_d = pProps === null || pProps === void 0 ? void 0 : pProps.y) !== null && _d !== void 0 ? _d : (_e = player.position) === null || _e === void 0 ? void 0 : _e.y) !== null && _f !== void 0 ? _f : 0;
        for (const p of gameState_1.currentTickPlayers) {
            if (p.team === 0 || p.team === player.team || p.id === player.id)
                continue;
            try {
                const op = gameState_1.room.getPlayerDiscProperties(p.id);
                if (!op)
                    continue;
                const dx = op.x - ox;
                const dy = op.y - oy;
                const dist = Math.hypot(dx, dy);
                if (dist > 1 && dist < 220) {
                    gameState_1.room.setPlayerDiscProperties(p.id, {
                        xspeed: op.xspeed + (dx / dist) * 7.5,
                        yspeed: op.yspeed + (dy / dist) * 7.5,
                    });
                }
            }
            catch (_) { }
        }
    }
    const auraTimer = trackEffectInterval(() => {
        tick++;
        if (tick > 56) {
            clearInterval(auraTimer);
            for (let i = 0; i < auraCount; i++) {
                setDisc(AURA_RESERVED_START + i, { x: 10000, y: 10000, vis: false, radius: 0 }, true);
            }
            return;
        }
        let pProps = null;
        try {
            pProps = gameState_1.room.getPlayerDiscProperties(player.id);
        }
        catch (_) { }
        if (!pProps) {
            clearInterval(auraTimer);
            for (let i = 0; i < auraCount; i++) {
                setDisc(AURA_RESERVED_START + i, { x: 10000, y: 10000, vis: false, radius: 0 }, true);
            }
            return;
        }
        const ox = pProps.x;
        const oy = pProps.y;
        for (let i = 0; i < auraCount; i++) {
            const idx = AURA_RESERVED_START + i;
            if (config.aura === "shockwave") {
                const r = 20 + ((tick * 12) % 140);
                const a = (i * Math.PI * 2) / auraCount + tick * 0.08;
                setDisc(idx, {
                    x: ox + Math.cos(a) * r,
                    y: oy + Math.sin(a) * r,
                    vis: true,
                    color: config.palette !== "default" ? pickPaletteColor(idx, accentColor) : 0xFDE047,
                    radius: 4.5,
                    invMass: 0, bCoef: 0, cMask: 0, cGroup: 0,
                }, true);
            }
            else if (config.aura === "ring") {
                const a = tick * 0.22 + (i * Math.PI * 2) / auraCount;
                setDisc(idx, {
                    x: ox + Math.cos(a) * 44,
                    y: oy + Math.sin(a) * 44,
                    vis: true,
                    color: config.palette !== "default" ? pickPaletteColor(idx, accentColor) : (i % 2 === 0 ? 0x38BDF8 : 0xFFFFFF),
                    radius: 4.5,
                    invMass: 0, bCoef: 0, cMask: 0, cGroup: 0,
                }, true);
            }
            else if (config.aura === "crown") {
                if (i < 5) {
                    const offsetX = (i - 2) * 8;
                    const archY = i % 2 === 0 ? -32 : -26;
                    setDisc(idx, {
                        x: ox + offsetX,
                        y: oy + archY + Math.sin(tick * 0.3) * 2,
                        vis: true,
                        color: i === 2 ? 0xFFFFFF : 0xFFD700,
                        radius: i === 2 ? 4 : 3.2,
                        invMass: 0, bCoef: 0, cMask: 0, cGroup: 0,
                    }, true);
                }
                else {
                    setDisc(idx, {
                        x: ox,
                        y: oy - 36 + Math.sin(tick * 0.3) * 2,
                        vis: true,
                        color: 0xF43F5E,
                        radius: 3.5,
                        invMass: 0, bCoef: 0, cMask: 0, cGroup: 0,
                    }, true);
                }
            }
        }
    }, 80);
};
const getPlayerGoalEffectProfile = (auth) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        let username = null;
        const linkedAccount = yield db_1.db.get("SELECT username FROM user_auths WHERE auth = ?", [auth]);
        if (linkedAccount && linkedAccount.username) {
            username = linkedAccount.username;
        }
        else {
            const player = yield db_1.db.get("SELECT username FROM players WHERE auth = ?", [auth]);
            if (player && player.username) {
                username = player.username;
            }
        }
        if (!username)
            return { effectId: null, config: Object.assign({}, shop_1.DEFAULT_GOAL_EFFECT_CONFIG) };
        const [equippedItems, playerCfgRow] = yield Promise.all([
            db_1.db.all(`SELECT item_id FROM player_inventory
         WHERE username = ? AND is_equipped = 1`, [username]),
            db_1.db.get("SELECT goal_effect_config FROM players WHERE username = ?", [username]),
        ]);
        if (equippedItems && equippedItems.length > 0) {
            const { SHOP_ITEMS } = require("./shop");
            for (const row of equippedItems) {
                const shopItem = SHOP_ITEMS.find((i) => i.id === row.item_id);
                if (shopItem && shopItem.type === 'goal_effect' && shopItem.effectId !== undefined) {
                    return {
                        effectId: shopItem.effectId,
                        config: (0, shop_1.resolveEffectiveGoalEffectConfig)(shopItem.rarity, playerCfgRow === null || playerCfgRow === void 0 ? void 0 : playerCfgRow.goal_effect_config),
                    };
                }
            }
        }
        // Fallback: Hiệu ứng ghi bàn chung của Clan (nếu người chơi chưa trang bị effect cá nhân)
        const clanEff = yield db_1.db.get(`SELECT c.goal_effect_id FROM clan_members cm
       JOIN clans c ON c.id = cm.clan_id
       WHERE cm.username = ? AND cm.status = 'active' AND c.goal_effect_id IS NOT NULL
       LIMIT 1`, [username]);
        if (clanEff && clanEff.goal_effect_id !== null && clanEff.goal_effect_id !== undefined) {
            return { effectId: Number(clanEff.goal_effect_id), config: Object.assign({}, shop_1.DEFAULT_GOAL_EFFECT_CONFIG) };
        }
        return { effectId: null, config: Object.assign({}, shop_1.DEFAULT_GOAL_EFFECT_CONFIG) };
    }
    catch (e) {
        return { effectId: null, config: Object.assign({}, shop_1.DEFAULT_GOAL_EFFECT_CONFIG) };
    }
});
exports.getPlayerGoalEffectProfile = getPlayerGoalEffectProfile;
const getPlayerEffectId = (auth) => __awaiter(void 0, void 0, void 0, function* () {
    const profile = yield (0, exports.getPlayerGoalEffectProfile)(auth);
    return profile.effectId;
});
exports.getPlayerEffectId = getPlayerEffectId;
const celebrateGoal = (game, scorer, goalPos) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c, _d, _e, _f;
    if (!gameState_1.room || !scorer)
        return;
    const gen = goalEffectGeneration;
    const { effectId, config } = yield (0, exports.getPlayerGoalEffectProfile)(scorer.auth);
    if (gen !== goalEffectGeneration)
        return; // Pitch reset/stopped while awaiting DB
    if (effectId === null || effectId < 0)
        return;
    if (gameState_1.room.getScores() === null || gameState_1.isTakingPenalty)
        return;
    if (config.palette !== "default") {
        currentRainbowPalette = PALETTE_MAP[config.palette];
    }
    else {
        randomizeRainbowPalette();
    }
    const player = gameState_1.room.getPlayer(scorer.id);
    if (!player)
        return;
    let pProps = null;
    try {
        pProps = gameState_1.room.getPlayerDiscProperties(player.id);
    }
    catch (_) { }
    const initialPlayerPos = {
        x: (_c = (_a = pProps === null || pProps === void 0 ? void 0 : pProps.x) !== null && _a !== void 0 ? _a : (_b = player.position) === null || _b === void 0 ? void 0 : _b.x) !== null && _c !== void 0 ? _c : 0,
        y: (_f = (_d = pProps === null || pProps === void 0 ? void 0 : pProps.y) !== null && _d !== void 0 ? _d : (_e = player.position) === null || _e === void 0 ? void 0 : _e.y) !== null && _f !== void 0 ? _f : 0
    };
    yield celebrationEffect(player, effectId, game, goalPos, initialPlayerPos, config);
});
exports.celebrateGoal = celebrateGoal;
const playGoalEffectDirect = (scorer_1, effectId_1, ...args_1) => __awaiter(void 0, [scorer_1, effectId_1, ...args_1], void 0, function* (scorer, effectId, config = shop_1.DEFAULT_GOAL_EFFECT_CONFIG, goalPos, game = null) {
    var _a, _b, _c, _d, _e, _f;
    if (!gameState_1.room || !scorer)
        return;
    if (typeof effectId !== "number" || !Number.isFinite(effectId) || effectId < 0 || effectId >= exports.EFFECT_NAMES.length)
        return;
    if (gameState_1.room.getScores() === null || gameState_1.isTakingPenalty)
        return;
    const mergedConfig = Object.assign(Object.assign({}, shop_1.DEFAULT_GOAL_EFFECT_CONFIG), (config || {}));
    if (mergedConfig.palette !== "default" && PALETTE_MAP[mergedConfig.palette]) {
        currentRainbowPalette = PALETTE_MAP[mergedConfig.palette];
    }
    else {
        randomizeRainbowPalette();
    }
    const player = gameState_1.room.getPlayer(scorer.id);
    if (!player)
        return;
    let pProps = null;
    try {
        pProps = gameState_1.room.getPlayerDiscProperties(player.id);
    }
    catch (_) { }
    const initialPlayerPos = {
        x: (_c = (_a = pProps === null || pProps === void 0 ? void 0 : pProps.x) !== null && _a !== void 0 ? _a : (_b = player.position) === null || _b === void 0 ? void 0 : _b.x) !== null && _c !== void 0 ? _c : 0,
        y: (_f = (_d = pProps === null || pProps === void 0 ? void 0 : pProps.y) !== null && _d !== void 0 ? _d : (_e = player.position) === null || _e === void 0 ? void 0 : _e.y) !== null && _f !== void 0 ? _f : 0,
    };
    yield celebrationEffect(player, effectId, game, goalPos, initialPlayerPos, mergedConfig);
});
exports.playGoalEffectDirect = playGoalEffectDirect;
function celebrationEffect(player_1, effectId_1, game_1, goalPos_1, initialPlayerPos_1) {
    return __awaiter(this, arguments, void 0, function* (player, effectId, game, goalPos, initialPlayerPos, config = shop_1.DEFAULT_GOAL_EFFECT_CONFIG) {
        if (!player)
            return;
        (0, exports.cleanupEffects)(true); // 🛡️ DỌN DẸP SẠCH SẼ TẤT CẢ DƯ THỪA TỪ HIỆU ỨNG TRƯỚC
        activeGoalEffectId = effectId;
        activeGoalEffectConfig = Object.assign({}, config);
        // Chốt an toàn 12s phòng trường hợp Haxball không bắn sự kiện reset/stop
        trackTimer(setTimeout(() => (0, exports.cleanupEffects)(true), EFFECT_SAFETY_CAP_MS));
        startBonusAura(player, activeGoalEffectConfig);
        const rawGoalOrigin = () => {
            if (goalPos && (goalPos.x !== 0 || goalPos.y !== 0)) {
                return clampToField(goalPos.x, goalPos.y, 1140, 580);
            }
            const rawGoalX = (player.team === 1) ? settings_1.mapBounds.x : -settings_1.mapBounds.x;
            return clampToField(rawGoalX, 0, 1140, 580);
        };
        const rawPlayerOrigin = () => {
            let pProps = null;
            try {
                pProps = gameState_1.room.getPlayerDiscProperties(player.id);
            }
            catch (_) { }
            if (pProps && (pProps.x !== 0 || pProps.y !== 0) && Math.abs(pProps.x) < 2000) {
                return clampToField(pProps.x, pProps.y, 1140, 580);
            }
            if (initialPlayerPos && (initialPlayerPos.x !== 0 || initialPlayerPos.y !== 0)) {
                return clampToField(initialPlayerPos.x, initialPlayerPos.y, 1140, 580);
            }
            if (player.position) {
                return clampToField(player.position.x, player.position.y, 1140, 580);
            }
            return { x: 0, y: 0 };
        };
        const getGoalOrigin = () => (activeGoalEffectConfig.origin === "scorer" ? rawPlayerOrigin() : rawGoalOrigin());
        const getPlayerOrigin = () => (activeGoalEffectConfig.origin === "goal" ? rawGoalOrigin() : rawPlayerOrigin());
        switch (effectId) {
            case 0: {
                // 🎈 To Nhỏ Thất Thường (Pulsating Size - Smooth Sine Wave)
                let originalRadius = settings_1.defaults.playerRadius || 14;
                try {
                    const props = gameState_1.room.getPlayerDiscProperties(player.id);
                    if (props)
                        originalRadius = props.radius;
                }
                catch (_) { }
                let pulseStep = 0;
                const scaleMul = getScaleMultiplier();
                let pulseInterval = trackEffectInterval(() => {
                    pulseStep += 0.025;
                    let r = Math.min(originalRadius * 2.4, Math.max(6, originalRadius + Math.sin(pulseStep) * 6 * scaleMul));
                    try {
                        gameState_1.room.setPlayerDiscProperties(player.id, { radius: r });
                    }
                    catch (_) { }
                }, 33);
                trackTimer(setTimeout(() => {
                    clearInterval(pulseInterval);
                    try {
                        gameState_1.room.setPlayerDiscProperties(player.id, { radius: originalRadius });
                    }
                    catch (_) { }
                    (0, exports.cleanupEffects)(false);
                }, 3000));
                break;
            }
            case 1: {
                // 👺 Attack On Titan (Giant Player)
                let originalRadius = settings_1.defaults.playerRadius || 14;
                const giantRadius = Math.min(originalRadius * 2.4, originalRadius + originalRadius * getScaleMultiplier());
                try {
                    gameState_1.room.setPlayerDiscProperties(player.id, { radius: giantRadius });
                }
                catch (_) { }
                trackTimer(setTimeout(() => {
                    try {
                        gameState_1.room.setPlayerDiscProperties(player.id, { radius: originalRadius });
                    }
                    catch (_) { }
                    (0, exports.cleanupEffects)(false);
                }, 3000));
                break;
            }
            case 2: {
                // 🤝 Vòng Tròn Đồng Đội (Teammates Pull & Circle Celebration)
                let origin = getPlayerOrigin();
                let teammates = gameState_1.currentTickPlayers.filter(p => p.team === player.team && p.id !== player.id);
                try {
                    gameState_1.room.setPlayerAvatar(player.id, "👑");
                }
                catch (_) { }
                for (const t of teammates) {
                    try {
                        gameState_1.room.setPlayerAvatar(t.id, "🎉");
                    }
                    catch (_) { }
                }
                const count = teammates.length;
                const circleRadius = 48; // Bán kính vòng tròn quanh người ghi bàn (đủ thoáng, không va đụng nhau)
                const circleTargets = teammates.map((t, i) => {
                    const angle = (i * 2 * Math.PI) / count - Math.PI / 2;
                    return {
                        id: t.id,
                        target: clampToField(origin.x + Math.cos(angle) * circleRadius, origin.y + Math.sin(angle) * circleRadius, 1120, 560)
                    };
                });
                let pullStep = 0;
                let ringAngle = 0;
                const ringDiscs = 12;
                const teamColor = player.team === 1 ? 0xE56E56 : 0x5689E5;
                let pullInterval = trackEffectInterval(() => {
                    pullStep++;
                    ringAngle += 0.1;
                    // 1. Kéo đồng đội lướt mượt mà về vị trí vòng tròn (tối đa 35 tick ~ 1.1s)
                    if (pullStep <= 35) {
                        for (const item of circleTargets) {
                            let pProps = null;
                            try {
                                pProps = gameState_1.room.getPlayerDiscProperties(item.id);
                            }
                            catch (_) { }
                            if (!pProps)
                                continue;
                            let dx = item.target.x - pProps.x;
                            let dy = item.target.y - pProps.y;
                            let dist = Math.sqrt(dx * dx + dy * dy);
                            if (dist > 6) {
                                // 🛡️ GIỚI HẠN TỐC ĐỘ TỐI ĐA AN TOÀN (max 8.5 px/tick): Không bao giờ bị bắn tốc độ cao xuyên tường
                                let speed = Math.min(dist * 0.18, 8.5);
                                try {
                                    gameState_1.room.setPlayerDiscProperties(item.id, {
                                        xspeed: (dx / dist) * speed,
                                        yspeed: (dy / dist) * speed,
                                    });
                                }
                                catch (_) { }
                            }
                            else {
                                try {
                                    gameState_1.room.setPlayerDiscProperties(item.id, { xspeed: 0, yspeed: 0 });
                                }
                                catch (_) { }
                            }
                        }
                    }
                    else if (pullStep === 36) {
                        // Dừng hẳn vận tốc khi tất cả đã vào đội hình vòng tròn
                        for (const item of circleTargets) {
                            try {
                                gameState_1.room.setPlayerDiscProperties(item.id, { xspeed: 0, yspeed: 0 });
                            }
                            catch (_) { }
                        }
                    }
                    // 2. Vòng tròn ánh sáng lấp lánh xoay quanh huddle ăn mừng
                    const ringRadius = 66;
                    for (let i = 0; i < ringDiscs; i++) {
                        let a = ringAngle + (i * Math.PI * 2) / ringDiscs;
                        setDisc(DISC_START + i, {
                            x: origin.x + Math.cos(a) * ringRadius,
                            y: origin.y + Math.sin(a) * ringRadius,
                            xspeed: 0,
                            yspeed: 0,
                            radius: (i % 2 === 0) ? 3.5 : 2.5,
                            color: (i % 2 === 0) ? 0xFFD700 : teamColor,
                            vis: true,
                            invMass: 0,
                            bCoef: 0,
                            cMask: 0,
                            cGroup: 0
                        });
                    }
                    if (pullStep >= 75) { // ~2.5 giây kết thúc hiệu ứng
                        clearInterval(pullInterval);
                        (0, exports.cleanupEffects)(false);
                    }
                }, 33);
                trackTimer(setTimeout(() => {
                    clearInterval(pullInterval);
                    (0, exports.cleanupEffects)(false);
                }, 2800));
                break;
            }
            case 3: {
                // 🌈 Bóng 7 Sắc Cầu Vồng (Rainbow Ball - Smooth Color Transition)
                let originalColor = 0xFFFFFF;
                try {
                    const ballProps = gameState_1.room.getDiscProperties(0);
                    if (ballProps && ballProps.color != null)
                        originalColor = ballProps.color;
                }
                catch (e) { }
                if (savedBallColorBeforeEffect === null) {
                    savedBallColorBeforeEffect = originalColor;
                }
                let step = 0;
                let rainbowPalette = currentRainbowPalette;
                let ballInterval = trackEffectInterval(() => {
                    let cIndex = Math.floor(step / 100) % rainbowPalette.length;
                    let ncIndex = (cIndex + 1) % rainbowPalette.length;
                    let pct = step % 100;
                    const extractRGB = (c) => ({ r: (c >> 16) & 0xff, g: (c >> 8) & 0xff, b: c & 0xff });
                    const c1 = extractRGB(rainbowPalette[cIndex]);
                    const c2 = extractRGB(rainbowPalette[ncIndex]);
                    const r = Math.round(c1.r + (c2.r - c1.r) * (pct / 100));
                    const g = Math.round(c1.g + (c2.g - c1.g) * (pct / 100));
                    const b = Math.round(c1.b + (c2.b - c1.b) * (pct / 100));
                    let blendedColor = (r << 16) | (g << 8) | b;
                    try {
                        gameState_1.room.setDiscProperties(0, { color: blendedColor });
                    }
                    catch (e) { }
                    step += 5;
                }, 33);
                trackTimer(setTimeout(() => {
                    clearInterval(ballInterval);
                    try {
                        gameState_1.room.setDiscProperties(0, { color: savedBallColorBeforeEffect !== null && savedBallColorBeforeEffect !== void 0 ? savedBallColorBeforeEffect : originalColor });
                    }
                    catch (e) { }
                    savedBallColorBeforeEffect = null;
                    activeGoalEffectId = null;
                }, 4500));
                break;
            }
            case 4: {
                // 💣 Bom Đẩy Lùi Đối Thủ (Knockback Bomb)
                for (const p of gameState_1.currentTickPlayers) {
                    if (p.team == 0 || p.id == player.id)
                        continue;
                    gameState_1.room.setPlayerDiscProperties(p.id, { xspeed: 12 * ((player.team == 1) ? 1 : -1) });
                }
                activeGoalEffectId = null;
                break;
            }
            case 5: {
                // 💥 Gôn Nổ Tùm Lum (Full 360-Degree Radial Explosion)
                let origin = getGoalOrigin();
                let colors = [0xFF0000, 0x00FF00, 0xFFFF00, 0x00FFFF, 0xFF00FF, 0xFFFFFF, 0xFFA500];
                let players = gameState_1.currentTickPlayers;
                for (let i = 0; i < players.length; i++) {
                    let p = players[i];
                    if (p.team === 0 || !p.position || p.id === player.id)
                        continue;
                    let distanceToGoal = Math.abs(p.position.x - origin.x);
                    if (distanceToGoal < 300) {
                        let pushForce = (player.team == 1 ? -20 : 20);
                        gameState_1.room.setPlayerDiscProperties(p.id, { xspeed: pushForce, yspeed: (p.position.y > 0 ? 8 : -8) });
                        gameState_1.room.setPlayerAvatar(p.id, "😱");
                    }
                }
                // ⭕ NỔ TRÒN XOAY 360 ĐỘ CHUẨN ĐẸP TẠI CẦU GÔN
                let discIdx = DISC_START;
                const numDiscs = 48;
                for (let i = 0; i < numDiscs; i++) {
                    let angle = (i * Math.PI * 2) / numDiscs;
                    let speed = Math.random() * 16 + 10;
                    let color = colors[i % colors.length];
                    setDisc(discIdx++, {
                        x: origin.x,
                        y: origin.y + (Math.random() * 60 - 30),
                        xspeed: Math.cos(angle) * speed,
                        yspeed: Math.sin(angle) * speed,
                        vis: true, color: color,
                        radius: 4 + Math.random() * 2,
                        invMass: 1, damping: 0.96, bCoef: 0, cMask: 0, cGroup: 0
                    });
                    if (discIdx >= DISC_START + DISC_COUNT)
                        break;
                }
                trackTimer(setTimeout(() => {
                    let currentPlayers = gameState_1.currentTickPlayers;
                    for (let i = 0; i < currentPlayers.length; i++) {
                        if (currentPlayers[i].team !== 0)
                            gameState_1.room.setPlayerAvatar(currentPlayers[i].id, null);
                    }
                    (0, exports.cleanupEffects)(false);
                }, 3000));
                break;
            }
            case 6: {
                // 🎆 Vỡ Bóng Tùm Lum (Full 360 Circle Burst) - FIRE AND FORGET
                let origin = getGoalOrigin();
                let colors = [0xFF0000, 0x00FF00, 0xFFFF00, 0x00FFFF, 0xFF00FF, 0xFFFFFF, 0xFFA500];
                let discIndex = DISC_START;
                // Spawn 8 random discs
                for (let i = 0; i < 8; i++) {
                    setDisc(discIndex++, {
                        x: origin.x, y: origin.y,
                        xspeed: Math.random() * 16 - 8, yspeed: Math.random() * 16 - 8,
                        vis: true, color: colors[getRandomInt(colors.length)],
                        radius: 5 + Math.random() * 3, invMass: 2, damping: 0.99, bCoef: 0, cMask: 0, cGroup: 0
                    });
                }
                // ⭕ Nổ 2 lớp 360 độ (2x18 = 36 discs + 8 random = 44 discs)
                let stopCase6 = false;
                for (let layer = 0; layer < 2; layer++) {
                    if (stopCase6)
                        break;
                    let blastSpeed = 18 - layer * 5;
                    const total = 18;
                    for (let i = 0; i < total; i++) {
                        let angle = (i * Math.PI * 2) / total;
                        setDisc(discIndex++, {
                            x: origin.x, y: origin.y,
                            xspeed: Math.cos(angle) * blastSpeed, yspeed: Math.sin(angle) * blastSpeed,
                            vis: true, color: colors[i % colors.length],
                            radius: 3.5 + Math.random() * 1.5, invMass: 1, bCoef: 0, cMask: 0, cGroup: 0, damping: 0.90
                        });
                        if (discIndex >= DISC_START + DISC_COUNT) {
                            stopCase6 = true;
                            break;
                        }
                    }
                }
                trackTimer(setTimeout(() => {
                    (0, exports.cleanupEffects)(false);
                }, 4500));
                break;
            }
            case 7: {
                // 🎆 Pháo Hoa Di Động (Full 360-Degree Radial Burst)
                startRainbowColoring(DISC_START, DISC_COUNT, 4500, 0);
                if (!player.position)
                    return;
                let colors = [0xFF0000, 0x00FF00, 0xFFFF00, 0x00FFFF, 0xFF00FF, 0xFFFFFF, 0xFFA500];
                let discIndex = DISC_START;
                let lastAngle = (player.team === 1) ? 0 : Math.PI;
                gameState_1.room.setPlayerAvatar(player.id, "🎆");
                const triggerBurst = () => {
                    let pProps = gameState_1.room.getPlayerDiscProperties(player.id);
                    if (!pProps)
                        return;
                    let origin = clampToField(pProps.x, pProps.y, 1080, 540);
                    let speedSq = pProps.xspeed * pProps.xspeed + pProps.yspeed * pProps.yspeed;
                    if (speedSq > 0.5)
                        lastAngle = Math.atan2(pProps.yspeed, pProps.xspeed);
                    let numParticles = 30;
                    for (let i = 0; i < numParticles; i++) {
                        let angle = (i * Math.PI * 2) / numParticles; // ⭕ 360 độ hoàn hảo
                        let speed = Math.random() * 8 + 12;
                        setDisc(discIndex, {
                            x: origin.x, y: origin.y,
                            xspeed: Math.cos(angle) * speed, yspeed: Math.sin(angle) * speed,
                            vis: true, color: colors[i % colors.length],
                            radius: 3.5 + Math.random() * 1.5, invMass: 1, damping: 0.97, bCoef: 0, cMask: 0, cGroup: 0
                        });
                        discIndex++;
                        if (discIndex >= DISC_START + DISC_COUNT)
                            discIndex = DISC_START;
                    }
                };
                triggerBurst();
                let sparklerInterval = trackEffectInterval(triggerBurst, 550);
                trackTimer(setTimeout(() => {
                    clearInterval(sparklerInterval);
                    (0, exports.cleanupEffects)(false);
                    gameState_1.room.setPlayerAvatar(player.id, null);
                }, 4500));
                break;
            }
            case 8: {
                // 🔫 Súng Máy (Machine Gun)
                if (!player.position)
                    return;
                let discIndex = DISC_START;
                let lastAngle = (player.team === 1) ? 0 : Math.PI;
                const gunPalette = activeGoalEffectConfig.palette !== "default" ? currentRainbowPalette : RAINBOW_PALETTES[3];
                let gunStep = 0;
                try {
                    gameState_1.room.setPlayerAvatar(player.id, "🔫");
                }
                catch (_) { }
                let machineGunInterval = trackEffectInterval(() => {
                    let discProps = gameState_1.room.getPlayerDiscProperties(player.id);
                    if (!discProps)
                        return;
                    let speedSq = discProps.xspeed * discProps.xspeed + discProps.yspeed * discProps.yspeed;
                    if (speedSq > 0.5)
                        lastAngle = Math.atan2(discProps.yspeed, discProps.xspeed);
                    let bulletSpeed = 16;
                    let bulletColor = gunPalette[gunStep++ % gunPalette.length];
                    let spawnX = discProps.x - Math.cos(lastAngle) * 12;
                    let spawnY = discProps.y - Math.sin(lastAngle) * 12;
                    setDisc(discIndex, {
                        x: spawnX, y: spawnY,
                        xspeed: Math.cos(lastAngle) * bulletSpeed + (discProps.xspeed * 0.8),
                        yspeed: Math.sin(lastAngle) * bulletSpeed + (discProps.yspeed * 0.8),
                        vis: true, color: bulletColor, radius: 3.5, invMass: 1, damping: 0.99, bCoef: 0, cMask: 0, cGroup: 0
                    });
                    discIndex++;
                    if (discIndex >= DISC_START + DISC_COUNT)
                        discIndex = DISC_START;
                }, 80);
                trackTimer(setTimeout(() => {
                    clearInterval(machineGunInterval);
                    gameState_1.room.setPlayerAvatar(player.id, null);
                }, 2500));
                trackTimer(setTimeout(() => {
                    (0, exports.cleanupEffects)(false);
                }, 4500));
                break;
            }
            case 9: {
                // 🌌 Hố Đen Vũ Trụ (Black Hole Pull)
                if (!player.position)
                    return;
                gameState_1.room.setPlayerAvatar(player.id, "🌌");
                let players = gameState_1.currentTickPlayers;
                for (let i = 0; i < players.length; i++) {
                    let p = players[i];
                    if (p.team === 0 || p.id === player.id || !p.position)
                        continue;
                    let dx = player.position.x - p.position.x;
                    let dy = player.position.y - p.position.y;
                    gameState_1.room.setPlayerDiscProperties(p.id, { xspeed: dx / 25, yspeed: dy / 25 });
                    gameState_1.room.setPlayerAvatar(p.id, "😵");
                }
                trackTimer(setTimeout(() => {
                    let pProps = gameState_1.room.getPlayerDiscProperties(player.id);
                    if (!pProps)
                        return;
                    let currentPlayers = gameState_1.currentTickPlayers;
                    for (let i = 0; i < currentPlayers.length; i++) {
                        let p = currentPlayers[i];
                        if (p.team === 0 || p.id === player.id)
                            continue;
                        let p2Props = gameState_1.room.getPlayerDiscProperties(p.id);
                        if (!p2Props)
                            continue;
                        let dx = p2Props.x - pProps.x;
                        let dy = p2Props.y - pProps.y;
                        gameState_1.room.setPlayerDiscProperties(p.id, { xspeed: dx / 3, yspeed: dy / 3 });
                        gameState_1.room.setPlayerAvatar(p.id, null);
                    }
                    gameState_1.room.setPlayerAvatar(player.id, null);
                    activeGoalEffectId = null;
                }, 1500));
                break;
            }
            case 10: {
                // 👑 Vệ Tinh Hoàng Kim (Golden Satellites - Optimized)
                if (!player.position)
                    return;
                gameState_1.room.setPlayerAvatar(player.id, "👑");
                let angle = 0;
                const NUM_SATS = 8; // Tăng lên 8 vệ tinh cực đẹp
                const PI2_DIV = (Math.PI * 2) / NUM_SATS;
                const orbitRadius = 35;
                let auraInterval = trackEffectInterval(() => {
                    let pProps = gameState_1.room.getPlayerDiscProperties(player.id);
                    if (!pProps)
                        return;
                    let origin = clampToField(pProps.x, pProps.y, 1080, 540);
                    angle += 0.06;
                    for (let i = 1; i <= NUM_SATS; i++) {
                        let offset = angle + (i * PI2_DIV);
                        setDisc(DISC_START + i - 1, {
                            x: origin.x + Math.cos(offset) * orbitRadius,
                            y: origin.y + Math.sin(offset) * orbitRadius,
                            vis: true, color: 0xFFD700, radius: 4, invMass: 0, bCoef: 0, cMask: 0, cGroup: 0
                        });
                    }
                }, 40); // 25 FPS: Tối ưu giảm tải disc theo người chơi
                trackTimer(setTimeout(() => {
                    clearInterval(auraInterval);
                    (0, exports.cleanupEffects)(false);
                    gameState_1.room.setPlayerAvatar(player.id, null);
                }, 4500));
                break;
            }
            case 11: {
                // ⚡ Phi Lôi Thần Thuật (Lightning Teleport Flicker)
                if (!player.position)
                    return;
                gameState_1.room.setPlayerAvatar(player.id, "⚡");
                let blinkInterval = trackEffectInterval(() => {
                    gameState_1.room.setPlayerDiscProperties(player.id, { xspeed: Math.random() * 40 - 20, yspeed: Math.random() * 40 - 20 });
                }, 80);
                trackTimer(setTimeout(() => {
                    clearInterval(blinkInterval);
                    gameState_1.room.setPlayerAvatar(player.id, null);
                    activeGoalEffectId = null;
                }, 2300));
                break;
            }
            case 12: {
                // 💣 Quả Bom Hẹn Giờ (Time Bomb - 360 Full Explosion)
                if (!player.position)
                    return;
                let timer = 4;
                const safeAvatar = (id, av) => {
                    try {
                        if (gameState_1.room.getPlayer(id))
                            gameState_1.room.setPlayerAvatar(id, av);
                    }
                    catch (_) { }
                };
                safeAvatar(player.id, "💣");
                let countdown = trackEffectInterval(() => {
                    timer--;
                    safeAvatar(player.id, timer > 0 ? timer.toString() : "💥");
                    if (timer <= 0) {
                        clearInterval(countdown);
                        const rawX = player.position ? player.position.x : 0;
                        const rawY = player.position ? player.position.y : 0;
                        const origin = clampToField(rawX, rawY, 1080, 540);
                        let playersOnField = gameState_1.currentTickPlayers;
                        for (let i = 0; i < playersOnField.length; i++) {
                            let p = playersOnField[i];
                            if (p.team === 0 || p.id === player.id)
                                continue;
                            let p2Props = null;
                            try {
                                p2Props = gameState_1.room.getPlayerDiscProperties(p.id);
                            }
                            catch (_) { }
                            if (!p2Props)
                                continue;
                            let dx = p2Props.x - origin.x;
                            let dy = p2Props.y - origin.y;
                            let dist = Math.hypot(dx, dy) || 1;
                            if (dist < 280) {
                                try {
                                    gameState_1.room.setPlayerDiscProperties(p.id, { xspeed: (dx / dist) * 22, yspeed: (dy / dist) * 22 });
                                    gameState_1.room.setPlayerAvatar(p.id, "🚀");
                                }
                                catch (_) { }
                            }
                        }
                        startRainbowColoring(DISC_START, 48, 800);
                        let discIdx = DISC_START;
                        for (let layer = 0; layer < 2; layer++) {
                            let speed = 22 - layer * 6;
                            const bombCount = 20;
                            for (let i = 0; i < bombCount; i++) {
                                let a = (i * Math.PI * 2) / bombCount; // ⭕ 360 độ hoàn hảo
                                setDisc(discIdx++, {
                                    x: origin.x, y: origin.y,
                                    xspeed: Math.cos(a) * speed, yspeed: Math.sin(a) * speed,
                                    vis: true, color: 0xFF4500, radius: 4.5 - layer * 1.0, invMass: 1, damping: 0.94, bCoef: 0, cMask: 0, cGroup: 0
                                });
                            }
                        }
                    }
                }, 400);
                trackTimer(setTimeout(() => {
                    clearInterval(countdown);
                    let playersOnField = gameState_1.currentTickPlayers;
                    for (let i = 0; i < playersOnField.length; i++) {
                        if (playersOnField[i].team !== 0) {
                            try {
                                gameState_1.room.setPlayerAvatar(playersOnField[i].id, null);
                            }
                            catch (_) { }
                        }
                    }
                    (0, exports.cleanupEffects)(false);
                }, 3000));
                break;
            }
            case 13: {
                // ☄️ Mưa Sao Băng - FIRE AND FORGET
                startRainbowColoring(DISC_START, DISC_COUNT, 4500, 1);
                if (!player.position)
                    return;
                gameState_1.room.setPlayerAvatar(player.id, "☄️");
                const meteorColors = [
                    0xFF4500, 0xFF8C00, 0xFFD700, 0x00FFFF, 0xFF00FF, 0xFFFFFF, 0x7F00FF, 0x33CCFF
                ];
                let pProps = gameState_1.room.getPlayerDiscProperties(player.id) || { x: player.position.x, y: player.position.y };
                // Spawn all meteors at once spread vertically and horizontally (scaled to pitch size)
                const meteorSpreadX = Math.min(1500, Math.max(500, ((settings_1.mapBounds === null || settings_1.mapBounds === void 0 ? void 0 : settings_1.mapBounds.x) || 1150) * 1.35));
                const meteorSpreadY = Math.min(800, Math.max(260, ((settings_1.mapBounds === null || settings_1.mapBounds === void 0 ? void 0 : settings_1.mapBounds.y) || 590) * 1.35));
                for (let i = 0; i < 48; i++) {
                    let randomX = pProps.x - meteorSpreadX / 2 + Math.random() * meteorSpreadX;
                    let randomY = pProps.y - meteorSpreadY * 0.6 - Math.random() * meteorSpreadY; // Spread heavily above
                    let speedMulti = Math.random() * 0.4 + 0.8;
                    setDisc(DISC_START + i, {
                        x: randomX, y: randomY,
                        xspeed: (-2 + Math.random() * 4) * speedMulti,
                        yspeed: (8 + Math.random() * 5) * speedMulti,
                        vis: true,
                        color: meteorColors[getRandomInt(meteorColors.length)],
                        radius: 4.8 + Math.random() * 4.0,
                        invMass: 1, damping: 1.0, bCoef: 0, cMask: 0, cGroup: 0
                    });
                }
                trackTimer(setTimeout(() => {
                    (0, exports.cleanupEffects)(false);
                    gameState_1.room.setPlayerAvatar(player.id, null);
                }, 4500));
                break;
            }
            case 14: {
                // 🌪️ Lốc Xoáy Cuồng Phong (Tornado - Optimized)
                if (!player.position)
                    return;
                gameState_1.room.setPlayerAvatar(player.id, "🌪️");
                let baseAngle = 0;
                let caughtPlayers = new Set();
                const TORNADO_PARTICLES = 24; // Lốc xoáy 24 mảnh dày đặc
                const WIND_COLORS = [0xFFFFFF, 0xE0F7FA, 0x87CEEB, 0x00BFFF];
                for (let k = TORNADO_PARTICLES; k < DISC_COUNT; k++) {
                    setDisc(DISC_START + k, { vis: false, x: 2000, y: 2000, radius: 0 });
                }
                let tornadoInterval = trackEffectInterval(() => {
                    let pProps = gameState_1.room.getPlayerDiscProperties(player.id);
                    if (!pProps)
                        return;
                    for (let k = 0; k < TORNADO_PARTICLES; k++) {
                        const ratio = k / (TORNADO_PARTICLES - 1);
                        const radiusFromCenter = 14 + ratio * 105;
                        const spiralAngle = baseAngle + ratio * 3.8;
                        const armOffset = (k % 2 === 0) ? 0 : Math.PI;
                        const currentAngle = spiralAngle + armOffset;
                        const discX = pProps.x + Math.cos(currentAngle) * radiusFromCenter;
                        const discY = pProps.y + Math.sin(currentAngle) * radiusFromCenter;
                        const discSize = 3 + ratio * 3.5;
                        const color = WIND_COLORS[k % WIND_COLORS.length];
                        setDisc(DISC_START + k, {
                            x: discX,
                            y: discY,
                            xspeed: 0,
                            yspeed: 0,
                            vis: true,
                            color: color,
                            radius: discSize,
                            invMass: 0,
                            bCoef: 0,
                            cMask: 0,
                            cGroup: 0
                        });
                    }
                    baseAngle += 0.016;
                    let currentPlayers = gameState_1.currentTickPlayers;
                    for (let i = 0; i < currentPlayers.length; i++) {
                        let p = currentPlayers[i];
                        if (p.team === 0 || p.id === player.id)
                            continue;
                        let p2Props = gameState_1.room.getPlayerDiscProperties(p.id);
                        if (!p2Props)
                            continue;
                        let dx = pProps.x - p2Props.x;
                        let dy = pProps.y - p2Props.y;
                        let distSq = dx * dx + dy * dy;
                        if (distSq < 32400) {
                            let dist = Math.hypot(dx, dy) || 1;
                            let pullForce = 2.0;
                            let spinForce = 2.5;
                            gameState_1.room.setPlayerDiscProperties(p.id, {
                                xspeed: p2Props.xspeed * 0.5 + (dx / dist) * pullForce + (-dy / dist) * spinForce,
                                yspeed: p2Props.yspeed * 0.5 + (dy / dist) * pullForce + (dx / dist) * spinForce
                            });
                            if (!caughtPlayers.has(p.id)) {
                                gameState_1.room.setPlayerAvatar(p.id, "😵‍💫");
                                caughtPlayers.add(p.id);
                            }
                        }
                        else {
                            if (caughtPlayers.has(p.id)) {
                                gameState_1.room.setPlayerAvatar(p.id, null);
                                caughtPlayers.delete(p.id);
                            }
                        }
                    }
                }, 40); // 25 FPS: Tối ưu giảm tải disc theo người chơi
                trackTimer(setTimeout(() => {
                    clearInterval(tornadoInterval);
                    (0, exports.cleanupEffects)(false);
                    let endPlayers = gameState_1.currentTickPlayers;
                    for (let i = 0; i < endPlayers.length; i++) {
                        if (endPlayers[i].team !== 0)
                            gameState_1.room.setPlayerAvatar(endPlayers[i].id, null);
                    }
                }, 3000));
                break;
            }
            case 15: {
                // 👑 LEGENDARY: Rainbow Kit + Clean Aura Halo
                applyRainbowKitEffect(player, 4500);
                break;
            }
            case 16: {
                // 👺 Người Khổng Lồ Đồng Loạt
                let currentPlayers = gameState_1.currentTickPlayers.filter(p => p.team !== 0);
                let defaultRadius = settings_1.defaults.playerRadius || 14;
                const massGiantR = Math.min(defaultRadius * 2.4, Math.max(16, defaultRadius + 10 * getScaleMultiplier()));
                for (let p of currentPlayers) {
                    try {
                        gameState_1.room.setPlayerDiscProperties(p.id, { radius: massGiantR });
                    }
                    catch (_) { }
                }
                trackTimer(setTimeout(() => {
                    let playersEnd = gameState_1.currentTickPlayers.filter(p => p.team !== 0);
                    for (let p of playersEnd) {
                        try {
                            gameState_1.room.setPlayerDiscProperties(p.id, { radius: defaultRadius });
                        }
                        catch (_) { }
                    }
                    (0, exports.cleanupEffects)(false);
                }, 3000));
                break;
            }
            case 17: {
                // 🤪 Avatar Vui Nhộn
                let coolAvatars = ["😎", "👑", "💎", "💸", "🔥", "⚡", "😈"];
                let noobAvatars = ["🤡", "💩", "😭", "🤕", "👎", "🐔", "🐷"];
                let avatarInterval = trackEffectInterval(() => {
                    let currentPlayers = gameState_1.currentTickPlayers.filter(p => p.team !== 0);
                    for (let p of currentPlayers) {
                        if (p.team === player.team) {
                            gameState_1.room.setPlayerAvatar(p.id, coolAvatars[getRandomInt(coolAvatars.length)]);
                        }
                        else {
                            gameState_1.room.setPlayerAvatar(p.id, noobAvatars[getRandomInt(noobAvatars.length)]);
                        }
                    }
                }, 150);
                trackTimer(setTimeout(() => {
                    clearInterval(avatarInterval);
                    let playersEnd = gameState_1.currentTickPlayers.filter(p => p.team !== 0);
                    for (let p of playersEnd) {
                        gameState_1.room.setPlayerAvatar(p.id, null);
                    }
                    activeGoalEffectId = null;
                }, 3000));
                break;
            }
            case 18: {
                // ⛸️ Sàn Trượt Băng Nghệ Thuật
                let currentPlayers = gameState_1.currentTickPlayers.filter(p => p.team !== 0 && p.position);
                for (let p of currentPlayers) {
                    gameState_1.room.setPlayerAvatar(p.id, "⛸️");
                    let pProps = gameState_1.room.getPlayerDiscProperties(p.id);
                    if (pProps) {
                        gameState_1.room.setPlayerDiscProperties(p.id, {
                            xspeed: Math.random() * 20 - 10,
                            yspeed: Math.random() * 20 - 10
                        });
                    }
                }
                trackTimer(setTimeout(() => {
                    let playersEnd = gameState_1.currentTickPlayers.filter(p => p.team !== 0);
                    for (let p of playersEnd) {
                        gameState_1.room.setPlayerAvatar(p.id, null);
                    }
                    activeGoalEffectId = null;
                }, 3000));
                break;
            }
            case 19: {
                // ❤️ Trái Tim Lãng Mạn (Clean Discs 4.5px)
                if (!player.position)
                    return;
                gameState_1.room.setPlayerAvatar(player.id, "❤️");
                let heartColors = [0xFF69B4, 0xFF1493, 0xFFC0CB, 0xFF0000];
                let pProps = gameState_1.room.getPlayerDiscProperties(player.id);
                if (!pProps)
                    return;
                let origin = clampToField(pProps.x, pProps.y, 1080, 540);
                const numPoints = 30; // Trái tim to rõ ràng hơn
                for (let i = 0; i < numPoints; i++) {
                    let t = (i / numPoints) * Math.PI * 2;
                    let dx = 16 * Math.pow(Math.sin(t), 3);
                    let dy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
                    let scale = 3.2;
                    setDisc(DISC_START + i, {
                        x: origin.x + dx * scale,
                        y: origin.y + dy * scale,
                        xspeed: 0,
                        yspeed: -1.8,
                        vis: true,
                        color: heartColors[i % heartColors.length],
                        radius: 4.5, invMass: 1, damping: 0.96, bCoef: 0, cMask: 0, cGroup: 0
                    });
                }
                let discIndex = DISC_START + numPoints;
                let heartInterval = trackEffectInterval(() => {
                    let currentProps = gameState_1.room.getPlayerDiscProperties(player.id);
                    if (!currentProps)
                        return;
                    let curOrigin = clampToField(currentProps.x, currentProps.y, 1080, 540);
                    setDisc(discIndex, {
                        x: curOrigin.x + (Math.random() * 20 - 10),
                        y: curOrigin.y + (Math.random() * 20 - 10),
                        xspeed: Math.random() * 1 - 0.5,
                        yspeed: -2.5 - Math.random() * 1.5,
                        vis: true,
                        color: heartColors[getRandomInt(heartColors.length)],
                        radius: 3.5, invMass: 1, damping: 0.96, bCoef: 0, cMask: 0, cGroup: 0
                    });
                    discIndex++;
                    if (discIndex >= DISC_START + DISC_COUNT)
                        discIndex = DISC_START + numPoints;
                }, 50);
                trackTimer(setTimeout(() => {
                    clearInterval(heartInterval);
                    (0, exports.cleanupEffects)(false);
                    gameState_1.room.setPlayerAvatar(player.id, null);
                }, 4500));
                break;
            }
            case 20: {
                // 🆒 Khắc Chữ EZ (Clean Discs 4.5px)
                if (!player.position)
                    return;
                gameState_1.room.setPlayerAvatar(player.id, "😎");
                const E_coords = [
                    [0, 0], [1, 0], [2, 0], [3, 0],
                    [0, 1],
                    [0, 2], [1, 2], [2, 2],
                    [0, 3],
                    [0, 4], [1, 4], [2, 4], [3, 4]
                ];
                const Z_coords = [
                    [0, 0], [1, 0], [2, 0], [3, 0],
                    [2, 1],
                    [1, 2],
                    [0, 3],
                    [0, 4], [1, 4], [2, 4], [3, 4]
                ];
                let pProps = gameState_1.room.getPlayerDiscProperties(player.id);
                if (!pProps)
                    return;
                let origin = clampToField(pProps.x, pProps.y, 1080, 540);
                let startX = origin.x - 40;
                let startY = origin.y - 30;
                let spacing = 12;
                let color = player.team === 1 ? 0xFF0000 : 0x0000FF;
                let discIndex = DISC_START;
                for (let c of E_coords) {
                    setDisc(discIndex++, {
                        x: startX + c[0] * spacing, y: startY + c[1] * spacing,
                        xspeed: 0, yspeed: -1.2, vis: true, color: color, radius: 4.5, invMass: 1, damping: 0.96, bCoef: 0, cMask: 0, cGroup: 0
                    });
                }
                startX += 60;
                for (let c of Z_coords) {
                    setDisc(discIndex++, {
                        x: startX + c[0] * spacing, y: startY + c[1] * spacing,
                        xspeed: 0, yspeed: -1.2, vis: true, color: color, radius: 4.5, invMass: 1, bCoef: 0, cMask: 0, cGroup: 0
                    });
                }
                trackTimer(setTimeout(() => {
                    (0, exports.cleanupEffects)(false);
                    gameState_1.room.setPlayerAvatar(player.id, null);
                }, 4500));
                break;
            }
            case 21: {
                // 🎆 Pháo Hoa Đồng Đội (Clean Discs 3.5px)
                startRainbowColoring(DISC_START, 45, 4000, 0);
                if (!player.position)
                    return;
                let colors = player.team === 1 ? [0xFF0000, 0xFF4500, 0xFFD700] : [0x0000FF, 0x00FFFF, 0xFFFFFF];
                let pProps = gameState_1.room.getPlayerDiscProperties(player.id);
                if (!pProps)
                    return;
                let teamPlayers = gameState_1.currentTickPlayers.filter(p => p.team === player.team && p.position);
                let discIdx = DISC_START;
                let discsPerPlayer = Math.floor(DISC_COUNT / teamPlayers.length);
                for (let p of teamPlayers) {
                    let ptProps = gameState_1.room.getPlayerDiscProperties(p.id);
                    if (!ptProps)
                        continue;
                    let origin = clampToField(ptProps.x, ptProps.y, 1080, 540);
                    for (let i = 0; i < discsPerPlayer; i++) {
                        let angle = (i * Math.PI * 2) / discsPerPlayer; // ⭕ 360 độ hoàn hảo không bị khuyết
                        let blastSpeed = 8 + Math.random() * 6;
                        setDisc(discIdx++, {
                            x: origin.x, y: origin.y,
                            xspeed: Math.cos(angle) * blastSpeed, yspeed: Math.sin(angle) * blastSpeed,
                            vis: true, color: colors[i % colors.length],
                            radius: 3.5 + Math.random() * 1.5, invMass: 1, damping: 0.97, bCoef: 0, cMask: 0, cGroup: 0
                        });
                    }
                }
                trackTimer(setTimeout(() => {
                    (0, exports.cleanupEffects)(false);
                }, 4000));
                break;
            }
            case 22: {
                // 👑 LEGENDARY: 💥 Siêu Tân Tinh (Supernova - Trải nghiệm Vũ Trụ 4 Giai Đoạn Đỉnh Cao)
                let goalOrigin = getGoalOrigin();
                let epicenterX = goalOrigin.x;
                let epicenterY = goalOrigin.y;
                gameState_1.room.setPlayerAvatar(player.id, "🌌");
                // Tối ưu: rainbow coloring chỉ chạy trong phase 1 hút hố đen (600ms)
                startRainbowColoring(DISC_START, DISC_COUNT, 700, 3);
                const novaColors = [
                    0xFFFFFF, // Bright Diamond White
                    0x00FFFF, // Neon Cyan Plasma
                    0xFF00FF, // Cosmic Magenta
                    0xFFD700, // Solar Gold
                    0xFF4500, // Supernova Orange
                    0x7F00FF // Electric Violet
                ];
                let step = 0;
                let implosionRadius = 180;
                let novaInterval = trackEffectInterval(() => {
                    step++;
                    // 🌌 PHASE 1: Hút Hố Đen Vũ Trụ & Co Thắt Vòng Tròn Tinh Hà (0 - 600ms)
                    if (step <= 12) {
                        implosionRadius = Math.max(20, 180 - step * 13);
                        const numImplodeDiscs = 12; // 12 discs
                        for (let i = 0; i < numImplodeDiscs; i++) {
                            let angle = (i * Math.PI * 2) / numImplodeDiscs;
                            setDisc(DISC_START + i, {
                                x: epicenterX + Math.cos(angle) * implosionRadius,
                                y: epicenterY + Math.sin(angle) * implosionRadius,
                                xspeed: -Math.cos(angle) * 10,
                                yspeed: -Math.sin(angle) * 10,
                                vis: true,
                                color: novaColors[i % novaColors.length],
                                radius: 4.5,
                                invMass: 0, bCoef: 0, cMask: 0, cGroup: 0
                            });
                        }
                        // Hút cầu thủ vào tâm nhanh và dứt khoát
                        let allPlayers = gameState_1.currentTickPlayers.filter(p => p.team !== 0 && p.position);
                        for (let p of allPlayers) {
                            let pProps = gameState_1.room.getPlayerDiscProperties(p.id);
                            if (!pProps)
                                continue;
                            let dx = epicenterX - pProps.x;
                            let dy = epicenterY - pProps.y;
                            let dist = Math.hypot(dx, dy) || 1;
                            gameState_1.room.setPlayerDiscProperties(p.id, {
                                xspeed: pProps.xspeed * 0.4 + (dx / dist) * 8,
                                yspeed: pProps.yspeed * 0.4 + (dy / dist) * 8
                            });
                            if (p.id !== player.id)
                                gameState_1.room.setPlayerAvatar(p.id, "😱");
                        }
                    }
                    // 💥 PHASE 2: SIÊU TÂN TINH BÙNG NỔ 360 ĐỘ TOÀN MÀN HÌNH (Ngay tại 650ms)
                    else if (step === 13) {
                        // Hủy rainbow coloring để bảng màu cosmic novaColors hiển thị chính xác
                        if (activeRainbowInterval) {
                            clearInterval(activeRainbowInterval);
                            activeRainbowInterval = null;
                        }
                        gameState_1.room.setPlayerAvatar(player.id, "💥");
                        let discIdx = DISC_START;
                        // ⭕ Chỉ tạo đĩa nổ một lần (Fire and forget) — chừa disc 74..79 khi bật aura Legendary
                        const layers = activeGoalEffectConfig.aura !== "none"
                            ? [
                                { count: 18, speed: 28, r: 5.5, offset: 0 },
                                { count: 14, speed: 18, r: 7.0, offset: 1 },
                                { count: 12, speed: 34, r: 4.0, offset: 0 }
                            ]
                            : [
                                { count: 20, speed: 28, r: 5.5, offset: 0 },
                                { count: 16, speed: 18, r: 7.0, offset: 1 },
                                { count: 12, speed: 34, r: 4.0, offset: 0 }
                            ];
                        let stopCase22 = false;
                        for (let layer of layers) {
                            if (stopCase22)
                                break;
                            for (let i = 0; i < layer.count; i++) {
                                let angle = (i * Math.PI * 2) / layer.count + (layer.offset * Math.PI / layer.count);
                                setDisc(discIdx++, {
                                    x: epicenterX, y: epicenterY,
                                    xspeed: Math.cos(angle) * layer.speed, yspeed: Math.sin(angle) * layer.speed,
                                    vis: true, color: novaColors[(i + layer.offset) % novaColors.length],
                                    radius: layer.r, invMass: 1, bCoef: 0, cMask: 0, cGroup: 0, damping: 0.94
                                });
                                if (discIdx >= DISC_START + DISC_COUNT) {
                                    stopCase22 = true;
                                    break;
                                }
                            }
                        }
                        // 🚀 Đẩy lùi toàn bộ cầu thủ ra ngoài cực mạnh
                        let allPlayers = gameState_1.currentTickPlayers.filter(p => p.team !== 0 && p.position);
                        for (let p of allPlayers) {
                            let pProps = gameState_1.room.getPlayerDiscProperties(p.id);
                            if (!pProps)
                                continue;
                            let dx = pProps.x - epicenterX;
                            let dy = pProps.y - epicenterY;
                            let dist = Math.hypot(dx, dy) || 1;
                            gameState_1.room.setPlayerDiscProperties(p.id, {
                                xspeed: (dx / dist) * 30,
                                yspeed: (dy / dist) * 30
                            });
                            if (p.id !== player.id)
                                gameState_1.room.setPlayerAvatar(p.id, "🚀");
                        }
                    }
                    // 👑 PHASE 3: Người ghi bàn đội vương miện (1.0s)
                    else if (step === 20) {
                        gameState_1.room.setPlayerAvatar(player.id, "👑");
                    }
                    // 🏁 KẾT THÚC & DỌN DẸP HOÀN TOÀN TẠI 2.2s (Trước khi Kickoff tại 3.0s)
                    else if (step >= 44) {
                        clearInterval(novaInterval);
                        (0, exports.cleanupEffects)(false);
                        let allPlayers = gameState_1.currentTickPlayers.filter(p => p.team !== 0);
                        for (let p of allPlayers)
                            gameState_1.room.setPlayerAvatar(p.id, null);
                    }
                }, 50);
                break;
            }
            case 23: {
                // 👑 LEGENDARY: 🐉 Long Thần Giáng Thế (SLITHER.IO RANDOM-WANDERING DRAGON)
                let goalOrigin = getGoalOrigin();
                if (player.id)
                    gameState_1.room.setPlayerAvatar(player.id, "🐉");
                const dragonColors = [
                    0xFFFFFF, // Đầu rồng (Trắng chói)
                    0xFFD700, // Cổ (Vàng kim)
                    0xFFA500, // Thân trên (Cam sáng)
                    0xFF4500, // Thân giữa (Đỏ cam)
                    0xDC143C, // Thân dưới (Đỏ thẫm)
                    0x8B0000 // Đuôi (Đỏ tối)
                ];
                // Hướng cơ bản hướng thẳng ra sân cỏ từ gôn
                const baseAngle = goalOrigin.x > 0 ? Math.PI : 0;
                // Tốc độ trườn được tăng nhanh hơn một chút theo yêu cầu (7.7px/frame - lướt nhanh, mạnh mẽ)
                const crawlSpeed = 7.7;
                const discSpacing = 6.0; // Khoảng cách giữa các đốt thân để dải thân mềm mại như Slither.io
                // Mỗi lần ghi bàn là một kiểu đường đi biến hóa ngẫu nhiên liên tục:
                const initialBias = (Math.random() - 0.5) * 0.7; // Độ lệch góc xuất phát (~ -20 đến +20 độ)
                const w1 = 0.11 + Math.random() * 0.08; // Tần số lượn sóng chính
                const w2 = 0.035 + Math.random() * 0.04; // Tần số quẹo cua vòng rộng
                const w3 = 0.20 + Math.random() * 0.10; // Nhịp lắc đầu rồng
                const a1 = 0.42 + Math.random() * 0.30; // Biên độ lượn thân
                const a2 = 0.35 + Math.random() * 0.28; // Biên độ quẹo cua
                const a3 = 0.12 + Math.random() * 0.10; // Biên độ rung đầu
                const p1 = Math.random() * Math.PI * 2;
                const p2 = Math.random() * Math.PI * 2;
                const p3 = Math.random() * Math.PI * 2;
                const drift = (Math.random() - 0.5) * 0.016; // Độ uốn cong tự nhiên theo thời gian
                // Sinh vết trườn 2D biến thiên ngẫu nhiên liên tục chuẩn Slither.io
                const pathPoints = [];
                let curX = goalOrigin.x;
                let curY = goalOrigin.y;
                let cumDist = 0;
                pathPoints.push({ x: curX, y: curY, angle: baseAngle, dist: 0 });
                for (let t = 0; t <= 110; t++) {
                    let rawTurn = initialBias
                        + Math.sin(t * w1 + p1) * a1
                        + Math.sin(t * w2 + p2) * a2
                        + Math.sin(t * w3 + p3) * a3
                        + drift * t;
                    // Khống chế góc quay tối đa (±78 độ) để rồng luôn lao ra sân, không đâm ngược vào tường gôn
                    let clampedTurn = Math.max(-1.36, Math.min(1.36, rawTurn));
                    let a = baseAngle + clampedTurn;
                    curX += Math.cos(a) * crawlSpeed;
                    curY += Math.sin(a) * crawlSpeed;
                    cumDist += crawlSpeed;
                    pathPoints.push({ x: curX, y: curY, angle: a, dist: cumDist });
                }
                // Hàm nội suy vị trí chính xác của bất kỳ đốt thân nào dọc theo vết bò Slither.io
                const getPointOnPath = (targetDist) => {
                    if (targetDist <= 0) {
                        // Chưa chui ra khỏi vạch vôi gôn
                        return { x: goalOrigin.x, y: goalOrigin.y, angle: baseAngle, vis: false };
                    }
                    let idx = Math.floor(targetDist / crawlSpeed);
                    if (idx >= pathPoints.length - 1) {
                        let last = pathPoints[pathPoints.length - 1];
                        return { x: last.x, y: last.y, angle: last.angle, vis: true };
                    }
                    let p1 = pathPoints[idx];
                    let p2 = pathPoints[idx + 1];
                    let frac = (targetDist - p1.dist) / (p2.dist - p1.dist || 1);
                    let x = p1.x + (p2.x - p1.x) * frac;
                    let y = p1.y + (p2.y - p1.y) * frac;
                    let angle = p1.angle + (p2.angle - p1.angle) * frac;
                    return { x, y, angle, vis: true };
                };
                const getDragonDisc = (s, index) => {
                    let isHead = index < 5;
                    let uHead = s * crawlSpeed;
                    let u = isHead ? uHead : (uHead - (index - 4) * discSpacing);
                    let pt = getPointOnPath(u);
                    let x = pt.x;
                    let y = pt.y;
                    let isSpike = false;
                    let progress = isHead ? 0 : Math.min(1.0, (index - 4) / 45.0);
                    let tx = Math.cos(pt.angle);
                    let ty = Math.sin(pt.angle);
                    let nx = -ty;
                    let ny = tx;
                    if (isHead) {
                        if (index === 1) { // Mõm rồng
                            x += tx * 13;
                            y += ty * 13;
                        }
                        else if (index === 2) { // Mắt / Sừng trái
                            x += tx * -2 + nx * 11;
                            y += ty * -2 + ny * 11;
                        }
                        else if (index === 3) { // Mắt / Sừng phải
                            x += tx * -2 - nx * 11;
                            y += ty * -2 - ny * 11;
                        }
                        else if (index === 4) { // Râu rồng / Ngọc chóp mũi
                            x += tx * 20;
                            y += ty * 20;
                        }
                    }
                    else {
                        // Vảy lưng / Gai rồng (Spikes) nhô ra hai bên thân nhịp nhàng
                        if ((index - 4) % 4 === 0 && index > 6 && index < 48) {
                            let side = ((index - 4) / 4) % 2 === 0 ? 1 : -1;
                            x += nx * side * 14 - tx * 3;
                            y += ny * side * 14 - ty * 3;
                            isSpike = true;
                        }
                    }
                    return { x, y, vis: pt.vis, isHead, progress, isSpike };
                };
                let step = 0;
                let dragonInterval = trackEffectInterval(() => {
                    step += 2;
                    for (let i = 0; i < 50; i++) {
                        const curr = getDragonDisc(step, i);
                        const next = getDragonDisc(step + 1, i);
                        const vx = (next.x - curr.x) / 2.4;
                        const vy = (next.y - curr.y) / 2.4;
                        let discSize = 10;
                        let color = 0xFFFFFF;
                        if (curr.isHead) {
                            if (i === 0) {
                                discSize = 15;
                                color = 0xFFFFFF;
                            } // Sọ chính (Trắng chói)
                            else if (i === 1) {
                                discSize = 11;
                                color = 0xFFD700;
                            } // Mõm (Vàng kim)
                            else if (i === 2 || i === 3) {
                                discSize = 6;
                                color = 0xDC143C;
                            } // Sừng / Mắt (Đỏ thẫm)
                            else if (i === 4) {
                                discSize = 4;
                                color = 0xFFFF00;
                            } // Ngọc râu (Vàng sáng)
                        }
                        else {
                            discSize = Math.max(3.5, 12 - curr.progress * 9.5);
                            let colorIdx = Math.floor(curr.progress * (dragonColors.length - 1));
                            color = dragonColors[colorIdx];
                            if (curr.isSpike) {
                                discSize = 5;
                                color = 0xFFFF00; // Gai lưng vàng rực
                            }
                        }
                        setDisc(DISC_START + i, {
                            x: curr.x, y: curr.y,
                            xspeed: vx, yspeed: vy,
                            vis: curr.vis, color: color, radius: discSize, invMass: 0, bCoef: 0, cMask: 0, cGroup: 0
                        });
                    }
                    // Hào quang đẩy lùi theo sát đầu rồng khi đang trườn
                    if (step === 26 || step === 50) {
                        let currentPlayers = gameState_1.currentTickPlayers.filter(p => p.team !== 0 && p.position);
                        let head = getDragonDisc(step, 0);
                        if (head.vis) {
                            for (let p of currentPlayers) {
                                if (p.id === player.id)
                                    continue;
                                let ptProps = gameState_1.room.getPlayerDiscProperties(p.id);
                                if (!ptProps)
                                    continue;
                                let dx = ptProps.x - head.x;
                                let dy = ptProps.y - head.y;
                                let distSq = dx * dx + dy * dy;
                                if (distSq < 100000) {
                                    let dist = Math.hypot(dx, dy) || 1;
                                    gameState_1.room.setPlayerDiscProperties(p.id, {
                                        xspeed: ptProps.xspeed * 0.5 + (dx / dist) * 16.0,
                                        yspeed: ptProps.yspeed * 0.5 + (dy / dist) * 16.0
                                    });
                                }
                            }
                        }
                    }
                    if (step === 10)
                        gameState_1.room.setPlayerAvatar(player.id, "🐲");
                    if (step === 30)
                        gameState_1.room.setPlayerAvatar(player.id, "🔥");
                    if (step === 56)
                        gameState_1.room.setPlayerAvatar(player.id, "👑");
                    if (step >= 78) { // Chuẩn ~3.1 giây (39 * 80ms)
                        clearInterval(dragonInterval);
                        (0, exports.cleanupEffects)(false);
                        if (player.id)
                            gameState_1.room.setPlayerAvatar(player.id, null);
                    }
                }, 80);
                break;
            }
            case 24: {
                // 🫧 Mưa Bong Bóng Bay (Bong Bóng To Hơn 6.5-11px, Bay Lên Đỉnh Màn Hình)
                if (!player.position)
                    return;
                gameState_1.room.setPlayerAvatar(player.id, "🫧");
                let colors = [0x00FFFF, 0xFFB6C1, 0x98FB98, 0xE6E6FA, 0x87CEEB, 0xFFF8DC];
                let pProps = gameState_1.room.getPlayerDiscProperties(player.id) || { x: player.position.x, y: player.position.y };
                // 💥 FIRE-AND-FORGET: Spawn 48 discs at once, spread vertically to simulate continuous rising (scaled to pitch size)
                const bubbleSpreadX = Math.min(800, Math.max(360, ((settings_1.mapBounds === null || settings_1.mapBounds === void 0 ? void 0 : settings_1.mapBounds.x) || 1150) * 0.95));
                const bubbleSpreadY = Math.min(600, Math.max(240, ((settings_1.mapBounds === null || settings_1.mapBounds === void 0 ? void 0 : settings_1.mapBounds.y) || 590) * 1.0));
                for (let i = 0; i < 48; i++) {
                    let randomX = pProps.x - bubbleSpreadX / 2 + Math.random() * bubbleSpreadX;
                    let randomY = pProps.y + 50 + Math.random() * bubbleSpreadY; // Spread vertically from below
                    let wobble = Math.sin(i) * 1.5;
                    setDisc(DISC_START + i, {
                        x: randomX, y: randomY,
                        xspeed: wobble,
                        yspeed: -3.5 - Math.random() * 1.5, // Bay lên
                        vis: true, color: colors[getRandomInt(colors.length)],
                        radius: 6.5 + Math.random() * 4.5,
                        invMass: 1, damping: 1.0, bCoef: 0, cMask: 0, cGroup: 0
                    });
                }
                trackTimer(setTimeout(() => {
                    (0, exports.cleanupEffects)(false);
                    gameState_1.room.setPlayerAvatar(player.id, null);
                }, 4500));
                break;
            }
            case 25: {
                // 🪙 Cơn Mưa Tiền Vàng (Rơi Xuống Đáy Màn Hình)
                if (!player.position)
                    return;
                gameState_1.room.setPlayerAvatar(player.id, "💰");
                let coinColors = [0xFFD700, 0xFFA500, 0xFFFF00, 0xDAA520];
                let pProps = gameState_1.room.getPlayerDiscProperties(player.id) || { x: player.position.x, y: player.position.y };
                // 💥 FIRE-AND-FORGET: Spawn 48 discs spread vertically above player (scaled to pitch size)
                const coinSpreadX = Math.min(800, Math.max(360, ((settings_1.mapBounds === null || settings_1.mapBounds === void 0 ? void 0 : settings_1.mapBounds.x) || 1150) * 0.95));
                const coinSpreadY = Math.min(600, Math.max(240, ((settings_1.mapBounds === null || settings_1.mapBounds === void 0 ? void 0 : settings_1.mapBounds.y) || 590) * 1.0));
                for (let i = 0; i < 48; i++) {
                    let randomX = pProps.x - coinSpreadX / 2 + Math.random() * coinSpreadX;
                    let randomY = pProps.y - 50 - Math.random() * coinSpreadY; // Spread vertically from above
                    setDisc(DISC_START + i, {
                        x: randomX, y: randomY,
                        xspeed: Math.random() * 1.2 - 0.6,
                        yspeed: 6.0 + Math.random() * 2.5, // Rơi xuống
                        vis: true, color: coinColors[getRandomInt(coinColors.length)],
                        radius: 4.8 + Math.random() * 1.5,
                        invMass: 1, damping: 1.0, bCoef: 0, cMask: 0, cGroup: 0
                    });
                }
                trackTimer(setTimeout(() => {
                    (0, exports.cleanupEffects)(false);
                    gameState_1.room.setPlayerAvatar(player.id, null);
                }, 4500));
                break;
            }
            case 26: {
                // 🔊 Sóng Âm Lan Tỏa (FIRE-AND-FORGET)
                if (!player.position)
                    return;
                gameState_1.room.setPlayerAvatar(player.id, "🔊");
                let pProps = gameState_1.room.getPlayerDiscProperties(player.id) || { x: player.position.x, y: player.position.y };
                let origin = clampToField(pProps.x, pProps.y, 1080, 540);
                let color = player.team === 1 ? 0xFF9999 : 0x9999FF;
                const waveCount = 24;
                // Spawn 2 layers at once with different speeds (24 * 2 = 48 discs)
                for (let waveStep = 0; waveStep < 2; waveStep++) {
                    let speedMulti = 15 - waveStep * 4;
                    for (let i = 0; i < waveCount; i++) {
                        let angle = (i * Math.PI * 2) / waveCount;
                        setDisc(DISC_START + (waveStep * 24) + i, {
                            x: origin.x + Math.cos(angle) * 5,
                            y: origin.y + Math.sin(angle) * 5,
                            xspeed: Math.cos(angle) * speedMulti, yspeed: Math.sin(angle) * speedMulti,
                            vis: true, color: color,
                            radius: 4, invMass: 1, damping: 0.95, bCoef: 0, cMask: 0, cGroup: 0
                        });
                    }
                }
                trackTimer(setTimeout(() => {
                    (0, exports.cleanupEffects)(false);
                    gameState_1.room.setPlayerAvatar(player.id, null);
                }, 4000));
                break;
            }
            case 27: {
                // 🍂 Lá Rơi Mùa Thu
                if (!player.position)
                    return;
                gameState_1.room.setPlayerAvatar(player.id, "🍁");
                let leafColors = [0xFF4500, 0xD2691E, 0xFF8C00, 0xCD853F, 0xDAA520, 0x8B4513];
                let pProps = gameState_1.room.getPlayerDiscProperties(player.id) || { x: player.position.x, y: player.position.y };
                // 💥 FIRE-AND-FORGET: Spawn 48 leaves spread vertically above player (scaled to pitch size)
                const leafSpreadX = Math.min(800, Math.max(360, ((settings_1.mapBounds === null || settings_1.mapBounds === void 0 ? void 0 : settings_1.mapBounds.x) || 1150) * 0.95));
                const leafSpreadY = Math.min(600, Math.max(240, ((settings_1.mapBounds === null || settings_1.mapBounds === void 0 ? void 0 : settings_1.mapBounds.y) || 590) * 1.0));
                for (let i = 0; i < 48; i++) {
                    let randomX = pProps.x - leafSpreadX / 2 + Math.random() * leafSpreadX;
                    let randomY = pProps.y - 50 - Math.random() * leafSpreadY; // Spread vertically from above
                    let windDrift = Math.sin(i) * 2.0;
                    setDisc(DISC_START + i, {
                        x: randomX, y: randomY,
                        xspeed: windDrift,
                        yspeed: 3.5 + Math.random() * 1.5,
                        vis: true, color: leafColors[getRandomInt(leafColors.length)],
                        radius: 4.8 + Math.random() * 1.5,
                        invMass: 1, damping: 1.0, bCoef: 0, cMask: 0, cGroup: 0
                    });
                }
                trackTimer(setTimeout(() => {
                    (0, exports.cleanupEffects)(false);
                    gameState_1.room.setPlayerAvatar(player.id, null);
                }, 4500));
                break;
            }
            case 28: {
                // 🛡️ Khiên Bảo Vệ Năng Lượng Đôi (Optimized)
                if (!player.position)
                    return;
                gameState_1.room.setPlayerAvatar(player.id, "🛡️");
                let angle = 0;
                let shieldInterval = trackEffectInterval(() => {
                    let pProps = gameState_1.room.getPlayerDiscProperties(player.id);
                    if (!pProps)
                        return;
                    let origin = clampToField(pProps.x, pProps.y, 1080, 540);
                    angle += 0.07;
                    // Tăng lên 8 vệ tinh mỗi lớp (tổng 16 discs) cho khiên năng lượng dày đặc hơn
                    for (let i = 0; i < 8; i++) {
                        let offset = angle + (i * Math.PI * 2) / 8;
                        setDisc(DISC_START + i, {
                            x: origin.x + Math.cos(offset) * 26,
                            y: origin.y + Math.sin(offset) * 26,
                            vis: true, color: 0x00FFFF, radius: 4, invMass: 0, bCoef: 0, cMask: 0, cGroup: 0
                        });
                    }
                    for (let j = 0; j < 8; j++) {
                        let offset2 = -angle * 1.2 + (j * Math.PI * 2) / 8;
                        setDisc(DISC_START + 8 + j, {
                            x: origin.x + Math.cos(offset2) * 42,
                            y: origin.y + Math.sin(offset2) * 42,
                            vis: true, color: 0x1E90FF, radius: 3.5, invMass: 0, bCoef: 0, cMask: 0, cGroup: 0
                        });
                    }
                }, 40); // 25 FPS: Tối ưu giảm tải disc theo người chơi
                trackTimer(setTimeout(() => {
                    clearInterval(shieldInterval);
                    (0, exports.cleanupEffects)(false);
                    gameState_1.room.setPlayerAvatar(player.id, null);
                }, 4500));
                break;
            }
            case 29: {
                // ⭐ LEGENDARY: Ngôi Sao Ma Thuật (Giant Pentagram)
                let origin = getPlayerOrigin();
                if (player.id) {
                    try {
                        gameState_1.room.setPlayerAvatar(player.id, "⭐");
                    }
                    catch (_) { }
                }
                let step = 0;
                const DISCS_TOTAL = activeGoalEffectConfig.aura !== "none" ? 40 : 50;
                const ptsPerSeg = DISCS_TOTAL / 5;
                const starPts = [0, 2, 4, 1, 3, 0].map(i => {
                    let angle = -Math.PI / 2 + i * (Math.PI * 2 / 5);
                    return { x: Math.cos(angle), y: Math.sin(angle) };
                });
                // 12.5 FPS -> 80ms interval giảm tải WebRTC
                let starInterval = trackEffectInterval(() => {
                    step += 2;
                    let t = Math.min(step / 60, 1.0);
                    let easeOut = 1 - Math.pow(1 - t, 3);
                    let oX = origin.x;
                    let oY = origin.y;
                    let radius = 10 + easeOut * 280;
                    let spin = step * 0.05;
                    for (let i = 0; i < DISCS_TOTAL; i++) {
                        let segment = Math.floor(i / ptsPerSeg);
                        let progress = (i % ptsPerSeg) / ptsPerSeg;
                        let startPt = starPts[segment];
                        let endPt = starPts[segment + 1];
                        let localX = startPt.x + (endPt.x - startPt.x) * progress;
                        let localY = startPt.y + (endPt.y - startPt.y) * progress;
                        let nextSpin = (step + 1) * 0.05;
                        let currX = oX + (localX * Math.cos(spin) - localY * Math.sin(spin)) * radius;
                        let currY = oY + (localX * Math.sin(spin) + localY * Math.cos(spin)) * radius;
                        let nextX = oX + (localX * Math.cos(nextSpin) - localY * Math.sin(nextSpin)) * radius;
                        let nextY = oY + (localX * Math.sin(nextSpin) + localY * Math.cos(nextSpin)) * radius;
                        // 42ms = 2.52 ticks
                        let vx = (nextX - currX) / 2.52;
                        let vy = (nextY - currY) / 2.52;
                        let color = (i % 2 === 0) ? 0xFFD700 : 0xFF8C00;
                        if (step % 10 < 3)
                            color = 0xFFFFFF;
                        setDisc(DISC_START + i, {
                            x: currX, y: currY,
                            xspeed: vx, yspeed: vy,
                            vis: true, color: color, radius: 5.5, invMass: 0, bCoef: 0, cMask: 0, cGroup: 0
                        });
                    }
                    if (step === 26 || step === 46) {
                        let currentPlayers = gameState_1.currentTickPlayers.filter(p => p.team !== 0 && p.position);
                        for (let p of currentPlayers) {
                            if (p.id === player.id)
                                continue;
                            let ptProps = gameState_1.room.getPlayerDiscProperties(p.id);
                            if (!ptProps)
                                continue;
                            let dx = ptProps.x - oX;
                            let dy = ptProps.y - oY;
                            let distSq = dx * dx + dy * dy;
                            if (distSq < 150000) {
                                let dist = Math.hypot(dx, dy) || 1;
                                gameState_1.room.setPlayerDiscProperties(p.id, {
                                    xspeed: ptProps.xspeed * 0.5 + (dx / dist) * 18.0,
                                    yspeed: ptProps.yspeed * 0.5 + (dy / dist) * 18.0
                                });
                            }
                        }
                    }
                    if (step === 20)
                        gameState_1.room.setPlayerAvatar(player.id, "🌟");
                    if (step === 40)
                        gameState_1.room.setPlayerAvatar(player.id, "✨");
                    if (step >= 72) { // ~2.9 giây (36 * 80ms)
                        clearInterval(starInterval);
                        (0, exports.cleanupEffects)(false);
                        if (player.id)
                            gameState_1.room.setPlayerAvatar(player.id, null);
                    }
                }, 80);
                break;
            }
            case 30: {
                // ❄️ Lốc Tuyết Băng Giá (Snowflake Swirl)
                const count = 24;
                const snowColors = [0xFFFFFF, 0xE0F2FE, 0x7DD3FC, 0x38BDF8];
                let step = 0;
                let snowInterval = trackEffectInterval(() => {
                    step++;
                    const origin = getPlayerOrigin();
                    for (let i = 0; i < count; i++) {
                        const a = step * 0.14 + (i * Math.PI * 2) / count;
                        const r = 18 + ((i * 7 + step * 3) % 120);
                        setDisc(DISC_START + i, {
                            x: origin.x + Math.cos(a) * r,
                            y: origin.y + Math.sin(a) * r * 0.72 + Math.sin(step * 0.2 + i) * 10,
                            vis: true,
                            color: snowColors[i % snowColors.length],
                            radius: i % 3 === 0 ? 4.5 : 3.2,
                            invMass: 0, bCoef: 0, cMask: 0, cGroup: 0,
                        });
                    }
                    if (step >= 45) {
                        clearInterval(snowInterval);
                        (0, exports.cleanupEffects)(false);
                    }
                }, 80);
                break;
            }
            case 31: {
                // ✨ Mưa Sao Lấp Lánh (Twinkling Starburst around Goal)
                const count = 28;
                const starColors = [0xFFFBEB, 0xFDE047, 0xFACC15, 0xFFFFFF];
                const basePts = Array.from({ length: count }, (_, i) => ({
                    ang: (i * Math.PI * 2) / count + (i % 2) * 0.22,
                    dist: 30 + (i % 5) * 28,
                    phase: i * 0.7,
                }));
                let step = 0;
                let twinkleInterval = trackEffectInterval(() => {
                    step++;
                    const origin = getGoalOrigin();
                    for (let i = 0; i < count; i++) {
                        const pt = basePts[i];
                        const r = pt.dist + step * 1.4;
                        const pulse = 0.5 + 0.5 * Math.sin(step * 0.45 + pt.phase);
                        setDisc(DISC_START + i, {
                            x: origin.x + Math.cos(pt.ang) * r,
                            y: origin.y + Math.sin(pt.ang) * r,
                            vis: pulse > 0.2,
                            color: starColors[i % starColors.length],
                            radius: 2.5 + pulse * 3.5,
                            invMass: 0, bCoef: 0, cMask: 0, cGroup: 0,
                        });
                    }
                    if (step >= 42) {
                        clearInterval(twinkleInterval);
                        (0, exports.cleanupEffects)(false);
                    }
                }, 80);
                break;
            }
            case 32: {
                // ⚡ Tia Sét Thiên Lôi (Lightning Strike)
                const strikeColors = [0xFFFFFF, 0xE0F2FE, 0x38BDF8, 0xFACC15];
                let step = 0;
                const drawBolt = (origin, offsetX, slotStart, seed) => {
                    const segs = 12;
                    for (let i = 0; i < segs; i++) {
                        const y = origin.y - 240 + (i / (segs - 1)) * 240;
                        const zig = i === 0 || i === segs - 1 ? 0 : Math.sin(i * 2.7 + seed) * 26;
                        setDisc(DISC_START + slotStart + i, {
                            x: origin.x + offsetX + zig,
                            y,
                            vis: true,
                            color: strikeColors[(i + seed) % strikeColors.length],
                            radius: i === segs - 1 ? 8 : 4.2,
                            invMass: 0, bCoef: 0, cMask: 0, cGroup: 0,
                        });
                    }
                };
                let boltInterval = trackEffectInterval(() => {
                    step++;
                    const origin = getGoalOrigin();
                    const activeBolt = step % 6 < 3;
                    if (activeBolt) {
                        drawBolt(origin, -60, 0, step);
                        drawBolt(origin, 0, 12, step + 3);
                        drawBolt(origin, 60, 24, step + 6);
                    }
                    else {
                        for (let i = 0; i < 36; i++)
                            setDisc(DISC_START + i, { vis: false, x: 10000, y: 10000, radius: 0 });
                    }
                    if (step === 2) {
                        for (const p of gameState_1.currentTickPlayers) {
                            if (p.team === 0 || p.team === player.team)
                                continue;
                            try {
                                const op = gameState_1.room.getPlayerDiscProperties(p.id);
                                if (!op)
                                    continue;
                                const dx = op.x - origin.x;
                                const dy = op.y - origin.y;
                                const dist = Math.hypot(dx, dy);
                                if (dist > 1 && dist < 240) {
                                    gameState_1.room.setPlayerDiscProperties(p.id, {
                                        xspeed: op.xspeed + (dx / dist) * 8,
                                        yspeed: op.yspeed + (dy / dist) * 8,
                                    });
                                }
                            }
                            catch (_) { }
                        }
                    }
                    if (step >= 36) {
                        clearInterval(boltInterval);
                        (0, exports.cleanupEffects)(false);
                    }
                }, 80);
                break;
            }
            case 33: {
                // 🧬 Vòng Xoáy DNA (Double Helix)
                const pairs = 12; // 24 discs
                let step = 0;
                let dnaInterval = trackEffectInterval(() => {
                    step++;
                    const origin = getPlayerOrigin();
                    for (let i = 0; i < pairs; i++) {
                        const yOff = (i - (pairs - 1) / 2) * 18;
                        const phase = step * 0.22 + i * 0.55;
                        const xOff = Math.sin(phase) * 44;
                        setDisc(DISC_START + i * 2, {
                            x: origin.x + xOff,
                            y: origin.y + yOff,
                            vis: true,
                            color: 0x38BDF8,
                            radius: 4.5,
                            invMass: 0, bCoef: 0, cMask: 0, cGroup: 0,
                        });
                        setDisc(DISC_START + i * 2 + 1, {
                            x: origin.x - xOff,
                            y: origin.y + yOff,
                            vis: true,
                            color: 0xF472B6,
                            radius: 4.5,
                            invMass: 0, bCoef: 0, cMask: 0, cGroup: 0,
                        });
                    }
                    if (step >= 48) {
                        clearInterval(dnaInterval);
                        (0, exports.cleanupEffects)(false);
                    }
                }, 80);
                break;
            }
            case 34: {
                // 🔦 Đèn Sân Khấu Laser (Converging Stage Beams)
                const perBeam = 14; // 28 discs
                let step = 0;
                let laserInterval = trackEffectInterval(() => {
                    step++;
                    const target = getPlayerOrigin();
                    const goalSide = player.team === 1 ? settings_1.mapBounds.x * 0.92 : -settings_1.mapBounds.x * 0.92;
                    const c1 = { x: goalSide, y: -320 };
                    const c2 = { x: goalSide, y: 320 };
                    const sway = Math.sin(step * 0.25) * 40;
                    for (let i = 0; i < perBeam; i++) {
                        const t = i / (perBeam - 1);
                        setDisc(DISC_START + i, {
                            x: c1.x + (target.x + sway - c1.x) * t,
                            y: c1.y + (target.y - c1.y) * t,
                            vis: true,
                            color: i % 2 === 0 ? 0x22D3EE : 0xFFFFFF,
                            radius: 3 + t * 3,
                            invMass: 0, bCoef: 0, cMask: 0, cGroup: 0,
                        });
                        setDisc(DISC_START + perBeam + i, {
                            x: c2.x + (target.x - sway - c2.x) * t,
                            y: c2.y + (target.y - c2.y) * t,
                            vis: true,
                            color: i % 2 === 0 ? 0xA855F7 : 0xFFFFFF,
                            radius: 3 + t * 3,
                            invMass: 0, bCoef: 0, cMask: 0, cGroup: 0,
                        });
                    }
                    if (step >= 45) {
                        clearInterval(laserInterval);
                        (0, exports.cleanupEffects)(false);
                    }
                }, 80);
                break;
            }
            case 35: {
                // ⚔️ Vũ Điệu Kiếm Khí (Orbiting & Launching Energy Blades)
                const blades = 5;
                const segs = 6; // 30 discs
                let step = 0;
                let bladeInterval = trackEffectInterval(() => {
                    step++;
                    const origin = getPlayerOrigin();
                    const goal = activeGoalEffectConfig.origin === "goal" ? rawPlayerOrigin() : rawGoalOrigin();
                    const launching = step > 20;
                    const launchT = launching ? Math.min(1, (step - 20) / 18) : 0;
                    for (let b = 0; b < blades; b++) {
                        const baseAng = step * 0.2 + (b * Math.PI * 2) / blades;
                        const bx = launching
                            ? origin.x + Math.cos(baseAng) * 58 * (1 - launchT) + (goal.x - origin.x) * launchT
                            : origin.x + Math.cos(baseAng) * 58;
                        const by = launching
                            ? origin.y + Math.sin(baseAng) * 58 * (1 - launchT) + (goal.y - origin.y) * launchT
                            : origin.y + Math.sin(baseAng) * 58;
                        const dirAng = launching ? Math.atan2(goal.y - origin.y, goal.x - origin.x) : baseAng + Math.PI / 2;
                        for (let s = 0; s < segs; s++) {
                            setDisc(DISC_START + b * segs + s, {
                                x: bx + Math.cos(dirAng) * (s - 2) * 8,
                                y: by + Math.sin(dirAng) * (s - 2) * 8,
                                vis: true,
                                color: s === segs - 1 ? 0xFFFFFF : (b % 2 === 0 ? 0x38BDF8 : 0xFACC15),
                                radius: s === segs - 1 ? 5 : 3.2,
                                invMass: 0, bCoef: 0, cMask: 0, cGroup: 0,
                            });
                        }
                    }
                    if (step >= 42) {
                        clearInterval(bladeInterval);
                        (0, exports.cleanupEffects)(false);
                    }
                }, 80);
                break;
            }
            case 36: {
                // ⛈️ Đám Mây Sấm Sét (Storm Cloud & Repeated Strikes)
                const cloudCount = 16;
                const boltSegs = 12;
                let step = 0;
                let stormInterval = trackEffectInterval(() => {
                    step++;
                    const origin = getPlayerOrigin();
                    const driftX = Math.sin(step * 0.14) * 35;
                    for (let i = 0; i < cloudCount; i++) {
                        const cx = origin.x + driftX + (i % 8 - 3.5) * 20;
                        const cy = origin.y - 125 - Math.floor(i / 8) * 16 + Math.sin(i + step * 0.2) * 4;
                        setDisc(DISC_START + i, {
                            x: cx,
                            y: cy,
                            vis: true,
                            color: i % 3 === 0 ? 0x64748B : 0x334155,
                            radius: 10,
                            invMass: 0, bCoef: 0, cMask: 0, cGroup: 0,
                        });
                    }
                    const strikeOn = step % 5 < 2;
                    for (let s = 0; s < boltSegs; s++) {
                        setDisc(DISC_START + cloudCount + s, {
                            x: origin.x + driftX + (s === 0 || s === boltSegs - 1 ? 0 : Math.sin(s * 3.1 + step) * 22),
                            y: origin.y - 115 + (s / (boltSegs - 1)) * 120,
                            vis: strikeOn,
                            color: s % 2 === 0 ? 0xFACC15 : 0xFFFFFF,
                            radius: s === boltSegs - 1 ? 7 : 4,
                            invMass: 0, bCoef: 0, cMask: 0, cGroup: 0,
                        });
                    }
                    if (step >= 46) {
                        clearInterval(stormInterval);
                        (0, exports.cleanupEffects)(false);
                    }
                }, 80);
                break;
            }
            case 37: {
                // 🦅 Đôi Cánh Phượng Hoàng (Flaming Phoenix Wings)
                const perWing = 18; // 36 discs
                const wingColors = [0xFF1400, 0xFF4500, 0xFF8C00, 0xFFD700];
                let step = 0;
                let wingInterval = trackEffectInterval(() => {
                    step++;
                    const origin = getPlayerOrigin();
                    const flap = Math.sin(step * 0.35) * 0.45;
                    for (let side of [-1, 1]) {
                        const offset = side === -1 ? 0 : perWing;
                        for (let i = 0; i < perWing; i++) {
                            const row = Math.floor(i / 9); // 2 feather rows
                            const col = (i % 9) + 1;
                            const span = col * 15;
                            const angle = flap + row * 0.25 - col * 0.08;
                            setDisc(DISC_START + offset + i, {
                                x: origin.x + side * Math.cos(angle) * span,
                                y: origin.y - Math.sin(angle) * span - row * 12 - 6,
                                vis: true,
                                color: wingColors[(col + row) % wingColors.length],
                                radius: 5.5 - row * 1.1,
                                invMass: 0, bCoef: 0, cMask: 0, cGroup: 0,
                            });
                        }
                    }
                    if (step === 6 || step === 20) {
                        for (const p of gameState_1.currentTickPlayers) {
                            if (p.team === 0 || p.team === player.team)
                                continue;
                            try {
                                const op = gameState_1.room.getPlayerDiscProperties(p.id);
                                if (!op)
                                    continue;
                                const dx = op.x - origin.x;
                                const dy = op.y - origin.y;
                                const dist = Math.hypot(dx, dy);
                                if (dist > 1 && dist < 210) {
                                    gameState_1.room.setPlayerDiscProperties(p.id, {
                                        xspeed: op.xspeed + (dx / dist) * 7,
                                        yspeed: op.yspeed + (dy / dist) * 7,
                                    });
                                }
                            }
                            catch (_) { }
                        }
                    }
                    if (step >= 48) {
                        clearInterval(wingInterval);
                        (0, exports.cleanupEffects)(false);
                    }
                }, 80);
                break;
            }
            case 38: {
                // 🌌 LEGENDARY: Ngân Hà Xoáy Vô Cực (3-Arm Spiral Galaxy)
                if (player.id) {
                    try {
                        gameState_1.room.setPlayerAvatar(player.id, "🌌");
                    }
                    catch (_) { }
                }
                const total = 44; // Keeps discs 74..79 free for Legendary aura
                const galaxyColors = [0xC084FC, 0x818CF8, 0x38BDF8, 0xF472B6, 0xFFFFFF];
                let step = 0;
                let galaxyInterval = trackEffectInterval(() => {
                    step++;
                    const origin = getPlayerOrigin();
                    const expand = Math.min(1, step / 18);
                    for (let i = 0; i < total; i++) {
                        const arm = i % 3;
                        const t = Math.floor(i / 3) / Math.ceil(total / 3);
                        const r = (18 + t * 220) * (0.4 + expand * 0.6);
                        const a = step * 0.14 + (arm * Math.PI * 2) / 3 + t * 3.8;
                        setDisc(DISC_START + i, {
                            x: origin.x + Math.cos(a) * r,
                            y: origin.y + Math.sin(a) * r * 0.72,
                            vis: true,
                            color: galaxyColors[i % galaxyColors.length],
                            radius: 3 + (1 - t) * 4,
                            invMass: 0, bCoef: 0, cMask: 0, cGroup: 0,
                        });
                    }
                    if (step === 18) {
                        for (const p of gameState_1.currentTickPlayers) {
                            if (p.team === 0 || p.id === player.id)
                                continue;
                            try {
                                const op = gameState_1.room.getPlayerDiscProperties(p.id);
                                if (!op)
                                    continue;
                                const dx = op.x - origin.x;
                                const dy = op.y - origin.y;
                                const dist = Math.hypot(dx, dy);
                                if (dist > 1 && dist < 320) {
                                    gameState_1.room.setPlayerDiscProperties(p.id, {
                                        xspeed: op.xspeed * 0.4 + (dx / dist) * 14,
                                        yspeed: op.yspeed * 0.4 + (dy / dist) * 14,
                                    });
                                }
                            }
                            catch (_) { }
                        }
                    }
                    if (step >= 52) {
                        clearInterval(galaxyInterval);
                        (0, exports.cleanupEffects)(false);
                        if (player.id) {
                            try {
                                gameState_1.room.setPlayerAvatar(player.id, null);
                            }
                            catch (_) { }
                        }
                    }
                }, 80);
                break;
            }
            case 39: {
                // ⏳ LEGENDARY: Ngưng Đọng Thời Gian (Magic Clock Face)
                if (player.id) {
                    try {
                        gameState_1.room.setPlayerAvatar(player.id, "⏳");
                    }
                    catch (_) { }
                }
                const ringCount = 24;
                const handA = 10;
                const handB = 10; // Total = 44 discs (74..79 free for bonus aura)
                let step = 0;
                let clockInterval = trackEffectInterval(() => {
                    step++;
                    const origin = getPlayerOrigin();
                    const radius = 120 + Math.min(1, step / 10) * 60;
                    const exploding = step >= 22;
                    const expMul = exploding ? 1 + (step - 22) * 0.14 : 1;
                    for (let i = 0; i < ringCount; i++) {
                        const a = (i * Math.PI * 2) / ringCount + step * 0.03;
                        setDisc(DISC_START + i, {
                            x: origin.x + Math.cos(a) * radius * expMul,
                            y: origin.y + Math.sin(a) * radius * expMul,
                            vis: true,
                            color: i % 2 === 0 ? 0xFACC15 : 0x38BDF8,
                            radius: i % 6 === 0 ? 6 : 3.5,
                            invMass: 0, bCoef: 0, cMask: 0, cGroup: 0,
                        });
                    }
                    const mAng = -step * 0.3;
                    const hAng = -step * 0.08;
                    for (let i = 0; i < handA; i++) {
                        const d = (i + 1) * (radius * 0.085);
                        setDisc(DISC_START + ringCount + i, {
                            x: origin.x + Math.cos(mAng) * d * expMul,
                            y: origin.y + Math.sin(mAng) * d * expMul,
                            vis: true,
                            color: 0xFFFFFF,
                            radius: 3.5,
                            invMass: 0, bCoef: 0, cMask: 0, cGroup: 0,
                        });
                    }
                    for (let i = 0; i < handB; i++) {
                        const d = (i + 1) * (radius * 0.055);
                        setDisc(DISC_START + ringCount + handA + i, {
                            x: origin.x + Math.cos(hAng) * d * expMul,
                            y: origin.y + Math.sin(hAng) * d * expMul,
                            vis: true,
                            color: 0xFDE047,
                            radius: 4.5,
                            invMass: 0, bCoef: 0, cMask: 0, cGroup: 0,
                        });
                    }
                    if (step === 6) {
                        // Freeze/slow opponents briefly
                        for (const p of gameState_1.currentTickPlayers) {
                            if (p.team === 0 || p.id === player.id)
                                continue;
                            try {
                                const op = gameState_1.room.getPlayerDiscProperties(p.id);
                                if (op)
                                    gameState_1.room.setPlayerDiscProperties(p.id, { xspeed: op.xspeed * 0.15, yspeed: op.yspeed * 0.15 });
                            }
                            catch (_) { }
                        }
                    }
                    if (step === 22) {
                        // Release time shockwave
                        for (const p of gameState_1.currentTickPlayers) {
                            if (p.team === 0 || p.id === player.id)
                                continue;
                            try {
                                const op = gameState_1.room.getPlayerDiscProperties(p.id);
                                if (!op)
                                    continue;
                                const dx = op.x - origin.x;
                                const dy = op.y - origin.y;
                                const dist = Math.hypot(dx, dy);
                                if (dist > 1 && dist < 350) {
                                    gameState_1.room.setPlayerDiscProperties(p.id, {
                                        xspeed: (dx / dist) * 16,
                                        yspeed: (dy / dist) * 16,
                                    });
                                }
                            }
                            catch (_) { }
                        }
                    }
                    if (step >= 34) {
                        clearInterval(clockInterval);
                        (0, exports.cleanupEffects)(false);
                        if (player.id) {
                            try {
                                gameState_1.room.setPlayerAvatar(player.id, null);
                            }
                            catch (_) { }
                        }
                    }
                }, 80);
                break;
            }
        }
    });
}
