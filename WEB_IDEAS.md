# Ý Tưởng Phát Triển Website Cộng Đồng — Auto Room (Elo, Clan & Player Cards)

> Tài liệu tổng hợp các ý tưởng tính năng, trải nghiệm và cấu trúc nội dung cho website cộng đồng HaxBall (học hỏi tinh thần trực quan của `haxmods.com` nhưng phát triển bản sắc riêng xoay quanh **Elo Cá Nhân chống lạm phát**, **Hệ Sinh Thái Bang Hội theo Hạng Đấu**, và **Thẻ Chỉ Số Cầu Thủ chuẩn game bóng đá**).

---

## 1. Định hướng & Bản sắc Website (Khác biệt so với Haxmods.com)

Website kế thừa sự gọn gàng và tính gắn kết cộng đồng của `haxmods.com` (theo dõi phòng trực tiếp, bảng xếp hạng, hồ sơ cá nhân, kho replay, công cụ phối màu), nhưng **không sao chép y hệt** (không đi theo hướng kho tải map `.hbs` đại trà hay mini-game mở thẻ gacha Star Team):

- **3 Trụ Cột Cốt Lõi tạo bản sắc riêng**:
  1. **Elo Cá Nhân tinh gọn & chống lạm phát**: Thay thế hoàn toàn cơ chế tính điểm cũ quá rườm rà và dễ lạm phát; mọi điểm số đều phản ánh thực lực thật trên sân.
  2. **Hệ Sinh Thái Bang Hội theo Hạng Đấu (Clan League)**: Loại bỏ cơ chế cày cấp cứng nhắc theo level; thay bằng mô hình Câu Lạc Bộ thi đấu thăng hạng / xuống hạng, Di Sản CLB và Thị Trường Chuyển Nhượng.
  3. **Thẻ Chỉ Số Cầu Thủ chuẩn game bóng đá (EA FC / eFootball)**: Biến thống kê khô khan thành những tấm thẻ OVR trực quan để người chơi sưu tầm, so kè và xây dựng đội hình tiêu biểu.
- **Giữ trọn linh hồn riêng của room**: Kết hợp các đặc sản đã có như **Clan War**, **Kẻ Thù Truyền Kiếp (X2 Elo)**, **Chuỗi Bất Bại (Bounty)**, **15 Hiệu Ứng Ghi Bàn** và **Các Trận Derby / Sự Kiện Đặc Biệt**.

---

## 2. Trang Chủ — Trung Tâm Theo Dõi Trực Tiếp (Live Command Center)

Trang chủ hoạt động như bảng điện tử của một giải đấu thực thụ, giúp người chơi nắm mọi diễn biến nóng hổi ngay khi truy cập:

- **Live Room Tracker nâng cao**:
  - Hiển thị thông tin phòng theo thời gian thực: tên phòng, nút **Vào phòng ngay**, chế độ chia đội (`Pick` / `Rand`), map đang chơi (`1v1`, `3v3`, `5v5`, `Penalty`, `Training`), số cầu thủ đang thi đấu / Spectator / AFK, tỉ số và đồng hồ trận đấu.
  - **Cân bằng & Dự báo Elo trực tiếp**: Hiển thị **Elo trung bình đội Red vs đội Blue**, **Tỉ lệ thắng dự đoán (%)** dựa trên chênh lệch Elo, và mức **+ / - Elo dự kiến** trước khi trận đấu ngã ngũ.
  - **Huy hiệu CLAN WAR LIVE**: Tự động bật nhãn nổi bật khi trên sân đang diễn ra trận **Clan vs Clan** hoặc **Full Clan 5 người vs Đội Mix**, kèm Elo hiện tại của hai bên.
  - **Banner Trận Đấu Đặc Biệt (Special Match / Derby)**: Khi màu áo ngẫu nhiên rơi vào các cặp Derby (*El Clásico*, *Derby Manchester*, *Việt Nam vs Thái Lan*, *Cyberpunk 2077*, *Đêm Hoàng Kim Golden Night*...), trang chủ tự đổi giao diện banner và hiển thị cặp màu áo của hai đội.
- **Bảng Chuỗi Bất Bại (Hot Streak / Bounty Board)**:
  - Vinh danh những cầu thủ đang giữ chuỗi thắng cao (`winstreak >= 3`) và hiển thị danh hiệu **Kẻ Diệt Chuỗi (Giant Slayer)** cho người vừa chặn đứng chuỗi thắng — tạo kịch tính truy nã mà **tuyệt đối không bơm thêm Elo ảo**.
- **Đội Hình Tiêu Biểu Trong Ngày (TOTD — 5 Thẻ) & Đếm Ngược**:
  - Trưng bày 5 tấm **Thẻ Cầu Thủ** xuất sắc nhất trong ngày ngay tại trang chủ cùng Top 1 Clan mùa hiện tại.
  - Đồng hồ đếm ngược đến mốc **chốt sổ ngày (23:59)** và **tổng kết mùa giải tháng**.

