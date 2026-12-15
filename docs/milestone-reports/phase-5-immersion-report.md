# BÁO CÁO NGHIỆM THU PHASE 5 — THỦY TỘC (GÓI 1, 2 & 3)
## BỂ 2.5D SỐNG ĐỘNG, HIỆU ỨNG CHIẾN ĐẤU LOÀI, THĂNG CẤP – THỦY BẢO, BÁCH KHOA & ẤP TRỨNG TRỰC TIẾP TRONG BỂ

- **Dự án:** THỦY TỘC – Huyền Thoại Cá Việt (`e:\game\ca`)
- **Ngày hoàn tất:** 2026-12-15
- **Kiến trúc:** React 18 + TypeScript + Vite + Phaser 3 | NestJS 18 Modules + RFC-6455 WebSocket (`/ws`) | PostgreSQL 16.16 UTF-8 + Prisma ORM (42 bảng)
- **Tình trạng:** **100% HOÀN THÀNH & ĐÃ KIỂM THỬ TRỰC TIẾP** (`15/15` Core Unit Tests + `5/5` Live PostgreSQL/WS E2E Suites + `7/7` Chrome Live QA, `0` console error, `0` uncaught exception, `0px` mobile overflow).

---

## 1. Danh Sách Tính Năng Hoàn Thành (3 Gói Nâng Cấp)

### Gói 1 — Bể 2.5D Sống Động & Tương Tác Trực Tiếp
1. **Chu kỳ Ngày / Sáng / Trưa / Hoàng Hôn / Đêm (`TankTimeOfDay`):**
   - Chế độ `Tự động` (theo đồng hồ thực) hoặc chọn thủ công `Sáng / Trưa / Hoàng hôn / Đêm ✨` ngay trong thanh Sinh thái.
   - Bảng màu bầu trời, mặt nước, tia nắng/ánh trăng thay đổi thời gian thực trong `AquariumScene.ts`.
   - Ban đêm xuất hiện **đàn đom đóm vàng phát sáng** bay lượn trên mặt hồ.
2. **Thời tiết Mưa Rào Nhiệt Đới (`TankWeatherMode`):**
   - Bật/tắt `Mưa rào` tạo hạt mưa chéo rơi chạm mặt nước và sinh vòng sóng gợn lan tỏa trên bề mặt 2.5D.
3. **Kéo-Thả Tiểu Cảnh Trực Tiếp Trên Bể 2.5D:**
   - Bật `↔ Kéo-Thả tiểu cảnh trực tiếp trên bể 2.5D` trong ngăn `Bố trí` để xuất hiện nhãn kéo (`↔ Lũa tràm`, `↔ Đá Non Bộ Ninh Bình`, `↔ Chum gốm Chu Đậu`) ngay trong Phaser 3; thả tay tự động đồng bộ `PATCH /api/v1/aquariums/:id/decor` lên PostgreSQL.
4. **AI Sinh Học & Tỷ Lệ Vòng Đời Thực:**
   - Co giãn ngoại hình theo vòng đời (`FRY` 0.58× / `JUVENILE` 0.78× / `ADULT` 1.0×).
   - Cá mang tính cách `Tò mò / Thân thiện / Tham ăn` (hoặc đang đói) tò mò bơi theo con trỏ chuột trên bể.
   - Bơi theo đàn với bạn cùng bể (`FRIENDLY`) và giữ khoảng cách / đuổi lãnh thổ với cá xung khắc (`INCOMPATIBLE`).
5. **Chế Độ Chụp Ảnh Hồ (Photo Studio):**
   - Nút `Chụp ảnh bể` trong bảng Sinh thái và chế độ Zen Mode (`Z`) xuất ảnh PNG toàn cảnh bể 2.5D sạch HUD kèm **ấn triện đỏ `TỘC` + dòng `THỦY TỘC · <Tên hồ>`**.

### Gói 2 — Hiệu Ứng Chiến Đấu Riêng Từng Loài, Thăng Cấp XP & 6 Thủy Bảo
1. **Hiệu Ứng Kỹ Năng Đặc Trưng Theo Loài + Rung Camera:**
   - 5 hệ hiệu ứng 2.5D riêng trong `AquariumScene.ts`: `DRAGON_WAVE` (Cá Rồng / Cá Chép), `LIGHTNING_ARC` (Cá Chạch Lấu), `SAND_VORTEX` (Cá Trê / Cá Bống), `LOTUS_BLOOM` (Cá Điêu Hồng / Cá Vàng), `RAINBOW_WAVE` (Cá Bảy Màu).
   - Rung camera có kiểm soát (`cameras.main.shake`) khi tung Kỹ năng hoặc đòn Chí mạng (tự động tôn trọng cài đặt `Giảm chuyển động`).
2. **Hệ Thống Kinh Nghiệm (XP) & Thăng Cấp Thực (Lv.1 → Lv.50):**
   - API `POST /api/v1/fish/:fishId/train` (80 Vàng → `+75 XP`) và thưởng XP thực sau mỗi trận Auto Battle (`+45 XP` thắng / `+20 XP` thua).
   - Khi thăng cấp tự động tăng toàn bộ `fish_stats` (`HP/ATK/DEF/SPD`), ghi `fish_growth_logs` (`LEVEL_UP`), và hiển thị bong bóng vàng `⬆ Lên Cấp Lv.X!` ngay trên đầu cá trong bể 2.5D.
