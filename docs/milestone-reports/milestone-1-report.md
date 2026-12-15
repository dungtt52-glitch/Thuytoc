# BÁO CÁO NGHIỆM THU MILESTONE 1 (M1-A) – AQUARIUM PROTOTYPE
## THỦY TỘC – Huyền Thoại Cá Việt (V1.1)

- **Ngày nghiệm thu:** 2026-12-15
- **Phạm vi:** Milestone 1 – Aquarium Prototype (Nhóm A theo Phase 0.2 UI/UX Upgrade)
- **Kiến trúc triển khai:** React 18 + TypeScript + Vite + **Phaser 3 (2.5D)** | **NestJS Modular Monolith** | **PostgreSQL 16.16 (UTF-8) + Prisma ORM** (42 bảng)

---

## 1. Danh sách tính năng hoàn thành (100% Real Server + PostgreSQL)

### A. Xác thực & Dữ liệu chính thức phía Server
- Đăng ký tài khoản nghệ nhân mới (`POST /api/v1/auth/register`), Đăng nhập (`POST /api/v1/auth/login`), Tự động làm mới phiên bằng HttpOnly Refresh Cookie (`POST /api/v1/auth/refresh`), Đăng xuất thu hồi token (`POST /api/v1/auth/logout`).
- Mật khẩu băm `scrypt` + salt ngẫu nhiên 16 byte + so sánh `timingSafeEqual`; mỗi JWT access/refresh gắn `jti` duy nhất.
- Onboarding nguyên tử (`prisma.$transaction`) tạo sẵn:
  - Hồ cá **Hồ Gốm Chu Đậu (40L)** với hệ thống lọc cấp 1, cây thủy sinh, lũa tràm, chum gốm.
  - Ví khởi đầu (`1.250 Vàng`, `84 Điểm Sinh Thái`) + kho 5 nhóm thức ăn khởi đầu.
  - **3 cá thể thuộc 3 loài cá thuần Việt khác biệt hoàn toàn** (`vn_lia_thia`, `vn_ca_vang`, `vn_ca_tre`) kèm 8 locus gen, bộ tính cách chính/phụ/ẩn, quan hệ giữa các cá thể và bản ghi kiểm toán (`fish_audit_logs`, `fish_growth_logs`).

### B. Hồ cá 2.5D Phaser 3 & 3 Loài cá Việt Nam giải phẫu riêng
- Cảnh hồ 2.5D 5 lớp parallax (`AquariumScene.ts` dùng `Phaser.Scale.RESIZE`):
  - **Lớp 0:** Nước sâu chuyển sắc + độ đục diegetic tự biến đổi khi `waterQuality < 70` + tia nắng xuyên nước + lá sen tối giản mặt nước.
  - **Lớp 1:** Thủy sinh Việt (Rong đuôi chồn, Cỏ thìa) đung đưa theo pha sóng.
  - **Lớp 2:** Đạo cụ bản sắc Việt: **Lũa tràm trầm tích** phủ rêu & **Chum gốm Chu Đậu** men lam họa tiết sen.
  - **Lớp 3:** Nền cát sỏi sông + bóng đổ tiếp xúc 2.5D co giãn theo độ sâu từng cá + bọt khí oxy nổi.
  - **Lớp 4:** **3 rig giải phẫu tách biệt** (tuyệt đối không dùng 1 mẫu đổi màu):
    1. **Cá Lia Thia (`vn_lia_thia`):** Thân thon thủy lôi, đuôi quạt Halfmoon lụa mỏng 2 tầng, vây lưng/hậu môn trải dài, tia bụng đỏ, phồng mang khi tương tác, bơi tầng trên-giữa (`TOP_MID`).
    2. **Cá Vàng (`vn_ca_vang`):** Thân tròn bụng đầy đặn họa tiết ngũ hoa/hoàng kim, đuôi bướm 2 thùy mềm mại, bơi tầng giữa (`MID`).
    3. **Cá Trê Vàng (`vn_ca_tre`):** Thân dài da trơn thuôn đuôi dải liên tục, đầu dẹt và **4 cặp râu uốn lượn sinh động**, bơi sát đáy (`BOTTOM`).
