# DATABASE ERD & POSTGRESQL SCHEMA DESIGN
**Dự án:** THỦY TỘC – Huyền Thoại Cá Việt (V1.1)  
**Tài liệu:** 04 – PostgreSQL Database ERD, Constraints, Indexes & Integrity Rules  
**Hệ quản trị:** PostgreSQL 16 + Prisma ORM | **Cache/Locks:** Redis 7

---

## 1. SƠ ĐỒ ERD (ENTITY RELATIONSHIP DIAGRAMS)

Để đảm bảo dễ đọc và kiểm soát chính xác mọi khóa ngoại, toàn bộ cơ sở dữ liệu gồm **33 bảng bắt buộc** (theo Phần 13) + **9 bảng bổ trợ kiểm toán/khóa/hệ thống** (tổng **42 bảng**) được trực quan hóa thành 3 miền liên kết chặt chẽ.

### 1.1. Miền A: Người chơi, Cá thể, Tính cách & Di truyền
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

### 1.2. Miền B: Hồ cá, Chăm sóc, Dinh dưỡng, Lai tạo & Gacha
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

### 1.3. Miền C: Auto Battle, Chợ Thủy Tộc, Kinh tế, Nhiệm vụ & Cộng đồng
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

## 2. ĐẶC TẢ CHI TIẾT TOÀN BỘ BẢNG POSTGRESQL

### 2.1. Nhóm Tài khoản & Hồ sơ
| Bảng | Khóa chính & Khóa ngoại | Ràng buộc Unique & Check | Chỉ mục (Indexes) quan trọng | Ghi chú nghiệp vụ |
|---|---|---|---|---|
| `users` | PK `id` (UUID) | UK `email`, UK `username`; CHECK `role IN ('PLAYER','MOD','ADMIN')` | `idx_users_active (deleted_at)` | Soft delete `deleted_at`, Argon2id `password_hash`. |
| `refresh_tokens` *(bổ trợ)* | PK `id`, FK `user_id -> users.id` | UK `token_hash` | `idx_rt_user_expires (user_id, expires_at)` | Hỗ trợ rotation & thu hồi token ngay lập tức. |
| `player_profiles` | PK `user_id` FK `-> users.id`, FK `guild_id -> guilds.id` | CHECK `level >= 1`, `pvp_elo >= 0` | `idx_profile_elo (pvp_elo DESC)`, `idx_profile_prestige (prestige_score DESC)` | Lưu cấp độ, danh hiệu, đội hình thủ PvP (`defense_squad_json`), thống kê triển lãm. |
| `player_wallets` | PK `user_id` FK `-> users.id` | CHECK `gold >= 0 AND jade >= 0 AND gacha_tickets >= 0 AND prestige_points >= 0 AND ecology_points >= 0` | PK index + `version` (Optimistic Lock) | Khóa `FOR UPDATE` trong mọi giao dịch tiền tệ. |
| `currency_transactions` | PK `id`, FK `user_id -> users.id` | UK `(user_id, idempotency_key, currency_type)` | `idx_ct_user_time (user_id, created_at DESC)`, `idx_ct_reason_time (reason_code, created_at DESC)` | **Append-only ledger** (không bao giờ UPDATE/DELETE), nguồn dữ liệu cho Economy Dashboard. |