---

## 3. Hệ Thống Elo Cá Nhân — Đơn Giản & Chống Lạm Phát

Thay vì tích lũy điểm theo kiểu cộng dồn gây lạm phát qua thời gian, website và phòng game sử dụng mô hình **Elo Cá Nhân cân bằng (Zero-Inflation)** để chỉ số luôn có giá trị:

- **Nguyên tắc chống lạm phát (Zero-Inflation)**:
  - Mọi người chơi bắt đầu ở một mốc chuẩn thống nhất (`1200 Elo`), và **chỉ tính Elo khi đá map `5v5`** (bao gồm trận `5v5` phân định bằng Luân lưu Penalty).
  - Sau mỗi trận đấu, lượng Elo cộng cho đội thắng và trừ của đội thua được tính thuần theo **chênh lệch Elo trung bình đội hình xuất phát giữa hai đội** (`K = 32`): thắng đối thủ mạnh hơn được cộng nhiều, thua đối thủ yếu hơn bị trừ nặng; tuyệt đối không cộng thêm từ phong độ hay thưởng ngày/tháng.
  - **Chống out trận & vào muộn**: Người đá chính được chốt lúc kick-off; người rời trận giữa chừng nếu đội cũ thắng sẽ nhận `0 Elo`; người vào thay sau kick-off mặc định miễn trừ Elo (trừ khi vào sớm khi trận còn cân hoặc vào lúc đang bị dẫn và lội ngược dòng thắng).
  - **Không reset Elo theo tháng**: Điểm Elo được giữ liên tục qua các tháng để phản ánh đúng thực lực dài hạn.
- **Hệ thống Bậc Rank theo Elo**:
  - Phân cấp trực quan với huy hiệu riêng: **Rookie** (`< 1100`) → **Semi-Pro** (`1100+`) → **Pro** (`1200+`) → **Superstar** (`1350+`) → **Master** (`1500+`) → **Champion** (`1650+`) → **Legend** (`1800+`).
- **Tách biệt Thực lực (`Elo`) và Tiền tệ (`Sao ★`)**:
  - **Đặc quyền `!role` (màu sắc, kiểu chữ, tên Role)**: Mở khóa trực tiếp theo **mốc Elo** (`1350 / 1500 / 1650 / 1800 Elo`).
  - **Tiền tệ Sao (`★`) & Cửa hàng Hiệu Ứng**: **Sao (`★`)** là tiền tệ độc lập dùng để mua **15 Hiệu ứng ghi bàn** và vật phẩm trang trí trên web. Người chơi kiếm Sao sau mỗi trận `5v5` thông qua **Điểm Phong Độ (`1.0 – 10.0`)** và danh hiệu **MOTM (`+3★`)**.
  - Các giải thưởng Đua Top Ngày / Sự kiện trao **Huy hiệu vinh danh, Thẻ đặc biệt (TOTD/POTM) hoặc Sao trang trí**, tuyệt đối không cộng thẳng vào Elo cá nhân.

---

## 4. Hệ Thống Thẻ Chỉ Số Cầu Thủ (Player Stat Cards — Phong cách Game Bóng Đá)

Tính năng điểm nhấn giúp người chơi nhìn thấy "phiên bản cầu thủ Esports" của chính mình qua những tấm thẻ trực quan lấy cảm hứng từ **EA FC / FIFA / eFootball**:

### 4.1. Cấu trúc Thẻ Cầu Thủ
- **Chỉ số Tổng quát (OVR 50–99)**: Con số nổi bật nhất ở góc trên thẻ, tổng hợp từ **Elo cá nhân**, **phong độ gần đây** và **độ ổn định qua số trận đã chơi**.
- **Vị trí & Lối chơi tự động nhận diện (Zone + Action Engine)**: Hệ thống theo dõi khu vực di chuyển chuẩn hóa (`Vòng cấm nhà`, `Sân nhà`, `Giữa sân`, `Phần sân địch`, `Cánh trái/phải`) và hành động chuyên sâu (`interceptions`, `clearances`, `preAssists`, `progressivePasses`, `badPasses`, `clutchGoals`) để tự động gán vị trí (`GK`, `CB`, `CDM`, `CM`, `CAM`, `CF`, `ST`) cùng lối chơi đặc trưng (*Người Nhện*, *Bức Tường Thép*, *Nhạc Trưởng*, *Số 10 Cổ Điển*, *Box-to-Box*, *Tiền Đạo Lùi*, *Sát Thủ Vòng Cấm*...).
- **Kiến trúc Hybrid 2 Tầng (Room Host + `.hbr2` Replay Analyzer)**:
  - **Tầng 1 (Trong Room Host)**: Xử lý nhẹ tức thì để tính **Elo**, **Điểm phong độ (`1.0–10.0`) → Sao (`★`)**, tích lũy dữ liệu Thẻ (`!card`) và xuất kèm cặp file **`match.hbr2` + `match_meta.json`** (chứa bảng ánh xạ `player.id → auth`, đội hình xuất phát, cờ Clan War/Derby, biến động Elo).
  - **Tầng 2 (Trên Web / Backend — nhân `.hbr2` kiểu `haxball-replay-analyzer`)**: Giải mã replay ở 60 FPS kết hợp `match_meta.json` để đo chính xác va chạm bóng–người (cản phá bằng thân, rê bóng, cắt bóng, chuyền chuẩn), vẽ **Heatmap 60 FPS**, tỉ lệ kiểm soát 3 phần sân (Pitch Thirds) và tái tính chuẩn xác **6 Chỉ Số Thẻ Cầu Thủ** kể cả khi cầu thủ đổi tên.