- **4 hoạt ảnh tách biệt mỗi cá thể:** `SWIM` (bơi theo vector hành vi tính cách), `EAT` (lao theo viên thức ăn theo lực nổi/chìm), `REST` (ẩn nấp/nghỉ cạnh chum gốm hoặc cây), `INTERACT` (xòe vây/vui vẻ + bong bóng cảm xúc tiếng Việt).

### C. Hệ thống Tính cách, Khí chất & Quan hệ cá thể (Có tác động gameplay thực)
- Đã seed đủ **12 tính cách bẩm sinh** + **8 tính cách ẩn** vào PostgreSQL.
- `computeEffectiveBehavior` pha trộn Tính cách chính (72%) + Tính cách phụ (28%) ảnh hưởng trực tiếp tốc độ bơi, xu hướng ẩn nấp, bán kính tò mò, độ yêu thích từng loại thức ăn và hệ số tăng gắn kết.
- **La bàn Khí chất 2 trục** (`vitalityAxis`, `socialAxis`) có giới hạn trôi cứng `±45` quanh điểm neo bẩm sinh — cá đổi sắc thái theo cách chăm sóc nhưng không biến thành tính cách khác.
- Tiến độ khai mở **Tính cách ẩn** tăng qua tương tác thực (`POST /api/v1/aquariums/:id/interact`), lưu lịch sử vào `fish_growth_logs` & `personality_history`.
- Quan hệ giữa từng cặp cá (`fish_relationships`: `Thân thiện`, `Hòa bình`, `Cạnh tranh`, `Không hòa hợp`) hiển thị trực tiếp trong bảng thông tin cá.

### D. Chăm sóc, Dinh dưỡng 5 nhóm & Mô phỏng Ngoại tuyến an toàn
- **5 nhóm thức ăn thuần Việt** (`Cám viên nổi`, `Trùn chỉ tươi`, `Tảo xoắn & Gấc đỏ`, `Viên lá bàng khô`, `Mồi sen mùa lễ`) với lợi ích và đánh đổi (trade-off) rõ ràng — không có thức ăn tốt nhất cho mọi loài.
- Cho ăn trực tiếp hoặc chế độ **Chạm mặt nước (`Chạm hồ`)** tạo sóng loang & viên thức ăn rơi theo độ nổi thực (`buoyancy`).
- Mua thức ăn bằng Vàng (`POST /api/v1/shop/food/buy`) khóa dòng `SELECT ... FOR UPDATE` trên ví PostgreSQL + `Idempotency-Key` chống trừ tiền hai lần + ghi sổ cái `currency_transactions`.
- Vệ sinh & thay nước (`POST /api/v1/aquariums/:id/clean`) hồi phục độ sạch/chất lượng nước/độ bền lọc và thưởng **Điểm Sinh Thái**.
- Điều chỉnh nhiệt độ hồ (`PATCH /api/v1/aquariums/:id/environment`, `18°C–32°C`).
- **Lịch cho ăn tự động (`PUT /api/v1/aquariums/:id/feeding-schedules`)** + **Offline Catch-up Simulation** phía server (`SAFE_OFFLINE_HEALTH_FLOOR = 15`, cá không bao giờ chết khi người chơi offline).

