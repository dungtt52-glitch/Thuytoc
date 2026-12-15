# PHÂN TÍCH TÍNH KHẢ THI & QUẢN TRỊ RỦI RO KỸ THUẬT
**Dự án:** THỦY TỘC – Huyền Thoại Cá Việt (V1.1)  
**Tài liệu:** 01 – Feasibility Analysis & Technical Risk Register  
**Trạng thái:** Phase 0 – Chờ duyệt kiến trúc

---

## 1. PHÂN TÍCH TÍNH KHẢ THI (FEASIBILITY ANALYSIS)

### 1.1. Đánh giá tổng thể theo 5 trục
| Trục đánh giá | Mức khả thi | Nhận định kỹ thuật & sản phẩm |
|---|---|---|
| **Sản phẩm & Thị trường (Product Fit)** | **Cao (8.5/10)** | Kết hợp *Aquarium Simulator* (thư giãn, gắn kết cảm xúc, ngắm cá) với *Collection RPG + Di truyền + Chợ tự do* đánh trúng khoảng trống chưa có sản phẩm thuần Việt chuẩn thương mại. Bản sắc cá Việt (Lia thia, Lóc, Rô đồng, Cá cờ thiên đường...) tạo khác biệt rõ rệt so với game nuôi cá phương Tây hoặc game thẻ tướng Trung Quốc. |
| **Kỹ thuật hệ thống (Technical)** | **Cao (8.5/10)** | Kiến trúc Modular Monolith trên **NestJS + PostgreSQL (Prisma) + Redis** cùng **React + TypeScript + Phaser 3** là stack chuẩn công nghiệp, cho phép chia sẻ code logic thuần (`packages/game-core`) giữa server và client mà vẫn giữ tuyệt đối quyền quyết định ở server (*Server-Authoritative*). |
| **Đồ họa 2.5D trên Web & Mobile** | **Trung bình – Cao (7.5/10)** | Phaser 3 (WebGL + fallback Canvas) đạt 60 FPS tốt trên Web PC & Mobile nếu áp dụng kỹ thuật **2.5D Parallax Multi-layer + Procedural/Layered Skeletal Fish Rig + Water Caustic Shader nhẹ**, thay vì render 3D nặng (Three.js/Babylon) hay xuất hàng nghìn frame sprite-sheet bitmap gây phình dung lượng tải. |
| **Vận hành Kinh tế & Chống gian lận** | **Trung bình – Cao (7.5/10)** | Chợ tự do + Đấu giá + Giao dịch trực tiếp là vùng rủi ro cao nhất của mọi game online. Hoàn toàn kiểm soát được nếu thiết kế ngay từ ngày đầu **Double-Entry Ledger**, **Asset Locking State Machine**, **Idempotency Key**, và **PostgreSQL Serializable / Row-level Locking (`FOR UPDATE`)**. |
| **Nguồn lực & Phạm vi MVP** | **Khả thi nếu kỷ luật theo Milestone (8/10)** | Toàn bộ 17 module + 10 loài + 30 biến thể + Auto Battle + Marketplace là khối lượng lớn. Việc chia chặt thành **3 Milestone** (M1: 3 loài + hồ + chăm sóc + tính cách cơ bản → M2: 10 loài + gacha + di truyền + tính cách đầy đủ → M3: Battle + Multiplayer + Chợ + Admin) là yếu tố sống còn để đảm bảo sản phẩm chạy thật ở từng chặng. |

---

### 1.2. Hiện trạng môi trường phát triển thực tế tại Workspace (`e:\game\ca`)
Qua kiểm tra trực tiếp môi trường cục bộ trước khi thiết kế:

