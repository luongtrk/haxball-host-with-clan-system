const HaxballJS = require('haxball.js');
const fs = require('fs');
const path = require('path');
const { LocalStorage } = require('node-localstorage');

function loadEnvFile(envPath) {
    if (!fs.existsSync(envPath)) return;
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;
        const eqIdx = line.indexOf('=');
        if (eqIdx === -1) continue;
        const key = line.slice(0, eqIdx).trim();
        let val = line.slice(eqIdx + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
            val = val.slice(1, -1);
        }
        if (key && process.env[key] === undefined) {
            process.env[key] = val;
        }
    }
}

loadEnvFile(path.join(__dirname, '.env'));

process.on('uncaughtException', (err) => {
    if (err.message && err.message.includes('DataChannel is closed')) {
        return;
    }
    console.error('❌ Lỗi hệ thống chưa xác định:', err);
});

process.on('unhandledRejection', (reason, promise) => {
    if (reason && reason.message && reason.message.includes('DataChannel is closed')) {
        return;
    }
    console.error('❌ Lỗi hứa (Promise) chưa xử lý:', reason);
});

function createCachedLocalStorage(dirPath) {
    fs.mkdirSync(dirPath, { recursive: true });
    const raw = new LocalStorage(dirPath);
    const cache = new Map();
    const dirtyKeys = new Set();
    const deletedKeys = new Set();
    let keysList = [];
    let keysDirty = true;
    let flushTimer = null;
    let flushing = false;

    for (let i = 0; i < raw.length; i++) {
        const k = raw.key(i);
        if (k !== null && k !== undefined) {
            cache.set(k, raw.getItem(k));
        }
    }

    function keyToFilePath(k) {
        return path.join(dirPath, encodeURIComponent(String(k)));
    }

    function syncKeysList() {
        if (keysDirty) {
            keysList = Array.from(cache.keys());
            keysDirty = false;
        }
    }

    async function flushAsync() {
        let k = null;
        let isDelete = false;
        if (dirtyKeys.size > 0) {
            k = dirtyKeys.values().next().value;
            dirtyKeys.delete(k);
        } else if (deletedKeys.size > 0) {
            k = deletedKeys.values().next().value;
            deletedKeys.delete(k);
            isDelete = true;
        }

        if (k !== null) {
            try {
                if (isDelete) {
                    try {
                        await fs.promises.unlink(keyToFilePath(k));
                    } catch (err) {
                        if (err.code !== 'ENOENT') {
                            console.error("⚠️ Lỗi xóa file localStorage:", k, err);
                        }
                    }
                } else if (cache.has(k)) {
                    await fs.promises.writeFile(keyToFilePath(k), cache.get(k), 'utf8');
                }
            } catch (err) {
                console.error("⚠️ Lỗi đồng bộ localStorage:", k, err);
            }
        }

        if (dirtyKeys.size > 0 || deletedKeys.size > 0) {
            const nextTimer = setTimeout(flushAsync, 25);
            if (nextTimer.unref) nextTimer.unref();
        } else {
            flushing = false;
        }
    }

    function scheduleFlush() {
        if (flushTimer || flushing) return;
        flushTimer = setTimeout(() => {
            flushTimer = null;
            if (dirtyKeys.size === 0 && deletedKeys.size === 0) return;
            flushing = true;
            flushAsync();
        }, 5000);
        if (flushTimer.unref) flushTimer.unref();
    }

    function flushAllSync() {
        if (flushTimer) {
            clearTimeout(flushTimer);
            flushTimer = null;
        }
        for (const k of dirtyKeys) {
            if (cache.has(k)) {
                try {
                    fs.writeFileSync(keyToFilePath(k), cache.get(k), 'utf8');
                } catch (err) {
                    console.error("⚠️ Lỗi đồng bộ localStorage:", k, err);
                }
            }
        }
        dirtyKeys.clear();
        for (const k of deletedKeys) {
            try {
                fs.unlinkSync(keyToFilePath(k));
            } catch (err) {
                if (err.code !== 'ENOENT') {
                    console.error("⚠️ Lỗi xóa file localStorage:", k, err);
                }
            }
        }
        deletedKeys.clear();
        flushing = false;
    }

    return {
        get length() {
            return cache.size;
        },
        key(index) {
            syncKeysList();
            return index >= 0 && index < keysList.length ? keysList[index] : null;
        },
        getItem(key) {
            const k = String(key);
            return cache.has(k) ? cache.get(k) : null;
        },
        setItem(key, value) {
            const k = String(key);
            const v = String(value);
            if (cache.has(k) && cache.get(k) === v) return;
            if (!cache.has(k)) keysDirty = true;
            cache.set(k, v);
            deletedKeys.delete(k);
            dirtyKeys.add(k);
            scheduleFlush();
        },
        removeItem(key) {
            const k = String(key);
            if (!cache.has(k)) return;
            cache.delete(k);
            keysDirty = true;
            dirtyKeys.delete(k);
            deletedKeys.add(k);
            scheduleFlush();
        },
        clear() {
            for (const k of cache.keys()) deletedKeys.add(k);
            cache.clear();
            dirtyKeys.clear();
            keysDirty = true;
            scheduleFlush();
        },
        flushAllSync,
    };
}

