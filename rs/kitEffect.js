"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.playKitEffect = exports.cleanupKitEffects = exports.cancelTeamKitEffect = exports.resolveSingleTeamKit = exports.pickContrastingGkKit = exports.kitsClash = exports.kitColorDistance = exports.redmeanColorDistance = exports.brightenHex = void 0;
const gameState_1 = require("./gameState");
const settings_1 = require("./settings");
const GK_PRESETS = [
    { angle: 0, textColor: 0xffffff, colors: [0x18181b] }, // Obsidian Black
    { angle: 0, textColor: 0x0d1117, colors: [0x22c55e] }, // Keeper Lime
    { angle: 0, textColor: 0x0d1117, colors: [0xfacc15] }, // Keeper Amber
    { angle: 0, textColor: 0xffffff, colors: [0xf97316] }, // Keeper Orange
    { angle: 0, textColor: 0x0d1117, colors: [0x06b6d4] }, // Keeper Cyan
];
const FALLBACK_KITS = [
    { name: "Crimson Gold", kit: { angle: 0, textColor: 0xffdf00, colors: [0xdc2626, 0x991b1b, 0xdc2626] } },
    { name: "Royal Cobalt", kit: { angle: 0, textColor: 0xffffff, colors: [0x1d4ed8, 0x1e40af, 0x1d4ed8] } },
    { name: "Obsidian Gold", kit: { angle: 45, textColor: 0xfacc15, colors: [0x111827, 0x1f2937] } },
    { name: "White Emerald", kit: { angle: 0, textColor: 0x065f46, colors: [0xf8fafc, 0x10b981, 0xf8fafc] } },
];
const clampByte = (v) => Math.max(0, Math.min(255, Math.round(v)));
const validHex = (v) => (Number.isFinite(v) ? Math.max(0, Math.min(0xffffff, Math.round(v))) : 0xffffff);
const toRgb = (hex) => {
    const c = validHex(hex);
    return { r: (c >> 16) & 0xff, g: (c >> 8) & 0xff, b: c & 0xff };
};
const fromRgb = (r, g, b) => (clampByte(r) << 16) | (clampByte(g) << 8) | clampByte(b);
const averageKitColor = (colors) => {
    if (!colors || colors.length === 0)
        return 0xffffff;
    let r = 0;
    let g = 0;
    let b = 0;
    for (const c of colors) {
        const rgb = toRgb(c);
        r += rgb.r;
        g += rgb.g;
        b += rgb.b;
    }
    const n = colors.length;
    return fromRgb(r / n, g / n, b / n);
};
const brightenHex = (hex, amount) => {
    const { r, g, b } = toRgb(hex);
    if (amount >= 0) {
        return fromRgb(r + (255 - r) * amount, g + (255 - g) * amount, b + (255 - b) * amount);
    }
    const factor = 1 + amount;
    return fromRgb(r * factor, g * factor, b * factor);
};
exports.brightenHex = brightenHex;
const normalizeKit = (k) => ({
    angle: ((Math.round(k.angle || 0) % 360) + 360) % 360,
    textColor: validHex(k.textColor),
    colors: (Array.isArray(k.colors) && k.colors.length > 0 ? k.colors : [0xffffff])
        .slice(0, 3)
        .map(validHex),
});
const redmeanColorDistance = (c1, c2) => {
    const a = toRgb(c1);
    const b = toRgb(c2);
    const rMean = (a.r + b.r) / 2;
    const dr = a.r - b.r;
    const dg = a.g - b.g;
    const db = a.b - b.b;
    return Math.sqrt((2 + rMean / 256) * dr * dr +
        4 * dg * dg +
        (2 + (255 - rMean) / 256) * db * db);
};
exports.redmeanColorDistance = redmeanColorDistance;
const kitColorDistance = (a, b) => {
    var _a, _b;
    const aColors = ((_a = a.colors) === null || _a === void 0 ? void 0 : _a.length) ? a.colors : [0xffffff];
    const bColors = ((_b = b.colors) === null || _b === void 0 ? void 0 : _b.length) ? b.colors : [0xffffff];
    const avgDist = (0, exports.redmeanColorDistance)(averageKitColor(aColors), averageKitColor(bColors));
    const primaryDist = (0, exports.redmeanColorDistance)(aColors[0], bColors[0]);
    let minStripeDist = primaryDist;
    for (const bc of bColors) {
        const d = (0, exports.redmeanColorDistance)(aColors[0], bc);
        if (d < minStripeDist)
            minStripeDist = d;
    }
    return Math.min(avgDist, primaryDist, minStripeDist + 20);
};
exports.kitColorDistance = kitColorDistance;
const kitsClash = (a, b) => {
    return (0, exports.kitColorDistance)(a, b) < 130;
};
exports.kitsClash = kitsClash;
const pickContrastingGkKit = (preferredGk, teamKit, opponentKit) => {
    var _a;
    if (preferredGk && ((_a = preferredGk.colors) === null || _a === void 0 ? void 0 : _a.length) > 0) {
        const norm = normalizeKit(preferredGk);
        if (!(0, exports.kitsClash)(norm, opponentKit)) {
            return norm;
        }
    }
    let best = GK_PRESETS[0];
    let bestScore = -1;
    for (const cand of GK_PRESETS) {
        const score = Math.min((0, exports.kitColorDistance)(cand, opponentKit), (0, exports.kitColorDistance)(cand, teamKit));
        if (score > bestScore) {
            bestScore = score;
            best = cand;
        }
    }
    return normalizeKit(best);
};
exports.pickContrastingGkKit = pickContrastingGkKit;
const extractSideName = (rawName, side) => {
    if (!rawName)
        return side === "red" ? "ĐỎ" : "XANH";
    if (rawName.includes(" vs ")) {
        const parts = rawName.split(" vs ");
        if (side === "red") {
            const leftPart = parts[0];
            return leftPart.includes(": ") ? leftPart.split(": ").pop().trim() : leftPart.trim();
        }
        return parts[1].trim();
    }
    return rawName.trim();
};
const resolveSingleTeamKit = (kitItem, targetTeam, opponentKit) => {
    const data = (kitItem === null || kitItem === void 0 ? void 0 : kitItem.kitData) || {};
    const preferredSide = targetTeam === 1 ? "red" : "blue";
    const alternateSide = targetTeam === 1 ? "blue" : "red";
    const preferredRaw = data[preferredSide];
    const alternateRaw = data[alternateSide];
    const preferredGkRaw = targetTeam === 1 ? data.redGk : data.blueGk;
    const preferred = preferredRaw ? normalizeKit(preferredRaw) : FALLBACK_KITS[0].kit;
    const alternate = alternateRaw ? normalizeKit(alternateRaw) : undefined;
    let chosenKit = preferred;
    let usedAlternate = false;
    let usedFallback = false;
    let reason = "primary";
    let displayName = extractSideName((kitItem === null || kitItem === void 0 ? void 0 : kitItem.name) || "", preferredSide);
    if ((0, exports.kitsClash)(preferred, opponentKit)) {
        if (alternate && !(0, exports.kitsClash)(alternate, opponentKit)) {
            chosenKit = alternate;
            usedAlternate = true;
            reason = "alternate";
            displayName = extractSideName((kitItem === null || kitItem === void 0 ? void 0 : kitItem.name) || "", alternateSide);
        }
        else {
            let bestFb = FALLBACK_KITS[0];
            let bestDist = -1;
            for (const fb of FALLBACK_KITS) {
                const d = (0, exports.kitColorDistance)(fb.kit, opponentKit);
                if (d > bestDist) {
                    bestDist = d;
                    bestFb = fb;
                }
            }
            chosenKit = normalizeKit(bestFb.kit);
            usedFallback = true;
            reason = "fallback";
            displayName = `${extractSideName((kitItem === null || kitItem === void 0 ? void 0 : kitItem.name) || "", preferredSide)} (${bestFb.name})`;
        }
    }
    const gkKit = (0, exports.pickContrastingGkKit)(preferredGkRaw, chosenKit, opponentKit);
    return {
        kit: chosenKit,
        gkKit,
        usedAlternate,
        usedFallback,
        reason,
        displayName,
    };
};
exports.resolveSingleTeamKit = resolveSingleTeamKit;
// ==========================================
// LIGHTWEIGHT KIT EFFECTS (start / goal / victory)
// Max 4–7 setTeamColors frames spaced 175–190ms.
// Only Legendary kits with hasDisc=true spawn 12 subtle discs (indices 30..41).
// ==========================================
const KIT_DISC_START = 30;
const KIT_DISC_COUNT = 12;
const activeTeamTimers = {
    1: new Set(),
    2: new Set(),
};
const activeDiscTimers = new Set();
let activeKitDiscsUsed = false;
const scheduleTeam = (teamId, fn, delayMs) => {
    const bucket = activeTeamTimers[teamId];
    const t = setTimeout(() => {
        bucket.delete(t);
        try {
            fn();
        }
        catch (_) { }
    }, delayMs);
    bucket.add(t);
};
const scheduleDisc = (fn, delayMs) => {
    const t = setTimeout(() => {
        activeDiscTimers.delete(t);
        try {
            fn();
        }
        catch (_) { }
    }, delayMs);
    activeDiscTimers.add(t);
};
const cancelTeamTimers = (teamId) => {
    const bucket = activeTeamTimers[teamId];
    for (const t of bucket)
        clearTimeout(t);
    bucket.clear();
};
const cancelTeamKitEffect = (teamId) => {
    cancelTeamTimers(teamId);
};
exports.cancelTeamKitEffect = cancelTeamKitEffect;
const cancelDiscTimers = (hide = true) => {
    for (const t of activeDiscTimers)
        clearTimeout(t);
    activeDiscTimers.clear();
    if (hide && activeKitDiscsUsed) {
        hideKitDiscs();
    }
};
const hideKitDiscs = () => {
    if (!gameState_1.room)
        return;
    for (let i = KIT_DISC_START; i < KIT_DISC_START + KIT_DISC_COUNT; i++) {
        try {
            gameState_1.room.setDiscProperties(i, {
                x: 10000,
                y: 10000,
                vis: false,
                xspeed: 0,
                yspeed: 0,
                radius: 0,
                invMass: 0,
                bCoef: 0,
                cMask: 0,
                cGroup: 0,
            });
        }
        catch (_) { }
    }
    activeKitDiscsUsed = false;
};
const cleanupKitEffects = (restoreColors = false) => {
    cancelTeamTimers(1);
    cancelTeamTimers(2);
    cancelDiscTimers(true);
    if (restoreColors && gameState_1.room && typeof gameState_1.room.setTeamColors === "function") {
        try {
            if (gameState_1.currentRedKit) {
                gameState_1.room.setTeamColors(1, gameState_1.currentRedKit.angle, gameState_1.currentRedKit.textColor, gameState_1.currentRedKit.colors);
            }
            if (gameState_1.currentBlueKit) {
                gameState_1.room.setTeamColors(2, gameState_1.currentBlueKit.angle, gameState_1.currentBlueKit.textColor, gameState_1.currentBlueKit.colors);
            }
        }
        catch (_) { }
    }
};
exports.cleanupKitEffects = cleanupKitEffects;
const clampOrigin = (origin) => {
    var _a, _b;
    const maxX = Math.max(0, ((settings_1.mapBounds === null || settings_1.mapBounds === void 0 ? void 0 : settings_1.mapBounds.x) || 1150) - 40);
    const maxY = Math.max(0, ((settings_1.mapBounds === null || settings_1.mapBounds === void 0 ? void 0 : settings_1.mapBounds.y) || 590) - 40);
    const x = Math.max(-maxX, Math.min(maxX, (_a = origin === null || origin === void 0 ? void 0 : origin.x) !== null && _a !== void 0 ? _a : 0));
    const y = Math.max(-maxY, Math.min(maxY, (_b = origin === null || origin === void 0 ? void 0 : origin.y) !== null && _b !== void 0 ? _b : 0));
    return { x, y };
};
const buildKitFrames = (base, style, event) => {
    var _a;
    const colors = base.colors.slice(0, 3);
    const bright = colors.map((c) => (0, exports.brightenHex)(c, event === "victory" ? 0.5 : 0.35));
    const reversed = colors.length > 1 ? [...colors].reverse() : [bright[0], 0xffffff, bright[0]];
    const accentText = event === "victory" ? 0xffd700 : 0xffffff;
    const goldTrim = [colors[0], 0xffd700, (_a = colors[colors.length - 1]) !== null && _a !== void 0 ? _a : colors[0]].slice(0, 3);
    if (style === "pulse") {
        return {
            stepMs: 190,
            frames: [
                { angle: base.angle, textColor: accentText, colors: bright },
                base,
                { angle: base.angle, textColor: base.textColor, colors: colors.map((c) => (0, exports.brightenHex)(c, 0.2)) },
                base,
            ],
        };
    }
    if (style === "sweep") {
        return {
            stepMs: 180,
            frames: [
                { angle: (base.angle + 45) % 360, textColor: accentText, colors: bright },
                { angle: (base.angle + 90) % 360, textColor: base.textColor, colors },
                { angle: (base.angle + 135) % 360, textColor: accentText, colors: reversed },
                { angle: (base.angle + 180) % 360, textColor: base.textColor, colors },
                base,
            ],
        };
    }
    if (style === "flash_invert") {
        return {
            stepMs: 175,
            frames: [
                { angle: (base.angle + 45) % 360, textColor: 0xffd700, colors: reversed },
                { angle: (base.angle + 90) % 360, textColor: accentText, colors: bright },
                { angle: (base.angle + 180) % 360, textColor: 0xffd700, colors: reversed },
                { angle: (base.angle + 270) % 360, textColor: base.textColor, colors },
                { angle: (base.angle + 315) % 360, textColor: accentText, colors: bright },
                base,
            ],
        };
    }
    // royal_legend
    const frames = [
        { angle: (base.angle + 30) % 360, textColor: 0xffffff, colors: goldTrim },
        { angle: (base.angle + 90) % 360, textColor: 0x0d1117, colors: [0xffd700, colors[0], 0xffd700] },
        { angle: (base.angle + 150) % 360, textColor: 0xffd700, colors: reversed },
        { angle: (base.angle + 210) % 360, textColor: 0xffffff, colors: goldTrim },
        { angle: (base.angle + 270) % 360, textColor: 0x0d1117, colors: [0xffd700, bright[0], 0xffd700] },
    ];
    if (event === "victory") {
        frames.push({ angle: (base.angle + 330) % 360, textColor: 0xffd700, colors: bright });
    }
    frames.push(base);
    return { stepMs: 180, frames };
};
const playKitEffect = (teamId, event, kitState, options) => {
    var _a;
    if (!gameState_1.room || typeof gameState_1.room.setTeamColors !== "function")
        return;
    if (!kitState || !kitState.isCustom || !kitState.effectStyle)
        return;
    const base = normalizeKit({
        angle: kitState.angle,
        textColor: kitState.textColor,
        colors: kitState.colors,
    });
    const { frames, stepMs } = buildKitFrames(base, kitState.effectStyle, event);
    cancelTeamTimers(teamId);
    frames.forEach((f, idx) => {
        scheduleTeam(teamId, () => {
            gameState_1.room.setTeamColors(teamId, f.angle, f.textColor, f.colors);
        }, idx * stepMs);
    });
    // Only ultra-rare (Legendary) kits spawn a brief, subtle 12-disc halo
    if (kitState.hasDisc && (options === null || options === void 0 ? void 0 : options.allowDisc) !== false) {
        cancelDiscTimers(true);
        activeKitDiscsUsed = true;
        const origin = clampOrigin(options === null || options === void 0 ? void 0 : options.origin);
        const primary = (_a = base.colors[0]) !== null && _a !== void 0 ? _a : 0xffd700;
        const discSteps = 6;
        const discInterval = 190;
        for (let s = 0; s < discSteps; s++) {
            scheduleDisc(() => {
                const t = s / (discSteps - 1);
                const radius = (event === "start" ? 65 : 42) + t * (event === "victory" ? 135 : 95);
                const rot = t * Math.PI * 0.65;
                for (let i = 0; i < KIT_DISC_COUNT; i++) {
                    const a = rot + (i * Math.PI * 2) / KIT_DISC_COUNT;
                    const color = i % 2 === 0 ? 0xffd700 : primary;
                    try {
                        gameState_1.room.setDiscProperties(KIT_DISC_START + i, {
                            x: origin.x + Math.cos(a) * radius,
                            y: origin.y + Math.sin(a) * radius,
                            xspeed: 0,
                            yspeed: 0,
                            vis: true,
                            color,
                            radius: event === "victory" ? 5.5 - t * 2 : 4.5 - t * 2,
                            invMass: 0,
                            bCoef: 0,
                            cMask: 0,
                            cGroup: 0,
                        });
                    }
                    catch (_) { }
                }
            }, s * discInterval);
        }
        scheduleDisc(() => {
            hideKitDiscs();
        }, discSteps * discInterval);
    }
};
exports.playKitEffect = playKitEffect;
