# BÁO CÁO NGHIỆM THU MILESTONE 3 – AUTO BATTLE, MULTIPLAYER, MARKETPLACE, QUESTS & ADMIN DASHBOARD
## THỦY TỘC – Huyền Thoại Cá Việt (V1.1 — Hoàn Thành Toàn Bộ MVP 3 Milestone)

- **Ngày nghiệm thu:** 2026-12-15
- **Phạm vi:** Milestone 3 – Auto Battle, Multiplayer, Giao dịch tự do có kiểm soát, Nhiệm vụ & Dashboard Quản trị Kinh tế (hoàn thiện đủ **12 màn hình PHẦN 11** và toàn bộ **MVP 3 Milestone PHẦN 14**).
- **Stack thực tế:** React 18 + TypeScript + Vite + **Phaser 3 (2.5D Thủy Mặc 2× Retina)** | **NestJS Modular Monolith (15 modules)** | **PostgreSQL 16.16 (UTF-8) + Prisma ORM (42 bảng)**

---

## 1. Danh sách tính năng hoàn thành trong Milestone 3 (100% Real Server + PostgreSQL)

### A. Đấu Trường Auto Battle 3v3 & Replay Chống Gian Lận (`BattleModule` + `BattleModal`)
- **Engine chiến đấu xác định phía Server (`packages/game-core/src/battle.ts`):**
  - Đội hình tối đa **3 cá**, 6 chỉ số chiến đấu (`HP`, `ATK`, `DEF`, `SPD`, `CRIT`, `RES`), kỹ năng chủ động (kích hoạt tại 100 Nộ) & kỹ năng bị động riêng cho **đủ 10 loài cá thuần Việt**, hiệu ứng (`Xuất huyết`, `Choáng`, `Giáp`, `Phá Giáp`, `ATK+`, `Hồi máu`, `Tịnh hóa`, `Vượt Vũ Môn`).
  - **Hành vi tính cách ảnh hưởng trực tiếp trong trận:** `Hung hăng` (+12% ATK, nhắm mục tiêu ATK cao nhất), `Thông minh` (+15% tốc độ tích Nộ, dứt điểm kẻ thấp máu nhất), `Bền bỉ` (+16% DEF & +8% RES), `Hiếu động` (+14% SPD), `Thân thiện` (+18% hiệu lực hồi máu/giáp), `Lãnh thổ` (+14% sát thương cùng tầng bơi), `Nhút nhát` (-15% sát thương nhận khi HP < 50%)...
  - **5 chế độ hoạt động thực:** `PVE` (3 ải *Ao Làng Khởi Thủy*, *Đầm Sen Miệt Vườn*, *Sông Cửu Long Cổ*), `BOSS` (*Thủy Quái Sông Hậu*), `PVP` giao hữu, `RANKED` (tính điểm ELO chuẩn lưu PostgreSQL), và `TOURNAMENT` (*Giải Đấu Thủy Tộc Mở Rộng*).
  - **Thời lượng mục tiêu 60–120 giây**, không để cá chết vĩnh viễn khi thua trận (chỉ giảm nhẹ tâm trạng và vẫn nhận XP/Gắn kết).
  - **Lưu kết quả, Seed & Log từng lượt vào PostgreSQL (`battle_matches`, `battle_participants`, `battle_logs`)** -> phát lại **Replay y hệt (`GET /api/v1/battles/:matchId/replay`)** với tốc độ `1× / 2× / 4×`, banner kỹ năng, số sát thương/hồi máu bay nổi và nhật ký tiếng Việt.

### B. Chợ Cá Thủy Tộc & Giao Dịch Nguyên Tử Chống Nhân Bản (`MarketplaceModule` + `MarketplaceModal`)
- **Đăng bán giá cố định (`FIXED`) & Đấu giá (`AUCTION`):** Khóa độc quyền cá thể (`SELECT ... FOR UPDATE` trên `fish_instances`, đặt `lock_state = LISTED_MARKET | IN_AUCTION`, tự tháo khỏi hồ, bắt buộc giữ lại ít nhất 1 cá tự do).
- **Đặt mua ngay nguyên tử (`POST /api/v1/marketplace/listings/:id/buy`):** Khóa đồng thời dòng tin đăng và cả 2 ví mua/bán theo thứ tự UUID chống deadlock + **`Idempotency-Key`**, chuyển chủ sở hữu đơn nhất (`owner_id`), mở khóa cá (`FREE`), khấu trừ **thuế sàn 5%** (Gold sink chống lạm phát), ghi đủ `trade_transactions`, `currency_transactions` và `fish_audit_logs`.
- **Đấu giá ký quỹ (`POST /marketplace/listings/:id/bid` & `/settle`):** Khấu trừ Vàng ký quỹ tức thì và **tự động hoàn Vàng nguyên tử** cho người bị trả giá cao hơn ngay trong cùng transaction.
- **Thu hồi tin đăng (`DELETE /marketplace/listings/:id`)** mở khóa cá về Kho (chặn hủy ngang nếu phiên đấu giá đã có người đặt).
- **Lịch sử giao dịch & kiểm toán (`GET /marketplace/trades`).**