### E. Giao diện Phase 0.2 ("Thủy Mặc Gốm Việt Hiện Đại") — PC & Mobile tách biệt
- **PC (`1280×800` / `1440×900`):** 5-Layer Spatial HUD với Slim Left Rail (`64px`), Top Ambient Ecology Pill + Popover, Compact Wallet Pill, Floating Bottom Quick Action Bar, Contextual Right Drawers (`372px`), phím tắt (`Z/F/C/S/Esc`) và **Zen Mode** toàn màn hình.
- **Mobile (`390×844`):** Tái thiết kế dọc hoàn chỉnh với Bottom Thumb-Zone Dock (`64px`, vùng chạm `75.6×51px >= 48px`), Bottom Sheets (`QuickFishDrawer`, `FeedingCareDrawer`), Zen Mode FAB, **0px tràn ngang**.
- **Hồ sơ cá đầy đủ nền Gốm Sứ ấm (`#F5F0E6`):** Đổi biệt danh lưu PostgreSQL (`PATCH /api/v1/fish/:id/nickname`), La bàn Khí chất SVG, 8 Locus Gen, Chỉ số chiến đấu nền & Nhật ký phát triển.
- **Cài đặt & Khả năng tiếp cận:** Chọn đồ họa `LOW/MEDIUM/HIGH`, `Giảm chuyển động (Reduced Motion)`, `Tắt hiệu ứng nặng (Low VFX)`, âm lượng, và `CustomConfirmModal` thay hoàn toàn `window.alert/confirm`.
- **Không nút giả:** Các màn hình Nhóm B/C (Kho cá lớn, Lai tạo, Gacha, Auto Battle, Chợ cá, Bạn bè, Bảng xếp hạng) chưa hiện diện dưới dạng nút chết trên giao diện M1-A.

---

## 2. Danh sách tính năng chưa hoàn thành / Chuyển giai đoạn tiếp theo (Minh bạch 100%)

| Hạng mục | Trạng thái | Lý do & Kế hoạch |
|---|---|---|
| 7 loài cá Việt còn lại (Cá Lóc, Rô Đồng, Sặc, Bống, Bảy Màu, Chép, Thiên Đường) | Đã có dữ liệu cấu hình trong `packages/game-data` & đã seed vào bảng `fish_species` (`is_active = false`); chưa vẽ rig Phaser | Đúng kế hoạch MVP PHẦN 14: M1 tập trung 3 loài chuẩn mẫu, mở toàn bộ 10 loài + 30 biến thể ở **Milestone 2**. |
| Gacha có bảo hiểm Pity & Mảnh cá đổi thưởng | Đã có bảng `gacha_banners`, `gacha_pity_states`, `gacha_history` trong PostgreSQL | Thuộc **Milestone 2** (Collection & Breeding). |
| Lai tạo đa thế hệ & Phả hệ trực quan | Đã có bảng `breeding_records`, 8 locus gen & kiểm tra huyết thống trong schema | Thuộc **Milestone 2**. |
| Kho cá mở rộng (Fish Collection Screen) | Chưa tạo màn hình riêng (M1 chỉ có 3 cá trong 1 hồ) | Thuộc **Milestone 1-B / Milestone 2** theo phân cấp Phase 0.2. |
| Auto Battle (PvE/PvP/Ranked/Replay), Marketplace, Giao dịch nguyên tử, Bạn bè, Admin Dashboard | Đã có đủ bảng DB nền tảng trong 42 bảng schema | Thuộc **Milestone 3**. |
| Redis 7 Distributed Lock thực trong môi trường cục bộ Windows | Chạy cơ chế fallback single-node in-process lock kèm cảnh báo rõ ràng trong log API | Máy phát triển cục bộ chưa cài Docker/Redis; sẵn sàng `infra/docker-compose.yml` có sẵn Redis 7 cho môi trường staging/production. |
| WebSocket real-time push đa phiên | Hiện đồng bộ tự động qua REST catch-up định kỳ 90s và ngay sau mỗi thao tác | WebSocket gateway (chat, thăm hồ, thách đấu, cập nhật giá chợ) triển khai ở **Milestone 3**. |

---

## 3. Danh sách lỗi thực tế đã phát hiện & xử lý trong Milestone 1

