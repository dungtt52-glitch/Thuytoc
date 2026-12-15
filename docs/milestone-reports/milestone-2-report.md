# BÁO CÁO NGHIỆM THU MILESTONE 2 – COLLECTION, GACHA, BREEDING & 2.5D THỦY MẶC ART UPGRADE
## THỦY TỘC – Huyền Thoại Cá Việt (V1.1)

- **Ngày nghiệm thu:** 2026-12-15
- **Phạm vi:** Milestone 2 – Collection & Breeding + Nâng cấp đồ họa cá 2.5D Thủy Mặc độ phân giải cao (2× Retina) cho đủ 10 loài cá Việt & Tranh minh họa AI cho 2 Banner Gacha.
- **Stack thực tế:** React 18 + TypeScript + Vite + **Phaser 3 (Articulated Multi-Part 2× Retina Sprites)** | **NestJS Modular Monolith** | **PostgreSQL 16.16 (UTF-8) + Prisma ORM**

---

## 1. Danh sách tính năng hoàn thành (100% Server-Authoritative + PostgreSQL)

### A. Nâng cấp Đồ họa Cá 2.5D Thủy Mặc Độ Phân Giải Cao (`FishArtRenderer.ts`)
- Thiết kế mới hoàn toàn engine vẽ cá 2.5D **2× Retina** (`520×360` supersampled Canvas2D texture atlas + Phaser TextureManager cache) tách thành **3 bộ phận chuyển động độc lập** (`tailSprite`, `dorsalSprite`, `bodySprite` + râu sống động) cho **đủ 10 loài cá thuần Việt (30 biến thể màu/vây)**:
  1. **Cá Lia Thia (`vn_lia_thia`):** Đuôi quạt Halfmoon 2 tầng lụa mờ có gân tia, vảy ánh ngọc lam, tia bụng đỏ, phồng vây khi tương tác.
  2. **Cá Vàng (`vn_ca_vang`):** Bụng tròn ánh ngọc trai, vân ngũ hoa/hoàng kim, đuôi bướm 2 thùy trong suốt có gân vàng.
  3. **Cá Trê Vàng (`vn_ca_tre`):** Da trơn bóng mượt (không vảy), vây dải liên tục và **4 cặp râu uốn lượn thời gian thực**.
  4. **Cá Lóc Đồng (`vn_ca_loc`):** Thân trụ lực lưỡng, đốm mắt/vằn lưng sắc nét, vây lưng cao và mắt hổ phách.
  5. **Cá Rô Đồng (`vn_ro_dong`):** Vây lưng gai răng cưa đặc trưng, sọc dọc đồng quê và chấm đen gốc đuôi.
  6. **Cá Sặc Bướm (`vn_ca_sac`):** Thân dẹt hình lá liễu, sọc chéo ngọc lam, 2 chấm ngọc và **đôi râu bụng sợi tơ mềm**.
  7. **Cá Bống Tượng (`vn_ca_bong`):** Vân loang gốm cổ cẩm thạch, vây lưng kép tròn, vây ngực quạt rộng đậu đáy, mắt nhô cao.
  8. **Cá Bảy Màu (`vn_bay_mau`):** Thân nhỏ nhanh nhẹn với đuôi quạt sắc cầu vồng rực rỡ.
  9. **Cá Chép Sông Hồng (`vn_ca_chep`):** Dáng uy nghi, lưới vảy ánh kim hình học sắc nét, râu mép và đuôi chẻ lộng lẫy.
  10. **Cá Thiên Đường / Cá Cờ (`vn_thien_duong`):** Sọc dọc đỏ-lam xen kẽ đặc trưng, chấm mang xanh ngọc và đuôi chẻ sợi dài.
- Thêm **hạt bụi sáng ánh vàng** trôi nhẹ trong tia nắng xuyên nước, quay đầu mượt 2.5D (`facingScale` interpolation) và xuất trực tiếp ảnh chân dung 2.5D (`getFishPortraitDataUrl`) đồng bộ cho mọi thẻ Gacha, Kho cá, Lai tạo và Phả hệ.

### B. Hệ thống Gacha Có Bảo Hiểm Pity & Mảnh Cá Đổi Thưởng (`GachaModule` + `GachaModal`)
- **2 Banner Gacha hoạt động thực kèm tranh minh họa AI phong cách Thủy Mặc Gốm Việt:**
  - `STD_VN_STOCK_V1` (**Bể Ngọc Đồng Bằng** — quay bằng **Vé Gacha**, **Ngọc** hoặc **Vàng**).
  - `FEAT_SONG_NUOC_V1` (**Huyền Thoại Sông Nước** — tăng tỷ lệ Cá Chép Sông Hồng & Cá Lóc Đồng, quay bằng **Vé Gacha** hoặc **Ngọc**).