### 2.2. Nhóm Loài & Cá thể (Fish Core)
| Bảng | Khóa chính & Khóa ngoại | Ràng buộc Unique & Check | Chỉ mục (Indexes) quan trọng | Ghi chú nghiệp vụ |
|---|---|---|---|---|
| `fish_species` | PK `species_id` (`varchar`) | UK `vn_name` | `idx_species_active (is_active)` | **Data-Driven Config:** `care_config`, `base_stats`, `skill_config`, `gene_pool_config`, `visual_rig_config`, `bio_description`. |
| `fish_instances` | PK `fish_id` (UUID), FK `species_id`, FK `owner_id -> users.id`, FK `breeder_id -> users.id`, FK `father_id -> fish_instances.fish_id`, FK `mother_id -> fish_instances.fish_id` | CHECK `rarity IN ('N','R','SR','SSR','UR')`, CHECK `health BETWEEN 0 AND 100`, CHECK `hunger BETWEEN 0 AND 100`, CHECK `mood BETWEEN 0 AND 100`, CHECK `condition BETWEEN 0 AND 100`, CHECK `bond BETWEEN 0 AND 1000`, CHECK `lock_state IN ('FREE','LISTED_MARKET','IN_AUCTION','IN_TRADE','IN_BATTLE','BREEDING','RELEASED')` | `idx_fish_owner_active (owner_id, lock_state) WHERE deleted_at IS NULL`, `idx_fish_parents (father_id, mother_id)`, `idx_fish_species_rarity (species_id, rarity)` | Chứa `born_at`, `created_at`, `last_simulated_at`, `generation`, `is_soulbound`, `fertility_charges`, `version` (Optimistic Lock), `ancestry_5gen_ids uuid[]` (GIN index để tính Wright's $F$ cực nhanh!). |
| `fish_stats` | PK `fish_id` FK `-> fish_instances.fish_id` | CHECK `hp > 0 AND atk > 0 AND def >= 0 AND spd > 0` | PK index | Lưu `hp, atk, def, spd, crit, res`, `battle_stamina`, `skill_level`, `exhibition_score`, `power_rating`. |
| `fish_genetics` | PK `fish_id` FK `-> fish_instances.fish_id` | CHECK `variant_code IS NOT NULL` | `idx_genetics_variant (variant_code)` | Lưu 8 cột JSONB cấu trúc rõ: `color_gene`, `pattern_gene`, `fin_gene`, `size_gene`, `vital_gene`, `combat_gene`, `skill_gene`, `personality_gene` (mỗi gen gồm `{ dominant, recessive, grade, mutation }`). |
| `fish_growth_logs` *(bổ trợ)* | PK `id`, FK `fish_id` | — | `idx_growth_fish_time (fish_id, occurred_at DESC)` | Nhật ký đời cá (nở, lớn, lên cấp, thắng giải, đổi chủ). |
| `fish_audit_logs` *(bổ trợ)* | PK `id`, FK `fish_id`, FK `from_owner_id`, FK `to_owner_id` | — | `idx_audit_fish_time (fish_id, created_at DESC)` | **Bất biến:** ghi mọi sự kiện tạo cá, khóa/mở khóa, chuyển chủ, phóng sinh để kiểm toán chống nhân bản 100%. |

### 2.3. Nhóm Hệ thống Tính cách (Signature Feature)
| Bảng | Khóa chính & Khóa ngoại | Ràng buộc Unique & Check | Chỉ mục (Indexes) quan trọng | Ghi chú nghiệp vụ |
|---|---|---|---|---|
| `personalities` | PK `personality_id` (12 mã chuẩn) | UK `vn_name` | PK index | Chứa vector trọng số gameplay (`modifiers_json`), điểm neo khí chất `(base_vitality, base_social)` và quy tắc AI. |
| `personality_traits` | PK `trait_id` | UK `vn_name`, CHECK `category IN ('HIDDEN','EXALTED','REGIONAL')` | `idx_ptraits_cat (category)` | Kho đặc điểm tính cách ẩn & biến thể hiếm kèm `unlock_condition_json` và `effects_json`. |
| `fish_personalities` | PK `fish_id` FK, FK `primary_personality_id`, FK `secondary_personality_id`, FK `hidden_trait_id` | CHECK `primary_personality_id <> secondary_personality_id`, CHECK `vitality_axis BETWEEN -100 AND 100`, CHECK `social_axis BETWEEN -100 AND 100` | `idx_fp_primary (primary_personality_id)`, `idx_fp_hidden (hidden_trait_id, hidden_trait_unlocked)` | Theo dõi tiến độ khai phá tính cách ẩn (`unlock_progress_json`) và trạng thái khí chất hiện tại. |
| `personality_history` | PK `id`, FK `fish_id` | — | `idx_phist_fish_time (fish_id, changed_at DESC)` | Ghi lại mọi lần chuyển ngưỡng khí chất kèm nguyên nhân (`CAUSE_FEEDING`, `CAUSE_CONFLICT`, `CAUSE_CARE`, `CAUSE_BATTLE`). |
| `personality_genetics` | PK `fish_id` FK | — | PK index | Lưu cặp alen tính cách (`dominant_allele`, `recessive_allele`, `hidden_potential_rate`, `inherited_from_map`) để phục vụ di truyền nhiều thế hệ. |
| `fish_relationships` | PK `id`, FK `fish_a_id`, FK `fish_b_id`, FK `aquarium_id` | **CHECK `fish_a_id < fish_b_id`**, UK `(fish_a_id, fish_b_id)`, CHECK `affinity_score BETWEEN -100 AND 100`, CHECK `status IN ('FRIENDLY','NEUTRAL','RIVAL','INCOMPATIBLE')` | `idx_frel_aquarium (aquarium_id)` | Ràng buộc `fish_a_id < fish_b_id` đảm bảo mỗi cặp cá chỉ có đúng 1 dòng quan hệ đối xứng duy nhất! |

### 2.4. Nhóm Hồ cá, Chăm sóc, Dinh dưỡng & Lai tạo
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

### 2.5. Nhóm Gacha & Auto Battle
| Bảng | Khóa chính & Khóa ngoại | Ràng buộc Unique & Check | Chỉ mục (Indexes) quan trọng | Ghi chú nghiệp vụ |
|---|---|---|---|---|
| `gacha_banners` | PK `id`, FK `event_id -> game_events.id` (nullable) | UK `code`, CHECK `banner_type IN ('FISH','VARIANT','ITEM','DECOR')` | `idx_banner_active (is_active, starts_at, ends_at)` | Chứa bảng xác suất công khai `rates_json`, `pity_config_json`, `featured_pool_json`. |
| `gacha_pity_states` *(bổ trợ)* | PK `id`, FK `user_id`, FK `banner_type_key` | UK `(user_id, banner_type_key)` | PK/UK index | Theo dõi `pulls_since_sr`, `pulls_since_ssr`, `pulls_since_ur_featured` bảo lưu xuyên banner cùng loại. |
| `gacha_history` | PK `id`, FK `user_id`, FK `banner_id`, FK `granted_fish_id` | — | `idx_ghist_user_time (user_id, created_at DESC)` | Lịch sử quay minh bạch cho người chơi và kiểm toán xác suất. |
| `fish_shards` *(bổ trợ)* | PK `id`, FK `user_id`, FK `species_id` | UK `(user_id, species_id, rarity)`, CHECK `amount >= 0` | `idx_shards_user (user_id)` | Mảnh cá dùng đổi trực tiếp cá giống (chống "xui không bao giờ ra"). |
| `battle_matches` | PK `id`, FK `winner_user_id` | CHECK `mode IN ('PVE','PVP','RANKED','TOURNAMENT','BOSS')`, CHECK `duration_ticks > 0` | `idx_bmatch_mode_time (mode, created_at DESC)` | Lưu `battle_seed`, `initial_snapshot_json`, `rewards_json`, `elo_delta_json`. |
| `battle_participants` | PK `id`, FK `match_id -> battle_matches.id`, FK `user_id` (nullable với AI PvE/Boss) | UK `(match_id, side)` | `idx_bpart_user_time (user_id, created_at DESC)` | Lưu `squad_fish_ids`, `species_ids`, `personality_ids` (phục vụ thống kê winrate theo loài & tính cách trên Admin Dashboard!). |
| `battle_logs` | PK `id`, FK `match_id -> battle_matches.id` | — | `idx_blog_match_chunk (match_id, chunk_index)` | Lưu sự kiện chiến đấu đã nén dạng JSONB chunk (`events_json`) để tải Replay siêu nhanh mà không làm phình số dòng bảng. |

### 2.6. Nhóm Marketplace, Xã hội, Nhiệm vụ & Sự kiện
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

## 3. CHIẾN LƯỢC MIGRATION, SEED DATA & TRANSACTION INTEGRITY

1. **Prisma Migrations chuẩn hóa:** Mọi thay đổi schema sinh migration SQL có kiểm soát (`prisma migrate dev` ở local, `prisma migrate deploy` ở staging/prod); không bao giờ dùng `db push` trên production.
2. **Idempotent Seed Data (`apps/api/prisma/seed.ts`):**
   - Nạp toàn bộ `10 fish_species` từ `packages/game-data` (M1 kích hoạt sẵn 3 loài tân thủ, M2 kích hoạt đủ 10 loài).
   - Nạp `12 personalities` + `12 personality_traits` (ẩn & hiếm).
   - Nạp `15 food_items` phủ đủ 5 nhóm dinh dưỡng.
   - Nạp `gacha_banners` chuẩn (có bảng tỷ lệ & pity công khai), danh mục `quests` tân thủ/ngày/tuần, và 1 tài khoản Admin mẫu (chỉ ở môi trường dev).
3. **Chuẩn Transaction PostgreSQL:**
   - Thao tác thường (đổi tên, cập nhật UI): `READ COMMITTED`.
   - Thao tác kinh tế / Chuyển chủ cá / Gacha / Lai tạo: `prisma.$transaction` kết hợp `SELECT ... FOR UPDATE` sắp xếp cố định theo `id ASC` + kiểm tra `version` + ghi sổ cái kép `currency_transactions` & `fish_audit_logs`.
