# BÁO CÁO NGHIỆM THU PHASE 6 — THỦY TỘC (GÓI 1 + DỤNG CỤ VỆ SINH THỦ CÔNG)
## PHÂN CÁ + ỐNG HÚT CẶN, RÊU KÍNH + BỌT BIỂN LAU RÊU, GÕ KÍNH PHẢN ỨNG TÍNH CÁCH, VUỐT CÁ TRỰC TIẾP & HÀO QUANG HUYỀN QUANG / THỦY BẢO

- **Dự án:** THỦY TỘC – Huyền Thoại Cá Việt (`e:\game\ca`)
- **Ngày hoàn tất:** 2026-12-15
- **Tình trạng:** **100% HOÀN THÀNH & ĐÃ KIỂM THỬ TRỰC TIẾP** (`15/15` Core Unit Tests + `6/6` Live PostgreSQL/WS E2E Suites + `4/4` Chrome CDP Live QA, `0` console error, `0` uncaught exception, `0px` mobile overflow).

---

## 1. Tính Năng Đã Hoàn Thiện

1. **Phân cá sinh học & Ống hút cặn 2.5D (`Ống hút` · Phím `H`):**
   - Cá trong bể tự nhiên thải phân hữu cơ rơi xuống đáy sỏi (đặc biệt sau khi ăn thức ăn), hiển thị tinh tế trên nền cát đáy hồ.
   - Chọn **Ống hút** trên thanh thao tác nhanh / ngăn Nước / Mobile Hub để cầm **Ống hút thủy tinh men ngọc 2.5D** có ống dẫn cong & xoáy bọt khí hút thực tế; rê hoặc chạm gần phân cá để hút thẳng lên ống, đồng bộ `POST /api/v1/aquariums/:id/manual-clean` (`tool: 'SIPHON'`) giúp tăng Độ sạch + Chất lượng nước và thưởng Vàng & Điểm Sinh Thái.
2. **Rêu xanh bám kính & Bọt biển lau rêu 2.5D (`Lau rêu` · Phím `R`):**
   - Các mảng rêu xanh màu nước mọc tự nhiên ở góc/mép kính hồ (tránh che khuất đàn cá ở trung tâm).
   - Chọn **Lau rêu** để cầm **Bọt biển cán gỗ trầm 2.5D** chà sạch từng mảng rêu kèm bọt xà phòng trắng ngọc & tia sáng lấp lánh trên kính, đồng bộ `POST /api/v1/aquariums/:id/manual-clean` (`tool: 'SCRAPER'`).
   - Vẫn giữ nguyên nút **Thay nước** 1 chạm (tự động dọn sạch toàn bộ phân & rêu) cho người chơi muốn bảo trì nhanh.
3. **Gõ kính phản ứng theo Tính cách & Vuốt cá trực tiếp trong bể:**
   - Chạm lên khoảng nước trống phát âm thanh gõ kính + vòng sóng đôi; cá phản ứng thực tế theo tính cách bẩm sinh (`Nhút nhát / Cảnh giác` → `😳 Giật mình!` lẩn xuống bụi rong; `Tò mò / Thân thiện` → bơi sát lại nhìn; `Kiêu sa / Hung hăng` → `👑 Khoe vây! / 🔥 Phồng mang!`; `Tham ăn` → `🍽 Cho ăn đi!`).
   - Chạm đúp trực tiếp lên cá trong bể để vuốt ve ngay (gọi `POST /aquariums/:id/interact` + nổ hiệu ứng trái tim san hô & sao vàng).
4. **Biến thể Huyền Quang (Shiny Việt) & Vòng Linh Khí Thủy Bảo:**
   - Gacha (`5%`) & Lai tạo (`7%` thuần chủng / `18%` nếu bố hoặc mẹ mang Huyền Quang) có thể sinh cá **✦ Huyền Quang** ở mọi bậc hiếm `N–UR` (phát hào quang hoa sen vàng + 3 ngôi sao xoay quanh cá, cộng `+12%` điểm Triển Lãm Cá Đẹp, giữ cân bằng `0%` PvP P2W).
   - Cá mang **Thủy Bảo** hiển thị vòng linh khí xoay quanh thân cá (xanh ngọc `R` / xanh lam `SR` / vàng kim `SSR–UR`) cả trong hồ cá 2.5D lẫn khi chiến đấu 3v3 Auto Battle.

---

## 2. Kết Quả Kiểm Thử & Ảnh Chụp Thực Tế

- **Unit Tests (`npm.cmd run test:core`):** **15/15 PASS**
- **Live PostgreSQL & WebSocket E2E (`npm.cmd run test:api`: `m1`–`m6`):** **6/6 PASS** (`m6.e2e.test.ts` kiểm thử `SIPHON`, `SCRAPER`, thưởng Vàng/Sinh thái, chặn input gian lận `400`, và `isHuyenQuang`).
- **Chrome Live QA (`1440×900` & `390×844`):** **PASS** (`0` console error, `0` uncaught exception, `0px` mobile overflow).
- **Ảnh chụp thực tế:**
  - `docs/milestone-reports/p6-screenshots/01-desktop-p6-siphon-vacuum-waste.png`
  - `docs/milestone-reports/p6-screenshots/02-desktop-p6-algae-scraper-scrub.png`
  - `docs/milestone-reports/p6-screenshots/03-desktop-p6-glass-tap-shiny-relic-aura.png`
  - `docs/milestone-reports/p6-screenshots/04-mobile-p6-390x844-maintenance-hub.png`