| Mã lỗi | Mô tả triệu chứng | Nguyên nhân gốc | Cách khắc phục & Trạng thái |
|---|---|---|---|
| `M1-BUG-01` | `npm.cmd install` lỗi `ETARGET` cho `embedded-postgres@^16.6.0-beta.16` | Tag bản `16.6.0-beta.16` không tồn tại trên npm registry | Chuyển sang bản PostgreSQL 16 chính thức mới nhất `16.16.0-beta.19`. **Đã khắc phục.** |
| `M1-BUG-02` | `initdb` của PostgreSQL 16 trên Windows mặc định mã hóa `WIN1252`, sẽ lỗi khi lưu tiếng Việt UTF-8 | Locale mặc định Windows là `English_United States.1252` | Bổ sung `initdbFlags: ['-E', 'UTF8', '--locale=C']` vào `apps/api/scripts/start-local-pg.mjs`, khởi tạo lại cluster chuẩn UTF-8. **Đã khắc phục.** |
| `M1-BUG-03` | `GET /api/v1/health` trả `500` (`Cannot read properties of undefined reading '$queryRaw'`) khi chạy `tsx watch` | `tsx` dùng `esbuild` không sinh metadata `emitDecoratorMetadata` (`design:paramtypes`) mà NestJS DI cần | Chuyển script `dev` sang biên dịch `tsc` (`npm run build && node dist/main.js`) + thêm `dev:watch` với `--watch-path=dist` và `app.enableShutdownHooks()`. **Đã khắc phục.** |
| `M1-BUG-04` | `POST /api/v1/auth/login` trả `500` (`Unique constraint failed on token_hash`) khi đăng nhập ngay trong cùng giây vừa đăng ký | `jwt.sign` không có `jwtid` tạo chuỗi JWT y hệt trong cùng 1 giây Unix (`iat`) | Thêm `jwtid: crypto.randomUUID()` cho cả accessToken và refreshToken trong `AuthService.issueTokens`. **Đã khắc phục.** |
| `M1-BUG-05` | Trong `QuickFishDrawer`, chỉ số Gắn kết (`bond`, thang `0..1000`) hiển thị nhầm mẫu số `/100` (vd `142/100`) | Hiển thị sai hằng số mẫu số trên UI | Sửa thành `{fish.bond}/1000` trong `QuickFishDrawer.tsx`. **Đã khắc phục & xác minh lại.** |
| `M1-BUG-06` | Toast ở góc trên bên phải tạm thời che nút đóng `X` của Drawer đang mở | `.toast-stack` trùng tọa độ `top: 72px; right: 16px` với `.context-drawer` | Chuyển `.toast-stack` sang giữa phía trên (`left: 50%; transform: translateX(-50%)`). **Đã khắc phục & xác minh lại.** |
| `M1-BUG-07` | Chip chọn cá dưới đáy trái hơi sát cụm nút hành động giữa ở chiều rộng `1280px`; Cá Trê dễ bị che sau Drawer phải | Chum gốm ở `x = 76%` nằm đúng vùng Drawer `372px` | Dời Chum gốm sang `x = 65%`, Cá Trê tuần tra tối đa `60%` khi nghỉ, tinh chỉnh padding chip cá tạo khoảng trống rõ `33.8px`. **Đã khắc phục & xác minh lại.** |

---

## 4. Kết quả kiểm thử (100% PASS)

### A. Unit Tests Engine Mô phỏng & Tính cách (`npm.cmd run test:core`)
- **Kết quả:** `5/5 PASS`, `0 FAIL` (`77.5ms`)
  1. `Offline simulation never kills fish even after 10 days offline without food` — **PASS** (`health >= 15`)
  2. `Auto-feed schedule consumes inventory and feeds fish while offline` — **PASS**
  3. `Proud personality gains more from Pigment food than Basic food` — **PASS**
  4. `Temperament drift is strictly bounded within ±45 of innate primary anchor` — **PASS**
  5. `Predatory Cá Lóc + tiny Cá Bảy Màu without hiding spots triggers INCOMPATIBLE relationship` — **PASS**

### B. Live API + PostgreSQL 16 E2E Tests (`npm.cmd run test:api`)
- **Kết quả:** `1/1 Full E2E Flow PASS`, `0 FAIL`
  - Kiểm chứng xuyên suốt trên PostgreSQL 16 thật: `Healthcheck` -> `Register` -> `3 loài cá Việt khác biệt` -> `Feed Pigment + trừ kho` -> `Pet/Interact + tăng Bond` -> `Clean + thưởng Ecology` -> `Rename cá` -> `Buy Food + Idempotency-Key chống trừ trùng Vàng` -> `Re-login + xác nhận dữ liệu bền vững trong PostgreSQL`.

