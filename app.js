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

global.localStorage = new LocalStorage('./haxball_data_native');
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