- **6 Chỉ số cốt lõi (Thang 0–99) gắn trực tiếp với dữ liệu sân cỏ**:
  - **SHO (Dứt điểm)**: Tính từ hiệu suất ghi bàn mỗi trận, tỉ lệ sút trúng đích và độ chuẩn xác khi sút Penalty.
  - **PAS (Chuyền bóng)**: Tính từ số kiến tạo, số đường chuyền thành công và khả năng kết nối lối chơi.
  - **DEF (Phòng ngự)**: Tính từ số pha cản phá cú sút (`stoppedShots`), đóng góp giữ sạch lưới và mức độ hạn chế lỗi dẫn đến bàn thua.
  - **IMP (Tầm ảnh hưởng)**: Tính từ tần suất nhận danh hiệu MOTM, tỉ lệ thắng và phong độ khi đối đầu các đội có Elo cao.
  - **ACT (Nhiệt huyết / Kiểm soát)**: Tính từ mật độ chạm bóng, thời gian hiện diện và tần suất tham gia các pha tranh chấp trên sân.
  - **CLU (Bản lĩnh / Clutch)**: Tính từ bàn thắng quyết định trận đấu, chuỗi thắng, màn trình diễn trong các trận Derby hoặc Clan War căng thẳng.
- **Phiên bản Thẻ Thủ Môn chuyên biệt (GK Card)**: Khi cầu thủ chủ yếu trấn giữ khung thành, 6 chỉ số trên tự động chuyển sang bộ thông số thủ môn gồm **REF** (Phản xạ), **SAV** (Cản phá), **CS** (Giữ sạch lưới), **DIS** (Phát động bóng), **POS** (Chọn vị trí) và **CLU** (Bắt Penalty).

### 4.2. Phẩm chất & Các Phiên Bản Thẻ Đặc Biệt (Card Rarities & Promo Editions)
- **7 Bậc Thẻ Chuẩn tự động nâng cấp theo khoảng OVR (Chỉ số càng cao màu thẻ càng đẹp)**:
  - **50 – 59 OVR (`Đồng Thường — Bronze`)**: Nền nâu đồng nhám mộc mạc, viền đơn giản dành cho tân binh.
  - **60 – 69 OVR (`Bạc — Silver`)**: Nền bạc ánh thép sáng sủa, viền kép gọn gàng.
  - **70 – 76 OVR (`Vàng Chuẩn — Gold`)**: Nền vàng cổ điển kèm điểm sáng nhẹ sau chân dung.
  - **77 – 82 OVR (`Vàng Hiếm — Rare Gold`)**: Vàng ánh kim 24K, bổ sung tia sáng sunburst và họa tiết kim cương góc thẻ.
  - **83 – 87 OVR (`Siêu Sao Kim Cương — Diamond`)**: Xanh sapphire pha lam kim cương cắt mặt, viền neon xanh ngọc và hào quang lạnh.
  - **88 – 92 OVR (`Cao Thủ Hắc Diện — Master`)**: Đen tím hoàng gia pha ánh vàng kim, vòng năng lượng quanh bóng và hiệu ứng shimmer ánh kim liên tục.
  - **93 – 99 OVR (`Huyền Thoại Tối Thượng — ICON`)**: Khung khiên đỉnh vương miện 3 lớp, nền bạch kim vàng 24K, tia sáng và các ngôi sao lấp lánh.
- **Các Phiên Bản Thẻ Giới Hạn theo sự kiện (Promo Cards)**:
  - **TOTD / TOTW (Thẻ Đen In-Form)**: Trao cho cầu thủ lọt vào Đội Hình Tiêu Biểu của ngày hoặc tuần, có khung đen viền vàng nổi bật.
  - **POTM (Player of the Month)**: Thẻ MVP Toàn Diện của tháng, lưu giữ vĩnh viễn trong bộ sưu tập cá nhân.
  - **Rivalry Hero**: Thẻ đặc biệt dành cho người chơi tỏa sáng nhất trong các trận đại chiến **Kẻ Thù Truyền Kiếp (X2 Elo)**.
  - **Future Star**: Thẻ tôn vinh tân binh có tốc độ leo Elo ấn tượng nhất trong tháng.
  - **Thẻ "Báo Thủ" (Meme Card)**: Thẻ vui nhộn thiết kế riêng cho những cầu thủ có thành tích phản lưới nhà ấn tượng nhất, tạo tiếng cười cho cộng đồng.