### C. Production Build (`npm.cmd run build`)
- `@thuytoc/shared-types`, `@thuytoc/game-data`, `@thuytoc/game-core`, `@thuytoc/api`, `@thuytoc/web` biên dịch **0 lỗi TypeScript**.
- Vite production bundle chia chunk sạch: `index.js` (`37.52 kB gzip`), `react` (`45.44 kB gzip`), `phaser` (`339.84 kB gzip`).

### D. Kiểm thử Trình duyệt Trực tiếp (Live Browser QA trên `http://localhost:5173`)
- **Desktop (`1280×800`):** **11/11 bước PASS**, **0 lỗi console** (chỉ có phản hồi `401` kỳ vọng ở lượt kiểm tra refresh cookie lần đầu trước khi đăng nhập). Xác minh thực tế tạo tài khoản `qa_m1_live`, nuôi 3 loài cá Việt, tương tác (`120 -> 134 -> 156/1000`), đổi tên `Lam Ngọc Việt`, thả thức ăn `Tảo xoắn & Gấc đỏ` (`Kho 7 -> 6`), mua `+5 Cám viên nổi` (`Vàng 1.250 -> 1.175`), vệ sinh hồ (`Nước 91% -> 100%`, `Sinh thái ví 84 -> 85`), bật/tắt Zen Mode, mở Cài đặt và tải lại trang (`F5`) giữ nguyên phiên & dữ liệu PostgreSQL.
- **Mobile (`390×844`):** **5/5 tiêu chí PASS** — Desktop rail/bar ẩn hoàn toàn, Mobile Bottom Dock 5 nút (`75.6×51px >= 48px`), `0px` tràn ngang (`html/body/#root/canvas = 390px`), Quick Fish & Feeding mở dạng Bottom Sheet gọn gàng không bị cắt nút.

---

## 5. Ảnh chụp giao diện thực tế (Ứng dụng chạy thật kết nối PostgreSQL)

1. **Desktop — Hồ Gốm Chu Đậu 2.5D & Bảng Thông Tin Nhanh Cá Lia Thia:**
   ![Desktop Home & Quick Fish Drawer](m1-screenshots/01-desktop-home-quick-fish.png)
2. **Desktop — Hồ Sơ Cá Đầy Đủ nền Gốm Sứ (La bàn Khí chất ±45 & Hệ Gen 8 Locus):**
   ![Desktop Full Fish Ceramic Modal](m1-screenshots/03-desktop-full-fish-ceramic-modal.png)
3. **Desktop — Bảng Chăm Sóc & 5 Nhóm Thức Ăn cùng 3 Loài Cá Việt & Chum Gốm Chu Đậu:**
   ![Desktop Feeding & Care Drawer](m1-screenshots/04-desktop-feeding-care-drawer.png)
4. **Mobile (`390×844`) — Bố cục dọc riêng biệt với Bottom Thumb Dock & cả 3 loài cá Việt:**
   ![Mobile 390x844 Aquarium Home](m1-screenshots/02-mobile-390x844-aquarium-home.png)

---

## 6. Hướng dẫn chạy dự án

Xem hướng dẫn chi tiết từng bước (cả chế độ Native Local PostgreSQL 16 và Docker Compose) tại [README.md](../../README.md).

---

## 7. Cập nhật tài liệu kỹ thuật đồng bộ

- Tạo mới [README.md](../../README.md) hướng dẫn khởi chạy và kiểm thử đầy đủ.
- Tạo mới Migration SQL chính thức `apps/api/prisma/migrations/20261214185229_init_v1_schema/migration.sql` đồng bộ 100% với `docs/04-database-erd-and-schema.md`.
- Cập nhật tiến độ thực tế vào [docs/06-mvp-roadmap.md](../06-mvp-roadmap.md).
