-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(180) NOT NULL,
    "username" VARCHAR(50) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "role" VARCHAR(20) NOT NULL DEFAULT 'PLAYER',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" VARCHAR(255) NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "revoked_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "player_profiles" (
    "user_id" UUID NOT NULL,
    "display_name" VARCHAR(60) NOT NULL,
    "title" VARCHAR(80) NOT NULL DEFAULT 'Nghệ nhân Tân thủ',
    "bio" VARCHAR(240) NOT NULL DEFAULT '',
    "level" INTEGER NOT NULL DEFAULT 1,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "pvp_elo" INTEGER NOT NULL DEFAULT 1000,
    "prestige_score" INTEGER NOT NULL DEFAULT 0,
    "exhibition_score" INTEGER NOT NULL DEFAULT 0,
    "defense_squad_json" JSONB NOT NULL DEFAULT '[]',
    "guild_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "player_profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "player_wallets" (
    "user_id" UUID NOT NULL,
    "gold" BIGINT NOT NULL DEFAULT 1250,
    "jade" BIGINT NOT NULL DEFAULT 0,
    "gacha_tickets" INTEGER NOT NULL DEFAULT 0,
    "prestige_points" INTEGER NOT NULL DEFAULT 0,
    "ecology_points" INTEGER NOT NULL DEFAULT 84,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "player_wallets_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "currency_transactions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "currency_type" VARCHAR(24) NOT NULL,
    "amount_delta" BIGINT NOT NULL,
    "balance_after" BIGINT NOT NULL,
    "reason_code" VARCHAR(48) NOT NULL,
    "ref_id" VARCHAR(80),
    "idempotency_key" VARCHAR(120) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "currency_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fish_species" (
    "species_id" VARCHAR(40) NOT NULL,
    "vn_name" VARCHAR(80) NOT NULL,
    "scientific_name" VARCHAR(120) NOT NULL,
    "bio_description" TEXT NOT NULL,
    "combat_role" VARCHAR(80) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "care_config" JSONB NOT NULL,
    "base_stats" JSONB NOT NULL,
    "skill_config" JSONB NOT NULL,
    "gene_pool_config" JSONB NOT NULL,
    "visual_rig_config" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fish_species_pkey" PRIMARY KEY ("species_id")
);

-- CreateTable
CREATE TABLE "fish_instances" (
    "fish_id" UUID NOT NULL,
    "species_id" VARCHAR(40) NOT NULL,
    "owner_id" UUID NOT NULL,
    "breeder_id" UUID,
    "father_id" UUID,
    "mother_id" UUID,
    "nickname" VARCHAR(40) NOT NULL,
    "rarity" VARCHAR(8) NOT NULL DEFAULT 'N',
    "level" INTEGER NOT NULL DEFAULT 1,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "age_hours" DOUBLE PRECISION NOT NULL DEFAULT 72,
    "life_stage" VARCHAR(16) NOT NULL DEFAULT 'ADULT',
    "gender" VARCHAR(10) NOT NULL DEFAULT 'MALE',
    "fertility_charges" INTEGER NOT NULL DEFAULT 4,
    "breeding_cooldown_until" TIMESTAMPTZ,
    "health" DOUBLE PRECISION NOT NULL DEFAULT 95,
    "hunger" DOUBLE PRECISION NOT NULL DEFAULT 80,
    "mood" DOUBLE PRECISION NOT NULL DEFAULT 90,
    "condition" DOUBLE PRECISION NOT NULL DEFAULT 90,
    "bond" INTEGER NOT NULL DEFAULT 100,
    "color_vibrancy" DOUBLE PRECISION NOT NULL DEFAULT 55,
    "is_soulbound" BOOLEAN NOT NULL DEFAULT false,
    "lock_state" VARCHAR(24) NOT NULL DEFAULT 'FREE',
    "lock_ref_id" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "generation" INTEGER NOT NULL DEFAULT 0,
    "ancestry_5gen_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "born_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_simulated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "fish_instances_pkey" PRIMARY KEY ("fish_id")
);

-- CreateTable
CREATE TABLE "fish_stats" (
    "fish_id" UUID NOT NULL,
    "hp" INTEGER NOT NULL,
    "atk" INTEGER NOT NULL,
    "def" INTEGER NOT NULL,
    "spd" INTEGER NOT NULL,
    "crit" DOUBLE PRECISION NOT NULL DEFAULT 12,
    "res" DOUBLE PRECISION NOT NULL DEFAULT 15,
    "battle_stamina" INTEGER NOT NULL DEFAULT 100,
    "skill_level" INTEGER NOT NULL DEFAULT 1,
    "exhibition_score" INTEGER NOT NULL DEFAULT 100,
    "power_rating" INTEGER NOT NULL DEFAULT 500,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "fish_stats_pkey" PRIMARY KEY ("fish_id")
);

-- CreateTable
CREATE TABLE "fish_genetics" (
    "fish_id" UUID NOT NULL,
    "color_gene" JSONB NOT NULL,
    "pattern_gene" JSONB NOT NULL,
    "fin_gene" JSONB NOT NULL,
    "size_gene" JSONB NOT NULL,
    "vital_gene" JSONB NOT NULL,
    "combat_gene" JSONB NOT NULL,
    "skill_gene" JSONB NOT NULL,
    "personality_gene" JSONB NOT NULL,
    "variant_code" VARCHAR(60) NOT NULL,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "fish_genetics_pkey" PRIMARY KEY ("fish_id")
);

-- CreateTable
CREATE TABLE "fish_growth_logs" (
    "id" UUID NOT NULL,
    "fish_id" UUID NOT NULL,
    "event_type" VARCHAR(40) NOT NULL,
    "message" VARCHAR(240) NOT NULL,
    "occurred_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fish_growth_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fish_audit_logs" (
    "id" UUID NOT NULL,
    "fish_id" UUID NOT NULL,
    "action" VARCHAR(40) NOT NULL,
    "from_owner_id" UUID,
    "to_owner_id" UUID,
    "meta_json" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fish_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "personalities" (
    "personality_id" VARCHAR(24) NOT NULL,
    "vn_name" VARCHAR(40) NOT NULL,
    "en_name" VARCHAR(40) NOT NULL,
    "short_desc" VARCHAR(240) NOT NULL,
    "base_vitality" DOUBLE PRECISION NOT NULL,
    "base_social" DOUBLE PRECISION NOT NULL,
    "max_drift" DOUBLE PRECISION NOT NULL DEFAULT 45,
    "modifiers_json" JSONB NOT NULL,

    CONSTRAINT "personalities_pkey" PRIMARY KEY ("personality_id")
);

-- CreateTable
CREATE TABLE "personality_traits" (
    "trait_id" VARCHAR(40) NOT NULL,
    "vn_name" VARCHAR(80) NOT NULL,
    "category" VARCHAR(20) NOT NULL DEFAULT 'HIDDEN',
    "description" VARCHAR(240) NOT NULL,
    "unlock_condition_json" JSONB NOT NULL,
    "effects_json" JSONB NOT NULL,

    CONSTRAINT "personality_traits_pkey" PRIMARY KEY ("trait_id")
);

-- CreateTable
CREATE TABLE "fish_personalities" (
    "fish_id" UUID NOT NULL,
    "primary_personality_id" VARCHAR(24) NOT NULL,
    "secondary_personality_id" VARCHAR(24) NOT NULL,
    "hidden_trait_id" VARCHAR(40),
    "hidden_trait_unlocked" BOOLEAN NOT NULL DEFAULT false,
    "unlock_progress_json" JSONB NOT NULL DEFAULT '{"interactions":0}',
    "vitality_axis" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "social_axis" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "temperament_label" VARCHAR(60) NOT NULL DEFAULT 'Điềm đạm cân bằng',
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "fish_personalities_pkey" PRIMARY KEY ("fish_id")
);

-- CreateTable
CREATE TABLE "personality_history" (
    "id" UUID NOT NULL,
    "fish_id" UUID NOT NULL,
    "old_label" VARCHAR(60) NOT NULL,
    "new_label" VARCHAR(60) NOT NULL,
    "vitality_axis" DOUBLE PRECISION NOT NULL,
    "social_axis" DOUBLE PRECISION NOT NULL,
    "cause_code" VARCHAR(40) NOT NULL,
    "changed_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "personality_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "personality_genetics" (
    "fish_id" UUID NOT NULL,
    "dominant_allele" VARCHAR(24) NOT NULL,
    "recessive_allele" VARCHAR(24) NOT NULL,
    "hidden_potential_rate" DOUBLE PRECISION NOT NULL DEFAULT 0.2,
    "inherited_from_map" JSONB NOT NULL DEFAULT '{}',
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "personality_genetics_pkey" PRIMARY KEY ("fish_id")
);

-- CreateTable
CREATE TABLE "fish_relationships" (
    "id" UUID NOT NULL,
    "aquarium_id" UUID NOT NULL,
    "fish_a_id" UUID NOT NULL,
    "fish_b_id" UUID NOT NULL,
    "affinity_score" INTEGER NOT NULL DEFAULT 20,
    "status" VARCHAR(20) NOT NULL DEFAULT 'NEUTRAL',
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "fish_relationships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "aquariums" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL DEFAULT 'Hồ Gốm Chu Đậu',
    "capacity_liters" INTEGER NOT NULL DEFAULT 40,
    "theme_code" VARCHAR(40) NOT NULL DEFAULT 'GOM_CHU_DAU',
    "is_public" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "aquariums_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "aquarium_environment" (
    "aquarium_id" UUID NOT NULL,
    "temperature_c" DOUBLE PRECISION NOT NULL DEFAULT 26.0,
    "water_quality" DOUBLE PRECISION NOT NULL DEFAULT 92.0,
    "cleanliness" DOUBLE PRECISION NOT NULL DEFAULT 90.0,
    "filter_tier" INTEGER NOT NULL DEFAULT 1,
    "filter_durability" DOUBLE PRECISION NOT NULL DEFAULT 95.0,
    "plants_json" JSONB NOT NULL DEFAULT '[]',
    "decor_json" JSONB NOT NULL DEFAULT '[]',
    "ecology_score" DOUBLE PRECISION NOT NULL DEFAULT 91.0,
    "last_simulated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "aquarium_environment_pkey" PRIMARY KEY ("aquarium_id")
);

-- CreateTable
CREATE TABLE "aquarium_fish" (
    "id" UUID NOT NULL,
    "aquarium_id" UUID NOT NULL,
    "fish_id" UUID NOT NULL,
    "placed_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "aquarium_fish_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "food_items" (
    "food_id" VARCHAR(40) NOT NULL,
    "vn_name" VARCHAR(80) NOT NULL,
    "category" VARCHAR(24) NOT NULL,
    "price_gold" INTEGER NOT NULL,
    "nutrition_json" JSONB NOT NULL,

    CONSTRAINT "food_items_pkey" PRIMARY KEY ("food_id")
);

-- CreateTable
CREATE TABLE "inventory" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "item_type" VARCHAR(24) NOT NULL,
    "item_code" VARCHAR(60) NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "inventory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feeding_schedules" (
    "id" UUID NOT NULL,
    "aquarium_id" UUID NOT NULL,
    "food_id" VARCHAR(40) NOT NULL,
    "hour_local" INTEGER NOT NULL,
    "minute_local" INTEGER NOT NULL DEFAULT 0,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "feeding_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feeding_logs" (
    "id" UUID NOT NULL,
    "aquarium_id" UUID NOT NULL,
    "food_id" VARCHAR(40) NOT NULL,
    "fed_by_user_id" UUID NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "source" VARCHAR(20) NOT NULL DEFAULT 'MANUAL',
    "fed_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "feeding_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "breeding_records" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "father_id" UUID NOT NULL,
    "mother_id" UUID NOT NULL,
    "inbreeding_coeff" DOUBLE PRECISION NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'IN_PROGRESS',
    "completes_at" TIMESTAMPTZ NOT NULL,
    "offspring_ids" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "claimed_at" TIMESTAMPTZ,

    CONSTRAINT "breeding_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gacha_banners" (
    "id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "title" VARCHAR(100) NOT NULL,
    "banner_type" VARCHAR(20) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "starts_at" TIMESTAMPTZ NOT NULL,
    "ends_at" TIMESTAMPTZ NOT NULL,
    "rates_json" JSONB NOT NULL,
    "pity_config_json" JSONB NOT NULL,
    "featured_pool_json" JSONB NOT NULL,
    "event_id" UUID,

    CONSTRAINT "gacha_banners_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gacha_pity_states" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "banner_type_key" VARCHAR(32) NOT NULL,
    "pulls_since_sr" INTEGER NOT NULL DEFAULT 0,
    "pulls_since_ssr" INTEGER NOT NULL DEFAULT 0,
    "pulls_since_ur_featured" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "gacha_pity_states_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gacha_history" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "banner_id" UUID NOT NULL,
    "rarity" VARCHAR(8) NOT NULL,
    "reward_type" VARCHAR(24) NOT NULL,
    "granted_fish_id" UUID,
    "pity_at_pull" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gacha_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fish_shards" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "species_id" VARCHAR(40) NOT NULL,
    "rarity" VARCHAR(8) NOT NULL,
    "amount" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "fish_shards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "battle_matches" (
    "id" UUID NOT NULL,
    "mode" VARCHAR(20) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'COMPLETED',
    "winner_user_id" UUID,
    "battle_seed" BIGINT NOT NULL,
    "duration_ticks" INTEGER NOT NULL,
    "initial_snapshot_json" JSONB NOT NULL,
    "rewards_json" JSONB NOT NULL DEFAULT '{}',
    "elo_delta_json" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "battle_matches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "battle_participants" (
    "id" UUID NOT NULL,
    "match_id" UUID NOT NULL,
    "side" VARCHAR(8) NOT NULL,
    "user_id" UUID,
    "squad_fish_ids" JSONB NOT NULL,
    "species_ids" JSONB NOT NULL,
    "personality_ids" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "battle_participants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "battle_logs" (
    "id" UUID NOT NULL,
    "match_id" UUID NOT NULL,
    "chunk_index" INTEGER NOT NULL,
    "events_json" JSONB NOT NULL,

    CONSTRAINT "battle_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketplace_listings" (
    "id" UUID NOT NULL,
    "seller_id" UUID NOT NULL,
    "asset_type" VARCHAR(16) NOT NULL DEFAULT 'FISH',
    "fish_id" UUID,
    "item_code" VARCHAR(60),
    "species_id" VARCHAR(40),
    "rarity" VARCHAR(8),
    "listing_type" VARCHAR(16) NOT NULL DEFAULT 'FIXED',
    "price_gold" BIGINT NOT NULL,
    "highest_bid_gold" BIGINT,
    "highest_bidder_id" UUID,
    "status" VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
    "version" INTEGER NOT NULL DEFAULT 1,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marketplace_listings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketplace_bids" (
    "id" UUID NOT NULL,
    "listing_id" UUID NOT NULL,
    "bidder_id" UUID NOT NULL,
    "bid_amount" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marketplace_bids_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketplace_buy_orders" (
    "id" UUID NOT NULL,
    "buyer_id" UUID NOT NULL,
    "species_id" VARCHAR(40) NOT NULL,
    "criteria_json" JSONB NOT NULL,
    "offer_gold" BIGINT NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marketplace_buy_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "direct_trade_sessions" (
    "id" UUID NOT NULL,
    "initiator_id" UUID NOT NULL,
    "partner_id" UUID NOT NULL,
    "initiator_offer_json" JSONB NOT NULL DEFAULT '{}',
    "partner_offer_json" JSONB NOT NULL DEFAULT '{}',
    "initiator_confirmed" BOOLEAN NOT NULL DEFAULT false,
    "partner_confirmed" BOOLEAN NOT NULL DEFAULT false,
    "status" VARCHAR(16) NOT NULL DEFAULT 'OPEN',
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "direct_trade_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trade_transactions" (
    "id" UUID NOT NULL,
    "listing_id" UUID,
    "trade_type" VARCHAR(20) NOT NULL,
    "buyer_id" UUID NOT NULL,
    "seller_id" UUID NOT NULL,
    "fish_id" UUID,
    "gross_gold" BIGINT NOT NULL,
    "tax_gold" BIGINT NOT NULL,
    "idempotency_key" VARCHAR(120) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "trade_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quests" (
    "quest_id" VARCHAR(48) NOT NULL,
    "quest_type" VARCHAR(20) NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "description" VARCHAR(240) NOT NULL,
    "target_json" JSONB NOT NULL,
    "reward_json" JSONB NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "quests_pkey" PRIMARY KEY ("quest_id")
);

-- CreateTable
CREATE TABLE "player_quests" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "quest_id" VARCHAR(48) NOT NULL,
    "period_key" VARCHAR(24) NOT NULL,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "status" VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
    "claimed_at" TIMESTAMPTZ,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "player_quests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "guilds" (
    "id" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "tag" VARCHAR(10) NOT NULL,
    "leader_id" UUID NOT NULL,
    "level" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "guilds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "player_friends" (
    "id" UUID NOT NULL,
    "user_a_id" UUID NOT NULL,
    "user_b_id" UUID NOT NULL,
    "requester_id" UUID NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    "last_gift_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "player_friends_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_events" (
    "id" UUID NOT NULL,
    "code" VARCHAR(48) NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "config_json" JSONB NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "starts_at" TIMESTAMPTZ NOT NULL,
    "ends_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "game_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE INDEX "idx_users_active" ON "users"("deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "idx_rt_user_expires" ON "refresh_tokens"("user_id", "expires_at");

-- CreateIndex
CREATE INDEX "idx_profile_elo" ON "player_profiles"("pvp_elo" DESC);

-- CreateIndex
CREATE INDEX "idx_profile_prestige" ON "player_profiles"("prestige_score" DESC);

-- CreateIndex
CREATE INDEX "idx_ct_user_time" ON "currency_transactions"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_ct_reason_time" ON "currency_transactions"("reason_code", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "uk_ct_idempotency" ON "currency_transactions"("user_id", "idempotency_key", "currency_type");

-- CreateIndex
CREATE UNIQUE INDEX "fish_species_vn_name_key" ON "fish_species"("vn_name");

-- CreateIndex
CREATE INDEX "idx_species_active" ON "fish_species"("is_active");

-- CreateIndex
CREATE INDEX "idx_fish_owner_lock" ON "fish_instances"("owner_id", "lock_state");

-- CreateIndex
CREATE INDEX "idx_fish_parents" ON "fish_instances"("father_id", "mother_id");

-- CreateIndex
CREATE INDEX "idx_fish_species_rarity" ON "fish_instances"("species_id", "rarity");

-- CreateIndex
CREATE INDEX "idx_genetics_variant" ON "fish_genetics"("variant_code");

-- CreateIndex
CREATE INDEX "idx_growth_fish_time" ON "fish_growth_logs"("fish_id", "occurred_at" DESC);

-- CreateIndex
CREATE INDEX "idx_audit_fish_time" ON "fish_audit_logs"("fish_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "personalities_vn_name_key" ON "personalities"("vn_name");

-- CreateIndex
CREATE UNIQUE INDEX "personality_traits_vn_name_key" ON "personality_traits"("vn_name");

-- CreateIndex
CREATE INDEX "idx_ptraits_cat" ON "personality_traits"("category");

-- CreateIndex
CREATE INDEX "idx_fp_primary" ON "fish_personalities"("primary_personality_id");

-- CreateIndex
CREATE INDEX "idx_fp_hidden" ON "fish_personalities"("hidden_trait_id", "hidden_trait_unlocked");

-- CreateIndex
CREATE INDEX "idx_phist_fish_time" ON "personality_history"("fish_id", "changed_at" DESC);

-- CreateIndex
CREATE INDEX "idx_frel_aquarium" ON "fish_relationships"("aquarium_id");

-- CreateIndex
CREATE UNIQUE INDEX "uk_fish_rel_pair" ON "fish_relationships"("fish_a_id", "fish_b_id");

-- CreateIndex
CREATE INDEX "idx_aq_owner" ON "aquariums"("owner_id");

-- CreateIndex
CREATE INDEX "idx_aqenv_eco" ON "aquarium_environment"("ecology_score" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "aquarium_fish_fish_id_key" ON "aquarium_fish"("fish_id");

-- CreateIndex
CREATE INDEX "idx_aqfish_aq" ON "aquarium_fish"("aquarium_id");

-- CreateIndex
CREATE UNIQUE INDEX "food_items_vn_name_key" ON "food_items"("vn_name");

-- CreateIndex
CREATE INDEX "idx_food_cat" ON "food_items"("category");

-- CreateIndex
CREATE INDEX "idx_inv_user_type" ON "inventory"("user_id", "item_type");

-- CreateIndex
CREATE UNIQUE INDEX "uk_inv_user_item" ON "inventory"("user_id", "item_type", "item_code");

-- CreateIndex
CREATE INDEX "idx_fsched_aq" ON "feeding_schedules"("aquarium_id", "is_enabled");

-- CreateIndex
CREATE INDEX "idx_flog_aq_time" ON "feeding_logs"("aquarium_id", "fed_at" DESC);

-- CreateIndex
CREATE INDEX "idx_breed_owner_status" ON "breeding_records"("owner_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "gacha_banners_code_key" ON "gacha_banners"("code");

-- CreateIndex
CREATE INDEX "idx_banner_active" ON "gacha_banners"("is_active", "starts_at", "ends_at");

-- CreateIndex
CREATE UNIQUE INDEX "uk_pity_user_type" ON "gacha_pity_states"("user_id", "banner_type_key");

-- CreateIndex
CREATE INDEX "idx_ghist_user_time" ON "gacha_history"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_shards_user" ON "fish_shards"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "uk_shards_user_species" ON "fish_shards"("user_id", "species_id", "rarity");

-- CreateIndex
CREATE INDEX "idx_bmatch_mode_time" ON "battle_matches"("mode", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_bpart_user_time" ON "battle_participants"("user_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "uk_bpart_match_side" ON "battle_participants"("match_id", "side");

-- CreateIndex
CREATE INDEX "idx_blog_match_chunk" ON "battle_logs"("match_id", "chunk_index");

-- CreateIndex
CREATE INDEX "idx_mlist_active_search" ON "marketplace_listings"("status", "species_id", "rarity", "price_gold");

-- CreateIndex
CREATE INDEX "idx_mlist_expires" ON "marketplace_listings"("status", "expires_at");

-- CreateIndex
CREATE INDEX "idx_mbid_listing_amt" ON "marketplace_bids"("listing_id", "bid_amount" DESC);

-- CreateIndex
CREATE INDEX "idx_mbo_species_open" ON "marketplace_buy_orders"("species_id", "status", "offer_gold" DESC);

-- CreateIndex
CREATE INDEX "idx_dtrade_users" ON "direct_trade_sessions"("initiator_id", "partner_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "trade_transactions_listing_id_key" ON "trade_transactions"("listing_id");

-- CreateIndex
CREATE UNIQUE INDEX "trade_transactions_idempotency_key_key" ON "trade_transactions"("idempotency_key");

-- CreateIndex
CREATE INDEX "idx_ttrans_time" ON "trade_transactions"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_ttrans_buyer" ON "trade_transactions"("buyer_id");

-- CreateIndex
CREATE INDEX "idx_ttrans_seller" ON "trade_transactions"("seller_id");

-- CreateIndex
CREATE INDEX "idx_quests_type" ON "quests"("quest_type", "is_active");

-- CreateIndex
CREATE INDEX "idx_pquest_user_status" ON "player_quests"("user_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "uk_pquest_period" ON "player_quests"("user_id", "quest_id", "period_key");

-- CreateIndex
CREATE UNIQUE INDEX "guilds_name_key" ON "guilds"("name");

-- CreateIndex
CREATE UNIQUE INDEX "guilds_tag_key" ON "guilds"("tag");

-- CreateIndex
CREATE INDEX "idx_guilds_level" ON "guilds"("level" DESC);

-- CreateIndex
CREATE INDEX "idx_friends_a" ON "player_friends"("user_a_id", "status");

-- CreateIndex
CREATE INDEX "idx_friends_b" ON "player_friends"("user_b_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "uk_friends_pair" ON "player_friends"("user_a_id", "user_b_id");

-- CreateIndex
CREATE UNIQUE INDEX "game_events_code_key" ON "game_events"("code");

-- CreateIndex
CREATE INDEX "idx_events_window" ON "game_events"("is_active", "starts_at", "ends_at");

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "player_profiles" ADD CONSTRAINT "player_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "player_profiles" ADD CONSTRAINT "player_profiles_guild_id_fkey" FOREIGN KEY ("guild_id") REFERENCES "guilds"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "player_wallets" ADD CONSTRAINT "player_wallets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "currency_transactions" ADD CONSTRAINT "currency_transactions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fish_instances" ADD CONSTRAINT "fish_instances_species_id_fkey" FOREIGN KEY ("species_id") REFERENCES "fish_species"("species_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fish_instances" ADD CONSTRAINT "fish_instances_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fish_instances" ADD CONSTRAINT "fish_instances_breeder_id_fkey" FOREIGN KEY ("breeder_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fish_instances" ADD CONSTRAINT "fish_instances_father_id_fkey" FOREIGN KEY ("father_id") REFERENCES "fish_instances"("fish_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fish_instances" ADD CONSTRAINT "fish_instances_mother_id_fkey" FOREIGN KEY ("mother_id") REFERENCES "fish_instances"("fish_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fish_stats" ADD CONSTRAINT "fish_stats_fish_id_fkey" FOREIGN KEY ("fish_id") REFERENCES "fish_instances"("fish_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fish_genetics" ADD CONSTRAINT "fish_genetics_fish_id_fkey" FOREIGN KEY ("fish_id") REFERENCES "fish_instances"("fish_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fish_growth_logs" ADD CONSTRAINT "fish_growth_logs_fish_id_fkey" FOREIGN KEY ("fish_id") REFERENCES "fish_instances"("fish_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fish_audit_logs" ADD CONSTRAINT "fish_audit_logs_fish_id_fkey" FOREIGN KEY ("fish_id") REFERENCES "fish_instances"("fish_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fish_personalities" ADD CONSTRAINT "fish_personalities_fish_id_fkey" FOREIGN KEY ("fish_id") REFERENCES "fish_instances"("fish_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fish_personalities" ADD CONSTRAINT "fish_personalities_primary_personality_id_fkey" FOREIGN KEY ("primary_personality_id") REFERENCES "personalities"("personality_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fish_personalities" ADD CONSTRAINT "fish_personalities_secondary_personality_id_fkey" FOREIGN KEY ("secondary_personality_id") REFERENCES "personalities"("personality_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fish_personalities" ADD CONSTRAINT "fish_personalities_hidden_trait_id_fkey" FOREIGN KEY ("hidden_trait_id") REFERENCES "personality_traits"("trait_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "personality_history" ADD CONSTRAINT "personality_history_fish_id_fkey" FOREIGN KEY ("fish_id") REFERENCES "fish_instances"("fish_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "personality_genetics" ADD CONSTRAINT "personality_genetics_fish_id_fkey" FOREIGN KEY ("fish_id") REFERENCES "fish_instances"("fish_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fish_relationships" ADD CONSTRAINT "fish_relationships_aquarium_id_fkey" FOREIGN KEY ("aquarium_id") REFERENCES "aquariums"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fish_relationships" ADD CONSTRAINT "fish_relationships_fish_a_id_fkey" FOREIGN KEY ("fish_a_id") REFERENCES "fish_instances"("fish_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fish_relationships" ADD CONSTRAINT "fish_relationships_fish_b_id_fkey" FOREIGN KEY ("fish_b_id") REFERENCES "fish_instances"("fish_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aquariums" ADD CONSTRAINT "aquariums_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aquarium_environment" ADD CONSTRAINT "aquarium_environment_aquarium_id_fkey" FOREIGN KEY ("aquarium_id") REFERENCES "aquariums"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aquarium_fish" ADD CONSTRAINT "aquarium_fish_aquarium_id_fkey" FOREIGN KEY ("aquarium_id") REFERENCES "aquariums"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aquarium_fish" ADD CONSTRAINT "aquarium_fish_fish_id_fkey" FOREIGN KEY ("fish_id") REFERENCES "fish_instances"("fish_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feeding_schedules" ADD CONSTRAINT "feeding_schedules_aquarium_id_fkey" FOREIGN KEY ("aquarium_id") REFERENCES "aquariums"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feeding_schedules" ADD CONSTRAINT "feeding_schedules_food_id_fkey" FOREIGN KEY ("food_id") REFERENCES "food_items"("food_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feeding_logs" ADD CONSTRAINT "feeding_logs_aquarium_id_fkey" FOREIGN KEY ("aquarium_id") REFERENCES "aquariums"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feeding_logs" ADD CONSTRAINT "feeding_logs_food_id_fkey" FOREIGN KEY ("food_id") REFERENCES "food_items"("food_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feeding_logs" ADD CONSTRAINT "feeding_logs_fed_by_user_id_fkey" FOREIGN KEY ("fed_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "breeding_records" ADD CONSTRAINT "breeding_records_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "breeding_records" ADD CONSTRAINT "breeding_records_father_id_fkey" FOREIGN KEY ("father_id") REFERENCES "fish_instances"("fish_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "breeding_records" ADD CONSTRAINT "breeding_records_mother_id_fkey" FOREIGN KEY ("mother_id") REFERENCES "fish_instances"("fish_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gacha_banners" ADD CONSTRAINT "gacha_banners_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "game_events"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gacha_pity_states" ADD CONSTRAINT "gacha_pity_states_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gacha_history" ADD CONSTRAINT "gacha_history_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gacha_history" ADD CONSTRAINT "gacha_history_banner_id_fkey" FOREIGN KEY ("banner_id") REFERENCES "gacha_banners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gacha_history" ADD CONSTRAINT "gacha_history_granted_fish_id_fkey" FOREIGN KEY ("granted_fish_id") REFERENCES "fish_instances"("fish_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fish_shards" ADD CONSTRAINT "fish_shards_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fish_shards" ADD CONSTRAINT "fish_shards_species_id_fkey" FOREIGN KEY ("species_id") REFERENCES "fish_species"("species_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "battle_matches" ADD CONSTRAINT "battle_matches_winner_user_id_fkey" FOREIGN KEY ("winner_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "battle_participants" ADD CONSTRAINT "battle_participants_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "battle_matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "battle_participants" ADD CONSTRAINT "battle_participants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "battle_logs" ADD CONSTRAINT "battle_logs_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "battle_matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketplace_listings" ADD CONSTRAINT "marketplace_listings_seller_id_fkey" FOREIGN KEY ("seller_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketplace_listings" ADD CONSTRAINT "marketplace_listings_fish_id_fkey" FOREIGN KEY ("fish_id") REFERENCES "fish_instances"("fish_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketplace_listings" ADD CONSTRAINT "marketplace_listings_highest_bidder_id_fkey" FOREIGN KEY ("highest_bidder_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketplace_bids" ADD CONSTRAINT "marketplace_bids_listing_id_fkey" FOREIGN KEY ("listing_id") REFERENCES "marketplace_listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketplace_bids" ADD CONSTRAINT "marketplace_bids_bidder_id_fkey" FOREIGN KEY ("bidder_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketplace_buy_orders" ADD CONSTRAINT "marketplace_buy_orders_buyer_id_fkey" FOREIGN KEY ("buyer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketplace_buy_orders" ADD CONSTRAINT "marketplace_buy_orders_species_id_fkey" FOREIGN KEY ("species_id") REFERENCES "fish_species"("species_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "direct_trade_sessions" ADD CONSTRAINT "direct_trade_sessions_initiator_id_fkey" FOREIGN KEY ("initiator_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "direct_trade_sessions" ADD CONSTRAINT "direct_trade_sessions_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_transactions" ADD CONSTRAINT "trade_transactions_listing_id_fkey" FOREIGN KEY ("listing_id") REFERENCES "marketplace_listings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_transactions" ADD CONSTRAINT "trade_transactions_buyer_id_fkey" FOREIGN KEY ("buyer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_transactions" ADD CONSTRAINT "trade_transactions_seller_id_fkey" FOREIGN KEY ("seller_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_transactions" ADD CONSTRAINT "trade_transactions_fish_id_fkey" FOREIGN KEY ("fish_id") REFERENCES "fish_instances"("fish_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "player_quests" ADD CONSTRAINT "player_quests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "player_quests" ADD CONSTRAINT "player_quests_quest_id_fkey" FOREIGN KEY ("quest_id") REFERENCES "quests"("quest_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guilds" ADD CONSTRAINT "guilds_leader_id_fkey" FOREIGN KEY ("leader_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "player_friends" ADD CONSTRAINT "player_friends_user_a_id_fkey" FOREIGN KEY ("user_a_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "player_friends" ADD CONSTRAINT "player_friends_user_b_id_fkey" FOREIGN KEY ("user_b_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
