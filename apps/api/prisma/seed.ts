import 'dotenv/config';
import crypto from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import {
  FOODS_LIST,
  HIDDEN_TRAITS_LIST,
  PERSONALITIES_LIST,
  SPECIES_LIST,
} from '@thuytoc/game-data';

const prisma = new PrismaClient();

function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

async function main() {
  console.log('🌱 Seeding THỦY TỘC PostgreSQL database (Phase 4 Commercial Expansion)...');

  // 1. Seed & Activate ALL 15 Vietnamese fish species (45 visual variants)
  for (const sp of SPECIES_LIST) {
    await prisma.fishSpecies.upsert({
      where: { speciesId: sp.speciesId },
      update: {
        vnName: sp.vnName,
        scientificName: sp.scientificName,
        bioDescription: sp.bioInspiration,
        combatRole: sp.combatRole,
        isActive: true,
        careConfig: sp.careConfig as object,
        baseStats: sp.baseStats as object,
        skillConfig: { active: sp.activeSkill, passive: sp.passiveSkill } as object,
        genePoolConfig: { variants: sp.variants, preferredFoodCategories: sp.preferredFoodCategories } as object,
        visualRigConfig: { rigType: sp.visualRigType } as object,
      },
      create: {
        speciesId: sp.speciesId,
        vnName: sp.vnName,
        scientificName: sp.scientificName,
        bioDescription: sp.bioInspiration,
        combatRole: sp.combatRole,
        isActive: true,
        careConfig: sp.careConfig as object,
        baseStats: sp.baseStats as object,
        skillConfig: { active: sp.activeSkill, passive: sp.passiveSkill } as object,
        genePoolConfig: { variants: sp.variants, preferredFoodCategories: sp.preferredFoodCategories } as object,
        visualRigConfig: { rigType: sp.visualRigType } as object,
      },
    });
  }
  console.log(`  ✓ Seeded & activated all ${SPECIES_LIST.length} Vietnamese fish species (${SPECIES_LIST.length * 3} variants).`);

  // 2. Seed 12 personalities
  for (const p of PERSONALITIES_LIST) {
    await prisma.personality.upsert({
      where: { personalityId: p.personalityId },
      update: {
        vnName: p.vnName,
        enName: p.enName,
        shortDesc: p.shortDesc,
        baseVitality: p.baseVitality,
        baseSocial: p.baseSocial,
        maxDrift: p.maxDrift,
        modifiersJson: p.behavior as object,
      },
      create: {
        personalityId: p.personalityId,
        vnName: p.vnName,
        enName: p.enName,
        shortDesc: p.shortDesc,
        baseVitality: p.baseVitality,
        baseSocial: p.baseSocial,
        maxDrift: p.maxDrift,
        modifiersJson: p.behavior as object,
      },
    });
  }
  console.log(`  ✓ Seeded ${PERSONALITIES_LIST.length} personalities.`);

  // 3. Seed 8 hidden personality traits
  for (const t of HIDDEN_TRAITS_LIST) {
    await prisma.personalityTrait.upsert({
      where: { traitId: t.traitId },
      update: {
        vnName: t.vnName,
        description: t.description,
        unlockConditionJson: { hint: t.unlockHint, requiredInteractions: t.requiredInteractions },
        effectsJson: { summary: t.description },
      },
      create: {
        traitId: t.traitId,
        vnName: t.vnName,
        category: 'HIDDEN',
        description: t.description,
        unlockConditionJson: { hint: t.unlockHint, requiredInteractions: t.requiredInteractions },
        effectsJson: { summary: t.description },
      },
    });
  }
  console.log(`  ✓ Seeded ${HIDDEN_TRAITS_LIST.length} hidden personality traits.`);

  // 4. Seed 5 food categories
  for (const fd of FOODS_LIST) {
    await prisma.foodItem.upsert({
      where: { foodId: fd.foodId },
      update: {
        vnName: fd.vnName,
        category: fd.category,
        priceGold: fd.priceGold,
        nutritionJson: fd as object,
      },
      create: {
        foodId: fd.foodId,
        vnName: fd.vnName,
        category: fd.category,
        priceGold: fd.priceGold,
        nutritionJson: fd as object,
      },
    });
  }
  console.log(`  ✓ Seeded ${FOODS_LIST.length} Vietnamese food categories.`);

  // 5. Seed 7 Daily & Milestone Quests (F2P progression faucets)
  const quests = [
    {
      questId: 'daily_feed_1',
      questType: 'DAILY',
      title: 'Bữa ăn đầu ngày',
      description: 'Cho đàn cá trong hồ ăn ít nhất 1 lần hôm nay.',
      targetJson: { action: 'FEED', count: 1 },
      rewardJson: { gold: 150, ecologyPoints: 12 },
    },
    {
      questId: 'daily_clean_1',
      questType: 'DAILY',
      title: 'Gìn giữ nguồn nước trong',
      description: 'Vệ sinh đáy & thay nước hồ 1 lần hôm nay.',
      targetJson: { action: 'CLEAN', count: 1 },
      rewardJson: { gold: 180, jade: 30, ecologyPoints: 15 },
    },
    {
      questId: 'mile_gacha_1',
      questType: 'MILESTONE',
      title: 'Triệu hồi Nghệ nhân',
      description: 'Thực hiện ít nhất 1 lượt quay Gacha cá Việt.',
      targetJson: { action: 'GACHA', count: 1 },
      rewardJson: { gold: 250, gachaTickets: 2 },
    },
    {
      questId: 'mile_breed_1',
      questType: 'MILESTONE',
      title: 'Khởi tạo Huyết thống F1',
      description: 'Lai tạo thành công 1 cá thể thế hệ mới từ cặp cá cùng loài.',
      targetJson: { action: 'BREED', count: 1 },
      rewardJson: { gold: 350, jade: 120, gachaTickets: 1 },
    },
    {
      questId: 'mile_battle_1',
      questType: 'MILESTONE',
      title: 'Xuất quân Đấu trường Thủy Tộc',
      description: 'Hoàn thành 1 trận Auto Battle ở bất kỳ chế độ nào.',
      targetJson: { action: 'BATTLE', count: 1 },
      rewardJson: { gold: 300, jade: 80, prestigePoints: 30 },
    },
    {
      questId: 'mile_collect_5',
      questType: 'MILESTONE',
      title: 'Nhà Sưu Tầm Cá Việt',
      description: 'Sở hữu ít nhất 5 loài cá thuần Việt khác nhau trong bộ sưu tập.',
      targetJson: { action: 'COLLECT_SPECIES', count: 5 },
      rewardJson: { gold: 500, jade: 200, gachaTickets: 3 },
    },
    {
      questId: 'mile_trade_1',
      questType: 'MILESTONE',
      title: 'Thương nhân Chợ Thủy Tộc',
      description: 'Hoàn tất 1 giao dịch mua hoặc bán cá an toàn trên Chợ.',
      targetJson: { action: 'TRADE', count: 1 },
      rewardJson: { gold: 400, prestigePoints: 40 },
    },
  ];
  for (const q of quests) {
    await prisma.quest.upsert({
      where: { questId: q.questId },
      update: {
        questType: q.questType,
        title: q.title,
        description: q.description,
        targetJson: q.targetJson as object,
        rewardJson: q.rewardJson as object,
        isActive: true,
      },
      create: {
        questId: q.questId,
        questType: q.questType,
        title: q.title,
        description: q.description,
        targetJson: q.targetJson as object,
        rewardJson: q.rewardJson as object,
        isActive: true,
      },
    });
  }
  console.log(`  ✓ Seeded ${quests.length} Daily & Milestone quests.`);

  // 6. Seed 2 Active Gacha Banners
  await prisma.gachaBanner.upsert({
    where: { code: 'STD_VN_STOCK_V1' },
    update: {
      title: 'Bể Ngọc Đồng Bằng (Thường Trực)',
      bannerType: 'STANDARD_FISH',
      isActive: true,
      ratesJson: { N: 0.52, R: 0.30, SR: 0.135, SSR: 0.038, UR: 0.007 },
      pityConfigJson: { srPity: 10, softPityStart: 60, hardPitySsr: 80, hardPityUr: 160 },
      featuredPoolJson: {
        speciesIds: ['vn_lia_thia', 'vn_thien_duong', 'vn_ca_vang', 'vn_bay_mau', 'vn_ca_dieu_hong', 'vn_tai_tuong'],
        subtitle: 'Triệu hồi đủ 15 loài cá thuần Việt (45 biến thể) bằng Vé Gacha, Ngọc hoặc Vàng — bảo hiểm SR+ mỗi 10 lượt!',
        artAssetUrl: '/assets/banners/banner-standard.jpg',
        costTicketPerPull: 1,
        costJadePerPull: 120,
        costGoldPerPull: 300,
      },
    },
    create: {
      code: 'STD_VN_STOCK_V1',
      title: 'Bể Ngọc Đồng Bằng (Thường Trực)',
      bannerType: 'STANDARD_FISH',
      isActive: true,
      startsAt: new Date('2026-12-01T00:00:00Z'),
      endsAt: new Date('2028-12-31T23:59:59Z'),
      ratesJson: { N: 0.52, R: 0.30, SR: 0.135, SSR: 0.038, UR: 0.007 },
      pityConfigJson: { srPity: 10, softPityStart: 60, hardPitySsr: 80, hardPityUr: 160 },
      featuredPoolJson: {
        speciesIds: ['vn_lia_thia', 'vn_thien_duong', 'vn_ca_vang', 'vn_bay_mau', 'vn_ca_dieu_hong', 'vn_tai_tuong'],
        subtitle: 'Triệu hồi đủ 15 loài cá thuần Việt (45 biến thể) bằng Vé Gacha, Ngọc hoặc Vàng — bảo hiểm SR+ mỗi 10 lượt!',
        artAssetUrl: '/assets/banners/banner-standard.jpg',
        costTicketPerPull: 1,
        costJadePerPull: 120,
        costGoldPerPull: 300,
      },
    },
  });

  await prisma.gachaBanner.upsert({
    where: { code: 'FEAT_SONG_NUOC_V1' },
    update: {
      title: 'Huyền Thoại Sông Nước — Kim Long Xuất Thủy',
      bannerType: 'FEATURED_FISH',
      isActive: true,
      ratesJson: { N: 0.50, R: 0.30, SR: 0.145, SSR: 0.045, UR: 0.010 },
      pityConfigJson: { srPity: 10, softPityStart: 60, hardPitySsr: 80, hardPityUr: 160 },
      featuredPoolJson: {
        speciesIds: ['vn_ca_rong', 'vn_chach_lau', 'vn_ca_that_lat', 'vn_ca_chep', 'vn_ca_loc'],
        subtitle: 'Tăng tỷ lệ Cá Rồng Kim Long Việt (UR), Cá Chạch Lấu & Cá Thát Lát Cườm — tặng Mảnh Cá mỗi lượt!',
        artAssetUrl: '/assets/banners/banner-featured.jpg',
        costTicketPerPull: 1,
        costJadePerPull: 160,
        costGoldPerPull: null,
      },
    },
    create: {
      code: 'FEAT_SONG_NUOC_V1',
      title: 'Huyền Thoại Sông Nước — Kim Long Xuất Thủy',
      bannerType: 'FEATURED_FISH',
      isActive: true,
      startsAt: new Date('2026-12-01T00:00:00Z'),
      endsAt: new Date('2028-12-31T23:59:59Z'),
      ratesJson: { N: 0.50, R: 0.30, SR: 0.145, SSR: 0.045, UR: 0.010 },
      pityConfigJson: { srPity: 10, softPityStart: 60, hardPitySsr: 80, hardPityUr: 160 },
      featuredPoolJson: {
        speciesIds: ['vn_ca_rong', 'vn_chach_lau', 'vn_ca_that_lat', 'vn_ca_chep', 'vn_ca_loc'],
        subtitle: 'Tăng tỷ lệ Cá Rồng Kim Long Việt (UR), Cá Chạch Lấu & Cá Thát Lát Cườm — tặng Mảnh Cá mỗi lượt!',
        artAssetUrl: '/assets/banners/banner-featured.jpg',
        costTicketPerPull: 1,
        costJadePerPull: 160,
        costGoldPerPull: null,
      },
    },
  });
  console.log('  ✓ Seeded 2 active Gacha Banners (with 15 Vietnamese species).');

  // 6b. Seed 2 Active Vietnamese Seasonal Events (PHẦN 12 EventModule)
  const seasonalEvents = [
    {
      code: 'EVT_MUA_NUOC_NOI_2026',
      title: 'Lễ Hội Mùa Nước Nổi Cửu Long',
      configJson: {
        subtitle: 'Chào đón 5 loài thủy tộc quý vùng sông nước miền Tây: Cá Rồng Kim Long, Cá Chạch Lấu, Cá Thát Lát Cườm, Cá Tai Tượng & Cá Điêu Hồng!',
        themeColor: '#2b9b8a',
        bonusSummary: 'Quà điểm danh Lễ Hội: +600 Vàng • +150 Ngọc • +2 Vé Gacha • +40 Sinh Thái',
        rewards: { gold: 600, jade: 150, gachaTickets: 2, ecologyPoints: 40 },
      },
    },
    {
      code: 'EVT_TRIEN_LAM_BAT_TRANG_2026',
      title: 'Hội Thi Gốm & Cá Cảnh Bát Tràng',
      configJson: {
        subtitle: 'Đưa những cá thể Kiêu sa, Thân thiện và biến thể hiếm nhất lên sàn Triển lãm để nhận Danh vọng & quà Nghệ nhân!',
        themeColor: '#d5a13e',
        bonusSummary: 'Quà khai hội Triển lãm: +450 Vàng • +100 Ngọc • +1 Vé Gacha • +30 Sinh Thái',
        rewards: { gold: 450, jade: 100, gachaTickets: 1, ecologyPoints: 30 },
      },
    },
  ];
  for (const ev of seasonalEvents) {
    await prisma.gameEvent.upsert({
      where: { code: ev.code },
      update: {
        title: ev.title,
        configJson: ev.configJson as object,
        isActive: true,
      },
      create: {
        code: ev.code,
        title: ev.title,
        configJson: ev.configJson as object,
        isActive: true,
        startsAt: new Date('2026-12-01T00:00:00Z'),
        endsAt: new Date('2028-12-31T23:59:59Z'),
      },
    });
  }
  console.log(`  ✓ Seeded ${seasonalEvents.length} active Vietnamese Seasonal Events.`);

  // 7. Seed dedicated Admin account for Economy & Meta Dashboard verification (RBAC ADMIN)
  const adminExisting = await prisma.user.findUnique({ where: { username: 'admin_thuytoc' } });
  if (!adminExisting) {
    const adminUser = await prisma.user.create({
      data: {
        email: 'admin@thuytoc.vn',
        username: 'admin_thuytoc',
        passwordHash: hashPasswordScrypt('AdminThuyToc123!'),
        role: 'ADMIN',
      },
    });
    await prisma.playerProfile.create({
      data: {
        userId: adminUser.id,
        displayName: 'Quản Trị Thủy Tộc',
        title: 'Giám Sát Kinh Tế',
        pvpElo: 1200,
        prestigeScore: 500,
      },
    });
    await prisma.playerWallet.create({
      data: {
        userId: adminUser.id,
        gold: BigInt(5000),
        jade: BigInt(1000),
        gachaTickets: 10,
        prestigePoints: 500,
        ecologyPoints: 200,
      },
    });
    const adminAq = await prisma.aquarium.create({
      data: {
        ownerId: adminUser.id,
        name: 'Hồ Bảo Tồn Hoàng Gia',
        capacityLiters: 40,
        themeCode: 'GOM_CHU_DAU',
        isPublic: true,
      },
    });
    await prisma.aquariumEnvironment.create({
      data: {
        aquariumId: adminAq.id,
        temperatureC: 26.0,
        waterQuality: 96,
        cleanliness: 96,
        ecologyScore: 95,
      },
    });
    console.log('  ✓ Seeded RBAC ADMIN account (admin_thuytoc / AdminThuyToc123!).');
  }

  console.log('✅ Milestone 3 seed completed successfully!');
}

main()
  .catch((err) => {
    console.error('❌ Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