### C. Multiplayer Cộng Đồng, Thăm Hồ, Tặng Thức Ăn, Bảng Xếp Hạng & Hồ Sơ (`MultiplayerModule` + `SocialModal`)
- **Tìm kiếm nghệ nhân thật trong PostgreSQL (`GET /social/players`)**, gửi/chấp nhận/từ chối lời mời kết bạn (`player_friends`).
- **Thăm hồ cá công khai của bạn bè (`GET /social/visit/:userId`):** Xem trực tiếp đàn cá, chất lượng nước và điểm sinh thái thực của bạn bè.
- **Tặng thức ăn cho hồ bạn (`POST /social/visit/:userId/gift-food`):** Tăng độ no & tâm trạng cho cá của bạn và thưởng Điểm Sinh Thái + Danh vọng cho người tặng.
- **Thách đấu PvP trực tiếp** đội hình thực của bạn bè ngay từ màn hình Bạn bè/Thăm hồ.
- **3 Bảng xếp hạng thời gian thực (`GET /social/leaderboard`):** Top Xếp Hạng ELO, Top Sinh Thái Hồ, Top Sưu Tầm Cá Việt.
- **Hồ sơ Nghệ nhân (`Profile`):** Hiển thị ELO, Danh vọng, Cấp độ và cập nhật Tên hiển thị/Bio lưu PostgreSQL (`PATCH /players/me`).

### D. Nhiệm Vụ Hàng Ngày & Cột Mốc (`QuestModule` + `QuestsModal`)
- 7 nhiệm vụ Daily & Milestone (`daily_feed_1`, `daily_clean_1`, `mile_gacha_1`, `mile_breed_1`, `mile_battle_1`, `mile_collect_5`, `mile_trade_1`) tính tiến độ thực từ bảng hoạt động PostgreSQL, nhận thưởng Vàng/Ngọc/Vé Gacha/Danh vọng/Sinh thái nguyên tử chống nhận trùng (đảm bảo F2P hoàn toàn cân bằng, không Pay-to-Win).

### E. Dashboard Quản Trị Kinh Tế & Cân Bằng Game (`AdminModule` + `AdminDashboardModal`)
- Bảo vệ nghiêm ngặt bằng **RBAC (`role === 'ADMIN'`)** — tài khoản `PLAYER` gọi `/api/v1/admin/economy-metrics` bị chặn `403 ADMIN_ROLE_REQUIRED` và nút Quản trị tự ẩn khỏi giao diện.
- Tài khoản quản trị seed sẵn (`admin_thuytoc` / `AdminThuyToc123!`) xem trực tiếp **đủ 9 chỉ số PHẦN 10 từ PostgreSQL**:
  1. Tổng lượng Vàng lưu thông.
  2. Tổng lượng Ngọc lưu thông.
  3. Lượng tài nguyên phát sinh (Faucets).
  4. Lượng tài nguyên tiêu hao (Sinks).
  5. Giá trung bình cá giao dịch trên Chợ.
  6. Nguồn cung cá hiếm theo 5 cấp độ (`N / R / SR / SSR / UR`).
  7. Tỷ lệ khớp & tổng số lượng giao dịch Chợ.
  8. Tỷ lệ thắng từng loài trong Auto Battle (10 loài).
  9. Tỷ lệ sử dụng 12 tính cách bẩm sinh.

---

## 2. Hạng mục để giai đoạn mở rộng sau MVP (Đúng theo PHẦN 14)

| Hạng mục | Trạng thái hiện tại | Ghi chú kế hoạch |
|---|---|---|
| Bang hội (Guilds & Guild Wars) | Đã có bảng `guilds` & khóa ngoại `player_profiles.guild_id` trong schema | Giai đoạn sau MVP (PHẦN 14) |
| Đấu giá nâng cao liên server & Sự kiện mùa quy mô lớn | Đã có bảng `game_events`, `marketplace_buy_orders`, `direct_trade_sessions` và Đấu giá cơ bản hoạt động thực | Giai đoạn sau MVP (PHẦN 14) |
| WebSocket đẩy thông báo thời gian thực (Chat, Outbid push tức thì) | Đã kiến trúc sẵn trong TDD & docker-compose Redis; hiện dùng REST + auto-sync ổn định | Giai đoạn mở rộng đa cụm (Phase 4) |

