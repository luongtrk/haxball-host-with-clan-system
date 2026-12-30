"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toSuperscript = exports.isBannedSpamName = exports.blendColorsInt = exports.sleep = void 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
exports.sleep = sleep;
const blendColorsInt = (color1, color2, percentage) => {
    // Đảm bảo tỷ lệ phần trăm là từ 0 đến 100
    percentage = Math.min(100, Math.max(0, percentage));
    // Trích xuất các thành phần RGB từ giá trị màu số nguyên
    const extractRGB = (color) => {
        const r = (color >> 16) & 0xff;
        const g = (color >> 8) & 0xff;
        const b = color & 0xff;
        return { r, g, b };
    };
    // Kết hợp các thành phần RGB trở lại thành một màu số nguyên
    const combineRGB = (r, g, b) => {
        return (r << 16) | (g << 8) | b;
    };
    // Trộn các giá trị RGB
    const blend = (c1, c2, p) => {
        return Math.round(c1 + (c2 - c1) * (p / 100));
    };
    // Trích xuất các giá trị RGB từ hai màu đầu vào
    const rgb1 = extractRGB(color1);
    const rgb2 = extractRGB(color2);
    // Trộn từng thành phần RGB riêng biệt
    const r = blend(rgb1.r, rgb2.r, percentage);
    const g = blend(rgb1.g, rgb2.g, percentage);
    const b = blend(rgb1.b, rgb2.b, percentage);
    // Kết hợp các thành phần RGB đã trộn trở lại thành một số nguyên
    return combineRGB(r, g, b);
};
exports.blendColorsInt = blendColorsInt;
const BANNED_SPAM_NAME_RE = /haxballapp|haxballstore|universalhax/;
const HOMOGLYPH_MAP = {
    "\u0430": "a", "\u0435": "e", "\u043e": "o", "\u0440": "p", "\u0441": "c", "\u0445": "x",
    "\u0456": "i", "\u0455": "s", "\u0443": "y", "\u043d": "h", "\u0432": "b", "\u0442": "t",
    "\u03b1": "a", "\u03b5": "e", "\u03bf": "o", "\u03c1": "p", "\u03c3": "s", "\u03c7": "x",
    "0": "o", "1": "l", "3": "e", "4": "a", "5": "s",
};
const isBannedSpamName = (name) => {
    if (!name)
        return false;
    const normalized = String(name)
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/./g, (ch) => { var _a; return (_a = HOMOGLYPH_MAP[ch]) !== null && _a !== void 0 ? _a : ch; })
        .replace(/[^a-z0-9]/g, "");
    return BANNED_SPAM_NAME_RE.test(normalized);
};
exports.isBannedSpamName = isBannedSpamName;
const SUPERSCRIPT_DIGITS = {
    "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴",
    "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹",
    "-": "⁻",
};
const toSuperscript = (value) => String(value).replace(/[0-9-]/g, (ch) => { var _a; return (_a = SUPERSCRIPT_DIGITS[ch]) !== null && _a !== void 0 ? _a : ch; });
exports.toSuperscript = toSuperscript;