### 4.3. Tính năng mở rộng xoay quanh Thẻ Cầu Thủ
- **PlayStyles / Kỹ năng đặc trưng (Traits)**: Tối đa 2–3 huy hiệu nhỏ gắn bên cạnh thẻ để thể hiện phong cách chơi thật, ví dụ: *Sát Thủ Vòng Cấm*, *Nhạc Trưởng*, *Bức Tường Thép*, *Thần Kinh Thép (Chuyên gia Penalty)*, *Sói Cô Độc*, *Vua Trận Lớn*.
- **Chế độ So Kè 2 Thẻ (Card Compare / Versus)**: Chọn bất kỳ 2 người chơi nào để đặt thẻ cạnh nhau, so sánh OVR, từng chỉ số và biểu đồ mạng nhện (Radar Chart) 6 góc.
- **Dòng Thời Gian Tiến Hóa Thẻ (Card Evolution)**: Xem lại quá trình thẻ của mình "tiến hóa" từ thẻ Đồng/Bạc lên Vàng/Elite/ICON qua từng tháng.
- **Đội Hình Tiêu Biểu & Tự Ghép Dream 5**:
  - Tự động hiển thị đội hình 5 người xuất sắc nhất trên sơ đồ sân mini cho **TOTD (Ngày)**, **TOTW (Tuần)**, **TOTS (Mùa)** và **Best 5 của từng Clan**.
  - Cho phép người dùng tự chọn 5 thẻ cầu thủ thật trên server để xếp thành đội hình **Dream 5** của riêng mình rồi chia sẻ lên bảng tin để mọi người bình luận (giữ yếu tố đội hình chiến thuật nhưng dựa hoàn toàn trên phong độ người chơi thật, không dùng cơ chế quay gacha mua bán thẻ).
- **Card Studio & Xuất Ảnh Chia Sẻ**: Người chơi chọn mẫu khung thẻ đã mở khóa, thêm biệt danh ngắn, tùy chọn hiển thị logo Clan rồi xuất thành ảnh PNG độ nét cao để chia sẻ lên Discord hoặc mạng xã hội.

---

## 5. Trung Tâm Bang Hội — Clan Hub (Ý tưởng mới thay thế Hard Level Lv.1–Lv.5)

Loại bỏ hoàn toàn hệ thống cày EXP theo cấp cứng (Lv.1 đến Lv.5) và giới hạn thành viên theo level cũ. Thay vào đó, Clan được phát triển như các **Câu Lạc Bộ Bóng Đá / Đội Tuyển Esports thực thụ**:

### 5.1. Hệ thống Hạng Đấu Clan (Division / League) thay cho Lv.1–Lv.5
- Thay vì "cày số lượng trận để lên Level", Clan khẳng định vị thế bằng **thực lực Elo qua các Hạng Đấu**:
  - **Hạng Phong Trào (Open Division)** → **Hạng Nhất (Challenger)** → **Ngoại Hạng (Premier)** → **Siêu Cúp (Elite League)**.
- Giao diện Bảng Xếp Hạng Clan thiết kế theo phong cách giải vô địch quốc gia châu Âu: có vạch phân chia **Nhóm Tranh Cúp**, **Nhóm Thăng Hạng**, **Nhóm Nguy Hiểm Xuống Hạng** khi kết thúc mùa, kèm cột **Phong độ 5 trận gần nhất** (`W-W-L-W-W`).
- **Quy định quân số thông thoáng**: Bỏ khóa giới hạn thành viên theo từng Level; chỉ giữ quy tắc **tối thiểu 5 thành viên để hợp lệ đua hạng** và **một mức trần chung hợp lý cho toàn server** (để tránh tình trạng cả server dồn hết vào 1 Clan).

### 5.2. Di Sản CLB (Sao trên Huy Hiệu) & Nhịp Đập Hoạt Động (Activity Pulse)
- **Điểm Danh Tiếng / Di Sản (Legacy Prestige)**: Thay thế thanh EXP bằng lịch sử vinh quang tích lũy vĩnh viễn từ **Cúp Vô Địch Mùa**, **thắng trận Kẻ Thù Truyền Kiếp** và **các chuỗi thắng Clan War**. Cứ mỗi cột mốc Di Sản hoặc chức Vô địch mùa, huy hiệu của Clan sẽ được gắn thêm **Ngôi Sao Vàng Danh Dự** (tương tự sao trên logo các CLB lớn).
- **Nhịp Đập Hoạt Động 7 ngày (Activity Pulse)**: Hiển thị trạng thái sinh hoạt gần đây của Clan (*Rực lửa*, *Ổn định*, *Trầm lắng*, *Ngủ đông*).
- **Cảnh báo duy trì quân số**: Các Clan có dưới 5 thành viên được hiển thị đồng hồ đếm ngược thời gian ân hạn trước khi tự động giải tán (**3 ngày** nếu `<= 1 TV`, **5 ngày** nếu `<= 3 TV`, **7 ngày** nếu `<= 4 TV`) để Leader kịp thời chiêu mộ.

