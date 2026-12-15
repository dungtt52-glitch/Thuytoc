# BÁO CÁO THIẾT KẾ & KIẾN TRÚC TỔNG THỂ (PHASE 0)
## THỦY TỘC – HUYỀN THOẠI CÁ VIỆT (V1.1)

| Thuộc tính | Thông tin |
|---|---|
| **Tên dự án** | THỦY TỘC – Huyền Thoại Cá Việt |
| **Thể loại** | Aquarium Simulator + Collection RPG (Hybrid Thư giãn & Cạnh tranh) |
| **Đồ họa & Nền tảng** | 2.5D (Phaser 3 + React + TypeScript) · Web PC & Mobile Responsive |
| **Kiến trúc Backend** | Node.js + NestJS Modular Monolith (17 Modules) + PostgreSQL 16 (Prisma) + Redis 7 |
| **Phạm vi gói báo cáo** | Đầy đủ 10/10 hạng mục đầu ra đầu tiên (Phần 16 – Master Prompt V1.1) |
| **Ngày đóng gói** | 15/12/2026 |
| **Trạng thái** | Hoàn thiện hồ sơ Phase 0 – Chờ duyệt khởi động Milestone 1 |

---

## MỤC LỤC TỔNG THỂ

1. [PHẦN 1. PHÂN TÍCH TÍNH KHẢ THI](#phan-1)
2. [PHẦN 2. GAME DESIGN DOCUMENT (GDD) HOÀN CHỈNH](#phan-2)
3. [PHẦN 3. TECHNICAL DESIGN DOCUMENT (TDD)](#phan-3)
4. [PHẦN 4. DATABASE ERD & POSTGRESQL SCHEMA (42 BẢNG)](#phan-4)
5. [PHẦN 5. CẤU TRÚC THƯ MỤC DỰ ÁN (MONOREPO)](#phan-5)
6. [PHẦN 6. API SPECIFICATION (REST v1 & WEBSOCKET)](#phan-6)
7. [PHẦN 7. UI/UX BLUEPRINT 2.5D & DESIGN SYSTEM](#phan-7)
8. [PHẦN 8. DANH SÁCH ASSET CẦN SẢN XUẤT](#phan-8)
9. [PHẦN 9. KẾ HOẠCH TRIỂN KHAI MVP (3 MILESTONE)](#phan-9)
10. [PHẦN 10. RỦI RO KỸ THUẬT & PHƯƠNG ÁN XỬ LÝ](#phan-10)
11. [PHỤ LỤC: CÁC ĐIỂM CẦN CHỐT TRƯỚC MILESTONE 1](#phu-luc)

---

<a id="phan-1"></a>

## PHẦN 1. PHÂN TÍCH TÍNH KHẢ THI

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

### Kết luận tính khả thi

Dự án **THỦY TỘC – Huyền Thoại Cá Việt** hoàn toàn **KHẢ THI VỀ MẶT KỸ THUẬT VÀ THƯƠNG MẠI** với kiến trúc Modular Monolith + Engine 2.5D Phaser 3 + Cơ sở dữ liệu PostgreSQL quan hệ chuẩn hóa. Điều kiện tiên quyết duy nhất về hạ tầng trước khi khởi động Milestone 1 là thiết lập môi trường **PostgreSQL 16 + Redis 7 thật** (ưu tiên qua Docker Desktop) để bảo đảm tuân thủ tuyệt đối nguyên tắc không dùng mock/localStorage.

---

<a id="phan-2"></a>

## PHẦN 2. GAME DESIGN DOCUMENT (GDD) HOÀN CHỈNH

### 1. TẦM NHÌN, CORE LOOP & 7 TRIẾT LÝ THIẾT KẾ

#### 1.1. Tầm nhìn sản phẩm
**THỦY TỘC** là thế giới nuôi cá cảnh thuần Việt sống động, nơi mỗi con cá không phải là một thẻ bài vô hồn mà là một **sinh thể có ngoại hình độc bản, tính cách bẩm sinh, khí chất biến đổi, phả hệ nhiều đời và mối quan hệ xã hội trong hồ**. Người chơi có thể thư giãn ngắm đàn cá bơi lội, chăm sóc hệ sinh thái nước, lai tạo ra dòng cá mang dấu ấn trại giống của riêng mình, hoặc rèn luyện đội hình 3 cá bước vào đấu trường Auto Battle và giao thương tự do trên Chợ Thủy Tộc.

#### 1.2. Vòng lặp gameplay (Core / Meta / Long-term Loops)
```mermaid
flowchart LR
    subgraph CoreLoop["Vòng lặp Ngắn hạn (5-15 phút/ngày)"]
        A["Ngắm hồ 2.5D & Kiểm tra sinh thái"] --> B["Cho ăn & Chăm sóc theo tính cách"]
        B --> C["Tăng Bond, Thể trạng & Mở khóa Tính cách ẩn"]
        C --> D["Đấu PvE / Boss / Nhiệm vụ ngày"]
        D --> E["Nhận Vàng, Thức ăn, Vé Gacha, Điểm Sinh Thái"]
        E --> A
    end
    subgraph MetaLoop["Vòng lặp Trung hạn (Hàng tuần)"]
        F["Gacha cá giống & Sưu tầm biến thể"] --> G["Lai tạo 8 gen & Kiểm soát cận huyết"]
        G --> H["Nuôi cá con trưởng thành & Khám phá phả hệ"]
        H --> I["Xây đội hình 3 cá khắc chế tính cách"]
        I --> J["Leo hạng PvP Ranked & Triển lãm"]
    end
    subgraph SocialLoop["Vòng lặp Dài hạn (Thương mại & Cộng đồng)"]
        K["Xây dựng Dòng cá độc quyền (Signature Bloodline)"] --> L["Giao dịch / Đấu giá trên Chợ Thủy Tộc"]
        L --> M["Thăm hồ bạn bè, Tặng thức ăn, Thách đấu"]
        M --> N["Nâng cấp Hồ cảnh quan Việt & Sưu tầm 100% Bách Khoa"]
    end
    E --> F
    J --> K
```

#### 1.3. Thực thi 7 triết lý thiết kế
1. **Thích ngắm cá ngay cả khi không chiến đấu:** AI bơi 2.5D phân tầng độ sâu (đáy – giữa – mặt nước), tương tác khi chạm tay/con trỏ, bong bóng cảm xúc, ánh sáng caustic mặt nước và âm thanh suối/bong bóng êm dịu.
2. **Mỗi con cá có danh tính & câu chuyện riêng:** UUID duy nhất, biệt danh, ngày sinh, nguồn gốc (Gacha / Lai tạo tại trại ai / Quà khởi đầu), nhật ký trưởng thành, nhật ký biến đổi khí chất và cây phả hệ.
3. **Tạo dòng cá độc quyền:** Kết hợp 8 nhóm gen (trội/lặn/đột biến) + nhãn dòng giống (*Bloodline Tag*) ghi nhận người lai tạo đầu tiên (`breeder_id`) cho phép người chơi nổi danh như nghệ nhân lai tạo cá Lia thia rồng hay Cá chép ngũ sắc.
4. **Độ hiếm không quyết định tất cả:** Chênh lệch chỉ số gốc giữa `N` và `UR` bị giới hạn trần hợp lý (`N = 1.00x`, `R = 1.07x`, `SR = 1.14x`, `SSR = 1.22x`, `UR = 1.30x`). Gen `VitalGene`/`CombatGene` hạng S, Tính cách ẩn, Độ gắn kết `Bond`, Thể trạng `Condition` tối ưu và khắc chế đội hình có thể giúp một con cá R/SR thuần dưỡng đánh bại cá UR nuôi cẩu thả.
5. **Không Pay-to-Win:** Ngọc không mua trực tiếp chỉ số sức mạnh; toàn bộ tài nguyên nuôi dưỡng, mảnh cá, vé gacha và gen hiếm đều đạt được qua gameplay, lai tạo và giao dịch chợ tự do.
6. **Dễ vào – Sâu khi gắn bó:** 5 phút đầu chỉ cần thả cá, cho ăn, ngắm tương tác. Sau tuần 1 mở sâu vào cân bằng sinh thái hồ, khí chất, phả hệ 8 gen và chiến thuật Auto Battle theo hành vi tính cách.
7. **Bản sắc sinh vật & văn hóa Việt Nam:** 10 loài cá gắn liền ký ức sông ngòi, đồng ruộng và thú chơi cá cảnh Việt Nam; hồ trang trí bằng lũa tràm, đá tai mèo, sen súng, lục bình, gốm Bát Tràng / Chu Đậu và cơ chế "Phóng sinh sinh thái".

---

### 2. THẾ GIỚI 10 LOÀI CÁ THUẦN VIỆT (DATA-DRIVEN CONFIG)

Mọi loài cá được nạp hoàn toàn từ dữ liệu cấu hình (`fish_species` & `packages/game-data/species/*.json`). Thêm loài mới không phải sửa bất kỳ dòng code logic chiến đấu hay chăm sóc nào.

#### 2.1. Bảng tổng hợp 10 loài cá khởi đầu

| # | Mã loài (`species_id`) | Tên Việt & Nguồn cảm hứng sinh học | Tầng bơi & Hình thái 2.5D đặc trưng | Thông số môi trường tối ưu | Vai trò chiến đấu | Kỹ năng Chủ động (Active) & Bị động (Passive) | Biến thể màu sắc & hình thái (M2: 30+ biến thể) |
|---|---|---|---|---|---|---|---|
| 1 | `vn_lia_thia` | **Cá Lia Thia** (*Betta splendens / smaragdina* – cá chọi đồng bằng sông Cửu Long) | Tầng mặt–giữa; thân thon mảnh, vây lưng/hậu môn/đuôi xòe rộng lụa mềm, phồng mang khi kích động | 25–29°C · WQ≥70 · ≥15L · Lãnh thổ cao | **Striker (Đấu sĩ đơn mục tiêu)** | **Chủ động – Phồng Mang Xung Kích:** Lao tới cắn chí mạng mục tiêu thấp máu nhất, gây *Xuất huyết* 2 lượt.<br>**Bị động – Chiến Ý Đồng Bằng:** Tăng +15% CRIT khi chiến đấu một mình hoặc khi máu <50%. | *Màu:* Xanh ánh kim đồng, Đỏ huyết long, Koi Nemo Việt.<br>*Hình thái:* Đuôi Phướn (Veiltail), Đuôi Trăng (Halfmoon), Đuôi Vương Miện (Crowntail). |
| 2 | `vn_ca_loc` | **Cá Lóc** (*Channa striata* – cá quả đồng ruộng, kẻ săn mồi đỉnh sinh thái nước ngọt) | Tầng đáy–giữa; thân hình trụ dài mạnh mẽ, đầu dẹt giống đầu rắn, hàm rộng, vây lưng kéo dài suốt thân | 24–30°C · WQ≥55 · ≥45L · Ăn thịt (cẩn thận với cá nhỏ!) | **Bruiser / Assassin (Săn mồi bộc phát)** | **Chủ động – Đớp Chớp Nhoáng:** Phục kích tăng tốc tức thì, gây sát thương lớn + *Choáng* 1.5s.<br>**Bị động – Bản Năng Săn Đêm:** Gây thêm +18% sát thương lên mục tiêu có SPD thấp hơn hoặc đang dính debuff. | *Màu:* Lóc đồng vằn nâu, Lóc bông ánh lam, Lóc hoàng kim (đột biến).<br>*Hình thái:* Vây lưng cao, Thân dài lực lưỡng, Đầu vảy rồng. |
| 3 | `vn_ro_dong` | **Cá Rô Đồng** (*Anabas testudineus* – nổi tiếng sức sống mãnh liệt, có cơ quan mê lộ leo bờ khi mưa) | Tầng giữa–đáy; thân bầu dục dày, vảy cứng ánh lục đồng, vây lưng có gai sắc, chấm đen sau nắp mang | 22–31°C · WQ≥40 (rất khỏe) · ≥20L · Dễ thích nghi | **Vanguard / Tank (Tiên phong kiên cường)** | **Chủ động – Gai Lưng Phản Đòn:** Dựng toàn bộ gai vây tạo giáp theo %HP và phản lại 30% sát thương nhận vào trong 5s.<br>**Bị động – Vượt Vũ Môn:** 1 lần/trận khi HP tụt dưới 20%, hồi 18% HP và giải 1 hiệu ứng xấu. | *Màu:* Rô mề xanh rêu, Rô đồng vàng nghệ, Rô bạch tạng mắt hồng.<br>*Hình thái:* Gai lưng rậm, Thân tròn mập (Rô mề), Vảy giáp dày. |
| 4 | `vn_ca_sac` | **Cá Sặc** (*Trichopodus trichopterus / pectoralis* – cá sặc rằn, sặc bướm miệt vườn Nam Bộ) | Tầng giữa; thân dẹt bên hình lá liễu, đặc trưng **đôi vây bụng biến thành sợi râu mảnh dài** để thăm dò | 24–29°C · WQ≥65 · ≥25L · Ôn hòa, thích cây thủy sinh | **Controller (Khống chế & Nhịp điệu)** | **Chủ động – Vũ Điệu Sợi Tơ:** Quất dòng nước xoáy bằng đôi tia vây dài, làm *Giảm SPD* 25% và *Mất tập trung* 2 kẻ địch.<br>**Bị động – Cảm Ứng Dòng Chảy:** Tăng RES +15% và +10% né tránh khi đứng sau đồng minh. | *Màu:* Sặc bướm lam ngọc, Sặc rằn cổ điển, Sặc hoàng yến.<br>*Hình thái:* Tia râu dài đôi, Vây lưng lụa cong, Thân ánh xà cừ. |
| 5 | `vn_ca_bong` | **Cá Bống** (*Oxyeleotris marmorata / Glossogobius* – cá bống tượng, bống cát gắn với ca dao Việt) | Tầng đáy; đầu to tròn, mắt nhô cao quan sát lên trên, hai vây lưng tách biệt, đậu trên đá/lũa cực đáng yêu | 23–28°C · WQ≥65 · ≥25L · Đáy hồ có đá/hang trú | **Disruptor / Ambush Tank (Phục kích đáy hồ)** | **Chủ động – Bùn Cát Che Mắt:** Quẫy cát đáy tạo màn sương giảm độ chính xác đối thủ và *Khiêu khích* 3s.<br>**Bị động – Ẩn Mình Đáy Sông:** Giảm 20% sát thương nhận vào trong 12 giây đầu trận hoặc khi đứng yên nạp kỹ năng. | *Màu:* Bống cát vân đá, Bống tượng cẩm thạch, Bống dừa vây đỏ.<br>*Hình thái:* Mắt lồi ngọc, Vây ngực quạt rộng, Đốm cẩm thạch sâu. |
| 6 | `vn_bay_mau` | **Cá Bảy Màu** (*Poecilia reticulata* – dòng thuần dưỡng phổ biến khắp mọi nhà Việt Nam, bơi đàn rực rỡ) | Tầng mặt; thân nhỏ nhắn linh hoạt, đuôi tam giác/quạt rực sắc cầu vồng, bơi theo đàn tạo sinh khí | 22–28°C · WQ≥70 · ≥15L · Sống đàn rất tốt | **Support / Speed Buffer (Hỗ trợ tốc độ)** | **Chủ động – Sóng Sắc Cầu Vồng:** Bơi lượn lan tỏa ánh sáng tăng +20% SPD và hồi nhẹ HP cho cả đội hình trong 5s.<br>**Bị động – Sức Mạnh Bầy Đàn:** Mỗi đồng minh còn sống tăng thêm +6% tốc độ hồi năng lượng kỹ năng. | *Màu:* Full Red Việt, Rồng Xanh (Blue Dragon), Cờ Đỏ Sao Vàng (dòng lai quý).<br>*Hình thái:* Đuôi Quạt (Delta), Đuôi Tai Voi (Dumbo Ear), Đuôi Kiếm (Swordtail). |
| 7 | `vn_ca_chep` | **Cá Chép** (*Cyprinus carpio* – biểu tượng Cá Chép Hóa Rồng, ông Công ông Táo và ao làng Bắc Bộ) | Tầng giữa–đáy; thân dày uy nghi, vảy lớn đều tăm tắp, có 2 cặp râu ngắn quanh miệng, dáng bơi khoan thai | 18–27°C · WQ≥75 · ≥50L · Cần hồ rộng & lọc mạnh | **Core Bruiser / Leader (Chủ lực toàn diện)** | **Chủ động – Long Môn Sóng Lớn:** Tạo cột nước cuộn gây sát thương diện rộng và tăng +12% ATK cho đồng minh.<br>**Bị động – Khí Chất Hóa Rồng:** Mỗi lần đồng minh hoặc bản thân tung kỹ năng, tích 1 tầng *Long Khí* (tối đa 5 tầng, tăng ATK & DEF). | *Màu:* Chép đỏ son sông Hồng, Chép Tam Sắc (Sanke Việt), Chép Bạch Kim ánh vàng.<br>*Hình thái:* Vây Bướm dài (Butterfly), Vảy Gương (Doitsu), Đầu Đỏ Tròn (Tancho). |
| 8 | `vn_ca_vang` | **Cá Vàng** (*Carassius auratus* – thú chơi cá cảnh truyền thống trong chậu sành/bể kính Việt) | Tầng giữa; thân bầu tròn phúc hậu, đuôi kép chia thùy thướt tha, chuyển động lắc lư uyển chuyển | 18–25°C · WQ≥75 · ≥35L · Ưa nước mát, sạch | **Healer / Aura Support (Hồi phục & Tịnh hóa)** | **Chủ động – Ngọc Lộ Dưỡng Sinh:** Phun chuỗi bong bóng ánh kim hồi HP cho đồng minh thấp máu nhất và giải 1 debuff.<br>**Bị động – Phúc Khí An Hòa:** Giảm 10% sát thương chí mạng mà toàn đội phải chịu; tăng điểm Triển lãm. | *Màu:* Cam hoàng kim, Đỏ trắng Lưu Kim, Ngũ hoa (Calico).<br>*Hình thái:* Đuôi Bướm 3 thùy, Bướu Đầu Lân (Oranda), Mắt Bóng Nước nhẹ. |
| 9 | `vn_thien_duong` | **Cá Thiên Đường** (*Macropodus opercularis* – cá cờ bản địa Việt Nam, một trong những loài cá cảnh đầu tiên của thế giới có nguồn gốc Đông Á/Việt Nam) | Tầng mặt–giữa; thân dẹt có sọc đứng đỏ-lam xen kẽ rực rỡ, vây lưng & vây hậu môn kéo nhọn dài, đuôi chẻ đôi như ngọn cờ | 20–29°C · WQ≥60 · ≥20L · Khỏe, có cá tính mạnh | **Tactical Striker / Debuffer (Đấu sĩ chiến thuật)** | **Chủ động – Kỳ Vây Liệt Phong:** Xoay thân phóng luồng khí nước xuyên mục tiêu, gây *Phá Giáp* (-25% DEF) 4s.<br>**Bị động – Hồn Cờ Bản Địa:** Khi tung kỹ năng, nhận 1 lớp khiên hấp thụ sát thương và tăng tốc độ đánh tiếp theo. | *Màu:* Cờ Đỏ Lam cổ điển, Cờ Đen Huyền (Concolor), Cờ Bạch Kim.<br>*Hình thái:* Đuôi Chẻ Nhọn dài, Sọc Cờ sắc nét, Tia vây phượng. |
| 10 | `vn_ca_tre` | **Cá Trê** (*Clarias macrocephalus* – cá trê vàng đồng bằng, sống tầng đáy, có 4 đôi râu dài đặc trưng) | Tầng đáy; da trơn bóng không vảy, thân thuôn dài uốn lượn kiểu lươn nhẹ, đầu dẹt với **4 cặp râu dài** quét đáy tìm thức ăn | 22–31°C · WQ≥45 · ≥35L · Khỏe, ưa bóng râm/lũa | **Sustain Tank / Drain Bruiser (Hút máu & Lì đòn)** | **Chủ động – Bão Râu Quét Đáy:** Quật mạnh 8 sợi râu gây sát thương 2 mục tiêu tuyến đầu và hồi lại 35% sát thương gây ra thành HP.<br>**Bị động – Da Trơn Khó Bắt:** Giảm 30% thời lượng hiệu ứng *Choáng/Trói* và tự hồi 2% HP mỗi 5 giây. | *Màu:* Trê vàng đồng bằng, Trê đen tuyền, Trê bạch ngọc (hiếm).<br>*Hình thái:* Râu dài uyển chuyển, Da ánh kim mượt, Vây lưng liền dải. |

#### 2.2. Chuẩn phân bổ loài cho các Milestone
- **Milestone 1 (3 loài đại diện 3 tầng nước & 3 hình thái giải phẫu khác hẳn nhau):**
  1. `vn_lia_thia` (**Cá Lia Thia** – tầng mặt/giữa, vây lụa, tính cách rõ rệt).
  2. `vn_ca_vang` (**Cá Vàng** – tầng giữa, thân tròn đuôi kép, ôn hòa dễ quan sát ăn/ngắm).
  3. `vn_ca_tre` (**Cá Trê** – tầng đáy, da trơn 4 cặp râu dài, chứng minh rõ rệt 100% không dùng chung khuôn cá đổi màu!).
- **Milestone 2:** Mở đủ cả **10 loài** và tối thiểu **30 biến thể ngoại hình** (3 biến thể chuẩn/hiếm mỗi loài).

---

### 3. HỆ THỐNG CÁ THỂ ĐỘC LẬP (FISH INSTANCE)

Mỗi con cá có `fish_id` (UUID v7), chỉ thuộc 1 `owner_id` tại mọi thời điểm.
- **Thuộc tính lõi:** `fish_id`, `species_id`, `owner_id`, `breeder_id`, `nickname`, `rarity` (`N/R/SR/SSR/UR`), `level` (1–50), `xp`, `age_hours`, `life_stage` (`FRY` 0–24h, `JUVENILE` 24–72h, `ADULT` 72h+, `ELDER` >2160h – không chết già mà thành cá lão luyện tăng điểm Triển lãm!), `gender` (`MALE`, `FEMALE`), `fertility_charges` (3–6 lần tùy loài/rarity), `breeding_cooldown_until`.
- **Chỉ số sinh học động (0–100):**
  - `health`: Sức khỏe tổng thể (sàn an toàn khi offline: không tụt dưới `15`, không bao giờ chết vĩnh viễn).
  - `hunger`: Độ no (`100` = no đủ, `0` = đói lả; tụt theo tốc độ trao đổi chất loài + tính cách).
  - `mood`: Tâm trạng (chịu tác động bởi môi trường, tương tác người chơi, quan hệ với bạn cùng hồ).
  - `condition`: Thể trạng tổng hợp (trung bình có trọng số của `health`, `hunger`, `mood`, `water_quality` — ảnh hưởng trực tiếp tới 85%–110% hiệu suất chiến đấu và tốc độ lên màu).
  - `bond` (0–1000, chia 5 mốc *Xa lạ → Quen hơi → Tin cậy → Gắn bó → Tri kỷ*): tăng khi cho ăn đúng sở thích, vuốt ve/tương tác, giữ hồ sạch, mang đi thi đấu. Mốc *Tri kỷ* mở khóa danh hiệu và +8% chỉ số tổng.
- **Chống nhân bản:** Mọi thao tác chuyển chủ sở hữu, lai tạo, đăng chợ, vào trận đều kiểm tra trạng thái khóa (`lock_state`: `FREE`, `MARKET`, `AUCTION`, `TRADE`, `BATTLE`, `BREEDING`) trong transaction mức nguyên tử.

---

### 4. HỆ THỐNG TÍNH CÁCH CÁ (SIGNATURE FEATURE)

Mỗi cá thể mang cấu trúc 4 lớp tính cách hoàn chỉnh:
1. **Tính cách bẩm sinh chính (`primary_personality`):** 1 trong 12 tính cách cơ bản, cố định suốt đời (có thể sinh biến thể hiếm *Exalted* từ di truyền).
2. **Đặc điểm tính cách phụ (`secondary_trait`):** 1 trong 12 tính cách (khác chính) với cường độ `40%`, tạo ra $12 \times 11 = 132$ tổ hợp tính cách nền.
3. **Khí chất hiện tại (`current_temperament`):** Hệ tọa độ 2 trục liên tục `[-100, +100]` gồm:
   - **Trục Năng lượng (`vitality_axis`):** *Ủ rũ (-100)* ↔ *Điềm đạm (0)* ↔ *Hưng phấn (+100)*
   - **Trục Xã hội (`social_axis`):** *Cảnh giác/Căng thẳng (-100)* ↔ *Cân bằng (0)* ↔ *Hòa hợp/Tin cậy (+100)*
   - Khí chất bị **giới hạn độ lệch (Bounded Drift)** quanh "điểm neo bẩm sinh" của tính cách chính ($\pm 45$ điểm) để một con cá *Nhút nhát* có thể trở nên *Dạn dĩ ấm áp* khi được chăm tốt, nhưng không bao giờ biến thành kẻ *Hung hăng điên cuồng*. Mọi lần chuyển ngưỡng khí chất đều ghi vào `personality_history`.
4. **Tính cách ẩn (`hidden_trait`):** Xác suất xuất hiện ở **mọi cấp hiếm** (`N: 18%`, `R: 20%`, `SR: 22%`, `SSR: 25%`, `UR: 28%` — cố tình giữ tỷ lệ cao ở N/R để người chơi có cơ hội tìm thấy "cá bình dân thiên tài"!). Ban đầu ở trạng thái `LOCKED`, được khai mở khi hoàn thành điều kiện tự nhiên (đạt Bond mốc 2, thắng 5 trận, trải qua 3 lần thay đổi khí chất tích cực, hoặc ăn đúng thức ăn yêu thích 10 lần). Ví dụ 8 tính cách ẩn tiêu biểu: *Bất Khuất* (tăng DEF khi máu thấp), *Thần Tốc Bẩm Sinh* (+10% SPD), *Nhạy Cảm Môi Trường* (+25% điểm Sinh Thái khi nước >90), *Linh Hồn Triển Lãm* (+20% điểm sắc đẹp), *Thủ Lĩnh Đàn* (+6% Mood cho cả hồ), *Bậc Thầy Học Lỏm* (+25% tốc độ học kỹ năng), *Tâm Thái Tĩnh Lặng* (miễn nhiễm giảm Mood do chật chội), *Sát Thủ Ngầm* (+12% CRIT lên mục tiêu full máu).

#### 4.1. Ma trận tác động gameplay định lượng của 12 Tính cách cơ bản

| # | Tính cách | Tiếp nhận thức ăn | Phản ứng chăm sóc | Hòa hợp bạn hồ | Thích nghi môi trường | Tốc độ lên kỹ năng | Hành vi Auto Battle (AI Policy) | Điểm Triển lãm | Tốc độ tăng Bond |
|---|---|---|---|---|---|---|---|---|---|
| 1 | **Aggressive (Hung hăng)** | Ăn nhanh, tranh mồi (+15% đạm hiệu quả) | Quẫy mạnh nếu chạm đột ngột; thích tương tác năng động | Kém (-20 với cá Nhút nhát/Hung hăng khác) | Trung bình | +10% kỹ năng công | Ưu tiên đánh mục tiêu yếu máu/gần nhất; **+10% ATK, -5% DEF** | -5% thanh lịch, +15% uy dũng | Chậm ban đầu (-10%), tăng mạnh khi thắng trận |
| 2 | **Shy (Nhút nhát)** | Đợi cá khác ăn xong mới ăn; cần rải mồi gần cây | Rút vào bụi cây khi mới nuôi; cực tin tưởng khi Bond cao | Tốt với cá Điềm tĩnh/Thân thiện; stress với Hung hăng | Nhạy cảm với mật độ cao (-15% nếu thiếu cây) | +10% kỹ năng né/thủ | Giữ khoảng cách an toàn; ưu tiên né & tự bảo vệ; **+12% RES** | +10% duyên dáng khi Mood >80 | Chậm (-15%) nhưng không tụt Bond nhanh |
| 3 | **Energetic (Hiếu động)** | Đói nhanh hơn +20%; rất thích mồi sống | Bơi vòng tròn đón người chơi mỗi khi mở hồ | Tốt với Hiếu động/Tò mò; làm phiền cá Điềm tĩnh nhẹ | Ưa hồ rộng & có dòng chảy lọc mạnh | +12% tốc độ hồi chiêu kinh nghiệm | Hành động sớm; tích nộ nhanh hơn **+10% SPD, +8% Energy Gain** | +10% sinh khí | Nhanh (+15%) |
| 4 | **Calm (Điềm tĩnh)** | Ăn từ tốn, hấp thụ dưỡng chất đều (+10% hồi phục) | Luôn phản ứng ổn định, ít stress khi vệ sinh hồ | Rất tốt (+15 hòa hợp toàn hồ, giảm xung đột) | Cao (+15% chịu biến động nhiệt độ/nước) | +15% kỹ năng kiểm soát & hỗ trợ | Giữ kỹ năng đến thời điểm tối ưu (không xả chiêu lãng phí); **+8% DEF, +8% RES** | +15% phong thái | Ổn định (+5%) |
| 5 | **Curious (Tò mò)** | Thích thử nhiều loại thức ăn (+15% hiệu quả khi đổi món) | Bơi sát kính/con trỏ chuột, dễ kích hoạt sự kiện nhỏ | Tốt với hầu hết loài trừ cá quá Lãnh thổ | Thích hồ nhiều trang trí đa dạng (+10% Mood) | +10% khám phá tính cách ẩn nhanh hơn | Nhắm mục tiêu đang có buff hoặc đang vận chiêu để ngắt nhịp; **+8% CRIT** | +10% tương tác | Nhanh (+20% khi tương tác trực tiếp) |
| 6 | **Friendly (Thân thiện)** | Nhường mồi, thích ăn theo đàn | Cực vui khi được bạn bè tới thăm hồ & tặng thức ăn | Xuất sắc (+25 điểm quan hệ, tăng Mood cho cá bên cạnh) | Giảm Mood nhẹ nếu nuôi cô độc 1 mình | +15% kỹ năng hỗ trợ đồng đội | Ưu tiên che chắn hoặc buff/hồi máu đồng minh máu thấp nhất; **+12% hiệu lực Heal/Buff** | +10% hài hòa | Rất nhanh (+25%) |
| 7 | **Territorial (Lãnh thổ)** | Bảo vệ góc ăn riêng; hiệu quả cao nếu đủ không gian | Rất trung thành bảo vệ hồ khi có khách lạ thăm | Xung đột mạnh với cá cùng tầng nước nếu hồ < ngưỡng L/con | Cần ít nhất 1 vật trang trí/hang để đánh dấu lãnh thổ | +10% kỹ năng phản kích | Nếu bị đánh sẽ đánh trả mục tiêu vừa tấn công mình (**+15% sát thương phản kích**) | +12% thần thái bá chủ | Trung bình (+0%, +15% nếu có hang riêng) |
| 8 | **Gluttonous (Tham ăn)** | Ăn gấp 1.3x khẩu phần; tăng trưởng kích thước nhanh +20% | Đòi ăn liên tục; tăng Mood cực mạnh ngay khi thả mồi | Dễ tranh mồi làm cá Nhút nhát đói (cần cho ăn nhiều điểm) | Thải bioload cao hơn +15% (cần lọc tốt) | Chậm hơn -5% nếu đang đói, bình thường khi no | Đang no >80% nhận **+12% Max HP**; đói <30% giảm -10% SPD | +8% thân hình mũm mĩm (hợp Cá Vàng/Chép) | Rất nhanh khi cho ăn (+30% từ feeding) |
| 9 | **Resilient (Bền bỉ)** | Chấp nhận cả thức ăn cơ bản mà ít giảm Condition | Hồi phục sức khỏe sau trận đấu hoặc bệnh nhanh +25% | Trung tính, ít bị ảnh hưởng bởi thái độ cá khác | Xuất sắc (+30% chống chịu nước bẩn/nhiệt lệch) | +10% kỹ năng sinh tồn | Khi HP <35% tự tăng **+15% DEF & giảm 20% thời gian khống chế** | Trung bình | Bền vững (+10%) |
| 10 | **Proud (Kiêu sa)** | Kén ăn: giảm -10% hiệu quả thức ăn cơ bản, +25% thức ăn Sắc tố/Đặc biệt | Chỉ tăng mạnh Mood khi nước sạch >85 và hồ đẹp | Không thích chung hồ với cá quá ồn ào/bẩn | Đòi hỏi cao (nước sạch & cảnh quan đẹp) | +12% độ chuẩn xác kỹ năng | Ưu tiên đánh mục tiêu có Rarity/ATK cao nhất đối phương; **+12% sát thương lên mục tiêu đầy máu** | **+25% điểm Triển lãm** | Khó tính ban đầu, thưởng cực lớn ở mốc cao |
| 11 | **Alert (Cảnh giác)** | Ăn ngắt quãng, quan sát trước khi đớp | Phản ứng nhạy với thay đổi chất lượng nước (báo sớm trên UI) | Dè chừng cá mới thả vào hồ trong 24h đầu | Giảm tác hại khi sự cố môi trường xảy ra | +10% kỹ năng né tránh & phản xạ | Mở màn trận đấu với **+15% SPD trong 10s đầu** và tăng 10% né đòn đánh đầu tiên | +5% sắc sảo | Tăng từ từ (+5%) |
| 12 | **Intelligent (Thông minh)** | Biết nhường/chờ thời điểm, hiệu quả thức ăn tối ưu (+10%) | Học nhanh các động tác tương tác đặc biệt của chủ | Biết tránh xung đột với cá Hung hăng (-40% rủi ro cắn nhau) | Tự tìm vùng nước/cây phù hợp trong hồ | **+25% tốc độ phát triển kỹ năng & mở tính cách ẩn** | Chọn mục tiêu theo thuật toán tối ưu sát thương/khắc chế; **giảm 10% thời gian hồi chiêu** | +15% linh khí | Nhanh (+15%) |

#### 4.2. Hệ thống Quan hệ giữa các cá thể trong hồ (`fish_relationships`)
Mỗi cặp cá sống chung trong cùng một hồ có điểm quan hệ `affinity_score` từ `-100` đến `+100`:
- **Thân thiện (`+35` đến `+100`):** Bơi gần nhau, cộng thêm `+5` đến `+12` Mood, tăng tỷ lệ thành công khi lai tạo nếu cùng loài, kích hoạt *Đồng điệu đội hình* (+4% chỉ số khi ra trận cùng nhau).
- **Trung lập (`-34` đến `+34`):** Sống bình thường.
- **Cạnh tranh (`-35` đến `-69`):** Tranh mồi, thi thoảng rượt đuổi nhẹ, kích thích tăng nhẹ tốc độ phát triển chiến đấu ở cá *Hung hăng/Lãnh thổ* nhưng làm giảm Mood ở cá *Nhút nhát*.
- **Không hòa hợp (`-70` đến `-100`):** Xung đột rõ rệt (đuổi cắn gây mất Condition/Mood, cá yếu trốn sát góc hồ, hiển thị cảnh báo trực quan trên UI để người chơi bố trí thêm cây che chắn, mở rộng dung tích hồ hoặc tách hồ).
- **Quy tắc sinh học tự nhiên:** Cá săn mồi kích thước lớn (ví dụ Cá Lóc trưởng thành) khi nuôi chung với cá quá nhỏ (Cá Bảy Màu) trong hồ thiếu cây thủy sinh sẽ mặc định chịu điểm phạt không hòa hợp nặng — đúng bản chất sinh thái tự nhiên!

---

### 5. HỆ THỐNG HỒ CÁ, SINH THÁI & DINH DƯỠNG

#### 5.1. Mô hình Sinh thái Hồ cá
Mỗi hồ có 9 thông số liên kết hữu cơ:
1. **Dung tích (`capacity_liters`):** 40L (hồ khởi đầu) → 80L → 150L → 300L (Hồ Non Bộ / Hồ Sen 2.5D).
2. **Nhiệt độ (`temperature_c`):** Mặc định 26°C, điều chỉnh qua Sưởi/Quạt làm mát để khớp loài nuôi.
3. **Chất lượng nước (`water_quality`, 0–100):** Suy giảm theo `total_bioload - filtration_power - plant_biofilter`.
4. **Độ sạch (`cleanliness`, 0–100):** Giảm do thức ăn thừa & thời gian; hồi phục khi người chơi "Thay nước / Vệ sinh hồ".
5. **Hệ thống lọc (`filter_tier` & `filter_durability`):** Lọc thác mini → Lọc tràn gốm → Lọc sinh học cao cấp.
6. **Cây thủy sinh (`plants`):** Rong đuôi chó, Thủy cúc, Bèo nhật, Sen mini, Rêu Java — vừa tăng lọc sinh học, vừa tạo **vùng ẩn nấp (`hiding_spots`)** giảm xung đột tính cách.
7. **Mật độ cá (`density_ratio`):** `sum(species.bioload * size_factor) / capacity_liters`. Quá `100%` gây quá tải sinh học.
8. **Trang trí (`decorations`):** Lũa tràm, đá tai mèo, chum sành gốm, cầu tre mini — tăng *Thẩm mỹ* và *Lãnh thổ*.
9. **Điểm Sinh Thái (`ecology_score`, 0–100):** Tổng hợp cân bằng nước + mật độ + thực vật + hòa hợp cá. Hồ duy trì `ecology_score >= 80` tự sinh **Điểm Sinh Thái** mỗi ngày.

#### 5.2. 5 Nhóm thức ăn (Không có loại tốt nhất tuyệt đối)

| Nhóm thức ăn | Ví dụ thuần Việt | Tác động chính | Đánh đổi (Trade-off) | Phù hợp nhất với |
|---|---|---|---|---|
| **1. Cơ bản** | Cám viên nổi, Bột cám gạo | No đều, chi phí thấp, ít làm đục nước | Tăng trưởng & lên màu chậm; cá *Kiêu sa* không thích | Nuôi duy trì hằng ngày, cá *Bền bỉ* |
| **2. Giàu đạm** | Trùn chỉ tươi, Tép đồng băm, Bo bo | +30% tốc độ tăng trưởng, +ATK tạm thời, kích thích sinh sản | Làm giảm độ sạch nước nhanh hơn 1.6x; đẩy khí chất sang hướng hưng phấn/hung hăng | Cá Lóc, Cá Lia Thia, Cá Trê, cá con đang lớn |
| **3. Tăng sắc tố** | Tảo xoắn Việt, Bột gấc & tôm đỏ | +35% độ rực màu (*Color Vibrancy*) & điểm Triển lãm | Tăng trưởng thể lực chậm hơn, giá cao | Cá Vàng, Cá Bảy Màu, Cá Chép, Cá Thiên Đường, cá *Kiêu sa* |
| **4. Phục hồi** | Viên thảo mộc lá bàng khô, Vitamin sinh học | +30 Health, phục hồi nhanh sau trận, làm dịu khí chất căng thẳng | Không tăng tốc độ lớn hay ATK | Cá vừa đấu Boss/PvP, cá *Nhút nhát* bị stress |
| **5. Đặc biệt** | Sâu gạo vàng, Ấu trùng chuồn chuồn, Mồi sen mùa lễ | Mở khóa nhanh Tính cách ẩn, +Bond mạnh, buff đặc biệt | Nguồn cung giới hạn (nhiệm vụ/sự kiện/chợ), dùng quá nhiều gây kén ăn 24h | Khai phá cá thiên tài, chuẩn bị lai tạo/giải đấu |

#### 5.3. Lịch chăm sóc tự động & Mô phỏng Offline an toàn
- Người chơi thiết lập **Auto-Feed Schedule** (chọn loại thức ăn trong kho, tối đa 2 khung giờ/ngày — miễn phí cho mọi người chơi, mở rộng thêm slot nâng cao bằng Vàng).
- Khi offline:
  - Server chạy catch-up theo bước 15 phút: tiêu thụ thức ăn theo lịch (nếu còn trong kho), cập nhật `hunger`, `water_quality`, `age_hours`, `mood`, `temperament`.
  - **Cam kết không mất tài sản:** Nếu người chơi bận nhiều ngày và hết thức ăn, cá chỉ tụt về trạng thái *Ngủ đông/Lờ đờ* (`health >= 15`, `condition >= 20`, ngừng tăng trưởng) chứ **tuyệt đối không bao giờ chết vĩnh viễn hay bị xóa**.

---

### 6. HỆ THỐNG DI TRUYỀN 8 GEN & LAI TẠO ĐA THẾ HỆ

#### 6.1. Cấu trúc 8 nhóm gen (`fish_genetics`)
Mỗi cá thể có 8 locus gen. Mỗi locus mang **cặp alen (Trội `D` / Lặn `r`)** và chỉ số chất lượng tiềm năng (Grade `C / B / A / S / SS`), kèm cờ đột biến (`mutation_code`):
1. `ColorGene`: Quy định bảng màu nền & ánh kim (ví dụ: Đỏ son trội hơn Cam, Bạch kim/Ngũ sắc là tổ hợp lặn hiếm).
2. `PatternGene`: Hoa văn vảy, sọc cờ, đốm cẩm thạch, ánh rồng.
3. `FinGene`: Hình thái vây (Đuôi Phướn, Halfmoon, Crowntail, Vây Bướm, Tai Voi...).
4. `SizeGene`: Kích thước trưởng thành & tốc độ phát triển thể chất (`0.85x` – `1.25x`).
5. `VitalGene`: Tiềm năng HP, DEF, khả năng thích nghi môi trường & sức đề kháng.
6. `CombatGene`: Tiềm năng ATK, SPD, CRIT, RES.
7. `SkillGene`: Khả năng thừa hưởng cấp độ kỹ năng hoặc kích hoạt *Biến thể kỹ năng tinh anh*.
8. `PersonalityGene`: Quy định cặp alen tính cách bẩm sinh và xác suất mở khóa tính cách ẩn.

#### 6.2. Công thức Di truyền Tính cách & Kiểm soát Cận huyết
- **Di truyền tính cách:**
  - `40%` kế thừa tính cách chính của Bố hoặc Mẹ (ưu tiên alen trội trong `PersonalityGene`).
  - `25%` kế thừa từ tính cách phụ hoặc alen lặn của ông bà (tạo hiện tượng "giống đời ông").
  - `25%` tổ hợp cộng hưởng (ví dụ: *Hung hăng + Điềm tĩnh* có cơ hội sinh ra *Cảnh giác* hoặc *Thông minh*).
  - `10%` biến dị tự nhiên ngẫu nhiên (trong đó `1.5%` ra biến thể hiếm *Exalted*).
- **Kiểm soát Cận huyết (Wright's Inbreeding Coefficient $F$):**
  - Trước khi lai, server duyệt cây tổ tiên 5 đời của Bố và Mẹ:
    $$F = \sum \left(\frac{1}{2}\right)^{n_1 + n_2 + 1} (1 + F_A)$$
    với $n_1, n_2$ là số đời từ Bố/Mẹ tới tổ tiên chung $A$.
  - **Luật chơi cân bằng:**
    - `Bố-Mẹ là anh chị em ruột` hoặc `Bố/Mẹ lai trực tiếp với Con` ($F \ge 0.25$): **Cảnh báo đỏ & Chặn lai trực tiếp** (hoặc cảnh báo nguy cơ dị tật nặng nếu chỉ cho phép lai cận huyết xa). Chính sách mặc định: **Chặn lai có $F \ge 0.25$**.
    - Lai họ hàng xa (`0.0625 <= F < 0.25`): Cho phép (*Line-breeding* giống nghệ nhân chơi cá thực tế!) — tăng nhẹ xác suất biểu hiện **gen lặn đẹp** (+10%), nhưng giảm nhẹ `VitalGene` (-8% đến -15% tùy mức $F$). Buộc nghệ nhân phải biết "pha máu mới" (mua cá ngoại lai trên Chợ Thủy Tộc!) → **tạo động lực kinh tế thật cho Marketplace!**

#### 6.3. Quy trình Lai tạo 9 bước chuẩn
1. Chọn Cá Bố (`MALE`, `ADULT`, `FREE`, `fertility_charges > 0`, `condition >= 65`).
2. Chọn Cá Mẹ (`FEMALE`, cùng `species_id`, đủ điều kiện tương tự).
3. Kiểm tra tương thích tính cách & quan hệ (cá có quan hệ Thân thiện tăng tốc độ ấp & giảm tỷ lệ lỗi).
4. Kiểm tra huyết thống 5 đời & hiển thị hệ số $F$ + dự báo xác suất gen trội/lặn/tính cách cho người chơi xem trước.
5. Tiêu hao tài nguyên (Vàng + Thảo mộc sinh sản / Tổ bọt / Giá thể đẻ tùy loài).
6. Khóa 2 cá bố mẹ (`BREEDING`) trong thời gian ép đẻ (2–6 giờ tùy loài/rarity), trừ 1 `fertility_charges`, đặt cooldown.
7. Nhận 1–2 cá con (`FRY`, `generation = max(gen_father, gen_mother) + 1`, lưu `parent_ids` và `breeding_records`).
8. Nuôi cá con lớn qua giai đoạn `FRY` (24h) → `JUVENILE` (72h) → `ADULT` (chăm sóc tốt trong giai đoạn `FRY/JUVENILE` giúp tối ưu hóa điểm gen thực tế).
9. Khám phá dần đặc điểm: `Color/Fin` lộ rõ ở `JUVENILE`, toàn bộ tiềm năng `CombatGene/PersonalityGene` & phả hệ hoàn chỉnh lộ ở `ADULT`.

---

### 7. HỆ THỐNG GACHA & SƯU TẦM (CÓ BẢO HIỂM, MINH BẠCH)

#### 7.1. Bảng tỷ lệ công khai (Banner Cá Giống Chuẩn)
| Cấp hiếm | Tỷ lệ gốc | Khác biệt chỉ số nền | Mảnh đổi khi quay trùng / tách |
|---|---|---|---|
| **N** | `52.0%` | `1.00x` | 5 Mảnh Thường |
| **R** | `30.0%` | `1.07x` | 15 Mảnh Hiếm |
| **SR** | `13.5%` | `1.14x` | 40 Mảnh Tinh Anh |
| **SSR** | `3.8%` | `1.22x` | 120 Mảnh Huyền Thoại |
| **UR** | `0.7%` | `1.30x` | 300 Mảnh Thần Thủy |

#### 7.2. Cơ chế Bảo hiểm (Pity & Soft Pity) & Chống P2W
- **SR Pity:** Đảm bảo ít nhất 1 `SR+` trong mỗi **10 lượt quay**.
- **Soft Pity SSR/UR:** Từ lượt thứ **60** trở đi không ra `SSR+`, tỷ lệ `SSR/UR` tăng thêm `+4%` mỗi lượt.
- **Hard Pity SSR+:** Chắc chắn nhận `SSR` hoặc `UR` ở lượt **80**; đảm bảo cá **UR Rate-up** tối đa ở lượt **160** (bộ đếm pity bảo lưu giữa các banner cùng loại!).
- **4 Nhóm Banner:** (1) Cá giống thuần chủng; (2) Biến thể ngoại hình / Hoa văn quý; (3) Vật phẩm chăm sóc & thức ăn hiếm; (4) Trang trí hồ cảnh quan Việt.
- **Cửa hàng Mảnh Cá (Shard Exchange):** Mọi lượt quay tặng thêm *Điểm Tri Ân / Mảnh Cá* để đổi trực tiếp cá giống `SR/SSR/UR` mong muốn, loại bỏ hoàn toàn tình huống "xui mãi không ra".
- **Thuật toán Server CSPRNG:** Dùng `crypto.randomInt(0, 1_000_000)` trên NestJS, lưu toàn bộ lịch sử vào `gacha_history`.

---

### 8. HỆ THỐNG AUTO BATTLE (CHIẾN ĐẤU TỰ ĐỘNG 3v3)

#### 8.1. Mục tiêu trải nghiệm & Cân bằng nhịp độ (60–120 giây)
- **Đội hình:** 3 cá (1 Tiền tuyến – 2 Hậu tuyến/Cánh, hoặc linh hoạt tùy vai trò).
- **6 Chỉ số chiến đấu:**
  - `HP` (Sinh lực), `ATK` (Công kích), `DEF` (Phòng thủ), `SPD` (Tốc độ hành động & hồi thanh lượt), `CRIT` (Tỷ lệ chí mạng %; sát thương chí mạng mặc định `1.5x`), `RES` (Kháng hiệu ứng & sát thương kỹ năng).
- **Công thức sát thương chuẩn (Deterministic):**
  $$\text{Mitigation} = \frac{100}{100 + \text{DEF} \cdot (1 - \text{ArmorPen})}$$
  $$\text{RawDmg} = \text{ATK} \cdot \text{SkillMult} \cdot \text{ConditionMod} \cdot \text{PersonalityMod} \cdot \text{Mitigation}$$
  - `ConditionMod`: từ `0.88` (thể trạng kém) đến `1.08` (thể trạng đỉnh cao >90).
  - Hiệu ứng *Sudden Escalation (Thủy Triều Dâng)* bắt đầu từ giây **75**: tăng dần `+5%` sát thương mỗi 5 giây để đảm bảo **không trận nào kéo dài vô tận**, kết thúc gọn đẹp trong khung **60–120 giây**.
- **Hệ thống Năng lượng (Nộ / Linh Lực 0–100):** Đánh thường hồi +18, nhận đòn hồi +10, đủ 100 tự tung **Kỹ năng Chủ động** (trừ cá *Điềm tĩnh* có AI chờ thời điểm mục tiêu không có khiên hoặc đồng minh cần cứu).
- **Hành vi Tính cách trong trận:** Đã định lượng ở Mục 4.1 (ví dụ: *Hung hăng* nhắm kẻ máu thấp nhất, *Kiêu sa* nhắm kẻ ATK cao nhất, *Tò mò* ưu tiên cắt mục tiêu đang có buff, *Thân thiện* ưu tiên bảo vệ đồng minh).

#### 8.2. Các chế độ chơi & Luật bảo vệ tài sản
1. **PvE (Hành Trình Sông Nước):** Vượt ải từ Ao Làng → Kênh Rạch Miền Tây → Sông Hồng → Hồ Ba Bể → Vịnh Hạ Long Thủy Cung.
2. **PvP (Thách Đấu):** Đấu bất đồng bộ với đội hình phòng thủ của người chơi khác hoặc thách đấu trực tiếp bạn bè.
3. **Ranked (Xếp Hạng Mùa):** Tính điểm ELO/MMR (Đồng → Bạc → Vàng → Ngọc Bích → Long Vương), thưởng danh hiệu & trang trí hồ (không thưởng chỉ số phá cân bằng).
4. **Boss (Thủy Quái Tuần):** Đánh Boss thế giới/cá nhân theo tổng sát thương gây ra.
5. **Tournament (Giải Đấu):** Triển khai cơ bản ở cuối M3 (giải đấu cuối tuần theo khung cấp độ/độ hiếm — ví dụ *Giải Cá Bình Dân chỉ dùng N/R*!).
- **Không chết vĩnh viễn:** Thua trận chỉ tiêu hao Thể lực trận đấu (*Battle Stamina*) và giảm nhẹ Mood/Condition — cá nghỉ ngơi hoặc ăn thức ăn Phục hồi là trở lại bình thường.

---

### 9. MULTIPLAYER, CHỢ THỦY TỘC & KINH TẾ GAME

#### 9.1. Tính năng Cộng đồng & Giao dịch tự do có kiểm soát
- **Bạn bè & Thăm hồ:** Tìm bạn theo tên/ID, ghé xem hồ 2.5D trực tiếp của bạn (thấy đàn cá thật đang bơi!), tặng tối đa 5 phần thức ăn/ngày cho bạn bè (nhận lại Điểm Sinh Thái), gửi lời mời thách đấu giao hữu.
- **Chợ Thủy Tộc (Marketplace):**
  - **Đăng bán giá cố định (Fixed Listing):** Cá `FREE`, chưa khóa giao dịch (cá tân thủ mặc định gắn nhãn *Soulbound* không bán để chống farm clone account). Phí đăng 2% Vàng + thuế hoàn tất 6%.
  - **Đặt mua (Buy Orders):** Người chơi đặt yêu cầu mua theo tiêu chí (ví dụ: *Cá Lia Thia, giới tính Cái, Gen Fin = Halfmoon, không cận huyết*) kèm ký quỹ Vàng trong hệ thống.
  - **Đấu giá (Auction):** Thời hạn 6–24 giờ, có cơ chế **Anti-sniping** (nếu có lượt trả giá trong 2 phút cuối thì tự động gia hạn thêm 2 phút).
  - **Trao đổi trực tiếp (Direct Trade):** Cả 2 bên đặt cá/vật phẩm → khóa nội dung → **2 bước xác nhận** (bất kỳ thay đổi nào đều hủy xác nhận của cả 2 bên để chống lừa đổi giá/đổi cá).

#### 9.2. Kiến trúc 5 Loại Tiền tệ & Cân bằng Faucet/Sink

| Tiền tệ | Vai trò | Nguồn sinh (Faucets) | Nguồn tiêu (Sinks) | Chống P2W |
|---|---|---|---|---|
| **Vàng (Gold)** | Tiền tệ lưu thông chính | Nhiệm vụ ngày, PvE, bán thức ăn/vật phẩm, thưởng xếp hạng, giao dịch chợ | Mua thức ăn, vệ sinh/bảo trì lọc, phí lai tạo, phí/thuế chợ (8%), nâng cấp dung tích hồ | Nguồn sink vận hành hồ & lai tạo tự cân bằng theo quy mô trại cá |
| **Ngọc (Jade)** | Tiền tệ cao cấp | Thành tựu, sự kiện mùa, xếp hạng, nạp (giai đoạn thương mại) | Đổi Vé Gacha, mở rộng số lượng hồ, trang trí ngoại hình 2.5D đặc biệt, đổi tên | **Cấm** bán trực tiếp chỉ số chiến đấu hay gen S cố định |
| **Vé Gacha** | Quay sưu tầm | Điểm danh, Nhiệm vụ tuần, PvE lần đầu, Sự kiện, đổi Ngọc | Quay các Banner Gacha | Người chơi Free nhận đủ tối thiểu 40–60 vé/tháng |
| **Điểm Danh Vọng** | Thước đo trình độ & nghệ nhân | PvP Ranked, Triển lãm cá đẹp, có cá con mình lai tạo thắng giải | Đổi khung avatar, danh hiệu nghệ nhân, trang trí hồ quý, mảnh cá đặc biệt | Không mua được bằng tiền |
| **Điểm Sinh Thái** | Thước đo chăm sóc bền vững | Duy trì `ecology_score >= 80`, thăm hồ & tặng thức ăn bạn bè, **Phóng sinh cá dư** | Đổi cây thủy sinh hiếm, thực phẩm hữu cơ, vật phẩm mở tính cách ẩn, mảnh gen | Không mua được bằng tiền; tạo sink hấp thụ cá thừa trên thị trường |

#### 9.3. 9 Chỉ số bắt buộc trên Economy Admin Dashboard
1. Tổng cung Vàng đang lưu hành (*Total Gold Supply*).
2. Tổng cung Ngọc đang lưu hành (*Total Jade Supply*).
3. Tổng tài nguyên phát sinh theo ngày/tuần (*Faucet Volume*).
4. Tổng tài nguyên tiêu hao theo ngày/tuần (*Sink Volume* & tỷ lệ Faucet/Sink Ratio).
5. Giá giao dịch trung bình cá theo từng loài & độ hiếm (*Avg Fish Price Index*).
6. Nguồn cung cá hiếm theo Rarity & thế hệ (*Rare Fish Supply*).
7. Tỷ lệ giao dịch thành công & khối lượng Chợ (*Trade Liquidity & Fill Rate*).
8. Tỷ lệ thắng & tỷ lệ chọn từng loài trong PvP/Ranked (*Species Winrate & Pickrate* — dùng cân bằng meta).
9. Tỷ lệ sử dụng & tỷ lệ thắng của 12 Tính cách (*Personality Usage & Winrate* — kiểm chứng không có tính cách phế phẩm).

---

<a id="phan-3"></a>

## PHẦN 3. TECHNICAL DESIGN DOCUMENT (TDD)

### 1.1. Mô hình triển khai: Modular Monolith sẵn sàng tách dịch vụ
Áp dụng kiến trúc **Modular Monolith** trên **NestJS** (backend) kết hợp **React + TypeScript + Phaser 3** (frontend) và **Shared Pure Logic Packages** (`packages/game-core`, `packages/game-data`, `packages/shared-types`).

```mermaid
flowchart TB
    subgraph Client["Client (Web PC + Mobile Responsive)"]
        UI["React 19 + TypeScript + Tailwind UI Layer"]
        Bus["Typed GameEventBus (Bridge)"]
        Phaser["Phaser 3 (2.5D Aquarium & Battle Renderer)"]
        CoreC["packages/game-core (Deterministic Preview & AI Steering)"]
        UI <--> Bus
        Bus <--> Phaser
        Phaser --> CoreC
    end

    subgraph Edge["Edge / Reverse Proxy"]
        Nginx["Nginx (HTTPS TLS 1.3, Gzip/Brotli, Rate Limit, WS Upgrade)"]
    end

    subgraph Backend["NestJS Modular Monolith (Server-Authoritative)"]
        REST["REST API Controllers (/api/v1/*)"]
        WS["WebSocket Gateways (/ws)"]
        subgraph DomainModules["17 Domain Modules Độc Lập"]
            M1["Auth · Player · Economy · Quest · Event · Admin"]
            M2["Fish · Aquarium · Care · Food · Personality"]
            M3["Genetics · Breeding · Gacha"]
            M4["Battle · Multiplayer · Marketplace"]
        end
        CoreS["packages/game-core (Authoritative Engine)"]
        REST --> DomainModules
        WS --> DomainModules
        DomainModules --> CoreS
    end

    subgraph Data["Data & Infrastructure Layer"]
        PG[("PostgreSQL 16 + Prisma ORM")]
        Redis[("Redis 7 (Cache, Locks, Idempotency, WS Adapter, Queues)")]
        Backup["Automated pg_dump / WAL Offsite Backup"]
    end

    UI <-->|"HTTPS JSON"| Nginx
    Phaser <-->|"WSS Realtime"| Nginx
    Nginx <--> REST
    Nginx <--> WS
    DomainModules <--> PG
    DomainModules <--> Redis
    PG --> Backup
```

### 1.2. Nguyên tắc kiến trúc bất di bất dịch
1. **Server là Nguồn Dữ Liệu Chính Thức duy nhất (Single Source of Truth):** Mọi kết quả Gacha, Lai tạo, Mô phỏng Offline, Auto Battle, Giao dịch Chợ và thay đổi Ví đều được tính toán và xác nhận 100% trên NestJS + PostgreSQL. `localStorage` chỉ lưu cấu hình giao diện không nhạy cảm (âm lượng, chất lượng đồ họa, ngôn ngữ), **tuyệt đối không lưu tài sản hay tiến trình game**.
2. **Ranh giới 17 Module chặt chẽ:** Không module nào được ghi trực tiếp vào bảng DB thuộc sở hữu của module khác; mọi thao tác liên module đi qua **Application Service Interface** hoặc **Domain Event** nội bộ (chuẩn bị sẵn cho việc tách thành microservices khi CCU vượt 50.000+).
3. **Tách biệt Rendering 60 FPS (Phaser 3) và UI State (React):**
   - Phaser 3 quản lý toàn bộ canvas 2.5D: lớp nước, ánh sáng caustic, cây thủy sinh, cá bơi theo vật lý steering + tính cách, hạt thức ăn, hiệu ứng chiến đấu.
   - React quản lý HUD, thanh điều hướng, cửa sổ chi tiết cá, chợ, lai tạo, cài đặt, modal/toast.
   - Giao tiếp giữa 2 lớp thông qua **Typed EventBus** (`GAME_EVENTS.FISH_SELECTED`, `GAME_EVENTS.DROP_FOOD`, `GAME_EVENTS.SYNC_AQUARIUM_STATE`, `GAME_EVENTS.PLAY_BATTLE_REPLAY`). React không bao giờ gọi `setState` ở tần số 60 Hz.

### 1.3. Phân tách trách nhiệm 17 Module Backend (NestJS)

| # | Module | Trách nhiệm lõi & Bảng sở hữu chính |
|---|---|---|
| 1 | `AuthModule` | Đăng ký, đăng nhập (Argon2id password hash), JWT Access Token (15m) + Refresh Token Rotation (HTTP-only cookie / revocable table), phân quyền RBAC (`PLAYER`, `MOD`, `ADMIN`). |
| 2 | `PlayerModule` | Hồ sơ người chơi (`player_profiles`), cấp độ nghệ nhân, danh hiệu, thống kê tổng quan, onboarding tân thủ. |
| 3 | `FishModule` | Vòng đời cá thể (`fish_instances`, `fish_stats`, `fish_growth_logs`, `fish_audit_logs`), quản lý khóa tài sản (`lock_state`), đổi tên, phóng sinh sinh thái, danh mục loài (`fish_species`). |
| 4 | `AquariumModule` | Quản lý hồ cá (`aquariums`, `aquarium_fish`, `aquarium_environment`), bố trí cây/trang trí, nâng cấp dung tích/lọc, thăm hồ người khác. |
| 5 | `CareModule` | **Offline Catch-up Simulation Engine**, vệ sinh hồ, thay nước, tương tác vuốt ve cá, bảo trì hệ thống lọc, lịch cho ăn tự động (`feeding_schedules`). |
| 6 | `FoodModule` | Danh mục 5 nhóm thức ăn (`food_items`), kho vật phẩm (`inventory`), xử lý cho ăn có tính tới tính cách & độ sạch nước (`feeding_logs`). |
| 7 | `PersonalityModule` | Từ điển 12 tính cách & đặc điểm ẩn (`personalities`, `personality_traits`), khí chất động có giới hạn (`fish_personalities`, `personality_history`), quan hệ giữa các cá trong hồ (`fish_relationships`), đánh giá mở khóa tính cách ẩn. |
| 8 | `GeneticsModule` | Giải mã 8 nhóm gen (`fish_genetics`, `personality_genetics`), tính hệ số cận huyết Wright's $F$ trên 5 đời tổ tiên, dựng cây phả hệ, giải mã biến thể ngoại hình & chỉ số tiềm năng. |
| 9 | `BreedingModule` | Luồng lai tạo 9 bước (`breeding_records`), kiểm tra tương thích/cận huyết, khóa bố mẹ, hẹn giờ sinh sản, sinh cá con `FRY` nguyên tử. |
| 10 | `GachaModule` | Banner (`gacha_banners`), CSPRNG server, Soft/Hard Pity (`gacha_pity_states`), lưu lịch sử (`gacha_history`), đổi mảnh cá (`fish_shards`). |
| 11 | `BattleModule` | **Deterministic Auto Battle Engine (10 ticks/s)**, PvE, PvP, Ranked ELO, Boss, Tournament (`battle_matches`, `battle_participants`, `battle_logs`), lưu & phát lại Replay. |
| 12 | `MultiplayerModule` | Bạn bè (`player_friends`), tìm bạn, thăm hồ realtime, tặng thức ăn bạn bè, thách đấu trực tiếp, Bảng xếp hạng (Redis Sorted Sets + snapshot DB), khung `guilds` cho giai đoạn hậu MVP. |
| 13 | `MarketplaceModule` | Chợ cá giá cố định (`marketplace_listings`), Đặt mua (`marketplace_buy_orders`), Đấu giá chống sniping (`marketplace_bids`), Trao đổi cá 2 bước xác nhận (`direct_trade_sessions`), Lịch sử kiểm toán (`trade_transactions`). |
| 14 | `EconomyModule` | Quản lý 5 ví tiền tệ (`player_wallets`), sổ cái kép bất biến (`currency_transactions`), thuế sàn, kiểm soát nguồn thu/tiêu, cảnh báo bất thường dòng tiền. |
| 15 | `QuestModule` | Nhiệm vụ ngày/tuần/tân thủ/thành tựu (`quests`, `player_quests`) lắng nghe Domain Events tự động cộng tiến độ. |
| 16 | `EventModule` | Sự kiện theo mùa/lễ hội Việt Nam (`game_events`), lịch giải đấu, bonus sinh thái/banner giới hạn. |
| 17 | `AdminModule` | Economy KPI Dashboard (9 chỉ số bắt buộc), quản lý banner/cấu hình loài, kiểm toán giao dịch khả nghi, khóa tài khoản gian lận. |

---

### 1.4. Các Cơ chế Kỹ thuật Chốt Chặn (Critical Engines)

#### A. Offline Catch-up Simulation Engine (`CareModule` + `packages/game-core`)
- **Nguyên lý:** Thuần hàm (*Pure Function*) `simulateAquariumStep(aquarium, fishes, schedules, env, deltaSeconds)`.
- **Chia bước thời gian:** Cắt khoảng thời gian từ `last_simulated_at` đến `now` thành các bước $\Delta t = 900\text{s}$ (15 phút). Nếu người chơi offline > 7 ngày, giới hạn mô phỏng chi tiết 7 ngày đầu và ổn định ở trạng thái nghỉ an toàn (*safe stasis*).
- **Trình tự mỗi bước 15 phút:**
  1. Kiểm tra `feeding_schedules`: nếu đến giờ và kho còn thức ăn, tự động trừ kho & phân bổ thức ăn theo trọng số tính cách (`Gluttonous` ăn nhiều hơn, `Shy` ăn sau nếu đủ mồi).
  2. Cập nhật `hunger`, `age_hours`, chuyển `life_stage` (`FRY -> JUVENILE -> ADULT`), ghi `fish_growth_logs` nếu chuyển giai đoạn.
  3. Tính lại `water_quality` và `cleanliness` dựa trên bioload cá + thức ăn thừa − công suất lọc − lọc sinh học từ cây thủy sinh.
  4. Cập nhật `fish_relationships` cho các cặp cá cùng hồ dựa trên ma trận tính cách + loài + `hiding_spots` + `density_ratio`.
  5. Cập nhật `mood`, `health` (sàn an toàn `>= 15`), `condition` và dịch chuyển `current_temperament` trong biên độ cho phép ($\pm 45$ quanh gốc tính cách chính). Nếu vượt ngưỡng tên khí chất, ghi `personality_history`.
- **Chống race condition:** Acquire Redis Lock `lock:aquarium:{aquariumId}` (TTL 5s) + `SELECT ... FOR UPDATE` trong PostgreSQL transaction trước khi cập nhật `last_simulated_at`.

#### B. Asset Locking State Machine & Atomic Trading (`FishModule` + `MarketplaceModule`)
```mermaid
stateDiagram-v2
    [*] --> FREE: Sinh ra (Gacha / Lai tạo / Tân thủ)
    FREE --> BREEDING: Bắt đầu ép đẻ
    BREEDING --> FREE: Hoàn tất nhận cá con
    FREE --> IN_BATTLE: Khóa khi vào trận Live/Tournament
    IN_BATTLE --> FREE: Kết thúc trận đấu
    FREE --> LISTED_MARKET: Đăng bán giá cố định
    LISTED_MARKET --> FREE: Hủy bán / Hết hạn / Đã chuyển chủ mới
    FREE --> IN_AUCTION: Đăng đấu giá
    IN_AUCTION --> FREE: Kết thúc phiên & tất toán
    FREE --> IN_TRADE: Đưa vào phiên Trao đổi trực tiếp
    IN_TRADE --> FREE: Hủy hoặc hoàn tất hoán đổi chủ
    FREE --> RELEASED: Phóng sinh sinh thái (Soft Delete)
```
- **Quy tắc chống nhân bản khi giao dịch:**
  1. Bắt buộc header `Idempotency-Key` (UUID) cho mọi mutation tài chính/giao dịch; Redis + DB cache kết quả 24 giờ.
  2. Khóa hàng theo thứ tự UUID tăng dần (`ORDER BY id ASC FOR UPDATE`) trên `player_wallets`, `fish_instances`, `marketplace_listings` để triệt tiêu deadlock.
  3. Kiểm tra `fish.owner_id === sellerId`, `fish.lock_state === 'LISTED_MARKET'`, `fish.version === expectedVersion`, `buyerWallet.gold >= listing.price`.
  4. Trong **1 PostgreSQL Transaction duy nhất**:
     - Trừ Vàng người mua, cộng `(price - tax)` cho người bán, ghi nhận `tax` vào tài khoản sink hệ thống (2–3 bản ghi `currency_transactions`).
     - Cập nhật `fish.owner_id = buyerId`, `fish.lock_state = 'FREE'`, `fish.version = version + 1`, gỡ khỏi `aquarium_fish` cũ.
     - Cập nhật `listing.status = 'SOLD'`, ghi `trade_transactions` và `fish_audit_logs`.

#### C. Deterministic Auto Battle Engine (`BattleModule` + `packages/game-core`)
- **Tick Rate:** `10 ticks/giây` (tối đa `1200 ticks = 120 giây`).
- **PRNG:** `Xoroshiro128**` khởi tạo từ `battle_seed` (64-bit random sinh bởi `crypto.randomBytes(8)` trên server).
- **Quy trình:**
  1. Client gửi `POST /api/v1/battles/start` với `{ mode, squadFishIds: [id1, id2, id3], targetId }`.
  2. Server nạp snapshot chỉ số thực tế (sau khi chạy `catchUp`), tính toán toàn bộ trận đấu trên server trong `< 5 ms`.
  3. Lưu `battle_matches` (winner, duration_ticks, seed, initial_snapshot_json), `battle_participants` và `battle_logs` (compact event stream: `ATTACK`, `CRIT`, `SKILL_CAST`, `BUFF`, `DEBUFF`, `HEAL`, `KO`, `ESCALATION`).
  4. Cập nhật thưởng, ELO, stamina cá, tiến độ nhiệm vụ và kiểm tra điều kiện mở tính cách ẩn ngay trong DB.
  5. Trả về client `matchId + initialSnapshot + timelineEvents` để Phaser 3 diễn hoạt 60 FPS cực mượt kèm thanh tua 1x/2x và xem lại Replay.

#### D. Bảo mật, Chống Gian Lận & Triển khai Production
- **Auth & Security:** Argon2id password hashing; Short-lived JWT (15m) + HttpOnly Secure SameSite Refresh Token cookie; Helmet CSP headers; CORS whitelist; Class-validator strict DTO whitelist (`forbidNonWhitelisted: true`); Rate limiting phân tầng trên Redis (Auth: 10 req/min, Gacha/Trade: 20 req/min, Feed/Care: 60 req/min).
- **WebSocket Real-time:** Socket.IO + `@socket.io/redis-adapter` (sẵn sàng horizontal scaling nhiều instance NestJS). Xác thực JWT ngay tại `handleConnection`.
- **Docker & Backup:**
  - `nginx`: Terminate TLS 1.3 (Let's Encrypt), serve static build của `apps/web`, reverse proxy `/api` và `/ws` tới `api`.
  - `postgres:16-alpine`: Volume dữ liệu bền vững + Cron backup `pg_dump` hằng ngày nén `.sql.gz` lưu trữ xoay vòng 30 ngày + PITR WAL archiving cho môi trường thương mại.
  - `redis:7-alpine`: AOF persistence cho hàng đợi/idempotency.

---

---

<a id="phan-4"></a>

## PHẦN 4. DATABASE ERD & POSTGRESQL SCHEMA (42 BẢNG)

### 1. SƠ ĐỒ ERD (ENTITY RELATIONSHIP DIAGRAMS)

Để đảm bảo dễ đọc và kiểm soát chính xác mọi khóa ngoại, toàn bộ cơ sở dữ liệu gồm **33 bảng bắt buộc** (theo Phần 13) + **9 bảng bổ trợ kiểm toán/khóa/hệ thống** (tổng **42 bảng**) được trực quan hóa thành 3 miền liên kết chặt chẽ.

#### 1.1. Miền A: Người chơi, Cá thể, Tính cách & Di truyền
```mermaid
erDiagram
    users ||--|| player_profiles : "has_profile"
    users ||--|| player_wallets : "owns_wallet"
    users ||--o{ refresh_tokens : "sessions"
    users ||--o{ fish_instances : "owns"
    fish_species ||--o{ fish_instances : "classifies"
    fish_instances ||--|| fish_stats : "has_stats"
    fish_instances ||--|| fish_genetics : "has_8_genes"
    fish_instances ||--|| fish_personalities : "has_personality"
    fish_instances ||--|| personality_genetics : "has_p_alleles"
    fish_instances ||--o{ personality_history : "logs_temperament"
    fish_instances ||--o{ fish_growth_logs : "logs_growth"
    fish_instances ||--o{ fish_audit_logs : "audit_trail"
    personalities ||--o{ fish_personalities : "primary_secondary"
    personality_traits ||--o{ fish_personalities : "hidden_trait"
    fish_instances ||--o{ fish_relationships : "fish_a"
    fish_instances ||--o{ fish_relationships : "fish_b"

    users {
        uuid id PK
        varchar email UK
        varchar username UK
        varchar password_hash
        varchar role
        timestamptz deleted_at
    }
    fish_species {
        varchar species_id PK
        varchar vn_name
        jsonb care_config
        jsonb base_stats
        jsonb skill_config
        jsonb visual_rig_config
    }
    fish_instances {
        uuid fish_id PK
        varchar species_id FK
        uuid owner_id FK
        uuid breeder_id FK
        uuid father_id FK
        uuid mother_id FK
        varchar nickname
        varchar rarity
        int level
        float age_hours
        varchar gender
        varchar lock_state
        uuid lock_ref_id
        int version
        int generation
        timestamptz last_simulated_at
        timestamptz deleted_at
    }
    fish_personalities {
        uuid fish_id PK,FK
        varchar primary_personality_id FK
        varchar secondary_personality_id FK
        varchar hidden_trait_id FK
        boolean hidden_trait_unlocked
        float vitality_axis
        float social_axis
        varchar temperament_label
    }
    fish_genetics {
        uuid fish_id PK,FK
        jsonb color_gene
        jsonb pattern_gene
        jsonb fin_gene
        jsonb size_gene
        jsonb vital_gene
        jsonb combat_gene
        jsonb skill_gene
        jsonb personality_gene
        varchar variant_code
    }
```

#### 1.2. Miền B: Hồ cá, Chăm sóc, Dinh dưỡng, Lai tạo & Gacha
```mermaid
erDiagram
    users ||--o{ aquariums : "owns"
    aquariums ||--|| aquarium_environment : "env_state"
    aquariums ||--o{ aquarium_fish : "houses"
    fish_instances ||--o| aquarium_fish : "placed_in"
    aquariums ||--o{ feeding_schedules : "auto_feed"
    aquariums ||--o{ feeding_logs : "feed_history"
    food_items ||--o{ feeding_logs : "used_food"
    users ||--o{ inventory : "owns_items"
    users ||--o{ breeding_records : "breeds"
    fish_instances ||--o{ breeding_records : "father_or_mother"
    gacha_banners ||--o{ gacha_history : "rolls"
    gacha_banners ||--o{ gacha_pity_states : "pity_counter"
    users ||--o{ gacha_history : "pulls"
    users ||--o{ fish_shards : "collects_shards"

    aquariums {
        uuid id PK
        uuid owner_id FK
        varchar name
        int capacity_liters
        varchar theme_code
        boolean is_public
    }
    aquarium_environment {
        uuid aquarium_id PK,FK
        float temperature_c
        float water_quality
        float cleanliness
        int filter_tier
        float filter_durability
        jsonb plants_json
        jsonb decor_json
        float ecology_score
        timestamptz last_simulated_at
    }
    breeding_records {
        uuid id PK
        uuid owner_id FK
        uuid father_id FK
        uuid mother_id FK
        float inbreeding_coeff
        varchar status
        timestamptz completes_at
        jsonb offspring_ids
    }
    gacha_history {
        uuid id PK
        uuid user_id FK
        uuid banner_id FK
        varchar rarity
        varchar reward_type
        uuid granted_fish_id FK
        int pity_at_pull
        timestamptz created_at
    }
```

#### 1.3. Miền C: Auto Battle, Chợ Thủy Tộc, Kinh tế, Nhiệm vụ & Cộng đồng
```mermaid
erDiagram
    battle_matches ||--o{ battle_participants : "squads"
    battle_matches ||--o{ battle_logs : "events"
    users ||--o{ marketplace_listings : "lists"
    fish_instances ||--o{ marketplace_listings : "listed_fish"
    marketplace_listings ||--o{ marketplace_bids : "bids"
    users ||--o{ marketplace_buy_orders : "orders"
    users ||--o{ direct_trade_sessions : "trades"
    marketplace_listings ||--o| trade_transactions : "settled_by"
    users ||--o{ currency_transactions : "ledger"
    quests ||--o{ player_quests : "assigned"
    users ||--o{ player_quests : "progress"
    users ||--o{ player_friends : "friendships"
    guilds ||--o{ player_profiles : "members"
    game_events ||--o{ gacha_banners : "event_banners"

    battle_matches {
        uuid id PK
        varchar mode
        varchar status
        uuid winner_user_id FK
        bigint battle_seed
        int duration_ticks
        jsonb initial_snapshot
        timestamptz created_at
    }
    marketplace_listings {
        uuid id PK
        uuid seller_id FK
        varchar asset_type
        uuid fish_id FK
        varchar listing_type
        bigint price_gold
        bigint highest_bid_gold
        varchar status
        int version
        timestamptz expires_at
    }
    trade_transactions {
        uuid id PK
        varchar trade_type
        uuid buyer_id FK
        uuid seller_id FK
        uuid fish_id FK
        bigint gross_gold
        bigint tax_gold
        varchar idempotency_key UK
        timestamptz created_at
    }
    currency_transactions {
        uuid id PK
        uuid user_id FK
        varchar currency_type
        bigint amount_delta
        bigint balance_after
        varchar reason_code
        varchar ref_id
        varchar idempotency_key UK
        timestamptz created_at
    }
```

---

### 2. ĐẶC TẢ CHI TIẾT TOÀN BỘ BẢNG POSTGRESQL

#### 2.1. Nhóm Tài khoản & Hồ sơ
| Bảng | Khóa chính & Khóa ngoại | Ràng buộc Unique & Check | Chỉ mục (Indexes) quan trọng | Ghi chú nghiệp vụ |
|---|---|---|---|---|
| `users` | PK `id` (UUID) | UK `email`, UK `username`; CHECK `role IN ('PLAYER','MOD','ADMIN')` | `idx_users_active (deleted_at)` | Soft delete `deleted_at`, Argon2id `password_hash`. |
| `refresh_tokens` *(bổ trợ)* | PK `id`, FK `user_id -> users.id` | UK `token_hash` | `idx_rt_user_expires (user_id, expires_at)` | Hỗ trợ rotation & thu hồi token ngay lập tức. |
| `player_profiles` | PK `user_id` FK `-> users.id`, FK `guild_id -> guilds.id` | CHECK `level >= 1`, `pvp_elo >= 0` | `idx_profile_elo (pvp_elo DESC)`, `idx_profile_prestige (prestige_score DESC)` | Lưu cấp độ, danh hiệu, đội hình thủ PvP (`defense_squad_json`), thống kê triển lãm. |
| `player_wallets` | PK `user_id` FK `-> users.id` | CHECK `gold >= 0 AND jade >= 0 AND gacha_tickets >= 0 AND prestige_points >= 0 AND ecology_points >= 0` | PK index + `version` (Optimistic Lock) | Khóa `FOR UPDATE` trong mọi giao dịch tiền tệ. |
| `currency_transactions` | PK `id`, FK `user_id -> users.id` | UK `(user_id, idempotency_key, currency_type)` | `idx_ct_user_time (user_id, created_at DESC)`, `idx_ct_reason_time (reason_code, created_at DESC)` | **Append-only ledger** (không bao giờ UPDATE/DELETE), nguồn dữ liệu cho Economy Dashboard. |

#### 2.2. Nhóm Loài & Cá thể (Fish Core)
| Bảng | Khóa chính & Khóa ngoại | Ràng buộc Unique & Check | Chỉ mục (Indexes) quan trọng | Ghi chú nghiệp vụ |
|---|---|---|---|---|
| `fish_species` | PK `species_id` (`varchar`) | UK `vn_name` | `idx_species_active (is_active)` | **Data-Driven Config:** `care_config`, `base_stats`, `skill_config`, `gene_pool_config`, `visual_rig_config`, `bio_description`. |
| `fish_instances` | PK `fish_id` (UUID), FK `species_id`, FK `owner_id -> users.id`, FK `breeder_id -> users.id`, FK `father_id -> fish_instances.fish_id`, FK `mother_id -> fish_instances.fish_id` | CHECK `rarity IN ('N','R','SR','SSR','UR')`, CHECK `health BETWEEN 0 AND 100`, CHECK `hunger BETWEEN 0 AND 100`, CHECK `mood BETWEEN 0 AND 100`, CHECK `condition BETWEEN 0 AND 100`, CHECK `bond BETWEEN 0 AND 1000`, CHECK `lock_state IN ('FREE','LISTED_MARKET','IN_AUCTION','IN_TRADE','IN_BATTLE','BREEDING','RELEASED')` | `idx_fish_owner_active (owner_id, lock_state) WHERE deleted_at IS NULL`, `idx_fish_parents (father_id, mother_id)`, `idx_fish_species_rarity (species_id, rarity)` | Chứa `born_at`, `created_at`, `last_simulated_at`, `generation`, `is_soulbound`, `fertility_charges`, `version` (Optimistic Lock), `ancestry_5gen_ids uuid[]` (GIN index để tính Wright's $F$ cực nhanh!). |
| `fish_stats` | PK `fish_id` FK `-> fish_instances.fish_id` | CHECK `hp > 0 AND atk > 0 AND def >= 0 AND spd > 0` | PK index | Lưu `hp, atk, def, spd, crit, res`, `battle_stamina`, `skill_level`, `exhibition_score`, `power_rating`. |
| `fish_genetics` | PK `fish_id` FK `-> fish_instances.fish_id` | CHECK `variant_code IS NOT NULL` | `idx_genetics_variant (variant_code)` | Lưu 8 cột JSONB cấu trúc rõ: `color_gene`, `pattern_gene`, `fin_gene`, `size_gene`, `vital_gene`, `combat_gene`, `skill_gene`, `personality_gene` (mỗi gen gồm `{ dominant, recessive, grade, mutation }`). |
| `fish_growth_logs` *(bổ trợ)* | PK `id`, FK `fish_id` | — | `idx_growth_fish_time (fish_id, occurred_at DESC)` | Nhật ký đời cá (nở, lớn, lên cấp, thắng giải, đổi chủ). |
| `fish_audit_logs` *(bổ trợ)* | PK `id`, FK `fish_id`, FK `from_owner_id`, FK `to_owner_id` | — | `idx_audit_fish_time (fish_id, created_at DESC)` | **Bất biến:** ghi mọi sự kiện tạo cá, khóa/mở khóa, chuyển chủ, phóng sinh để kiểm toán chống nhân bản 100%. |

#### 2.3. Nhóm Hệ thống Tính cách (Signature Feature)
| Bảng | Khóa chính & Khóa ngoại | Ràng buộc Unique & Check | Chỉ mục (Indexes) quan trọng | Ghi chú nghiệp vụ |
|---|---|---|---|---|
| `personalities` | PK `personality_id` (12 mã chuẩn) | UK `vn_name` | PK index | Chứa vector trọng số gameplay (`modifiers_json`), điểm neo khí chất `(base_vitality, base_social)` và quy tắc AI. |
| `personality_traits` | PK `trait_id` | UK `vn_name`, CHECK `category IN ('HIDDEN','EXALTED','REGIONAL')` | `idx_ptraits_cat (category)` | Kho đặc điểm tính cách ẩn & biến thể hiếm kèm `unlock_condition_json` và `effects_json`. |
| `fish_personalities` | PK `fish_id` FK, FK `primary_personality_id`, FK `secondary_personality_id`, FK `hidden_trait_id` | CHECK `primary_personality_id <> secondary_personality_id`, CHECK `vitality_axis BETWEEN -100 AND 100`, CHECK `social_axis BETWEEN -100 AND 100` | `idx_fp_primary (primary_personality_id)`, `idx_fp_hidden (hidden_trait_id, hidden_trait_unlocked)` | Theo dõi tiến độ khai phá tính cách ẩn (`unlock_progress_json`) và trạng thái khí chất hiện tại. |
| `personality_history` | PK `id`, FK `fish_id` | — | `idx_phist_fish_time (fish_id, changed_at DESC)` | Ghi lại mọi lần chuyển ngưỡng khí chất kèm nguyên nhân (`CAUSE_FEEDING`, `CAUSE_CONFLICT`, `CAUSE_CARE`, `CAUSE_BATTLE`). |
| `personality_genetics` | PK `fish_id` FK | — | PK index | Lưu cặp alen tính cách (`dominant_allele`, `recessive_allele`, `hidden_potential_rate`, `inherited_from_map`) để phục vụ di truyền nhiều thế hệ. |
| `fish_relationships` | PK `id`, FK `fish_a_id`, FK `fish_b_id`, FK `aquarium_id` | **CHECK `fish_a_id < fish_b_id`**, UK `(fish_a_id, fish_b_id)`, CHECK `affinity_score BETWEEN -100 AND 100`, CHECK `status IN ('FRIENDLY','NEUTRAL','RIVAL','INCOMPATIBLE')` | `idx_frel_aquarium (aquarium_id)` | Ràng buộc `fish_a_id < fish_b_id` đảm bảo mỗi cặp cá chỉ có đúng 1 dòng quan hệ đối xứng duy nhất! |

#### 2.4. Nhóm Hồ cá, Chăm sóc, Dinh dưỡng & Lai tạo
| Bảng | Khóa chính & Khóa ngoại | Ràng buộc Unique & Check | Chỉ mục (Indexes) quan trọng | Ghi chú nghiệp vụ |
|---|---|---|---|---|
| `aquariums` | PK `id`, FK `owner_id -> users.id` | CHECK `capacity_liters >= 20` | `idx_aq_owner (owner_id) WHERE deleted_at IS NULL` | Hỗ trợ mở rộng nhiều hồ cho người chơi lâu năm. |
| `aquarium_environment` | PK `aquarium_id` FK `-> aquariums.id` | CHECK `water_quality BETWEEN 0 AND 100`, CHECK `cleanliness BETWEEN 0 AND 100`, CHECK `ecology_score BETWEEN 0 AND 100` | `idx_aqenv_eco (ecology_score DESC)` | Lưu nhiệt độ, bộ lọc, danh sách cây thủy sinh & trang trí đã đặt tọa độ 2.5D, `last_simulated_at`. |
| `aquarium_fish` | PK `id`, FK `aquarium_id`, FK `fish_id` | **UK `fish_id`** (1 cá chỉ ở tối đa 1 hồ tại cùng thời điểm!) | `idx_aqfish_aq (aquarium_id)` | Lưu `placed_at` và tầng bơi ưu thích. |
| `food_items` | PK `food_id` | CHECK `category IN ('BASIC','HIGH_PROTEIN','PIGMENT','RECOVERY','SPECIAL')` | `idx_food_cat (category)` | Lưu tác động chi tiết lên đói, sức khỏe, sắc tố, khí chất, độ đục nước, giá bán. |
| `inventory` | PK `id`, FK `user_id` | UK `(user_id, item_type, item_code)`, CHECK `quantity >= 0` | `idx_inv_user_type (user_id, item_type)` | Kho hợp nhất cho thức ăn, vật phẩm lai tạo, cây thủy sinh, đồ trang trí, vé phụ trợ. |
| `feeding_schedules` *(bổ trợ)* | PK `id`, FK `aquarium_id`, FK `food_id` | CHECK `hour_utc BETWEEN 0 AND 23`, CHECK `quantity > 0` | `idx_fsched_aq (aquarium_id, is_enabled)` | Lịch cho ăn tự động chạy trong Offline Catch-up Simulation. |
| `feeding_logs` | PK `id`, FK `aquarium_id`, FK `food_id`, FK `fed_by_user_id` | — | `idx_flog_aq_time (aquarium_id, fed_at DESC)` | Ghi nhận cả cho ăn thủ công, tự động và bạn bè tặng. |
| `breeding_records` | PK `id`, FK `owner_id`, FK `father_id`, FK `mother_id` | CHECK `father_id <> mother_id`, CHECK `inbreeding_coeff >= 0 AND inbreeding_coeff < 1`, CHECK `status IN ('IN_PROGRESS','READY','CLAIMED','CANCELLED')` | `idx_breed_owner_status (owner_id, status)` | Lưu toàn bộ dữ liệu tính toán gen, hệ số $F$, chi phí đã tiêu và mảng `offspring_ids`. |

#### 2.5. Nhóm Gacha & Auto Battle
| Bảng | Khóa chính & Khóa ngoại | Ràng buộc Unique & Check | Chỉ mục (Indexes) quan trọng | Ghi chú nghiệp vụ |
|---|---|---|---|---|
| `gacha_banners` | PK `id`, FK `event_id -> game_events.id` (nullable) | UK `code`, CHECK `banner_type IN ('FISH','VARIANT','ITEM','DECOR')` | `idx_banner_active (is_active, starts_at, ends_at)` | Chứa bảng xác suất công khai `rates_json`, `pity_config_json`, `featured_pool_json`. |
| `gacha_pity_states` *(bổ trợ)* | PK `id`, FK `user_id`, FK `banner_type_key` | UK `(user_id, banner_type_key)` | PK/UK index | Theo dõi `pulls_since_sr`, `pulls_since_ssr`, `pulls_since_ur_featured` bảo lưu xuyên banner cùng loại. |
| `gacha_history` | PK `id`, FK `user_id`, FK `banner_id`, FK `granted_fish_id` | — | `idx_ghist_user_time (user_id, created_at DESC)` | Lịch sử quay minh bạch cho người chơi và kiểm toán xác suất. |
| `fish_shards` *(bổ trợ)* | PK `id`, FK `user_id`, FK `species_id` | UK `(user_id, species_id, rarity)`, CHECK `amount >= 0` | `idx_shards_user (user_id)` | Mảnh cá dùng đổi trực tiếp cá giống (chống "xui không bao giờ ra"). |
| `battle_matches` | PK `id`, FK `winner_user_id` | CHECK `mode IN ('PVE','PVP','RANKED','TOURNAMENT','BOSS')`, CHECK `duration_ticks > 0` | `idx_bmatch_mode_time (mode, created_at DESC)` | Lưu `battle_seed`, `initial_snapshot_json`, `rewards_json`, `elo_delta_json`. |
| `battle_participants` | PK `id`, FK `match_id -> battle_matches.id`, FK `user_id` (nullable với AI PvE/Boss) | UK `(match_id, side)` | `idx_bpart_user_time (user_id, created_at DESC)` | Lưu `squad_fish_ids`, `species_ids`, `personality_ids` (phục vụ thống kê winrate theo loài & tính cách trên Admin Dashboard!). |
| `battle_logs` | PK `id`, FK `match_id -> battle_matches.id` | — | `idx_blog_match_chunk (match_id, chunk_index)` | Lưu sự kiện chiến đấu đã nén dạng JSONB chunk (`events_json`) để tải Replay siêu nhanh mà không làm phình số dòng bảng. |

#### 2.6. Nhóm Marketplace, Xã hội, Nhiệm vụ & Sự kiện
| Bảng | Khóa chính & Khóa ngoại | Ràng buộc Unique & Check | Chỉ mục (Indexes) quan trọng | Ghi chú nghiệp vụ |
|---|---|---|---|---|
| `marketplace_listings` | PK `id`, FK `seller_id`, FK `fish_id` (nullable), FK `highest_bidder_id` | CHECK `listing_type IN ('FIXED','AUCTION')`, CHECK `status IN ('ACTIVE','SOLD','CANCELLED','EXPIRED')`, CHECK `price_gold > 0`, **Partial UK `(fish_id) WHERE status = 'ACTIVE'`** | `idx_mlist_active_search (status, species_id, rarity, price_gold)`, `idx_mlist_expires (status, expires_at)` | Partial unique index trên `fish_id WHERE status = 'ACTIVE'` khóa cứng ở tầng DB: **1 con cá không thể xuất hiện trên 2 bài bán cùng lúc!** |
| `marketplace_bids` *(bổ trợ)* | PK `id`, FK `listing_id`, FK `bidder_id` | CHECK `bid_amount > 0` | `idx_mbid_listing_amt (listing_id, bid_amount DESC)` | Theo dõi lịch sử trả giá & hoàn ký quỹ cho người bị vượt giá. |
| `marketplace_buy_orders` *(bổ trợ)* | PK `id`, FK `buyer_id`, FK `species_id` | CHECK `offer_gold > 0`, CHECK `status IN ('OPEN','FILLED','CANCELLED')` | `idx_mbo_species_open (species_id, status, offer_gold DESC)` | Lưu tiêu chí lọc gen/tính cách/giới tính & số Vàng ký quỹ. |
| `direct_trade_sessions` *(bổ trợ)* | PK `id`, FK `initiator_id`, FK `partner_id` | CHECK `initiator_id <> partner_id`, CHECK `status IN ('OPEN','LOCKED','COMPLETED','CANCELLED')` | `idx_dtrade_users (initiator_id, partner_id, status)` | Hỗ trợ xác nhận 2 bước (`initiator_confirmed`, `partner_confirmed`, reset cả 2 về `false` khi có bất kỳ chỉnh sửa nào). |
| `trade_transactions` | PK `id`, FK `listing_id`, FK `buyer_id`, FK `seller_id`, FK `fish_id` | UK `idempotency_key` | `idx_ttrans_time (created_at DESC)`, `idx_ttrans_buyer (buyer_id)`, `idx_ttrans_seller (seller_id)` | Sổ cái kiểm toán mọi giao dịch chợ, đấu giá, lệnh đặt mua và trao đổi trực tiếp. |
| `quests` | PK `quest_id` | CHECK `quest_type IN ('DAILY','WEEKLY','TUTORIAL','ACHIEVEMENT','EVENT')` | `idx_quests_type (quest_type, is_active)` | Định nghĩa điều kiện mục tiêu & phần thưởng data-driven. |
| `player_quests` | PK `id`, FK `user_id`, FK `quest_id` | UK `(user_id, quest_id, period_key)` | `idx_pquest_user_status (user_id, status)` | `period_key` (ví dụ `2026-12-15` cho Daily) giúp reset sạch sẽ không cần xóa lịch sử. |
| `guilds` | PK `id`, FK `leader_id -> users.id` | UK `name`, UK `tag` | `idx_guilds_level (level DESC)` | Đã chuẩn hóa schema sẵn từ đầu; mở khóa gameplay bang hội ở giai đoạn hậu MVP. |
| `player_friends` | PK `id`, FK `user_a_id`, FK `user_b_id` | CHECK `user_a_id < user_b_id`, UK `(user_a_id, user_b_id)`, CHECK `status IN ('PENDING','ACCEPTED','BLOCKED')` | `idx_friends_a (user_a_id, status)`, `idx_friends_b (user_b_id, status)` | Lưu kèm `requester_id` và `last_gift_at` để kiểm soát giới hạn tặng thức ăn mỗi ngày. |
| `game_events` | PK `id` | UK `code`, CHECK `ends_at > starts_at` | `idx_events_window (is_active, starts_at, ends_at)` | Quản lý mùa giải, lễ hội Tết/Trung Thu/Lễ hội Sông Nước, hệ số thưởng. |

---

### 3. CHIẾN LƯỢC MIGRATION, SEED DATA & TRANSACTION INTEGRITY

1. **Prisma Migrations chuẩn hóa:** Mọi thay đổi schema sinh migration SQL có kiểm soát (`prisma migrate dev` ở local, `prisma migrate deploy` ở staging/prod); không bao giờ dùng `db push` trên production.
2. **Idempotent Seed Data (`apps/api/prisma/seed.ts`):**
   - Nạp toàn bộ `10 fish_species` từ `packages/game-data` (M1 kích hoạt sẵn 3 loài tân thủ, M2 kích hoạt đủ 10 loài).
   - Nạp `12 personalities` + `12 personality_traits` (ẩn & hiếm).
   - Nạp `15 food_items` phủ đủ 5 nhóm dinh dưỡng.
   - Nạp `gacha_banners` chuẩn (có bảng tỷ lệ & pity công khai), danh mục `quests` tân thủ/ngày/tuần, và 1 tài khoản Admin mẫu (chỉ ở môi trường dev).
3. **Chuẩn Transaction PostgreSQL:**
   - Thao tác thường (đổi tên, cập nhật UI): `READ COMMITTED`.
   - Thao tác kinh tế / Chuyển chủ cá / Gacha / Lai tạo: `prisma.$transaction` kết hợp `SELECT ... FOR UPDATE` sắp xếp cố định theo `id ASC` + kiểm tra `version` + ghi sổ cái kép `currency_transactions` & `fish_audit_logs`.

---

<a id="phan-5"></a>

## PHẦN 5. CẤU TRÚC THƯ MỤC DỰ ÁN (MONOREPO)

Sử dụng **npm Workspaces** (tương thích sẵn với `node v22` & `npm 10.9` trên máy cục bộ, không cần cài thêm công cụ quản lý gói lạ):

```text
e:\game\ca\
├── package.json                        # Root npm workspaces, scripts chung (dev, build, test, lint)
├── tsconfig.base.json                  # Strict TypeScript config dùng chung
├── .env.example                        # Mẫu biến môi trường (DB, Redis, JWT, CORS)
├── .gitignore
├── README.md                           # Hướng dẫn cài đặt & chạy dự án
│
├── docs/                               # Tài liệu kiến trúc & thiết kế sống (cập nhật sau mỗi Milestone)
│   ├── 01-feasibility-and-risks.md
│   ├── 02-game-design-document.md
│   ├── 03-technical-design-and-architecture.md
│   ├── 04-database-erd-and-schema.md
│   ├── 05-ui-ux-blueprint-and-assets.md
│   ├── 06-mvp-roadmap.md
│   └── milestone-reports/              # Báo cáo hoàn thành & ảnh chụp thực tế sau M1, M2, M3
│
├── infra/                              # Hạ tầng triển khai Docker / Nginx / Backup
│   ├── docker-compose.yml              # Dev & Staging (postgres, redis, api, web, nginx)
│   ├── docker-compose.prod.yml         # Production overrides + resource limits
│   ├── nginx/
│   │   └── default.conf                # Reverse proxy HTTPS, gzip, WebSocket upgrade
│   └── scripts/
│       ├── backup-db.sh                # Tự động pg_dump + rotation
│       └── verify-env.mjs              # Kiểm tra kết nối Postgres & Redis trước khi boot
│
├── packages/                           # Thư viện nội bộ dùng chung giữa Backend & Frontend
│   ├── shared-types/                   # Contracts DTO, Enums, API Responses, WS Events
│   │   └── src/
│   │       ├── enums/                  # Rarity, PersonalityId, GeneType, LockState, BattleMode...
│   │       ├── dto/                    # Typed payloads cho 12 màn hình & 17 module
│   │       └── ws-events.ts
│   │
│   ├── game-data/                      # Dữ liệu cấu hình mở rộng (Data-Driven Config, KHÔNG chứa logic)
│   │   └── src/
│   │       ├── species/                # 10 file JSON/TS cho 10 loài cá Việt (thêm loài mới chỉ thêm file!)
│   │       ├── personalities/          # Ma trận 12 tính cách, điểm neo khí chất, bảng tính cách ẩn
│   │       ├── genetics/               # Bảng alen 8 gen, quy tắc trội/lặn/đột biến, 30+ biến thể
│   │       ├── foods/                  # 5 nhóm thức ăn & hệ số tác động
│   │       ├── aquariums/              # Hạng hồ, bộ lọc, cây thủy sinh, đồ trang trí Việt
│   │       ├── skills/                 # Thông số kỹ năng chủ động/bị động & hiệu ứng
│   │       └── gacha/                  # Tỷ lệ công khai, bảng pity, cửa hàng mảnh
│   │
│   └── game-core/                      # Pure TypeScript Engines (100% deterministic, zero DB/DOM deps)
│       └── src/
│           ├── prng/                   # Xoroshiro128** seeded PRNG
│           ├── simulation/             # Offline aquarium catch-up, water ecology, mood/temperament drift
│           ├── personality/            # Vector hành vi, tính quan hệ bạn hồ, kiểm tra mở tính cách ẩn
│           ├── genetics/               # Mendel/Polygenic inheritance, Wright's F inbreeding calculator
│           ├── combat/                 # Auto Battle 3v3 tick simulator, AI policy theo tính cách
│           └── economy/                # Công thức thuế, định giá tham chiếu, chi phí lai tạo
│
├── apps/
│   ├── api/                            # Backend NestJS Modular Monolith
│   │   ├── Dockerfile
│   │   ├── prisma/
│   │   │   ├── schema.prisma           # Toàn bộ 35+ bảng PostgreSQL
│   │   │   ├── migrations/             # Prisma SQL migrations có kiểm soát phiên bản
│   │   │   └── seed.ts                 # Seed 10 loài cá, 12 tính cách, thức ăn, banner, nhiệm vụ, tài khoản demo
│   │   ├── src/
│   │   │   ├── main.ts
│   │   │   ├── app.module.ts
│   │   │   ├── common/                 # Guards, Interceptors, Idempotency, Redis Lock, Exception Filters, PrismaService
│   │   │   └── modules/                # ĐÚNG 17 MODULE ĐỘC LẬP
│   │   │       ├── auth/
│   │   │       ├── player/
│   │   │       ├── fish/
│   │   │       ├── aquarium/
│   │   │       ├── care/
│   │   │       ├── food/
│   │   │       ├── personality/
│   │   │       ├── genetics/
│   │   │       ├── breeding/
│   │   │       ├── gacha/
│   │   │       ├── battle/
│   │   │       ├── multiplayer/
│   │   │       ├── marketplace/
│   │   │       ├── economy/
│   │   │       ├── quest/
│   │   │       ├── event/
│   │   │       └── admin/
│   │   └── test/                       # Unit + Integration + Concurrency/Anti-Dupe E2E tests
│   │
│   └── web/                            # Frontend React + TypeScript + Vite + Phaser 3
│       ├── Dockerfile
│       ├── index.html
│       ├── public/
│       │   └── assets/                 # Atlases 2.5D, SVG/PNG anatomy parts, water textures, SFX
│       └── src/
│           ├── main.tsx
│           ├── app/                    # Router, Providers, QueryClient, AuthGuard
│           ├── design-system/          # Tokens (màu men ngọc, gỗ sơn mài, typography), Button, Modal, Tooltip, Toast, Skeleton
│           ├── services/               # Typed REST API client, WebSocket client, Idempotency helper
│           ├── stores/                 # Zustand UI/Session state (đồng bộ từ server, không làm nguồn sự thật)
│           ├── game/                   # Phaser 3 2.5D Engine
│           │   ├── EventBus.ts         # Typed bridge giữa React & Phaser
│           │   ├── PhaserGame.ts       # Bootstrap WebGL + Responsive Scale Manager
│           │   ├── scenes/
│           │   │   ├── BootScene.ts
│           │   │   ├── AquariumScene.ts     # Hồ 2.5D Parallax, ánh sáng caustic, AI cá bơi theo tính cách
│           │   │   └── BattleScene.ts       # Đấu trường Auto Battle 3v3 & Replay Player
│           │   ├── entities/
│           │   │   ├── FishRig25D.ts        # Render đa lớp giải phẫu riêng theo loài + shader biến thể
│           │   │   ├── FishSteeringAI.ts    # Hành vi bơi, ẩn nấp, tranh ăn, đuổi nhau theo tính cách
│           │   │   ├── FoodParticle.ts
│           │   │   └── SkillVfx.ts
│           │   └── shaders/
│           │       ├── WaterCausticPipeline.ts
│           │       └── FishTintPatternPipeline.ts
│           ├── screens/                # ĐÚNG 12 MÀN HÌNH CHÍNH
│           │   ├── AquariumHomeScreen.tsx
│           │   ├── FishCollectionScreen.tsx
│           │   ├── FishDetailScreen.tsx
│           │   ├── FeedingCareScreen.tsx
│           │   ├── BreedingScreen.tsx
│           │   ├── GachaScreen.tsx
│           │   ├── BattleScreen.tsx
│           │   ├── MarketplaceScreen.tsx
│           │   ├── ProfileScreen.tsx
│           │   ├── FriendsScreen.tsx
│           │   ├── RankingScreen.tsx
│           │   └── SettingsScreen.tsx
│           └── components/             # HUD, FishCard, PedigreeTree, PersonalityRadar, CustomConfirmModal
```

---

---

<a id="phan-6"></a>

## PHẦN 6. API SPECIFICATION (REST v1 & WEBSOCKET)

### 3.1. Chuẩn chung REST API
- **Base URL:** `/api/v1`
- **Authentication:** `Authorization: Bearer <access_token>` (kèm Refresh cookie HttpOnly).
- **Idempotency:** Mọi endpoint giao dịch/tiêu hao/lai tạo/gacha bắt buộc header `Idempotency-Key: <uuid-v4>`.
- **Chuẩn Response thành công:**
  ```json
  {
    "success": true,
    "data": { ... },
    "meta": { "serverTime": "2026-12-15T10:00:00.000Z", "requestId": "req_..." }
  }
  ```
- **Chuẩn Response lỗi:**
  ```json
  {
    "success": false,
    "error": {
      "code": "FISH_LOCKED_IN_MARKET",
      "message": "Cá thể đang được đăng bán trên Chợ Thủy Tộc, không thể lai tạo.",
      "details": { "fishId": "...", "lockState": "LISTED_MARKET" }
    }
  }
  ```

### 3.2. Danh mục Endpoint chi tiết theo Module

#### 1. Auth & Player (`AuthModule`, `PlayerModule`)
| Method | Endpoint | Mô tả & Payload chính |
|---|---|---|
| `POST` | `/auth/register` | Đăng ký tài khoản (`username`, `email`, `password`) → tự tạo profile, ví khởi đầu, hồ 40L và 3 cá tân thủ (M1). |
| `POST` | `/auth/login` | Đăng nhập → trả `accessToken` + set Refresh Cookie. |
| `POST` | `/auth/refresh` | Xoay vòng Refresh Token. |
| `POST` | `/auth/logout` | Thu hồi phiên đăng nhập. |
| `GET` | `/players/me` | Hồ sơ người chơi, ví 5 loại tiền tệ, cấp độ, danh hiệu, cấu hình. |
| `PATCH` | `/players/me` | Cập nhật tên hiển thị, tiểu sử, khung avatar. |
| `GET` | `/players/:playerId/public` | Xem hồ sơ công khai & danh sách hồ mở cho khách thăm. |

#### 2. Fish, Personality & Genetics (`FishModule`, `PersonalityModule`, `GeneticsModule`)
| Method | Endpoint | Mô tả & Payload chính |
|---|---|---|
| `GET` | `/species` | Lấy danh mục toàn bộ loài cá (data-driven config + chỉ số chuẩn + mô tả sinh học). |
| `GET` | `/fish` | Danh sách cá thuộc sở hữu (`?speciesId=&rarity=&personality=&lockState=&aquariumId=&page=&limit=`). |
| `GET` | `/fish/:fishId` | Chi tiết đầy đủ 1 cá thể: chỉ số sinh học, chỉ số chiến đấu, tính cách chính/phụ/khí chất/ẩn, 8 gen, lịch sử phát triển. |
| `PATCH` | `/fish/:fishId/nickname` | Đổi biệt danh cho cá. |
| `GET` | `/fish/:fishId/pedigree` | Cây phả hệ đa thế hệ (tối đa 5 đời gần nhất + thông tin `breeder_id`). |
| `GET` | `/fish/:fishId/personality-history` | Lịch sử biến đổi khí chất & tiến độ mở khóa tính cách ẩn. |
| `POST` | `/fish/:fishId/release` | **Phóng sinh sinh thái** (soft-delete cá `FREE`, cộng Điểm Sinh Thái & Mảnh Gen). Bắt buộc `Idempotency-Key`. |

#### 3. Aquarium, Care & Food (`AquariumModule`, `CareModule`, `FoodModule`)
| Method | Endpoint | Mô tả & Payload chính |
|---|---|---|
| `GET` | `/aquariums` | Danh sách hồ của tôi (tự động chạy `catchUp` trước khi trả về). |
| `GET` | `/aquariums/:aquariumId` | Chi tiết hồ: thông số nước, lọc, cây, trang trí, danh sách cá trong hồ, ma trận quan hệ `fish_relationships`. |
| `POST` | `/aquariums/:aquariumId/sync` | Kích hoạt đồng bộ mô phỏng mới nhất và trả về delta sự kiện đã xảy ra khi offline. |
| `POST` | `/aquariums/:aquariumId/fish` | Thả cá vào hồ / rút cá ra kho (`{ fishId, action: "ADD" \| "REMOVE" }`). Kiểm tra dung tích & cảnh báo xung đột. |
| `POST` | `/aquariums/:aquariumId/feed` | Cho cá ăn (`{ foodItemId, quantity, dropPosition: { x, y }, targetFishId? }`). Trừ kho, tính hấp thụ theo tính cách, ghi `feeding_logs`. |
| `POST` | `/aquariums/:aquariumId/clean` | Thay nước & vệ sinh hồ (tăng `cleanliness` & `water_quality`). |
| `POST` | `/aquariums/:aquariumId/interact` | Tương tác chạm/vuốt ve 1 cá thể (`{ fishId, interactionType }`) → phản ứng theo tính cách & tăng Bond (có cooldown). |
| `PATCH` | `/aquariums/:aquariumId/environment` | Chỉnh nhiệt độ sưởi/làm mát, thay đổi cây thủy sinh/trang trí, nâng cấp bộ lọc. |
| `GET` / `PUT` | `/aquariums/:aquariumId/feeding-schedules` | Xem & cấu hình lịch cho ăn tự động khi offline. |
| `GET` | `/inventory` | Kho thức ăn, vật phẩm lai tạo, trang trí, mảnh cá. |
| `POST` | `/shop/food/buy` | Mua thức ăn/vật tư hồ bằng Vàng hoặc Điểm Sinh Thái (`Idempotency-Key`). |

#### 4. Breeding (`BreedingModule`)
| Method | Endpoint | Mô tả & Payload chính |
|---|---|---|
| `POST` | `/breeding/preview` | Kiểm tra tương thích 2 cá (`{ fatherId, motherId }`): trả về hệ số cận huyết $F$, trạng thái hợp lệ, xác suất gen/tính cách, chi phí. |
| `POST` | `/breeding/start` | Bắt đầu ép đẻ (`{ fatherId, motherId, itemIds? }`, `Idempotency-Key`). Khóa bố mẹ, trừ tài nguyên & lượt sinh sản. |
| `GET` | `/breeding/records` | Danh sách các phiên đang ấp và lịch sử lai tạo. |
| `POST` | `/breeding/records/:recordId/claim` | Nhận cá con `FRY` khi hoàn tất thời gian ấp (`Idempotency-Key`). |

#### 5. Gacha (`GachaModule`)
| Method | Endpoint | Mô tả & Payload chính |
|---|---|---|
| `GET` | `/gacha/banners` | Danh sách banner đang mở, tỷ lệ công khai, trạng thái pity cá nhân. |
| `POST` | `/gacha/pull` | Quay 1 lần hoặc 10 lần (`{ bannerId, count: 1 \| 10, paymentType: "TICKET" \| "JADE" }`, `Idempotency-Key`). |
| `GET` | `/gacha/history` | Lịch sử quay phân trang (minh bạch tuyệt đối). |
| `POST` | `/gacha/shards/exchange` | Đổi mảnh cá lấy cá giống mục tiêu (`{ speciesId, rarity }`, `Idempotency-Key`). |

#### 6. Auto Battle (`BattleModule`)
| Method | Endpoint | Mô tả & Payload chính |
|---|---|---|
| `GET` | `/battles/pve/stages` | Danh sách ải PvE Sông Nước Việt Nam & tiến độ vượt ải. |
| `GET` | `/battles/pvp/opponents` | Danh sách đối thủ PvP/Ranked phù hợp MMR. |
| `PUT` | `/battles/defense-squad` | Thiết lập đội hình 3 cá phòng thủ PvP. |
| `POST` | `/battles/start` | Khởi chạy trận đấu (`{ mode, squadFishIds: [3], stageId? \| opponentId? \| bossId? }`, `Idempotency-Key`) → server tính xong và trả về `match + replayEvents + rewards`. |
| `GET` | `/battles/matches` | Lịch sử đấu của người chơi. |
| `GET` | `/battles/matches/:matchId/replay` | Tải đầy đủ snapshot & event log để phát lại trận đấu 2.5D. |

#### 7. Multiplayer & Marketplace (`MultiplayerModule`, `MarketplaceModule`)
| Method | Endpoint | Mô tả & Payload chính |
|---|---|---|
| `GET` | `/friends` | Danh sách bạn bè & lời mời kết bạn. |
| `POST` | `/friends/request` · `/friends/:id/respond` | Gửi / chấp nhận / từ chối kết bạn. |
| `GET` | `/friends/:friendId/aquariums/:aquariumId` | Thăm hồ 2.5D thực tế của bạn bè (read-only snapshot sau catchUp). |
| `POST` | `/friends/:friendId/gift-food` | Tặng thức ăn cho hồ của bạn (giới hạn ngày, thưởng Điểm Sinh Thái). |
| `GET` | `/rankings` | Bảng xếp hạng (`?type=PVP_ELO \| ECOLOGY \| EXHIBITION \| BREEDER&season=current`). |
| `GET` | `/marketplace/listings` | Tìm kiếm & lọc Chợ cá (`speciesId, rarity, personality, minGen, geneFilters, type=FIXED\|AUCTION, sort`). |
| `POST` | `/marketplace/listings` | Đăng bán cố định hoặc mở đấu giá (`{ fishId \| itemId, listingType, price, durationHours }`, `Idempotency-Key`). |
| `POST` | `/marketplace/listings/:id/buy` | Mua ngay nguyên tử (`Idempotency-Key`). |
| `POST` | `/marketplace/listings/:id/bid` | Đặt giá đấu giá (`{ bidAmount }`, có ký quỹ & anti-sniping, `Idempotency-Key`). |
| `DELETE` | `/marketplace/listings/:id` | Hủy niêm yết (chỉ được hủy nếu chưa bán / đấu giá chưa có lượt trả giá). |
| `GET` / `POST` | `/marketplace/buy-orders` | Xem / Tạo lệnh Đặt mua ký quỹ / Khớp bán vào lệnh đặt mua. |
| `POST` | `/trades` · `/trades/:id/offer` · `/trades/:id/confirm` | Quy trình Trao đổi trực tiếp 2 bước xác nhận giữa 2 người chơi. |

#### 8. Economy, Quest, Event & Admin (`EconomyModule`, `QuestModule`, `EventModule`, `AdminModule`)
| Method | Endpoint | Mô tả & Payload chính |
|---|---|---|
| `GET` | `/economy/transactions` | Lịch sử biến động 5 loại tiền tệ của bản thân. |
| `GET` | `/quests` · `POST /quests/:id/claim` | Xem tiến độ nhiệm vụ & nhận thưởng. |
| `GET` | `/events/active` | Danh sách sự kiện đang diễn ra. |
| `GET` | `/admin/economy/dashboard` | *(Role: ADMIN)* Trả về toàn bộ **9 nhóm KPI kinh tế** theo khoảng thời gian. |
| `GET` | `/admin/audit/trades` · `GET /admin/audit/fish/:fishId` | *(Role: ADMIN)* Truy vết toàn bộ lịch sử chuyển chủ & dòng tiền chống gian lận. |

### 3.3. Hợp đồng WebSocket (`/ws` – Socket.IO)
- **Client → Server:**
  - `aquarium:subscribe` `{ aquariumId }` — Theo dõi đồng bộ thời gian thực hồ của mình hoặc hồ đang thăm.
  - `trade:join` `{ tradeSessionId }` — Theo dõi phòng giao dịch trực tiếp 2 người.
  - `auction:watch` `{ listingId }` — Theo dõi biến động giá đấu giá theo thời gian thực.
- **Server → Client:**
  - `aquarium:state_updated` — Đẩy trạng thái nước/cá sau khi bạn bè tặng thức ăn hoặc lịch tự động chạy.
  - `fish:trait_unlocked` — Thông báo ngay khi cá khai mở Tính cách ẩn hoặc chuyển khí chất đáng chú ý.
  - `auction:bid_placed` — Cập nhật giá cao nhất & gia hạn thời gian anti-sniping.
  - `trade:session_updated` — Cập nhật vật phẩm đề nghị / trạng thái xác nhận của đối tác.
  - `social:friend_visited` / `social:gift_received` / `battle:challenge_received` — Thông báo toast trong game.

---

<a id="phan-7"></a>

## PHẦN 7. UI/UX BLUEPRINT 2.5D & DESIGN SYSTEM

### 1. ĐỊNH HƯỚNG MỸ THUẬT 2.5D THUẦN VIỆT ("THỦY MẶC GỐM VIỆT HIỆN ĐẠI")

#### 1.1. Tuyên ngôn thẩm mỹ (Chống giao diện game Trung Quốc đại trà)
- **KHÔNG làm:** Nút bấm bóng loáng đỏ-vàng chói gắt, khung rồng phượng nặng nề, huy hiệu VIP nhấp nháy, hàng chục icon nạp tiền/chấm đỏ che kín màn hình hồ cá.
- **LÀM:** Kết hợp **ánh sáng mặt nước trong trẻo tự nhiên**, **men ngọc gốm Chu Đậu / Bát Tràng**, **nét gỗ trầm sơn mài ấm áp** và **họa tiết sóng nước – lá sen tối giản hiện đại**.
- **Chiều sâu 2.5D (5 lớp Parallax chuẩn):**
  1. **Lớp 0 – Hậu cảnh sâu (`z = 0`):** Ánh sáng xuyên mặt nước, bóng đá ngầm, cây thủy sinh mờ nhẹ (blur/tint theo độ sâu).
  2. **Lớp 1 – Trung cảnh sinh thái (`z = 1`):** Lũa tràm, đá tai mèo, chum gốm Việt, bụi rong đuôi chó & lá sen uốn lượn nhẹ theo dòng chảy lọc.
  3. **Lớp 2 – Không gian bơi đa tầng (`z = 2`):** Cá bơi có **depth-sorting theo trục Z ảo (`depthFactor 0.78 -> 1.08`)** — cá bơi ra xa nhỏ hơn nhẹ và ngả sắc xanh nước nhẹ, cá bơi gần kính rõ nét sắc sảo, bóng đổ mềm xuống nền cát đáy!
  4. **Lớp 3 – Hiệu ứng mặt nước & hạt (`z = 3`):** Tia nắng xuyên (*god rays*), lưới ánh sáng đáy (*water caustics*), bong bóng khí từ máy lọc, hạt thức ăn chìm/nổi, gợn sóng khi chạm tay.
  5. **Lớp 4 – Lớp HUD Kính Mờ (`z = 4`):** Giao diện React gọn nhẹ ở rìa màn hình, hỗ trợ **Chế độ Ngắm Cá (Zen Mode)** ẩn 100% HUD chỉ bằng 1 chạm.

---

### 2. DESIGN SYSTEM TOKENS

#### 2.1. Bảng màu tự nhiên (Natural Vietnamese Aquatic Palette)
| Token | Mã màu | Vai trò sử dụng |
|---|---|---|
| `--bg-deep-water` | `#091C24` | Nền sâu giao diện tối, thanh điều hướng kính mờ |
| `--bg-pond-slate` | `#102B36` | Nền thẻ (Card), Panel, Modal nền sâu |
| `--surface-ceramic` | `#F4EFE6` | Nền giấy gốm sáng (dùng cho Bách khoa cá, Phả hệ, chi tiết sạch sẽ) |
| `--brand-jade` | `#2FA493` | Màu chủ đạo (Men ngọc thủy sinh), nút hành động chính, thanh nước sạch |
| `--brand-lotus-coral` | `#D96B52` | Điểm nhấn ấm (Đỏ son gốm / Hoa sen), cảnh báo mềm, nút chiến đấu |
| `--accent-amber` | `#D9A441` | Vàng ánh nắng / Vàng tiền tệ (dịu mắt, không chói neon) |
| `--status-healthy` | `#43B581` | Sức khỏe tốt, quan hệ Thân thiện, môi trường đạt chuẩn |
| `--status-warn` | `#E3A03B` | Đói, nước cần vệ sinh, quan hệ Cạnh tranh |
| `--status-danger` | `#D64550` | Xung đột không hòa hợp, cận huyết cao $F \ge 0.25$, lỗi hệ thống |
| `--rarity-n / r / sr / ssr / ur` | `#8FA6AE` / `#4E9F74` / `#4C8FD6` / `#A76BDF` / `#E0A33A` | Nhận diện 5 bậc hiếm hài hòa, dễ phân biệt cả với người mù màu (kèm ký hiệu chữ & số sao) |

#### 2.2. Typography & Hệ thống Component bắt buộc
- **Font chữ hỗ trợ 100% dấu tiếng Việt sắc nét:**
  - Tiêu đề bản sắc: `Be Vietnam Pro` (SemiBold/Bold) hoặc `Playfair Display` (cho tên loài & danh hiệu nghệ nhân).
  - Giao diện & số liệu: `Be Vietnam Pro` / `Inter` + `tabular-nums` (đảm bảo đồng hồ đếm ngược, Vàng, HP/ATK không bị rung giật khi thay đổi).
- **Quy chuẩn trạng thái bắt buộc cho mọi màn hình:**
  - **Animation & Micro-interaction:** Hover nâng nhẹ thẻ (`translateY(-2px)`), nút phản hồi gợn sóng nhẹ, chuyển tab mượt 180–240ms.
  - **Tooltip giàu thông tin:** Di chuột (PC) hoặc chạm giữ/icon `?` (Mobile) xem ngay tác động chi tiết của từng Tính cách, Gen, Hệ số $F$, Kỹ năng.
  - **Custom Modal & Confirm Dialog:** **Cấm tuyệt đối `window.alert()`, `window.confirm()`, `window.prompt()`**. Toàn bộ xác nhận (Phóng sinh, Đăng bán chợ, Mua ngay, Lai tạo, Đăng xuất) dùng `<AppModal>` tùy biến có giải thích hậu quả rõ ràng.
  - **Loading / Error / Empty States:** Skeleton loading khớp bố cục; Error Banner có nút *Thử lại*; Empty State có minh họa nhẹ và nút kêu gọi hành động (ví dụ: *"Hồ đang trống — Thả cá từ Kho cá ngay"*).
  - **Toast & Notification Center:** Thông báo trượt gọn góc trên phải (tính cách ẩn mở khóa, bạn bè tặng thức ăn, đấu giá bị vượt giá).

---

### 3. KIẾN TRÚC ĐIỀU HƯỚNG & BLUEPRINT 12 MÀN HÌNH

#### 3.1. Sơ đồ điều hướng Responsive (Web PC & Mobile)
- **Web PC (`>= 1024px`):** Thanh điều hướng dọc gọn bên trái (Icon + Nhãn) + Thanh tài nguyên mỏng trên cùng (5 loại tiền tệ + Thông báo + Cài đặt). Hồ 2.5D chiếm `> 80%` diện tích màn hình chính.
- **Mobile (`< 1024px`):** Thanh Dock 5 mục chính cố định dưới đáy (`Hồ Cá`, `Kho Cá`, `Lai Tạo`, `Chiến Đấu`, `Chợ`) + Ngăn kéo mở rộng (`Gacha`, `Bạn Bè`, `Xếp Hạng`, `Hồ Sơ`, `Cài Đặt`). Hỗ trợ thao tác chạm 1 tay (vùng chạm tối thiểu `44x44px`).

```mermaid
flowchart TB
    Home["1. Home / Hồ Cá 2.5D (Trung tâm)"]
    Home --> Col["2. Kho Cá & Bách Khoa"]
    Home --> Feed["4. Chăm Sóc & Dinh Dưỡng"]
    Home --> Breed["5. Trại Lai Tạo 8 Gen"]
    Home --> Gacha["6. Gacha & Đổi Mảnh"]
    Home --> Battle["7. Đấu Trường Auto Battle"]
    Home --> Market["8. Chợ Thủy Tộc"]
    Home --> Social["10. Bạn Bè & Thăm Hồ"]
    Home --> Rank["11. Bảng Xếp Hạng"]
    Home --> Profile["9. Hồ Sơ Nghệ Nhân"]
    Home --> Settings["12. Cài Đặt Hệ Thống"]
    Col --> Detail["3. Chi Tiết Cá Thể (Tính cách, Gen, Phả hệ)"]
    Home -.->|"Chạm trực tiếp vào cá"| Detail
    Social -.->|"Thăm hồ 2.5D bạn bè"| Home
```

#### 3.2. Đặc tả 12 Màn hình chuẩn

| # | Màn hình | Bố cục & Thành phần cốt lõi | Tương tác trọng điểm |
|---|---|---|---|
| **1** | **Home / Aquarium** | Toàn cảnh Phaser 3 2.5D; góc trên trái: tên hồ, dung tích, **Chỉ số Sinh thái**, **Chất lượng nước**, **Độ sạch**, **Nhiệt độ**; góc dưới: thanh thao tác nhanh (*Cho ăn, Vệ sinh, Bố trí hồ, Chế độ Ngắm Cá*). | Chạm trực tiếp vào cá đang bơi để vuốt ve/mở thẻ nhanh; thả thức ăn tại vị trí con trỏ; hiển thị bong bóng cảm xúc tính cách & cảnh báo nếu có cặp cá xung đột. |
| **2** | **Fish Collection** | 2 tab: *Kho Cá Của Tôi* (lưới thẻ cá có preview màu/vây, nhãn loài, Rarity, Tính cách, trạng thái khóa) & *Bách Khoa Cá Việt* (tiến độ sưu tầm 10 loài + 30 biến thể + thông tin sinh học). | Bộ lọc đa chiều (Loài, Độ hiếm, Tính cách, Trạng thái khóa, Giới tính), sắp xếp theo Cấp/Lực chiến/Điểm triển lãm/Thế hệ. |
| **3** | **Fish Detail** | Cột trái: khung 2.5D xoay/ngắm cá riêng biệt + đổi biệt danh + nút Phóng sinh; Cột phải 4 tab: *Tổng quan & Bond*, *Tính cách & Khí chất*, *Bộ 8 Gen*, *Phả hệ & Nhật ký*. | Biểu đồ la bàn khí chất 2 trục `(Năng lượng × Xã hội)` có hiển thị vùng giới hạn trôi; hiển thị tiến độ mở **Tính cách ẩn**; cây phả hệ tương tác nhấp xem tổ tiên. |
| **4** | **Feeding & Care** | 3 khu vực: *Kho 5 nhóm Thức ăn* (ghi rõ ưu/nhược & độ hợp loài), *Bảo trì Sinh thái* (thay nước, sưởi/mát, bộ lọc, cây thủy sinh, trang trí), *Lịch cho ăn tự động*. | Cấu hình Auto-Feed theo khung giờ để yên tâm offline; xem trước dự báo độ sạch & sinh thái trước khi thả thêm cá hoặc cây. |
| **5** | **Breeding** | 2 khe chọn Cá Bố & Cá Mẹ + bảng trung tâm *Phân tích Di truyền & Cận huyết* + danh sách *Ổ Ấp đang chạy* + *Lịch sử Lai tạo*. | Thanh đồng hồ trực quan hệ số cận huyết $F$ (Xanh an toàn / Vàng line-breeding / Đỏ bị chặn); biểu đồ xác suất màu, vây, tính cách đời con. |
| **6** | **Gacha** | Banner nghệ thuật thủy mặc; nút Quay x1 / x10; thanh tiến trình **Pity SR (10) & SSR/UR (60/80/160)** hiển thị minh bạch ngay mặt tiền; nút *Bảng Tỷ Lệ*, *Lịch Sử Quay*, *Đổi Mảnh Cá*. | Hiệu ứng mở gacha kiểu vòng sóng nước & ánh sen 2.5D (có nút Bỏ qua nhanh); xem đầy đủ log quay lưu trên server. |
| **7** | **Battle** | 5 thẻ chế độ (*PvE Sông Nước, PvP, Ranked, Boss, Tournament*); giao diện xếp đội hình 3 cá (hiện gợi ý cộng hưởng tính cách); **Đấu trường Phaser 3 2.5D** phát Replay 60 FPS kèm log chiến đấu, tốc độ 1x/2x, thanh tua lại. | Xem lại lịch sử đấu & Replay bất kỳ trận cũ nào; màn hình tổng kết rõ sát thương/hồi máu/khống chế từng cá + điểm thưởng. |
| **8** | **Marketplace** | 4 tab: *Chợ Giá Cố Định*, *Đấu Giá Trực Tiếp*, *Lệnh Đặt Mua*, *Trao Đổi Cá* + nút *Đăng Bán Của Tôi* & *Lịch Sử Giao Dịch*. | Lọc sâu theo Gen, Tính cách, Thế hệ, Độ hiếm; đồng hồ đếm ngược đấu giá realtime qua WebSocket; phòng Trade 2 bên có khóa & xác nhận 2 bước chống đổi giá. |
| **9** | **Profile** | Thẻ danh thiếp Nghệ nhân (Avatar, Danh hiệu, Cấp độ, Điểm Danh Vọng, Điểm Sinh Thái), Hồ trưng bày chính, thống kê dòng cá do mình lai tạo, nhật ký thành tựu. | Sao chép mã ID để kết bạn; thay đổi danh hiệu và hồ trưng bày công khai. |
| **10** | **Friends** | Tìm bạn theo tên/ID, danh sách bạn bè kèm trạng thái hồ, lời mời kết bạn; nút *Thăm Hồ*, *Tặng Thức Ăn* (đếm giới hạn ngày), *Thách Đấu*. | Vào thẳng cảnh Phaser 3 hồ cá của bạn bè, xem cá bạn đang bơi và thả quà thức ăn trực tiếp xuống hồ bạn! |
| **11** | **Ranking** | 4 bảng xếp hạng: *Đấu Trường Ranked*, *Hồ Sinh Thái Đẹp Nhất*, *Triển Lãm Cá Quý*, *Nghệ Nhân Lai Tạo*; hiển thị vị trí cá nhân & phần thưởng mùa. | Nhấp vào người chơi trên BXH để xem hồ sơ công khai & thăm hồ mẫu. |
| **12** | **Settings** | Đồ họa 2.5D (*Thấp / Trung bình / Cao* – điều khiển shader caustic & mật độ bong bóng), Âm lượng Nhạc nền / Nước / SFX, Thông báo, Đổi mật khẩu & quản lý phiên đăng nhập. | Áp dụng tức thì cấu hình đồ họa lên Phaser 3 mà không cần tải lại trang. |

---

---

<a id="phan-8"></a>

## PHẦN 8. DANH SÁCH ASSET CẦN SẢN XUẤT

### 4.1. Chiến lược sản xuất Asset 2.5D (Đảm bảo 10 loài khác biệt hoàn toàn hình thái)
Mỗi loài có **1 bộ giải phẫu 7–9 bộ phận tách rời (Anatomy Rig)** đặt trên trục xương 2.5D (Spine/Procedural Multi-part Mesh trong Phaser 3):
- `head` (đầu, miệng, mắt, nắp mang, râu nếu có), `body_main` (thân), `dorsal_fin` (vây lưng), `pectoral_fin` (vây ngực — lớp trước tạo chiều sâu 2.5D), `pelvic_fin` (vây bụng), `anal_fin` (vây hậu môn), `caudal_fin` (đuôi), `pattern_mask` (mặt nạ hoa văn để shader phối 30+ biến thể sắc nét).
- **Lộ trình chất lượng hình ảnh:**
  - **M1–M2 (Playable High-Craft Pipeline):** Xây dựng bộ SVG/PNG vẽ chi tiết từng bộ phận theo đúng hình thái giải phẫu riêng của từng loài + animation xương/sóng sin 2.5D mượt mà (đập vây, uốn thân, phồng mang, vẫy râu, đớp mồi, nghỉ đáy, nghiêng mình tương tác).
  - **Nâng cấp thương mại (Art Upgrade):** Thay trực tiếp texture atlas bằng bộ vẽ tay Digital Painting / Spine 2D xuất JSON mà **không cần sửa kiến trúc code `FishRig25D`**.

### 4.2. Bảng kê Asset chi tiết

| Nhóm Asset | Số lượng M1 | Số lượng M2 | Số lượng M3 | Chi tiết sản xuất & Đặc tả kỹ thuật |
|---|---|---|---|---|
| **1. Cá 2.5D – Khung giải phẫu riêng theo loài** | 3 loài (`Lia Thia`, `Cá Vàng`, `Cá Trê`) | Đủ **10 loài** thuần Việt | 10 loài + **3 Boss Thủy Quái** | Mỗi loài gồm 7–9 layer giải phẫu khác biệt hoàn toàn (không clone đổi màu). Đạt 512×512px/atlas, hỗ trợ mipmap & WebGL texture packing. |
| **2. Bộ Animation cho mỗi loài** | 5 trạng thái × 3 loài | 6 trạng thái × 10 loài | + Animation kỹ năng & trúng đòn | Bắt buộc: `swim` (bơi thường/nhanh), `eat` (đớp mồi), `rest` (nghỉ tầng đáy/cây), `interact` (phản ứng chạm/phồng mang/lắc thân), `idle`, `skill_cast`, `hit/ko`. |
| **3. Biến thể Màu sắc & Hình thái (Gen)** | 6 biến thể cơ bản | **30+ biến thể** (3+ mỗi loài) | 30+ biến thể + hiệu ứng ánh kim/vảy rồng | Pattern Mask trắng-đen + bảng Palette Gen + bộ phận vây thay thế (`FinGene`: Halfmoon, Crowntail, Butterfly, Dumbo, Swordtail...). |
| **4. Môi trường Hồ 2.5D Parallax** | 1 chủ đề (*Hồ Kính Gốm Việt*) | +2 chủ đề (*Ao Sen Làng Quê*, *Suối Đá Rừng Tràm*) | +1 chủ đề (*Hồ Trưng Bày Thủy Cung*) | Mỗi chủ đề gồm 4 lớp: Background gradient, Midground rocks/wood, Substrate cát/sỏi đáy, Water surface + Caustic shader texture. |
| **5. Cây thủy sinh & Trang trí thuần Việt** | 4 cây + 3 trang trí | 10 cây + 10 trang trí | +5 trang trí phần thưởng Ranked | Rong đuôi chó, Thủy cúc, Rêu Java, Sen mini, Súng nhỏ, Bèo nhật, Lũa tràm, Đá tai mèo, Chum gốm Chu Đậu, Cầu tre, Hang đất nung. |
| **6. Thức ăn & Hạt tương tác** | 5 nhóm thức ăn (1 sprite/hạt mỗi nhóm) | 15 loại thức ăn đầy đủ | Giữ nguyên + hộp quà bạn bè | Hạt nổi (Cơ bản), Trùn/tép chìm chậm (Giàu đạm), Viên đỏ/xanh (Sắc tố), Viên lá bàng (Phục hồi), Mồi ánh kim (Đặc biệt) + bong bóng khí, gợn nước. |
| **7. Đấu trường & Hiệu ứng Kỹ năng (VFX)** | — | — | **5 Đấu trường PvE/PvP** + **10 bộ VFX kỹ năng riêng** | Bối cảnh Sông Nước Việt Nam (Ao Làng, Kênh Miền Tây, Sông Hồng, Hồ Ba Bể, Vịnh Hạ Long); hiệu ứng nước xoáy, gai lưng, sương bùn, sóng cầu vồng, cột nước Long Môn, chuỗi bong bóng ngọc, bão râu... |
| **8. Icon UI & Biểu cảm Tính cách** | 12 icon Tính cách + 5 tiền tệ + icon HUD | +8 icon Tính cách ẩn + 8 icon Gen + huy hiệu Rarity | +5 khung Ranked + icon Chợ/Đấu giá | Bộ icon vector SVG thống nhất nét mảnh hiện đại; bộ bong bóng suy nghĩ nhỏ hiện trên đầu cá trong hồ (*Vui, Đói, Tò mò, Cảnh giác, Giận, Ngại ngùng*). |
| **9. Âm thanh & Soundscape** | Nhạc nền thư giãn + tiếng nước lọc + 5 SFX chăm sóc | +SFX Gacha + SFX Lai tạo/Nở cá con | +Nhạc nền Battle + 10 SFX kỹ năng + SFX Chợ | Định dạng `.ogg` / `.mp3` nén nhẹ (`< 2 MB` tổng gói khởi đầu), lazy-load theo màn hình. |

---

<a id="phan-9"></a>

## PHẦN 9. KẾ HOẠCH TRIỂN KHAI MVP (3 MILESTONE)

### 1. LỘ TRÌNH PHÁT TRIỂN 3 MILESTONE (THEO PHẦN 14 & 15)

```mermaid
flowchart LR
    P0["Phase 0: Duyệt Kiến Trúc & Thiết Lập Postgres/Redis"] --> M1["Milestone 1: Aquarium Prototype (3 loài, Hồ 2.5D, Chăm sóc, Tính cách cơ bản)"]
    M1 --> G1{"Gate M1: Kiểm thử + Báo cáo + Ảnh thực tế"}
    G1 --> M2["Milestone 2: Collection & Breeding (10 loài, 30 biến thể, Gacha, 8 Gen, Tính cách đầy đủ)"]
    M2 --> G2{"Gate M2: Kiểm thử + Báo cáo + Ảnh thực tế"}
    G2 --> M3["Milestone 3: Battle & Multiplayer (Auto Battle 3v3, PvE/PvP/Rank, Chợ, Nhiệm vụ, Admin)"]
    M3 --> G3{"Gate M3: Kiểm thử tải/bảo mật + Báo cáo + Ảnh thực tế"}
    G3 --> Post["Giai đoạn Thương mại: Bang hội, Đấu giá nâng cao, Giải liên server, Sự kiện lớn"]
```

---

### 2. CHI TIẾT PHẠM VI & TIÊU CHÍ NGHIỆM THU TỪNG MILESTONE

#### MILESTONE 1 – AQUARIUM PROTOTYPE (Nền tảng thật, chơi được & đẹp ngay từ đầu)
**Mục tiêu:** Chứng minh trải nghiệm ngắm cá 2.5D thuần Việt sống động, cá có hành vi tính cách quan sát được, hệ thống chăm sóc & mô phỏng offline chạy thật 100% trên NestJS + PostgreSQL + Redis.

- **Hạ tầng & Core:**
  - Khởi tạo Monorepo (`apps/api`, `apps/web`, `packages/shared-types`, `packages/game-core`, `packages/game-data`, `infra/docker-compose.yml`).
  - Triển khai PostgreSQL schema đầy đủ các bảng cốt lõi + Prisma migrations + Seed data chuẩn.
  - Xây dựng Design System ("Thủy Mặc Gốm Việt Hiện Đại") — tuyệt đối không dùng `alert/confirm` trình duyệt.
- **Tính năng hoàn chỉnh bắt buộc:**
  1. **Đăng ký / Đăng nhập thật** (`AuthModule`: Argon2id + JWT + Refresh Rotation) + Tự động tạo Hồ khởi đầu 40L và 3 cá tân thủ.
  2. **Hồ cá 2.5D (Phaser 3):** Parallax đa lớp, ánh sáng caustic, bong bóng lọc, cây thủy sinh, trang trí cơ bản, Chế độ Ngắm Cá (Zen Mode) và tương thích PC + Mobile responsive.
  3. **3 loài cá khác biệt giải phẫu hoàn toàn:** *Cá Lia Thia*, *Cá Vàng*, *Cá Trê* (với đầy đủ 4+ animation: bơi, ăn, nghỉ ngơi, tương tác — không clone đổi màu).
  4. **Hệ thống Cho ăn & Chăm sóc:** 5 nhóm thức ăn có tác động khác biệt thật lên đói/sức khỏe/nước/màu, vệ sinh thay nước, điều chỉnh nhiệt độ, **Lịch cho ăn tự động**, **Offline Catch-up Simulation** phía server.
  5. **Tính cách cơ bản (12 tính cách nạp từ DB):** Khác biệt trực tiếp trong AI bơi (cá *Nhút nhát* trốn gần cây, *Tò mò* tiến lại con trỏ, *Hung hăng* tranh mồi, *Hiếu động* bơi nhanh) + bong bóng biểu cảm + phản ứng khác nhau khi cho ăn & tương tác.
  6. **Trạng thái cá & Lưu dữ liệu bền vững:** Màn hình `Home/Aquarium`, `Fish Collection` (cơ bản), `Fish Detail` (chỉ số, lịch sử), `Feeding & Care`, `Settings` — tải lại trang hoặc đăng nhập máy khác vẫn giữ nguyên 100% dữ liệu từ PostgreSQL.
- **Kiểm thử nghiệm thu M1:**
  - Unit tests cho `packages/game-core` (offline simulation catch-up, water ecology, food absorption, personality modifiers).
  - Integration/E2E tests cho Auth, Aquarium sync, Feed, Clean, Persistence sau reload.
  - Xác minh trực quan trên trình duyệt (Desktop + Mobile viewport) + chụp ảnh màn hình thực tế.

---

#### MILESTONE 2 – COLLECTION, PERSONALITY DEPTH & BREEDING (Chiều sâu sinh học & Sưu tầm)
**Mục tiêu:** Hoàn thiện trọn vẹn hệ sinh thái 10 loài cá Việt, chiều sâu Tính cách 4 lớp, Gacha minh bạch có bảo hiểm và Lai tạo 8 gen đa thế hệ.

- **Tính năng hoàn chỉnh bắt buộc:**
  1. **Đủ 10 loài cá thuần Việt (Data-Driven Config)** và **tối thiểu 30 biến thể ngoại hình** (màu sắc + hoa văn + hình thái vây render bằng multi-layer shader/parts).
  2. **Bách Khoa Cá Việt & Kho Cá hoàn chỉnh:** Lọc đa chiều theo loài, độ hiếm, tính cách, thế hệ, trạng thái khóa; Phóng sinh sinh thái đổi Điểm Sinh Thái.
  3. **Hệ thống Tính cách đầy đủ 4 lớp:** Tính cách chính + Tính cách phụ + **Khí chất động có giới hạn & Lịch sử thay đổi** (`personality_history`) + **Tính cách ẩn** (xuất hiện ở cả cá N/R và khai phá qua gameplay) + **Quan hệ giữa cá trong hồ** (*Thân thiện / Cạnh tranh / Không hòa hợp* có phản hồi trực quan khi có xung đột!).
  4. **Hệ thống Di truyền 8 Gen & Lai tạo 9 bước:** `ColorGene`, `PatternGene`, `FinGene`, `SizeGene`, `VitalGene`, `CombatGene`, `SkillGene`, `PersonalityGene` (trội/lặn/đột biến); kiểm tra huyết thống 5 đời bằng **Hệ số cận huyết Wright's $F$**; khóa bố mẹ; ấp nở cá con `FRY -> JUVENILE -> ADULT`; cây **Phả hệ đa thế hệ** trực quan.
  5. **Gacha minh bạch có bảo hiểm:** 4 nhóm banner, CSPRNG phía server, Soft Pity (60) + Hard Pity (80/160) + SR Pity (10), công khai tỷ lệ, lịch sử quay đầy đủ, **Cửa hàng Mảnh Cá đổi thưởng**.
- **Kiểm thử nghiệm thu M2:**
  - Unit & Property-based tests cho bộ di truyền 8 gen, tính Wright's $F$ (xác minh chặn $F \ge 0.25$ và phạt nhẹ cận huyết xa), mô phỏng Monte Carlo 100.000 lượt quay Gacha xác minh đúng tỷ lệ công khai & Pity.
  - E2E tests chống lai tạo 2 lần đồng thời cùng 1 con cá (Concurrency Lock test).
  - Xác minh trực quan 10 loài khác biệt giải phẫu + cây phả hệ + màn hình Gacha/Breeding + chụp ảnh thực tế.

---

#### MILESTONE 3 – AUTO BATTLE, MULTIPLAYER, MARKETPLACE & ADMIN (Thương mại hóa hoàn chỉnh)
**Mục tiêu:** Hoàn thiện vòng lặp cạnh tranh, tương tác cộng đồng, nền kinh tế giao dịch tự do chống gian lận và bộ công cụ vận hành thương mại.

- **Tính năng hoàn chỉnh bắt buộc:**
  1. **Auto Battle 3v3 Deterministic (Server-Authoritative):** Đủ 6 chỉ số (`HP/ATK/DEF/SPD/CRIT/RES`), kỹ năng Chủ động/Bị động riêng cho cả 10 loài, hành vi AI theo 12 tính cách, nhịp độ chuẩn 60–120 giây (Sudden Escalation từ giây 75), **không chết vĩnh viễn khi thua**.
  2. **Đủ chế độ chiến đấu & Replay 2.5D:** PvE Sông Nước Việt Nam, PvP (đội hình thủ + thách đấu), Ranked ELO theo mùa, Boss Thủy Quái, khung Tournament cuối tuần; lưu log & xem lại Replay 1x/2x trên Phaser 3.
  3. **Multiplayer & Xã hội thật (WebSocket + DB):** Tìm bạn, kết bạn, **Thăm hồ 2.5D thực tế của bạn bè**, tặng thức ăn hằng ngày, thách đấu giao hữu, 4 Bảng xếp hạng (`Ranking`) cập nhật qua Redis Sorted Sets, Hồ sơ nghệ nhân (`Profile`).
  4. **Chợ Thủy Tộc (Marketplace) & Giao dịch nguyên tử:** Đăng bán giá cố định, Đặt mua ký quỹ, Đấu giá chống sniping (realtime WebSocket), Trao đổi trực tiếp 2 bước xác nhận, giao dịch vật phẩm; lịch sử giao dịch & sổ cái kiểm toán bất biến.
  5. **Nhiệm vụ & Sự kiện:** Nhiệm vụ Tân thủ / Ngày / Tuần / Thành tựu (`QuestModule`) tự động bắt sự kiện; khung Sự kiện (`EventModule`).
  6. **Economy Admin Dashboard:** Báo cáo trực quan đầy đủ **9 chỉ số kinh tế bắt buộc** (tổng cung Vàng/Ngọc, Faucet/Sink, giá cá trung bình, nguồn cung cá hiếm, khối lượng giao dịch, winrate theo loài, tỷ lệ dùng & thắng theo 12 tính cách) + màn hình kiểm toán giao dịch.
  7. **Đóng gói Triển khai:** Docker Compose production + Nginx HTTPS config + script backup PostgreSQL tự động.
- **Kiểm thử nghiệm thu M3:**
  - **Concurrency & Anti-Duplication Security Tests:** Bắn đồng thời 20 request mua cùng 1 con cá, bán + lai tạo song song, rút tiền âm ví, giả mạo payload thắng trận → xác minh 100% bị chặn, tổng cung Vàng & quyền sở hữu cá bảo toàn tuyệt đối!
  - **Battle Balance Verification:** Chạy 1.000 trận mô phỏng giữa các đội hình khác nhau xác minh thời lượng trung bình nằm trong 60–120 giây và không có loài/tính cách nào winrate lệch bất thường.
  - E2E tests toàn bộ 12 màn hình + chụp ảnh thực tế + kiểm thử Docker build.

---

#### GIAI ĐOẠN HẬU MVP (POST-MVP COMMERCIAL EXPANSION)
Các tính năng đã thiết kế sẵn schema/hook nhưng chủ động xếp sang giai đoạn sau theo Phần 14:
- Hệ thống Bang hội Thủy Tộc (`guilds` – hồ chung bang hội, nhiệm vụ bang).
- Đấu giá nâng cao (đấu giá kín, đấu giá lô nhiều cá, lịch sử biểu đồ giá nến).
- Giải đấu liên server (Cross-server Championship & chế độ khán giả trực tiếp).
- Sự kiện quy mô lớn theo mùa lễ hội (Tết Nguyên Đán, Trung Thu, Lễ hội Cá Chép Hóa Rồng).

---

### 3. QUY TRÌNH BÁO CÁO BẮT BUỘC SAU MỖI MILESTONE (THEO PHẦN 15)

Kết thúc mỗi Milestone (M1, M2, M3), dự án chỉ được coi là hoàn tất khi xuất đầy đủ báo cáo lưu tại `docs/milestone-reports/milestone-X-report.md` gồm đúng 7 mục:
1. **Danh sách tính năng hoàn thành** (đối chiếu 1-1 với cam kết Milestone).
2. **Danh sách tính năng chưa hoàn thành / giới hạn đã biết** (ghi rõ trạng thái & lý do, không che giấu hay giả lập).
3. **Danh sách lỗi đã phát hiện & trạng thái xử lý** (Bug log).
4. **Kết quả kiểm thử tự động & thủ công** (Unit, Integration, Concurrency, E2E — kèm lệnh chạy và kết quả thật).
5. **Ảnh chụp giao diện thực tế** (Desktop + Mobile responsive chụp trực tiếp từ ứng dụng đang chạy với dữ liệu DB thật).
6. **Hướng dẫn chạy dự án cập nhật** (từ cài đặt môi trường, migrate, seed đến khởi chạy).
7. **Cập nhật tài liệu kỹ thuật** (đồng bộ ERD, API Spec, GDD nếu có bất kỳ điều chỉnh nhỏ nào trong quá trình triển khai).

---

<a id="phan-10"></a>

## PHẦN 10. RỦI RO KỸ THUẬT & PHƯƠNG ÁN XỬ LÝ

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

---

<a id="phu-luc"></a>

## PHỤ LỤC: CÁC ĐIỂM CẦN CHỐT TRƯỚC KHI KHỞI ĐỘNG MILESTONE 1

1. **Hạ tầng PostgreSQL 16 & Redis 7 cục bộ:** Máy hiện có `Node v22.16.0`, `npm 10.9.2`, `Git 2.54`, chưa cài Docker/PostgreSQL/Redis. Chọn:
   - **Phương án A (Khuyến nghị):** Cài Docker Desktop và khởi chạy `infra/docker-compose.yml` (PostgreSQL 16 + Redis 7).
   - **Phương án B:** Cài PostgreSQL 16 Windows trực tiếp hoặc cung cấp `DATABASE_URL` & `REDIS_URL` từ cloud dev.
2. **Chốt 3 loài khởi đầu Milestone 1:** *Cá Lia Thia* (tầng mặt–giữa), *Cá Vàng* (tầng giữa), *Cá Trê* (tầng đáy, 4 đôi râu dài).
3. **Chốt quy tắc cận huyết:** Chặn cứng lai cận huyết trực hệ ($F \ge 0.25$); cho phép lai dòng xa ($0.0625 \le F < 0.25$) với đánh đổi thể lực `VitalGene` (-8% đến -15%).
4. **Chốt pipeline Art 2.5D MVP:** Hệ thống *Layered 2.5D Anatomy Rig* (SVG/PNG giải phẫu riêng cho 10 loài) chạy mượt 60 FPS trên Phaser 3 và hỗ trợ thay thế trực tiếp bằng Spine 2D thương mại mà không sửa code.
