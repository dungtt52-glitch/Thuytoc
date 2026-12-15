# TECHNICAL DESIGN DOCUMENT (TDD), CẤU TRÚC THƯ MỤC & API SPECIFICATION
**Dự án:** THỦY TỘC – Huyền Thoại Cá Việt (V1.1)  
**Tài liệu:** 03 – Technical Architecture, Project Structure & API Spec  
**Trạng thái:** Phase 0 – Chờ duyệt kiến trúc

---

## 1. KIẾN TRÚC HỆ THỐNG TỔNG THỂ (TECHNICAL DESIGN DOCUMENT)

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

## 2. CẤU TRÚC THƯ MỤC DỰ ÁN (MONOREPO STRUCTURE)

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

## 3. API SPECIFICATION (REST API v1 & WEBSOCKET)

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