### 5.3. Trang Hồ Sơ Clan, DNA Chiến Thuật & Đội Hình Best 5
- **Banner nhận diện riêng**: Mang màu HEX, Icon, Tag `[1–3 ký tự]` và Tên đầy đủ của Clan, hiển thị Hạng Đấu hiện tại và số Ngôi Sao Di Sản.
- **DNA Lối Chơi (Tactical Identity)**: Web tự phân tích thống kê Clan War để gắn nhãn phong cách đặc trưng cho từng Clan (ví dụ: *Tấn Công Tổng Lực*, *Bê Tông Cốt Thép*, *Chuyên Gia Lội Ngược Dòng*, *Khắc Tinh Kẻ Thù*).
- **Sân Bóng Best 5 Của Clan**: Trưng bày 5 tấm **Thẻ Chỉ Số Cầu Thủ** có OVR cao nhất thuộc Clan được sắp xếp theo đúng vị trí (1 GK + 4 cầu thủ sân) ngay trên giao diện hồ sơ Clan.
- **Tủ Cúp Vĩnh Viễn (Trophy Cabinet)**: Lưu toàn bộ Cúp Quán Quân / Á Quân / Quý Quân từng tháng và cúp giải đấu.
- **Danh sách thành viên phân cấp**: Chia rõ **Leader (`👑`)**, **Co-Leader (`🔰`)**, **Thành viên (`👤`)** kèm Elo cá nhân, OVR Thẻ và trạng thái Online/Offline. Hỗ trợ nút **Xin gia nhập**, **Rút đơn**, **Rời Clan** ngay trên web.

### 5.4. Đấu Trường Clan War & Kẻ Thù Truyền Kiếp (Rivalry X2 Elo)
- **Nhật ký Clan War**: Theo dõi lịch sử các trận **Clan vs Clan** và **Full Clan 5 người vs Đội Mix**, kèm biến động Elo (`K=32` cho trận thường, `K=64` cho Kẻ Thù).
- **Bảng Kẻ Thù Truyền Kiếp (Rivalry Board)**: Hiển thị các cặp Clan đang tuyên chiến X2 Elo, tỉ số đối đầu trực tiếp (Head-to-Head), hiệu số bàn thắng và trận đại chiến gần nhất.
- **Hộp Chiến Thư (Rivalry Inbox)**: Cho phép Leader gửi lời tuyên chiến, chấp nhận chiến thư hoặc ký hiệp ước hòa bình trực tiếp trên web.

### 5.5. Trung Tâm Tuyển Quân & Thị Trường Chuyển Nhượng (Transfer & Recruitment Hub)
- **Bảng Tin Chiêu Mộ (Recruitment Board)**: Các Clan đang thiếu người hoặc muốn nâng cấp đội hình có thể đăng tin tuyển quân kèm yêu cầu cụ thể (ví dụ: *"Cần 1 Thủ Môn có Elo >= 1200 hoặc thẻ DEF >= 80"*).
- **Chợ Chuyển Nhượng ("Here We Go!")**: Bảng tin cộng đồng cập nhật tự động theo phong cách báo chí thể thao mỗi khi có cầu thủ rời Clan cũ, gia nhập Clan mới hoặc một ngôi sao OVR cao đổi bến đỗ.

### 5.6. Quản Trị Clan, Đặc Quyền Tùy Chỉnh & Cổng Lập Clan
- **Bảng Điều Khiển Leader / Co-Leader**:
  - Duyệt/từ chối đơn xin gia nhập (kể cả khi ứng viên đang Offline), xem trực tiếp **Thẻ Chỉ Số Cầu Thủ** của người nộp đơn trước khi duyệt.
  - Thăng/giáng Co-Leader, kick thành viên, chuyển giao quyền Leader, giải tán Clan (có xác nhận an toàn 2 bước).
- **Đặc quyền tùy chỉnh mở khóa theo Thành tích & Quân số**:
  - Đủ **5 thành viên**: Mở khóa chỉnh màu HEX, Icon/Emoji, đổi Tên và đổi Tag (1–3 ký tự).
  - Đạt **Hạng Đấu cao (Ngoại Hạng / Siêu Cúp)** hoặc có **Cúp trong Tủ Cúp**: Mở khóa thêm đặc quyền hiển thị trên web như **Banner Clan hiệu ứng động**, **Khung huy hiệu đặc biệt**, **Thẻ đội hình Best 5 phiên bản đặc biệt** và **Khẩu hiệu (Slogan) CLB**.
