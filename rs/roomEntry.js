"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.renderRoomEntryMessages = exports.canAnnounceRoomEntry = exports.sanitizeCustomEntryText = exports.isVietnamNightTime = exports.clearRoomEntryCooldowns = void 0;
const MAX_CUSTOM_ENTRY_LEN = 60;
const COOLDOWN_MAP_MAX = 500;
const LINK_PATTERN = /(https?:\/\/|www\.|discord\.gg\/|discord\.com\/invite)/i;
const BANNED_WORDS_PATTERN = /\b(dm|dcm|dkm|vl|vcl|cc|cặc|lồn|địt|đụ|buồi|fuck|shit|nigger|nigga)\b/i;
const entryCooldownMap = new Map();
const clearRoomEntryCooldowns = () => {
    entryCooldownMap.clear();
};
exports.clearRoomEntryCooldowns = clearRoomEntryCooldowns;
const isVietnamNightTime = (date = new Date()) => {
    const vnHour = (date.getUTCHours() + 7) % 24;
    return vnHour >= 22 || vnHour < 5;
};
exports.isVietnamNightTime = isVietnamNightTime;
const sanitizeCustomEntryText = (raw) => {
    if (raw === null || raw === undefined)
        return { ok: true, value: "" };
    if (typeof raw !== "string") {
        return { ok: false, value: "", error: "Nội dung phải là chuỗi văn bản." };
    }
    const cleaned = raw.replace(/[\r\n\t\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
    if (!cleaned)
        return { ok: true, value: "" };
    if (cleaned.length > MAX_CUSTOM_ENTRY_LEN) {
        return {
            ok: false,
            value: "",
            error: `Tối đa ${MAX_CUSTOM_ENTRY_LEN} ký tự.`,
        };
    }
    if (LINK_PATTERN.test(cleaned)) {
        return {
            ok: false,
            value: "",
            error: "Không được chèn đường dẫn (link) vào lời chào.",
        };
    }
    if (BANNED_WORDS_PATTERN.test(cleaned)) {
        return {
            ok: false,
            value: "",
            error: "Nội dung chứa từ ngữ không phù hợp.",
        };
    }
    return { ok: true, value: cleaned };
};
exports.sanitizeCustomEntryText = sanitizeCustomEntryText;
const canAnnounceRoomEntry = (key, kind, now = Date.now(), cooldownMs = 60000) => {
    const mapKey = `${kind}:${key}`;
    const last = entryCooldownMap.get(mapKey);
    if (last !== undefined && now - last < cooldownMs)
        return false;
    if (entryCooldownMap.size >= COOLDOWN_MAP_MAX && !entryCooldownMap.has(mapKey)) {
        const oldest = entryCooldownMap.keys().next().value;
        if (oldest !== undefined)
            entryCooldownMap.delete(oldest);
    }
    entryCooldownMap.set(mapKey, now);
    return true;
};
exports.canAnnounceRoomEntry = canAnnounceRoomEntry;
const interpolateEntryTemplate = (template, vars) => {
    const clanStr = vars.clanTag ? `[${vars.clanTag}] ` : "";
    const titlesStr = vars.titles ? ` [${vars.titles}]` : "";
    const premStr = vars.isPremium ? " 💎" : "";
    const ovrStr = vars.ovr ? `OVR ${vars.ovr}` : "";
    return template
        .replace(/\{clan\}/g, clanStr)
        .replace(/\{name\}/g, vars.name)
        .replace(/\{elo\}/g, String(vars.elo))
        .replace(/\{ovr\}/g, ovrStr)
        .replace(/\{titles\}/g, titlesStr)
        .replace(/\{premium\}/g, premStr)
        .replace(/\s{2,}/g, " ")
        .replace(/\[\s*\]/g, "")
        .trim();
};
const renderRoomEntryMessages = (params) => {
    var _a, _b;
    const isNight = (0, exports.isVietnamNightTime)(params.date);
    if (params.kind === "leave" && params.isRageQuit) {
        return {
            lines: [`🚨 ${params.name} vừa chuồn giữa trận Rank!`],
            color: 0xf97316,
            style: "small-bold",
            sound: 0,
            isNight,
        };
    }
    const data = (_a = params.item) === null || _a === void 0 ? void 0 : _a.entryData;
    if (!data)
        return null;
    const isLeave = params.kind === "leave";
    if (isLeave && (!Array.isArray(data.leaveLines) || data.leaveLines.length === 0)) {
        return null;
    }
    const rng = params.rng || Math.random;
    const clanPrefix = params.clanTag ? `[${params.clanTag}] ` : "";
    const badgeSuffix = `${params.titles ? ` [${params.titles}]` : ""}${params.isPremium ? " 💎" : ""}`;
    let bodyLine = "";
    const customRaw = isLeave ? params.customLeaveMsg : params.customJoinMsg;
    if (data.allowCustom && customRaw && customRaw.trim()) {
        bodyLine = isLeave
            ? `👋 ${clanPrefix}${params.name}${badgeSuffix}: ${customRaw.trim()}`
            : `✨ ${clanPrefix}${params.name}${badgeSuffix}: ${customRaw.trim()}`;
    }
    else {
        const nightPool = isLeave ? data.nightLeaveLines : data.nightJoinLines;
        const basePool = isLeave ? data.leaveLines : data.joinLines;
        const pool = isNight && Array.isArray(nightPool) && nightPool.length > 0 ? nightPool : basePool;
        if (!pool || pool.length === 0)
            return null;
        const idx = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
        bodyLine = interpolateEntryTemplate(pool[idx], params);
    }
    const lines = [];
    const rawBanner = isLeave
        ? data.leaveBannerTitle
        : isNight && data.nightBannerTitle
            ? data.nightBannerTitle
            : data.bannerTitle;
    if (rawBanner) {
        lines.push(interpolateEntryTemplate(rawBanner, params));
    }
    lines.push(bodyLine);
    const color = isNight && data.nightColor !== undefined ? data.nightColor : data.color;
    const style = data.style || "normal";
    const baseSound = ((_b = data.sound) !== null && _b !== void 0 ? _b : 0);
    const sound = isLeave ? Math.min(baseSound, 1) : baseSound;
    return { lines, color, style, sound, isNight };
};
exports.renderRoomEntryMessages = renderRoomEntryMessages;