- **Thuật toán random phía server (`crypto.randomInt`)** + khóa giao dịch nguyên tử (`SELECT ... FOR UPDATE` trên `player_wallets`) + **`Idempotency-Key`** chống trừ vé/ngọc hai lần.
- **Tỷ lệ công khai minh bạch** & **3 thanh Bảo hiểm Pity thực tế lưu PostgreSQL (`gacha_pity_states`):**
  - Đảm bảo **SR+** tối đa mỗi **10 lượt**.
  - Soft Pity SSR/UR từ lượt **60**, Hard Pity **SSR/UR** tối đa **80 lượt**.
  - Hard Pity **UR** tối đa **160 lượt**.
- **Mảnh cá đổi thưởng (`fish_shards`):** Mọi lượt quay đều tặng mảnh cá theo loài & độ hiếm, cho phép đổi trực tiếp cá thể bảo đảm qua `POST /api/v1/gacha/exchange-shards` (không khóa sức mạnh sau Gacha trả phí).
- **Lịch sử quay (`gacha_history`):** Lưu và tra cứu đầy đủ 60 lượt gần nhất.

### C. Kho Cá Thuần Việt & Quản Lý Hồ (`CollectionModal` + `AquariumModule`)
- Xem toàn bộ cá sở hữu (`GET /api/v1/fish`), bộ đếm bộ sưu tập `x/10 loài` và `x/8 cá trong hồ`.
- Bộ lọc theo **Vị trí** (Trong hồ / Trong kho), **Loài cá** (10 loài), và **Độ hiếm** (`N/R/SR/SSR/UR`).
- **Thả vào hồ (`POST /aquariums/:id/fish/place`)** & **Cất vào kho (`POST /aquariums/:id/fish/remove`)** đồng bộ tức thì với hồ 2.5D Phaser 3 và tự động tính lại quan hệ giữa các cặp cá (`fish_relationships`).

### D. Di Truyền 8 Gen, Lai Tạo Đa Thế Hệ, Kiểm Soát Cận Huyết & Phả Hệ (`BreedingModule` + `BreedingModal`)
- Quy trình đầy đủ: Chọn **Cá Bố (♂)** + **Cá Mẹ (♀)** cùng loài -> **Dự báo di truyền & Kiểm tra cận huyết (`POST /api/v1/breeding/preview`)** -> Tiêu hao Vàng + Điểm Sinh Thái nguyên tử -> **Lai tạo (`POST /api/v1/breeding/start`)** sinh cá con thế hệ `F(n+1)`.
- **Lai 8 locus gen** (`Color`, `Pattern`, `Fin`, `Size`, `Vital`, `Combat`, `Skill`, `Personality`) với gen trội/lặn, hạng `C–SS`, và tỷ lệ đột biến tốt/xấu phụ thuộc hệ số cận huyết.
- **Di truyền tính cách & Tính cách ẩn:** Cá con kế thừa tính cách chính/phụ từ bố mẹ kèm cơ hội đột biến tính cách hiếm và tính cách ẩn (xuất hiện ở mọi độ hiếm, không độc quyền SSR/UR).
- **Kiểm soát cận huyết đa thế hệ (`computeInbreedingCoefficient`):** Chặn lai tạo trực tiếp cha-con hoặc anh em ruột (`inbreedingCoeff >= 0.50`, `400 BREEDING_INCOMPATIBLE`), cảnh báo & giảm sinh lực khi trùng ông bà gần (`0.125–0.25`).
- **Phả hệ đa thế hệ (`GET /api/v1/fish/:fishId/pedigree`):** Hiển thị trực quan cây gia phả (Cá thể → Cá Bố ♂ / Cá Mẹ ♀ → Ông/Bà) ngay trong Hồ sơ cá nền Gốm Sứ.

---

## 2. Hạng mục chưa triển khai / Chuyển Milestone 3 (Minh bạch 100%)

| Hạng mục | Trạng thái hiện tại | Kế hoạch |
|---|---|---|
| **Auto Battle** (đội hình 3 cá, PvE / PvP / Ranked / Boss, Replay, chống gian lận) | Đã có bảng `battle_matches`, `battle_participants`, `battle_logs` và chỉ số chiến đấu/kỹ năng nền của đủ 10 loài | **Milestone 3** |
| **Multiplayer & Giao dịch tự do** (Chợ cá Marketplace, Đăng bán, Đặt mua, Đấu giá, Trao đổi, Bạn bè, Thăm hồ, Bảng xếp hạng) | Đã có bảng `marketplace_listings`, `trade_transactions`, `player_friends` trong schema 42 bảng | **Milestone 3** |
| **Hệ thống Nhiệm vụ (Quests) & Dashboard Quản trị Kinh tế (AdminModule)** | Đã có bảng `quests`, `player_quests`, `currency_transactions` | **Milestone 3** |
| **Gacha Vật phẩm / Trang trí hồ** | M2 ưu tiên Gacha Cá giống & Biến thể (10 loài × 30 biến thể) + Mảnh đổi thưởng | Mở rộng ở **Milestone 3** cùng cửa hàng trang trí |