- **Cổng Đề Xuất & Phê Duyệt Lập Clan**: Giữ nguyên quy trình người chơi gửi đơn đề xuất lập Clan (giới hạn 1 lần/ngày) và khu vực Admin xem xét, phê duyệt/từ chối hoặc tạo Clan chỉ định Leader.

---

## 6. Hồ Sơ Cầu Thủ & Phòng Tùy Chỉnh Cá Nhân (Player Profile & Studio)

- **Trang Cá Nhân Toàn Diện**:
  - Đặt **Thẻ Chỉ Số Cầu Thủ** làm tâm điểm ở đầu trang, bên cạnh **Elo hiện tại**, **Peak Elo** (Elo cao nhất đạt được), huy hiệu Bậc Rank, tên Clan (hoặc huy hiệu *Sói Cô Độc*) và chuỗi thắng.
  - **Biểu đồ phong độ & biến động Elo**: Đường đồ thị theo dõi hành trình lên/xuống Elo qua các ngày hoặc các trận gần nhất.
  - Bảng chỉ số chuyên sâu (bàn thắng, kiến tạo, cản phá, sạch lưới, MOTM, phản lưới, tỉ lệ thắng, phân bố thời gian đá theo vị trí) và bộ sưu tập các thẻ đặc biệt đã đạt được.
- **Chat & Role Customization Studio**:
  - Khung xem trước trực tiếp dòng chat trong game: `[Icon+Tag | Tên Role | Elo] Tên cầu thủ: Nội dung`.
  - Bật/tắt dùng màu Clan (`togglecolor`), chọn màu HEX cho Role, chọn kiểu chữ (`bold`, `italic`, `small`, `small-bold`, `small-italic`), và đặt Tên Role riêng mở khóa theo **Bậc Rank Elo đạt được**.
- **Cửa Hàng & Thư Viện 15 Hiệu Ứng Ghi Bàn (Mua bằng Sao `★`)**:
  - Trưng bày đủ 15 hiệu ứng có sẵn trong room (*Hào Quang Super Saiyan, Động Đất Kinh Hoàng, Vũ Điệu Chiến Thắng, Sàn Nhảy Disco, Thần La Thiên Chinh, Khung Thành Bùng Nổ, Mảnh Vỡ Hỗn Độn, Pháo Sáng Di Động, Cơn Mưa Đạn Xuyên Thấu, Siêu Hố Đen Vũ Trụ, Dải Ngân Hà Hoàng Kim, Phi Lôi Thần Thuật, Bom Hạt Nhân, Mưa Sao Băng Chói Lòa, Bão Cuồng Phong Càn Quét*) kèm video/GIF minh họa, phân hạng **Phổ thông (`25–35★`) → Hiếm (`50–70★`) → Sử thi (`90–120★`) → Huyền thoại (`150–200★`)** để người chơi dùng **Sao (`★`)** kiếm từ điểm phong độ mua vĩnh viễn và chọn sử dụng.

---

## 7. Hệ Thống Bảng Xếp Hạng Đa Tầng (Leaderboards)

- **Bảng Đua Top Trong Ngày (Reset 23:59, lọc từ >= 3 trận)**:
  - Vinh danh **MVP Toàn Diện Đang Dẫn Đầu** (tính theo hạng trung bình của 5 bảng) cùng danh hiệu & **Thẻ Đen TOTD**.
  - 5 bảng Top 10 song song: **Vua Phá Lưới**, **Vua Kiến Tạo**, **Nhiều MOTM Nhất**, **Leo Elo Mạnh Nhất Ngày** (thay cho mục tích điểm cũ) và **Găng Tay Vàng (Sạch lưới)**.
  - Phần thưởng cuối ngày là **Huy hiệu Vinh danh, Khung thẻ TOTD, Vật phẩm trang trí** — giữ sân chơi sôi động mỗi ngày mà không làm phình Elo.
- **BXH Mùa Giải & Top 100 Mọi Thời Đại (All-Time)**:
  - Xếp hạng theo Elo cá nhân, Peak Elo và từng hạng mục chuyên môn; tích hợp chỉ báo biến động thứ hạng so với hôm qua (`⬆️ Tăng`, `⬇️ Tụt`, `➖ Giữ nguyên`, `🆕 Mới vào Top`).
  - Lọc nhanh theo Clan, Bậc Rank hoặc Vị trí thi đấu (`GK / CB / Tiền vệ / Tiền đạo`).
  - **Góc Báo Thủ (Giải trí)**: Bảng xếp hạng riêng cho chỉ số Phản lưới nhà (Own Goals) và các Thẻ "Báo Thủ" hài hước.