---

## 3. Lỗi thực tế phát hiện & khắc phục trong Milestone 3

| Mã lỗi | Triệu chứng | Nguyên nhân | Cách khắc phục |
|---|---|---|---|
| `M3-BUG-01` | `POST /api/v1/marketplace/listings/:id/buy` trả `500` (`Prisma P2000: value too long for column`) khi ghi `currency_transactions` | Chuỗi mặc định `buy:<uuid36>:<uuid36>:<uuid36>:seller` dài `121` ký tự, vượt `VarChar(120)` đúng 1 ký tự | Rút gọn mẫu sinh `idemKey` thành `buy:<listing8>:<uuid36>` (`49` ký tự) và cắt an toàn header tối đa `96` ký tự ở `buyNow` và `80` ký tự ở `placeBid`. **Đã khắc phục & E2E PASS.** |

---

## 4. Kết quả kiểm thử tổng thể toàn bộ MVP (100% PASS)

- **Unit Tests `@thuytoc/game-core` (`npm.cmd run test:core`):** **12/12 PASS** (`0 FAIL`, `108ms`) — đầy đủ M1 (5), M2 (4), M3 (3: Auto Battle xác định theo Seed, ảnh hưởng Tính cách trong trận, công thức ELO).
- **Live PostgreSQL 16 E2E Tests `@thuytoc/api` (`npm.cmd run test:api`):** **3/3 Full Flows PASS** (`0 FAIL`, `1.65s`):
  - `m1.e2e.test.ts` — **PASS**
  - `m2.e2e.test.ts` — **PASS**
  - `m3.e2e.test.ts` — **PASS** (Auto Battle PvE + Replay + Ranked PvP giữa 2 người chơi thật -> Marketplace cố định + thuế 5% + chống mua trùng `409` + chuyển quyền sở hữu đơn nhất -> Đấu giá ký quỹ & chốt phiên -> Kết bạn + Thăm hồ + Tặng thức ăn + Bảng xếp hạng -> Nhận thưởng Nhiệm vụ + chống nhận trùng -> RBAC Admin `403` cho Player & `200` với 9 chỉ số cho Admin).
- **Production Build (`npm.cmd run build -w @thuytoc/web`):** **0 lỗi TypeScript**, bundle gọn (`index 65.64 kB`, `react 45.44 kB`, `phaser 339.84 kB` gzip).
- **Live Headless Chrome CDP QA (`http://localhost:5173`, `1280×800` & `390×844`):** **7/7 bước PASS**, **0 console errors**, **0 uncaught exceptions**, **0px tràn ngang Mobile**.

---

## 5. Ảnh chụp giao diện thực tế Milestone 3 (Chạy thật với PostgreSQL 16)

1. **Desktop — Đấu Trường Auto Battle 3v3 (Replay, Thanh HP/Nộ, Kết quả & Nhật ký chiến đấu):**
   ![Desktop M3 Auto Battle Arena](m3-screenshots/01-desktop-m3-autobattle-arena.png)
2. **Desktop — Chợ Cá Thủy Tộc (Giao dịch nguyên tử & Thuế sàn 5%):**
   ![Desktop M3 Marketplace](m3-screenshots/02-desktop-m3-marketplace.png)
3. **Desktop — Cộng Đồng & Bảng Xếp Hạng ELO thời gian thực:**
   ![Desktop M3 Social & Leaderboard](m3-screenshots/03-desktop-m3-social-ranking.png)
4. **Desktop — Dashboard Quản Trị Kinh Tế & Cân Bằng Game (RBAC ADMIN — đủ 9 chỉ số PHẦN 10):**
   ![Desktop M3 Admin Economy Dashboard](m3-screenshots/04-desktop-m3-admin-economy-dashboard.png)
5. **Mobile (`390×844`) — Danh Mục Mở Rộng Thủy Tộc & Bottom Thumb Dock (`0px` tràn ngang):**
   ![Mobile M3 390x844 Hub](m3-screenshots/05-mobile-m3-390x844-hub.png)

---

## 6. Hướng dẫn chạy & Tài khoản quản trị kiểm thử

- Xem hướng dẫn cài đặt & khởi chạy chi tiết tại [README.md](../../README.md).
- Tài khoản Quản trị (ADMIN) đã seed sẵn để kiểm tra Dashboard Quản trị Kinh tế:
  - **Username:** `admin_thuytoc` (hoặc `admin@thuytoc.vn`)
  - **Password:** `AdminThuyToc123!`