| Thành phần | Trạng thái hiện tại | Đánh giá & Yêu cầu trước Milestone 1 |
|---|---|---|
| Thư mục workspace `e:\game\ca` | Trống (sẵn sàng khởi tạo monorepo sạch) | Tốt — không xung đột legacy code. |
| Node.js | `v22.16.0` (LTS) | Đạt chuẩn cho NestJS, Vite, React, Prisma. |
| npm | `10.9.2` (chạy qua `npm.cmd` do PowerShell ExecutionPolicy chặn `npm.ps1`) | Cần ghi chú chuẩn hóa chạy lệnh qua `npm.cmd` (hoặc kích hoạt `RemoteSigned` cho CurrentUser). |
| Git | `2.54.0.windows.1` | Sẵn sàng cho quản lý phiên bản & branch theo Milestone. |
| **Docker / Docker Desktop** | **Chưa cài đặt** | **Điểm cần chốt trước M1:** Kiến trúc mục tiêu dùng PostgreSQL + Redis trong Docker. |
| **PostgreSQL & Redis cục bộ** | **Chưa cài đặt** | **Không chấp nhận dùng mock API hay `localStorage` thay DB.** Cần cài Docker Desktop (khuyến nghị) HOẶC cài PostgreSQL 16 Windows + Memurai/Redis (hoặc dùng cloud PostgreSQL/Redis dev). |

---

### 1.3. Phân tích khả thi các trụ cột gameplay đặc thù

1. **Hệ thống Tính cách cá 12 loại + Khí chất động + Tính cách ẩn:**
   - *Thách thức:* Tránh rơi vào bẫy "gắn nhãn trang trí" (cosmetic label).
   - *Giải pháp khả thi:* Biểu diễn tính cách thành **Vector hành vi định lượng** (`feedingAffinity`, `aggressionWeight`, `curiosityRadius`, `schoolingFactor`, `stressResilience`, `battleTargetPolicy`, `skillTriggerBias`, `exhibitionGrace`). Cả bộ mô phỏng AI bơi trong Phaser 3, bộ mô phỏng offline ở NestJS và bộ máy Auto Battle đều đọc trực tiếp cùng bộ trọng số này từ `packages/game-core`.

2. **Mô phỏng cá phát triển khi Offline (Offline Catch-up Simulation):**
   - *Thách thức:* Chạy cronjob mỗi phút cho 100.000 cá thể sẽ giết chết CPU và database.
   - *Giải pháp khả thi:* Áp dụng mô hình **Lazy Deterministic Catch-up Simulation**. Khi người chơi mở hồ, thăm hồ bạn, cho ăn, lai tạo hoặc vào trận, server tính `deltaTime = now - last_simulated_at`, chia thành các bước rời rạc (ví dụ bước 15 phút, tối đa xử lý gộp đến 7 ngày), áp dụng lịch cho ăn tự động (*Auto-Feed Schedule*), cập nhật chất lượng nước, độ đói, sức khỏe, khí chất, tuổi trưởng thành trong **1 transaction duy nhất** và ghi lại `last_simulated_at = now`. Đạt độ chính xác toán học cao mà tải server bằng $O(1)$ theo người chơi đang hoạt động.

3. **10 loài cá thuần Việt không dùng chung 1 khuôn đổi màu:**
   - *Thách thức:* Sản xuất thủ công 10 loài × 6 animation × 3 biến thể hình thái = hàng trăm bộ asset nếu làm frame-by-frame truyền thống.
   - *Giải pháp khả thi:* Thiết kế **Hệ thống Rig 2.5D Đa Lớp theo Giải Phẫu Loài (Species Anatomy Rig)** gồm tối thiểu 7–9 bộ phận tách biệt (đầu/râu, thân trên, thân dưới, vây lưng, vây ngực, vây bụng, vây hậu môn, đuôi, lớp hoa văn). Mỗi loài có **bộ khung xương & hình học riêng biệt hoàn toàn** (ví dụ: Cá trê thân thuôn dẹp có 4 đôi râu dài uốn sóng; Cá lia thia vây xòe rộng dáng chiến binh; Cá vàng thân tròn đuôi bướm; Cá lóc thân dài đầu dẹt săn mồi). Biến thể màu sắc và hoa văn được render qua **Shader / Multi-layer Tinting + Pattern Mask**, giúp mở rộng loài #11+ chỉ bằng dữ liệu JSON + bộ texture bộ phận mới mà không cần sửa code gameplay.

4. **Auto Battle 60–120 giây đồng bộ & chống gian lận:**
   - *Giải pháp khả thi:* **Server-Authoritative Deterministic Tick Simulation** chạy ở tần số `10 ticks/giây` (100 ms/tick) với PRNG có seed (`Mulberry32` / `Xoroshiro128**`). Trận đấu được mô phỏng xong trên server trong `< 5 ms`, lưu kết quả + `battle_seed` + `timeline_events` vào PostgreSQL, trả về client để Phaser 3 phát lại (*playback*) mượt mà 60 FPS kèm hiệu ứng kỹ năng, hỗ trợ tua 1x/2x và xem Replay bất kỳ lúc nào.