- **Đại Sảnh Danh Vọng (Hall of Fame)**:
  - Lưu trữ lịch sử Top 3 MVP Toàn Diện từng tháng (kèm **Thẻ POTM** lưu danh) và Top 3 Clan đứng đầu các Hạng Đấu qua từng mùa.

---

## 8. Lịch Sử Trận Đấu, Replay & Tiện Ích Cộng Đồng

- **Kho Trận Đấu, `.hbr2` Analyzer & Replay Viewer tích hợp**:
  - Danh sách các trận đã đá kèm tỉ số, thời gian, gắn nhãn **Clan War**, **Trận Derby**, **Đầu hàng** hoặc **Luân lưu Penalty**.
  - Trang chi tiết trận đấu (giải mã trực tiếp cặp **`.hbr2` + `match_meta.json`**): Tỉ lệ kiểm soát bóng, đường chuyền, cắt bóng, giải nguy, sút trúng đích, điểm phong độ (`1.0–10.0`), **Heatmap 60 FPS** từng cầu thủ, người nhận MOTM, số **Sao (`★`)** nhận được và **biến động +/- Elo cá nhân & Elo Clan** sau trận.
  - Hỗ trợ xem lại trực tiếp trên trình phát Replay tích hợp (tua tốc độ, bám bóng/cầu thủ) hoặc tải file `.hbr2`.
- **Khu Vực Dự Đoán Tỉ Số (`!predict`)**:
  - Theo dõi dự đoán của khán giả trong trận đang diễn ra và Bảng xếp hạng "Thánh Dự Đoán".
- **Bộ Sưu Tập Áo Đấu & Trận Derby + Công Cụ Phối Màu**:
  - Trưng bày hơn 50 cặp áo đấu và 23 trận Derby đặc biệt trong phòng; tích hợp công cụ chọn & xem trước màu áo đội bóng, màu Clan và màu Role (nâng cấp từ công cụ màu của Haxmods).
- **Cẩm Nang Tương Tác, Báo Cáo & Discord**:
  - Cẩm nang tra cứu nhanh danh sách lệnh, **Luật Anti-CB**, **Cách tính Elo chống lạm phát**, **Cách tính chỉ số OVR Thẻ Cầu Thủ**, và **Luật Hạng Đấu / Rivalry của Clan**.
  - Cổng gửi báo cáo lỗi / tố cáo (`!report`) kèm đính kèm trận đấu/replay và liên kết tham gia Discord cộng đồng.

---

## 9. Ý Tưởng Mở Rộng Cộng Đồng & Định Hướng Giao Diện (UI/UX)

- **Ý tưởng sân chơi tương tác thêm**:
  - **Bảng Kèo Thách Đấu Clan (Scrim Board)**: Nơi các Clan hẹn giờ giao hữu hoặc đá Clan War 5v5, ưu tiên làm nổi bật kèo giữa các cặp Kẻ Thù Truyền Kiếp.
  - **Giải Đấu Clan Định Kỳ (Clan Tournament)**: Tổ chức cúp cuối tuần / cúp tháng theo nhánh đấu loại trực tiếp hoặc vòng bảng cho các Clan hàng đầu, kết quả trao thẳng Cúp & Sao Di Sản lên hồ sơ Clan.
  - **Hệ Thống Thành Tựu & Huy Hiệu Sưu Tầm**: Các danh hiệu gắn trên hồ sơ như *Kẻ Diệt Chuỗi*, *Kẻ Hủy Diệt Kẻ Thù*, *Bức Tường Thép*, *Sói Cô Độc Đích Thực*, *Người Gánh Đêm Khuya*.
- **Định hướng Giao diện & Trải nghiệm (UI/UX)**:
  - **Phong cách Dark Sports / Esports Arena**: Nền tối tương phản cao giúp làm nổi bật ánh kim của các **Thẻ Cầu Thủ**, màu HEX riêng của từng **Clan**, và hiệu ứng trận **Derby**.
  - **Mobile-First cho Spectator**: Tối ưu thao tác gọn trên điện thoại để người chơi vừa ngồi ghế khán giả vừa xem thẻ đối thủ, soi kèo Elo trận đấu, hoặc duyệt đơn xin vào Clan chỉ với 1–2 chạm.
  - **Cấu trúc thanh điều hướng chính**:
    1. **Trang chủ (Live Room & TOTD)**
    2. **Bảng xếp hạng (Elo / Ngày / All-Time / Danh Vọng)**
    3. **Thẻ Cầu Thủ (Tra cứu / So kè / Dream 5)**
    4. **Bang hội (Clan League / Clan War / Chuyển nhượng)**
    5. **Trận đấu & Replay**
    6. **Cẩm nang & Tiện ích (Hướng dẫn / Phối màu / Hiệu ứng / Báo lỗi)**

---

## 10. Ý Tưởng Chuyển Động & Tương Tác (Motion & Micro-Interactions)

