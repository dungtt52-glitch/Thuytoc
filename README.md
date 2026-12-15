# THỦY TỘC – Huyền Thoại Cá Việt

Game nuôi cá cảnh thuần Việt **2.5D** kết hợp sưu tầm, chăm sóc tương tác sống động, di truyền đa thế hệ, hệ thống tính cách cá chuyên sâu, mô phỏng ngoại tuyến phía server, **Auto Battle 2.5D trong bể kính**, Multiplayer realtime và giao dịch tự do có kiểm soát.

- **Phong cách mỹ thuật:** *Thủy Mặc Gốm Việt Hiện Đại* (men ngọc, gốm Chu Đậu, gỗ lũa trầm, ánh sáng xuyên mặt nước, cá vẽ thủ công tỉ mỉ sắc nét 2× Retina).
- **Trạng thái hiện tại:** **Hoàn thiện trọn bộ MVP + Phase 4–6 + Phóng sinh về sông** — chạy thực 100% trên **React 18 + TypeScript + Vite + Phaser 3**, **NestJS Modular Monolith (18 modules + WebSocket `/ws`)**, và **PostgreSQL 16 + Prisma ORM (42 bảng)**.

---

## Tính năng nổi bật

- **15 Loài Cá Việt Nam & 45 Biến Thể Ngoại Hình:** Cá Lia Thia, Cá Lóc, Cá Rô Đồng, Cá Sặc, Cá Bống, Cá Bảy Màu, Cá Chép, Cá Vàng, Cá Thiên Đường, Cá Trê, Cá Rồng Thanh Long, Cá Chép Koi Việt, Cá Hải Tượng, Cá Thần Tiên Sông Hương, Cá Nàng Hai — cùng biến thể quý **✦ Huyền Quang (Shiny Việt)**.
- **Hồ Cá 2.5D Sống Động:** Chu kỳ Sáng / Trưa / Hoàng hôn / Đêm + Mưa rào + Đom đóm; Kéo thả trang trí trực tiếp; **Ống hút phân cá (`H`)** & **Lau rêu mặt kính (`R`)** kiếm Vàng và Điểm Sinh Thái; Gõ kính tương tác & vuốt ve cá; Chế độ ngắm hồ Zen Mode & Phòng Chụp Ảnh (dấu ấn triện `TỘC`).
- **Hệ Thống Tính Cách & Khí Chất:** 12 tính cách bẩm sinh + 8 tính cách ẩn + khí chất động ±45 + quan hệ giữa cá (thân thiện / cạnh tranh / không hòa hợp), ảnh hưởng thực vào chăm sóc, triển lãm và Auto Battle.
- **Lai Tạo 8 Gen & Ấp Tổ Trứng Sống:** Di truyền đa thế hệ (`Color / Pattern / Fin / Size / Vital / Combat / Skill / Personality`), kiểm soát cận huyết, ấp tổ trứng bọt ngay trong hồ và nở cá con.
- **Sưu Tầm, Gacha & Phóng Sinh:** 2 Banner Gacha có tỷ lệ công khai + Pity + Mảnh đổi cá; **Bách Khoa Thủy Tộc** có thưởng cột mốc + cẩm nang 12 tính cách; **Phóng sinh về sông** hoàn trả Vàng + Điểm Sinh Thái + Mảnh cá (bảo vệ cá đang nuôi trong hồ và con cá cuối cùng).
- **Huấn Luyện, Thủy Bảo & Auto Battle 2.5D:** Đội hình 3v3 đánh trực tiếp trong bể kính với VFX kỹ năng riêng từng loài, 5 chế độ (`PvE / PvP / Ranked / Tournament / Boss`), replay, 6 Thủy Bảo trang bị và hệ thống tăng cấp XP.
- **Multiplayer, Chợ Cá & Quản Trị Kinh Tế:** Tìm bạn, thăm hồ, tặng thức ăn, thách đấu, bảng xếp hạng, Chợ cá giao dịch nguyên tử + Đấu giá ký quỹ, Nhiệm vụ, sự kiện và Dashboard Kinh tế 9 chỉ số.

---

## 1. Cấu trúc Monorepo

```text
Thuytoc/
├── apps/
│   ├── api/                 # NestJS Modular Monolith (18 modules + WS /ws) + Prisma 42-table schema
│   │   ├── prisma/          # schema.prisma, migrations/, seed.ts
│   │   ├── scripts/         # start-local-pg.mjs (PostgreSQL 16.16 native UTF-8 cục bộ)
│   │   ├── src/modules/     # auth, player, fish, aquarium, food, personality, breeding, gacha, battle, marketplace, multiplayer, quest, event, admin, realtime...
│   │   └── test/            # m1..m6.e2e.test.ts (Live API + PostgreSQL E2E tests)
│   └── web/                 # React 18 + TypeScript + Vite + Phaser 3 (2.5D Aquarium + Arena)
├── packages/
│   ├── shared-types/        # Enums & DTO contracts dùng chung FE/BE
│   ├── game-data/           # Data-driven config: 15 loài cá Việt, 12 tính cách, 8 ẩn, 6 Thủy Bảo, 5 thức ăn
│   └── game-core/           # Engine mô phỏng offline, khí chất, lai tạo 8 gen, Auto Battle & tương thích
├── infra/                   # docker-compose.yml / prod, Nginx reverse proxy, backup-db.sh
├── render.yaml              # Render Blueprint (1-click Backend API + PostgreSQL miễn phí)
├── vercel.json              # Cấu hình deploy Frontend tự động trên Vercel
└── docs/                    # GDD, TDD, ERD, UI/UX Blueprint & Milestone Reports
```