---

## 2. SỔ ĐĂNG KÝ RỦI RO KỸ THUẬT & PHƯƠNG ÁN XỬ LÝ (RISK REGISTER)

| Mã | Rủi ro | Mức tác động | Xác suất | Nguyên nhân gốc | Phương án phòng ngừa & Xử lý (Mitigation) |
|---|---|---|---|---|---|
| **R-01** | **Thiếu PostgreSQL/Redis tại máy dev cục bộ** | Cao | **Chắc chắn (Hiện hữu)** | Máy hiện chỉ có Node 22 & Git, chưa có Docker/Postgres/Redis. | Chốt trước M1: Cài Docker Desktop + `docker-compose.yml` chuẩn (Postgres 16 + Redis 7), hoặc cung cấp connection string PostgreSQL/Redis thật. Thiết lập `env.example` và script kiểm tra kết nối DB trước khi khởi động API. |
| **R-02** | **Nhân bản cá / Nhân bản Vàng khi giao dịch hoặc race condition** | **Nghiêm trọng** | Trung bình | Người chơi gửi đồng thời 2 request (bán chợ + lai tạo, hoặc mua cùng 1 listing, hoặc 2 request rút tiền). | 1) Mọi `fish_instances` có `lock_state` + `version` (Optimistic Lock).<br>2) Mọi giao dịch kinh tế & chuyển quyền sở hữu chạy trong `Prisma.$transaction` kèm `SELECT ... FOR UPDATE` sắp xếp cố định theo UUID (tránh deadlock).<br>3) Bắt buộc `Idempotency-Key` header lưu trên Redis/DB.<br>4) Mọi biến động số dư ghi vào `currency_transactions` theo nguyên tắc sổ cái bất biến (*append-only ledger*). |
| **R-03** | **Lệch đồng bộ giữa mô phỏng Offline và hành động Realtime** | Cao | Trung bình | Client hiển thị chỉ số cũ trong lúc nước đã bẩn hoặc cá đã đến giờ tự động ăn, gây lỗi thao tác hoặc lách giới hạn. | Server luôn chạy `SimulationService.catchUpAquarium(aquariumId)` trước mọi mutation (cho ăn, chăm sóc, vào trận, bán cá). Client nhận snapshot mới nhất + timestamp đồng bộ định kỳ qua WebSocket. |
| **R-04** | **Nghẽn cổ chai sản xuất Art 2.5D cho 10 loài & 30 biến thể** | Cao | Cao | Vẽ tay frame-by-frame cho 10 loài + 6 trạng thái animation vượt thời gian MVP. | Giai đoạn M1–M2 dùng kiến trúc **Layered SVG/PNG Vector-Painted Parts + Procedural Spine/Wave Deformation trên Phaser 3** (mỗi loài có bộ phận hình thái giải phẫu riêng vẽ sắc nét, có bóng đổ & ánh sáng 2.5D), đồng thời chuẩn hóa format atlas để đội 2.5D Artist thay thế/nâng cấp Spine 2D thương mại mà không đụng code. |
| **R-05** | **Hiệu năng WebGL/FPS giảm trên Mobile tầm trung** | Cao | Trung bình | Quá nhiều cá + particle bong bóng + shader nước caustic + DOM overlay React render lại liên tục. | 1) Tách hoàn toàn vòng lặp 60 FPS của Phaser khỏi React state (chỉ bắn sự kiện UI ở tần suất thấp qua EventBus).<br>2) Giới hạn mật độ hiển thị hợp lý theo dung tích hồ.<br>3) Tạo 3 mức đồ họa (Thấp/Trung bình/Cao) tự động tắt/giảm shader nước và particle trên thiết bị yếu.<br>4) Texture Atlas packing để giảm Draw Calls (`< 30 draw calls/frame`). |
| **R-06** | **Lạm phát tiền tệ & sụp đổ giá Chợ cá (Economy Collapse)** | Cao | Cao | Người chơi lai tạo vô hạn và bán cá tràn ngập chợ, hoặc Vàng chỉ có nguồn sinh mà thiếu nguồn tiêu. | 1) Giới hạn số lần sinh sản (*fertility_charges*) và thời gian hồi phục (*breeding_cooldown*) theo loài.<br>2) Hệ thống **Cận huyết (Wright's $F$)** ngăn nhân giống vô tội vạ.<br>3) Thuế sàn 5–8% + phí đăng bán + tiêu hao thức ăn cao cấp/bảo trì lọc/nâng cấp hồ.<br>4) Cơ chế "Phóng sinh sinh thái" (đổi cá dư thừa lấy Điểm Sinh Thái & Mảnh Gen — vừa tạo sink nguồn cung cá, vừa mang ý nghĩa văn hóa Việt). |
| **R-07** | **Hệ thống Tính cách bị "vô hình" hoặc quá rối cho người chơi mới** | Trung bình | Trung bình | 12 tính cách + phụ + khí chất + ẩn có thể khiến người mới bị ngợp hoặc không nhận ra sự khác biệt. | 1) Trong hồ 2.5D: có **biểu cảm bong bóng suy nghĩ (thought icon)** và chuyển động trực quan (cá Nhút nhát nấp sau cây thủy sinh; cá Hung hăng đuổi cá khác; cá Tò mò bơi lại sát con trỏ/ngón tay).<br>2) Hiển thị rõ phần trăm tác động thực tế trên UI chi tiết cá và nhật ký trận đấu.<br>3) Tiến trình mở khóa nhận thức theo chiều sâu: M1 giới thiệu tính cách chính, M2 mở khóa khí chất động & tính cách ẩn. |
| **R-08** | **Gacha bị coi là Pay-to-Win hoặc bất minh bạch** | Cao | Trung bình | Người chơi nghi ngờ tỷ lệ quay bị can thiệp hoặc cá UR áp đảo hoàn toàn. | 1) Công khai bảng xác suất & lịch sử quay đầy đủ.<br>2) Sử dụng CSPRNG phía server + ghi log seed/audit.<br>3) Giới hạn trần chênh lệch chỉ số nền giữa N và UR ở mức hợp lý (UR chỉ vượt ~25–30% base stat so với N cùng cấp, nhưng N/R có thể vượt qua nhờ gen hoàn hảo, tính cách ẩn, độ gắn kết Bond và khắc chế đội hình). |
| **R-09** | **Gian lận Auto Battle / Giả mạo kết quả phía Client** | Cao | Trung bình | Client chỉnh sửa memory hoặc gửi payload thắng trận giả. | Client **không bao giờ** gửi kết quả thắng/thua. Client chỉ gửi yêu cầu "Bắt đầu trận đấu với đội hình `[fish1, fish2, fish3]`". Server xác thực quyền sở hữu + trạng thái khóa, tự chạy mô phỏng trận đấu, lưu DB và trả về Replay Script để client phát hình. |
| **R-10** | **Phình phả hệ & Truy vấn đệ quy chậm (Pedigree Explosion)** | Trung bình | Thấp | Khi cá đạt đời F20+, truy vấn cây tổ tiên sâu nhiều cấp có thể làm chậm bước kiểm tra cận huyết. | Tính hệ số cận huyết Wright's $F$ trên **5 thế hệ gần nhất** (đủ chính xác về mặt di truyền học vì đóng góp từ đời thứ 6 trở đi $< 0.001$), lưu cache tổ tiên 5 đời dạng mảng UUID tối ưu + chỉ mục GIN hoặc bảng `fish_ancestry_closure` có độ sâu tối đa 5. |

---

## 3. KẾT LUẬN KHẢ THI
Dự án **THỦY TỘC – Huyền Thoại Cá Việt** hoàn toàn **KHẢ THI VỀ MẶT KỸ THUẬT VÀ THƯƠNG MẠI** với kiến trúc Modular Monolith + Engine 2.5D Phaser 3 + Cơ sở dữ liệu PostgreSQL quan hệ chuẩn hóa. Điều kiện tiên quyết duy nhất về hạ tầng trước khi khởi động Milestone 1 là thiết lập môi trường **PostgreSQL 16 + Redis 7 thật** (ưu tiên qua Docker Desktop) để bảo đảm tuân thủ tuyệt đối nguyên tắc không dùng mock/localStorage.