Tích hợp hệ thống chuyển động mượt (lấy cảm hứng từ các hiệu ứng vật lý tự nhiên của thư viện **Motion**) để website có cảm giác sống động như một game bóng đá / nền tảng Esports chuyên nghiệp, nhưng vẫn gọn gàng và không làm rối mắt người xem:

- **Chuyển động cho Thẻ Chỉ Số Cầu Thủ (Player Cards)**:
  - **Nghiêng 3D tinh tế & ánh kim theo bậc OVR**: Khi di chuột lên thẻ, thẻ nghiêng nhẹ có độ đàn hồi tự nhiên; dải ánh kim lướt qua bề mặt tăng dần mức độ sang trọng theo từng bậc (tĩnh lặng ở Đồng/Bạc, ánh nhẹ ở Vàng Hiếm và lướt mượt ở Kim Cương/Cao Thủ/Huyền Thoại).
  - **Hiệu ứng Lật Mở Thẻ (Card Reveal)**: Khi người chơi mở khóa danh hiệu mới (TOTD, POTM, Rivalry Hero) hoặc OVR vừa vượt ngưỡng thăng bậc màu mới, thẻ thực hiện hiệu ứng xoay lật mở kèm ánh sáng viền để tạo cảm giác vỡ òa.
  - **So Kè 2 Thẻ (Versus)**: Hai tấm thẻ trượt vào vị trí đối xứng hai bên, biểu đồ Radar 6 trục co giãn mượt theo số liệu mới và các con số chênh lệch nhảy tăng/giảm trực quan.
- **Chuyển động trên Sân 5v5 & Hồ Sơ Clan (Squad & Clan Hub)**:
  - **Shared Transition (Phóng to mượt từ vị trí gốc)**: Khi bấm vào một thẻ cầu thủ bất kỳ trên sơ đồ sân 5v5 (TOTD hoặc Đội hình Best 5 của Clan), tấm thẻ bay phóng to mượt từ vị trí trên sân sang trang chi tiết hoặc Card Studio thay vì chuyển trang giật cục.
  - **Nhấn mạnh trận Đại Chiến**: Nhãn **CLAN WAR LIVE** và cặp **Kẻ Thù Truyền Kiếp (X2 Elo)** trên Trang chủ có nhịp sáng tiết chế quanh thanh tỉ số, giúp nhận diện ngay trận tâm điểm mà không nhấp nháy gây mỏi mắt.
  - **Ngăn kéo & Thao tác Clan mượt mà**: Hộp Chiến Thư, bảng duyệt đơn gia nhập Clan và bản tin chuyển nhượng *"Here We Go!"* đóng/mở bằng hiệu ứng trượt êm kèm làm mờ nền nhẹ.
- **Chuyển động cho Bảng Xếp Hạng & Số Liệu Trực Tiếp (Leaderboards & Live Room)**:
  - **Thanh chọn Tab trượt mượt (Sliding Indicator)**: Khi chuyển giữa BXH Ngày / Tháng / All-Time, các Hạng Đấu Clan hoặc bộ lọc vị trí, nền/gạch chân tab trượt theo vị trí mới mượt mà.
  - **Nhảy số trực quan (Number Counter)**: Tỉ số trận đang đá, Elo trung bình 2 đội, thanh tỉ lệ thắng dự đoán (%) và mức biến động thứ hạng (`⬆️ / ⬇️`) cập nhật mượt theo thời gian thực.
  - **Sắp xếp lại hàng mượt (Reorder Animation)**: Khi đổi tiêu chí sắp xếp trên BXH hoặc khi cập nhật bảng điểm mới, các dòng cầu thủ/Clan tự trượt về đúng thứ hạng mới.
- **Phản hồi Tương Tác Nhỏ (Micro-Interactions) trong Studio & Tiện Ích**:
  - Khi kéo thanh chỉnh chỉ số, xoay góc sọc 2D hoặc đổi màu Skin Avatar trong Card Studio: mặt thẻ và biểu đồ Radar phản hồi tức thì, mượt tay theo độ nảy tự nhiên.
  - Phản hồi nhấn nút rõ ràng khi Xin gia nhập Clan, Duyệt đơn, Gửi chiến thư hay Tải ảnh PNG.
- **Nguyên tắc Tiết Chế & Trải Nghiệm (Motion Discipline)**:
  - **Chuyển động có mục đích**: Ưu tiên làm nổi bật thay đổi dữ liệu và trạng thái quan trọng (lên bậc thẻ, trận Clan War, chuyển cảnh từ sân 5v5); giữ giao diện BXH và Dashboard quản trị Clan nhanh, dứt khoát, không rườm rà.
  - **Tôn trọng tùy chọn Giảm Chuyển Động (`Reduced Motion`)**: Tự động rút gọn hoặc tắt hiệu ứng bay/nghiêng đối với thiết bị cấu hình thấp hoặc người dùng bật chế độ hạn chế chuyển động khi đang làm Spectator trên điện thoại.
