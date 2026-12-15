# KẾ HOẠCH TRIỂN KHAI MVP (3 MILESTONE) & QUY TRÌNH KIỂM THỬ
**Dự án:** THỦY TỘC – Huyền Thoại Cá Việt (V1.1)  
**Tài liệu:** 06 – MVP Roadmap, Definition of Done & Verification Protocol  
**Trạng thái:** Phase 0 – Chờ duyệt kiến trúc

---

## 1. LỘ TRÌNH PHÁT TRIỂN 3 MILESTONE (THEO PHẦN 14 & 15)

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

## 2. CHI TIẾT PHẠM VI & TIÊU CHÍ NGHIỆM THU TỪNG MILESTONE

### MILESTONE 1 – AQUARIUM PROTOTYPE (Nền tảng thật, chơi được & đẹp ngay từ đầu)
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

### MILESTONE 2 – COLLECTION, PERSONALITY DEPTH & BREEDING (Chiều sâu sinh học & Sưu tầm)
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

### MILESTONE 3 – AUTO BATTLE, MULTIPLAYER, MARKETPLACE & ADMIN (Thương mại hóa hoàn chỉnh)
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

### GIAI ĐOẠN HẬU MVP (POST-MVP COMMERCIAL EXPANSION)
Các tính năng đã thiết kế sẵn schema/hook nhưng chủ động xếp sang giai đoạn sau theo Phần 14:
- Hệ thống Bang hội Thủy Tộc (`guilds` – hồ chung bang hội, nhiệm vụ bang).
- Đấu giá nâng cao (đấu giá kín, đấu giá lô nhiều cá, lịch sử biểu đồ giá nến).
- Giải đấu liên server (Cross-server Championship & chế độ khán giả trực tiếp).
- Sự kiện quy mô lớn theo mùa lễ hội (Tết Nguyên Đán, Trung Thu, Lễ hội Cá Chép Hóa Rồng).

---

## 3. QUY TRÌNH BÁO CÁO BẮT BUỘC SAU MỖI MILESTONE (THEO PHẦN 15)

Kết thúc mỗi Milestone (M1, M2, M3), dự án chỉ được coi là hoàn tất khi xuất đầy đủ báo cáo lưu tại `docs/milestone-reports/milestone-X-report.md` gồm đúng 7 mục:
1. **Danh sách tính năng hoàn thành** (đối chiếu 1-1 với cam kết Milestone).
2. **Danh sách tính năng chưa hoàn thành / giới hạn đã biết** (ghi rõ trạng thái & lý do, không che giấu hay giả lập).
3. **Danh sách lỗi đã phát hiện & trạng thái xử lý** (Bug log).
4. **Kết quả kiểm thử tự động & thủ công** (Unit, Integration, Concurrency, E2E — kèm lệnh chạy và kết quả thật).
5. **Ảnh chụp giao diện thực tế** (Desktop + Mobile responsive chụp trực tiếp từ ứng dụng đang chạy với dữ liệu DB thật).
6. **Hướng dẫn chạy dự án cập nhật** (từ cài đặt môi trường, migrate, seed đến khởi chạy).
7. **Cập nhật tài liệu kỹ thuật** (đồng bộ ERD, API Spec, GDD nếu có bất kỳ điều chỉnh nhỏ nào trong quá trình triển khai).


---

## 5. Nhật ký cập nhật tiến độ thực tế

### Milestone 1 (M1-A – Aquarium Prototype) — HOÀN THÀNH NGHIỆM THU (2026-12-15)
- **Trạng thái:** Đạt 100% tiêu chí nghiệm thu M1-A theo Phase 0 & Phase 0.2.
- **Bằng chứng & Báo cáo đầy đủ:** Xem [milestone-1-report.md](milestone-reports/milestone-1-report.md) và [README.md](../README.md).
- **Điều chỉnh kỹ thuật đã đồng bộ:**
  - Dùng `crypto.scryptSync` + `timingSafeEqual` và `jwtid` (UUID v4) cho token hashing/signing để bảo mật cao và tránh phụ thuộc biên dịch C++ native trên Windows.
  - Bổ sung script `apps/api/scripts/start-local-pg.mjs` chạy PostgreSQL 16.16 UTF-8 cục bộ cho máy chưa cài Docker, đồng thời giữ nguyên 100% tương thích với `infra/docker-compose.yml` (PostgreSQL 16 + Redis 7).
  - Redis lock có fallback in-process minh bạch khi chưa bật dịch vụ Redis trên môi trường dev cục bộ.
  - Khởi tạo migration SQL chính thức `20261214185229_init_v1_schema` cho đủ 42 bảng.
- **Sẵn sàng bước tiếp theo:** Chờ duyệt để tiến vào **Milestone 2 – Collection & Breeding** (10 loài cá Việt, 30 biến thể, Gacha có Pity, Di truyền 8 gen & Lai tạo đa thế hệ, Phả hệ, Kho cá mở rộng).

### Milestone 2 (Collection, Gacha, Breeding & 2.5D Thủy Mặc Art Upgrade) — HOÀN THÀNH NGHIỆM THU (2026-12-15)
- **Trạng thái:** Đạt 100% tiêu chí nghiệm thu M2 (10 loài cá Việt, 30 biến thể, Gacha 2 Banner có Pity & Mảnh cá đổi thưởng, Kho cá, Lai tạo 8 gen đa thế hệ + kiểm soát cận huyết, Phả hệ trực quan, và nâng cấp Rig 2.5D Thủy Mặc 2× Retina).
- **Bằng chứng & Báo cáo đầy đủ:** Xem [milestone-2-report.md](milestone-reports/milestone-2-report.md).
- **Sẵn sàng bước tiếp theo:** Chờ duyệt để tiến vào **Milestone 3 – Auto Battle, Multiplayer, Marketplace & Admin Dashboard**.

### Milestone 3 (Auto Battle, Multiplayer, Marketplace, Quests & Admin Dashboard) — HOÀN THÀNH NGHIỆM THU MVP (2026-12-15)
- **Trạng thái:** **HOÀN THÀNH TOÀN BỘ MVP 3 MILESTONE** — Đủ **12/12 màn hình** (Home/Aquarium, Fish Collection, Fish Detail + Pedigree, Feeding/Care, Breeding, Gacha, Auto Battle + Replay, Marketplace, Profile, Friends + Visit Tank, Ranking, Settings) + Quests + RBAC Admin Economy Dashboard (9 chỉ số PHẦN 10).
- **Kiểm thử tổng thể:** `12/12` core unit tests PASS, `3/3` live PostgreSQL E2E suites PASS, `7/7` live browser CDP QA PASS (`0` console errors, `0` uncaught exceptions).
- **Bằng chứng & Báo cáo đầy đủ:** Xem [milestone-3-report.md](milestone-reports/milestone-3-report.md).
- **Giai đoạn tiếp theo (Post-MVP Phase 4):** Bang hội (Guild Wars), Giải đấu liên server, WebSocket real-time push đa cụm và mở rộng thêm loài cá Việt #11–#20 bằng cấu hình data-driven.