global.localStorage = createCachedLocalStorage('./haxball_data_native');

process.on('beforeExit', () => {
    if (global.localStorage && global.localStorage.flushAllSync) {
        global.localStorage.flushAllSync();
    }
});
for (const sig of ['SIGINT', 'SIGTERM']) {
    process.on(sig, () => {
        if (global.localStorage && global.localStorage.flushAllSync) {
            global.localStorage.flushAllSync();
        }
        process.exit(0);
    });
}
const TOKEN = (process.env.HAXBALL_TOKEN || "").trim();

async function startRoom() {
    if (!TOKEN) {
        console.error("❌ Chưa cấu hình HAXBALL_TOKEN trong file .env! Hãy lấy token tại https://www.haxball.com/headlesstoken");
        process.exit(1);
    }
    try {
        let exported = HaxballJS.default || HaxballJS;

        console.log("Đang tải Haxball Engine...");

        let engine;
        if (typeof exported === 'function') {
            engine = await exported();
        } else {
            engine = await exported;
        }

        let realHBInit = engine.HBInit || engine;

        if (typeof realHBInit !== 'function') {
            throw new Error("Không tìm thấy hàm HBInit!");
        }

        global.window = { HAXBALL_TOKEN: TOKEN };

        // Bọc HBInit để:
        // 1. Inject token tự động
        // 2. In link phòng ra console khi nhận được
        // codehaxballfinal.js sẽ gọi HBInit() ở dòng 783 và nhận room object
        global.HBInit = function(cfg) {
            cfg.token = TOKEN;
            cfg.public = true;

            let room = realHBInit(cfg);

            // Bắt link phòng, in ra console và đẩy lên Web API
            room.onRoomLink = function(url) {
                global.LIVE_ROOM_URL = url;
                console.log("\n==========================================");
                console.log("🔗 LINK ROOM CỦA BẠN ĐÂY: " + url);
                console.log("==========================================\n");
                if (typeof global.syncRoomStatusToWeb === "function") {
                    global.syncRoomStatusToWeb(true);
                }
            };

            room.onCaptcha = function() {
                console.log("\n❌ Token hết hạn! Hãy lấy Token mới tại https://www.haxball.com/headlesstoken\n");
            };

            return room;
        };

        let haxballScript = fs.readFileSync('./codehaxballfinal.js', 'utf8');

        // Vá lỗi quay Video Replay gửi lên Discord cho môi trường Node.js
        if (typeof global.Blob !== 'undefined' && typeof global.File === 'undefined') {
            global.File = class File extends Blob {
                constructor(chunks, name, options) {
                    super(chunks, options);
                    this.name = name;
                }
            };
        }
        haxballScript = haxballScript.replace('form.append(null,', 'form.append("files[0]",');

        console.log("Đang khởi động Room...");

        // eval script — bên trong có sẵn lệnh gọi HBInit() ở dòng 783
        // Nên KHÔNG cần gọi HBInit thêm lần nữa ở đây
        eval(haxballScript);

        console.log("✅ Code Game đã chạy qua trơn tru! Đang kết nối WebRTC lấy Link...");
        console.log("(Link phòng sẽ hiển thị ở trên khi kết nối thành công)");

    } catch (e) {
        console.error("Lỗi khởi tạo:", e);
    }
}

startRoom();