---

## 3. Lỗi thực tế phát hiện & khắc phục trong Milestone 2

| Mã lỗi | Triệu chứng | Nguyên nhân | Cách khắc phục |
|---|---|---|---|
| `M2-BUG-01` | Unit test `m2.test.ts` báo lỗi TS không tìm thấy `createSeededRng` | Class thực tế trong `prng.ts` là `SeededPrng` | Cập nhật `m2.test.ts` dùng `SeededPrng`. **Đã khắc phục.** |
| `M2-BUG-02` | Khi thả từ 5 cá trở lên vào hồ ở Desktop `1280×800`, chip chọn cá thứ 4–5 ở đáy trái bị thanh nút hành động giữa (`Gacha / Cho ăn / Vệ sinh / Zen`) che khuất | `.fish-quick-strip` và `.bottom-action-cluster` cùng nằm ở `bottom: 22px` | Chuyển `.fish-quick-strip` lên ngay dưới Ambient Ecology Pill (`top: 68px; left: 96px; flex-wrap: wrap; max-width: calc(100vw - 490px)`). Đã xác minh lại trên trình duyệt thật **0 chồng lấn** trên toàn bộ 20 phần tử HUD. |

---

## 4. Kết quả kiểm thử (100% PASS)

- **Unit Tests `@thuytoc/game-core` (`npm.cmd run test:core`):** **9/9 PASS** (`0 FAIL`) — gồm 5 test M1 (offline 10 ngày an toàn, auto-feed, tính cách Kiêu sa, khí chất ±45, Cá Lóc vs Bảy Màu) + 4 test M2 (Gacha Pity 10 lượt SR+, Hard Pity 80 lượt SSR/UR, Chặn cận huyết 0.5, Lai tạo 8 gen & tính cách F1).
- **Live PostgreSQL 16 E2E Tests `@thuytoc/api` (`npm.cmd run test:api`):** **2/2 Full Flows PASS** (`0 FAIL`):
  - `m1.e2e.test.ts`: Register -> 3 loài khởi đầu -> Feed -> Pet -> Clean -> Rename -> Buy Idempotency -> Re-login Persistence.
  - `m2.e2e.test.ts`: 10 loài active -> 2 Banner Gacha -> Quay ×10 + Pity SR+ + Idempotency-Key + Shards -> History PostgreSQL -> Place/Remove cá vào hồ -> Breeding Preview -> Lai tạo F1 -> Phả hệ 2 đời -> Chặn cận huyết cha-con (`400 BREEDING_INCOMPATIBLE`).
- **Production Build (`npm.cmd run build -w @thuytoc/web`):** **0 lỗi TypeScript**, bundle sạch (`index 52.06 kB`, `react 45.44 kB`, `phaser 339.84 kB` gzip).
- **Live Browser QA (`http://localhost:5173`, `1280×800`):** **0 lỗi console**, **0 phần tử chồng lấn** — đã kiểm chứng thực tế quay Gacha ×10 nhận `Thanh Long Sặc (SR)` & `Phúc Lộc Chép (R)`, thả cả 2 vào hồ bơi cùng 3 cá khởi đầu (tổng 5 loài 2.5D Thủy Mặc), lọc Kho cá 13 cá thể, lai tạo cặp Cá Vàng sinh `Vàng F1-97` và mở Phả hệ F1 hiển thị đủ `Cá Bố (♂)` & `Cá Mẹ (♀)`.

---

## 5. Ảnh chụp giao diện thực tế (Ứng dụng chạy thật với PostgreSQL 16)

1. **Desktop — Hồ Gốm Chu Đậu với 5 loài cá Việt 2.5D Thủy Mặc mới (Lia Thia, Cá Vàng, Cá Sặc Bướm, Cá Chép Bạch Kim, Cá Trê 4 cặp râu):**
   ![Desktop M2 5 Vietnamese Fish Art](m2-screenshots/01-desktop-m2-5-vietnamese-fish-art.png)
2. **Desktop — Màn hình Triệu Hồi Gacha với Tranh Thủy Mặc AI, 2 Banner & 3 Thanh Bảo Hiểm Pity:**
   ![Desktop M2 Gacha Modal](m2-screenshots/02-desktop-m2-gacha-banner-pity.png)

---

## 6. Hướng dẫn chạy & Cập nhật tài liệu

- Chạy `npm.cmd run db:seed` sau khi khởi động PostgreSQL 16 để kích hoạt đủ 10 loài cá Việt, 2 Banner Gacha và quà tân thủ (`12 Vé Gacha + 1.600 Ngọc`).
- Xem hướng dẫn đầy đủ tại [README.md](../../README.md) và tiến độ đồng bộ tại [06-mvp-roadmap.md](../06-mvp-roadmap.md).