3. **6 Thủy Bảo Thuần Việt (Non-P2W · Rèn & Trang Bị Bằng Vàng):**
   - Danh mục 6 bảo vật: `Liên Hoa Ngọc Tịnh`, `Phù Gió Sông Hậu`, `Ngọc Lục Bảo Chu Đậu`, `Nanh Lóc Đồng Cổ`, `Vảy Rồng Cổ Sông Hồng`, `Châu Ngọc Cửu Long`.
   - API `GET /api/v1/relics` & `POST /api/v1/fish/:fishId/relic/buy-equip` (mua một lần, tháo/gắn lại miễn phí `0g`, cộng chỉ số trực tiếp vào mô phỏng Auto Battle và điểm Triển Lãm Cá Đẹp).

### Gói 3 — Bách Khoa Thủy Tộc & Ấp Ổ Trứng Bong Bóng Trong Bể
1. **Bách Khoa Thủy Tộc (`CodexModal.tsx` · Phím tắt `K`):**
   - Theo dõi tiến độ sưu tầm đủ **15 loài cá bản địa Việt Nam / 45 biến thể sắc tố**, kèm bóng mực khóa cho loài chưa gặp.
   - 4 mốc thưởng (`3 / 6 / 10 / 15` loài) với API `GET /api/v1/fish/codex` và `POST /api/v1/fish/codex/claim/:milestoneCode` chống nhận trùng nguyên tử.
2. **Ấp Ổ Trứng Bong Bóng Nổi Trực Tiếp Trong Bể 2.5D:**
   - Nút `🥚 Thả Ổ Trứng Ấp Trong Bể (20s)` trong `BreedingModal.tsx` (`POST /api/v1/breeding/start` với `incubateInTank: true`).
   - Ổ trứng bong bóng phát sáng nổi trên mặt nước 2.5D kèm đếm ngược thời gian thực (`GET /api/v1/breeding/nests`); chạm vào ổ trứng hoặc nút nở (`POST /api/v1/breeding/:recordId/hatch`) sẽ ấp ra cá bột `LifeStage.FRY` (kích cỡ 0.58×) bơi ngay trong bể!

---

## 2. Kết Quả Kiểm Thử Tự Động & Live Chrome QA

| Hạng mục kiểm thử | Kết quả | Chi tiết |
| :--- | :---: | :--- |
| TypeScript & Vite Production Build (`@thuytoc/shared-types`, `game-data`, `game-core`, `api`, `web`) | **PASS** | `0` lỗi TypeScript, build sạch |
| Core Simulation Unit Tests (`npm run test:core`) | **15/15 PASS** | Offline, Personality, Gacha Pity, Breeding, Battle, Exhibition |
| Live PostgreSQL & WebSocket E2E (`npm run test:api`: `m1`–`m5`) | **5/5 PASS** | Bao gồm `m5.e2e.test.ts` (Codex idempotency, 6 Relics 0g re-equip, Train Lv.1→2, Battle XP, Egg Nest hatch & double-hatch guard) |
| Chrome CDP Live UI QA (`1440×900` Desktop & `390×844` Mobile) | **7/7 PASS** | `0` console error, `0` uncaught exception, `0px` mobile overflow |

---

## 3. Ảnh Chụp Giao Diện Thực Tế (Phase 5)

- `docs/milestone-reports/p5-screenshots/01-desktop-p5-sunset-rain-drag-decor.png` — Hoàng hôn + Mưa rào + Kéo-Thả tiểu cảnh trực tiếp trong bể 2.5D
- `docs/milestone-reports/p5-screenshots/02-desktop-p5-night-fireflies-zen.png` — Ánh sáng Đêm + Đàn đom đóm vàng + Zen Mode & Nút Chụp Ảnh
- `docs/milestone-reports/p5-screenshots/03-desktop-p5-codex-15-species.png` — Bách Khoa Thủy Tộc 15 loài / 45 biến thể & 4 mốc thưởng
- `docs/milestone-reports/p5-screenshots/04-desktop-p5-relics-train-levelup.png` — Cá thăng Cấp 2 (`Lv.2`) + Đã trang bị Thủy Bảo `Liên Hoa Ngọc Tịnh`
- `docs/milestone-reports/p5-screenshots/05-desktop-p5-live-egg-nest.png` — Ổ trứng bong bóng nổi ấp trực tiếp trên mặt nước bể 2.5D (`🥚 Ấp 19s`)
- `docs/milestone-reports/p5-screenshots/06-desktop-p5-signature-battle-vfx.png` — Đấu trường 3v3 trong bể 2.5D ban đêm (Ải 4: Ngũ Long Hội Tụ)
- `docs/milestone-reports/p5-screenshots/07-mobile-p5-390x844-codex-hub.png` — Mobile `390×844` Danh mục Thủy Tộc (`0px` tràn ngang)

---

## 4. Hướng Dẫn Chạy & Kiểm Thử Lại Dự Án

```powershell
# 1. Khởi chạy PostgreSQL 16 cục bộ (UTF-8)
npm.cmd run db:local -w @thuytoc/api

# 2. Biên dịch & chạy NestJS API + WebSocket (/ws) cổng 3001
npm.cmd run build -w @thuytoc/api
Set-Location E:\game\ca\apps\api; node dist/main.js

# 3. Chạy giao diện React + Phaser 3 cổng 5173
npm.cmd run dev:web

# 4. Chạy toàn bộ bộ kiểm thử (15 unit + 5 live PostgreSQL E2E)
npm.cmd run test:core
npm.cmd run test:api
```