---

## 2. Chạy trên máy cục bộ (Local Development)

### Yêu cầu môi trường
- **Node.js** `>= 20.x`
- **Database:** Dùng PostgreSQL 16 cục bộ tích hợp sẵn (`embedded-postgres`), **hoặc** Docker (`infra/docker-compose.yml`).

> **Windows PowerShell:** Nếu máy chặn `npm.ps1`, dùng `npm.cmd` và `npx.cmd`.

### Các bước khởi chạy

```powershell
# 1. Tạo file biến môi trường
Copy-Item .env.example .env
Copy-Item .env.example apps\api\.env

# 2. Cài dependencies & build shared packages
npm.cmd install
npm.cmd run build:packages

# 3. Khởi chạy PostgreSQL 16 (mở terminal riêng và giữ chạy)
npm.cmd run db:local -w @thuytoc/api
# (Hoặc dùng Docker: npm.cmd run infra:up)

# 4. Áp dụng migration & nạp dữ liệu chuẩn
npm.cmd run db:generate
npm.cmd run db:migrate
npm.cmd run db:seed

# 5. Chạy Backend API (http://localhost:3001/api/v1) và Frontend (http://localhost:5173)
npm.cmd run dev:api
npm.cmd run dev:web
```

Mở **`http://localhost:5173`** để đăng ký tài khoản nghệ nhân mới và nhận ngay **Hồ Gốm Chu Đậu** cùng 3 loài cá Việt khởi đầu.

---

## 3. Đưa game lên mạng cho mọi người cùng chơi (Miễn phí: Render + Vercel)

Dự án đã tích hợp sẵn `render.yaml` và `vercel.json` để deploy chỉ trong vài phút:

### Bước 1: Deploy Backend API + PostgreSQL trên Render
1. Đăng nhập **[render.com](https://render.com)** bằng GitHub.
2. Chọn **New + → Blueprint** và chọn repository **`Thuytoc`**.
3. Render tự đọc `render.yaml` để khởi tạo cùng lúc **PostgreSQL (`thuy-toc-db`)** và **NestJS API (`thuy-toc-api`)**, tự chạy `prisma migrate deploy` và nạp `seed.ts`.
4. Sau khi deploy xong, sao chép địa chỉ API (dạng `https://thuy-toc-api.onrender.com`).

### Bước 2: Deploy Frontend trên Vercel
1. Đăng nhập **[vercel.com](https://vercel.com)** bằng GitHub → **Add New… → Project** → chọn repo **`Thuytoc`**.
2. Giữ nguyên **Root Directory** ở gốc repo (`vercel.json` tự build workspaces và xuất `apps/web/dist`).
3. Thêm biến môi trường:
   - `VITE_API_URL` = `https://<ten-service-render>.onrender.com/api/v1`
4. Bấm **Deploy** để nhận đường link chơi game công khai (ví dụ `https://thuytoc.vercel.app`).

### Bước 3: Mở CORS cho link Vercel
- Quay lại Render → Service **`thuy-toc-api`** → **Environment** → sửa `CORS_ORIGIN` thành đường link Vercel vừa tạo (ví dụ `https://thuytoc.vercel.app,http://localhost:5173`) → **Save Changes**.

*(Lưu ý: gói Free của Render sẽ tạm ngủ sau 15 phút không có người truy cập; lần mở đầu tiên sau khi ngủ mất khoảng 30–50 giây để đánh thức server.)*

---

## 4. Kiểm thử tự động

```powershell
# Unit tests engine cốt lõi (@thuytoc/game-core)
npm.cmd run test:core

# Live API + PostgreSQL E2E tests (m1 → m6, cần PostgreSQL + API đang chạy trên cổng 3001)
npm.cmd run test:api

# Chạy toàn bộ test suite
npm.cmd run test
```

---

## 5. Tài khoản Quản trị (ADMIN) mặc định sau `db:seed`

- **Tài khoản:** `admin_thuytoc` (`admin@thuytoc.vn`)
- **Mật khẩu:** `AdminThuyToc123!` *(dùng để xem Dashboard Quản trị Kinh tế 9 chỉ số; nên đổi mật khẩu ngay nếu mở public rộng rãi).*

---

## 6. Tài liệu kỹ thuật & Báo cáo nghiệm thu

- [01 – Phân tích khả thi & Rủi ro](docs/01-feasibility-and-risks.md)
- [02 – Game Design Document (GDD)](docs/02-game-design-document.md)
- [03 – Technical Design & Architecture (TDD)](docs/03-technical-design-and-architecture.md)
- [04 – Database ERD & 42-Table Schema](docs/04-database-erd-and-schema.md)
- [05 – Updated UI/UX Blueprint & Asset Pipeline](docs/05-Updated-UI-UX-and-Asset-Pipeline.md)
- [06 – MVP Roadmap](docs/06-mvp-roadmap.md)
- [Báo cáo nghiệm thu Milestone 1–3 & Phase 5–6](docs/milestone-reports/)
