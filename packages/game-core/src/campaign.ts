import {
  BattleMode,
  CampaignChapterSummaryDto,
  CampaignStageSummaryDto,
  PersonalityId,
  Rarity,
  TeamSynergyDto,
} from '@thuytoc/shared-types';
import { getSpeciesById } from '@thuytoc/game-data';

export interface CampaignEnemyBlueprint {
  speciesId: string;
  nickname: string;
  variantCode: string;
  rarity: Rarity;
  personalityId: PersonalityId;
  statMult: number;
  isBossLeader?: boolean;
  bossTier?: 'MINI_BOSS' | 'CHAPTER_BOSS' | null;
  visualScale?: number;
  isHuyenQuang?: boolean;
}

export interface CampaignStageConfig {
  code: string;
  chapter: number; // 1..5
  stageNumber: number; // 1..10
  mode: BattleMode.PVE;
  vnTitle: string;
  subtitle: string;
  bossTier: 'MINI_BOSS' | 'CHAPTER_BOSS' | null;
  bossLeaderName: string | null;
  bossLeaderSpeciesId: string | null;
  recommendedPower: number;
  rewardGold: number;
  rewardJade: number;
  rewardPrestige: number;
  rewardTickets: number;
  firstClearBonus: { gold: number; jade: number; gachaTickets: number };
  enemies: CampaignEnemyBlueprint[];
}

interface ChapterBlueprint {
  chapter: number;
  vnTitle: string;
  regionTag: string;
  subtitle: string;
  accentHex: string;
  baseStatMult: number;
  stepStatMult: number;
  mobPool: Array<{
    speciesId: string;
    namePrefix: string;
    variantCode: string;
    personalityId: PersonalityId;
  }>;
  miniBoss: {
    speciesId: string;
    nickname: string;
    variantCode: string;
    personalityId: PersonalityId;
    rarity: Rarity;
    subtitle: string;
  };
  chapterBoss: {
    speciesId: string;
    nickname: string;
    variantCode: string;
    personalityId: PersonalityId;
    rarity: Rarity;
    subtitle: string;
    isHuyenQuang?: boolean;
  };
}

const CHAPTER_BLUEPRINTS: ChapterBlueprint[] = [
  {
    chapter: 1,
    vnTitle: 'Chương 1: Ao Làng Khởi Thủy',
    regionTag: 'Đồng Bằng Bắc Bộ',
    subtitle: 'Vùng ao đình yên ả — rèn bản lĩnh đội hình 3 cá đối đầu bầy cá đồng bản địa.',
    accentHex: '#48b58a',
    baseStatMult: 0.68,
    stepStatMult: 0.045,
    mobPool: [
      { speciesId: 'vn_bay_mau', namePrefix: 'Bảy Màu Đầu Đàn', variantCode: 'bay_mau_full_red', personalityId: PersonalityId.ENERGETIC },
      { speciesId: 'vn_ro_dong', namePrefix: 'Rô Đồng Rêu Cổ', variantCode: 'ro_dong_reu', personalityId: PersonalityId.RESILIENT },
      { speciesId: 'vn_ca_vang', namePrefix: 'Cá Vàng Ao Đình', variantCode: 'ca_vang_hoang_kim', personalityId: PersonalityId.FRIENDLY },
      { speciesId: 'vn_ca_tre', namePrefix: 'Trê Vàng Bùn Sâu', variantCode: 'ca_tre_vang_dong', personalityId: PersonalityId.CALM },
      { speciesId: 'vn_ca_bong', namePrefix: 'Bống Đá Bờ Ao', variantCode: 'ca_bong_cam_thach', personalityId: PersonalityId.ALERT },
    ],
    miniBoss: {
      speciesId: 'vn_ca_loc',
      nickname: '👑 Lóc Đồng Bá Chủ Ao Làng',
      variantCode: 'ca_loc_dong_nau',
      personalityId: PersonalityId.AGGRESSIVE,
      rarity: Rarity.SR,
      subtitle: 'Thủ lĩnh săn mồi tầng đáy kích cỡ khổng lồ — cẩn thận cú Đớp Chớp Nhoáng!',
    },
    chapterBoss: {
      speciesId: 'vn_ca_chep',
      nickname: '👑 Chép Hoàng Kim Vượt Vũ Môn',
      variantCode: 'ca_chep_bach_kim',
      personalityId: PersonalityId.PROUD,
      rarity: Rarity.SSR,
      subtitle: 'Đại Thủ Lĩnh Chương 1 khổng lồ gấp rưỡi cá thường — vượt ải nhận thưởng lớn Ngọc & Vé Gacha!',
    },
  },
  {
    chapter: 2,
    vnTitle: 'Chương 2: Đầm Sen Miệt Vườn',
    regionTag: 'Nam Bộ Trù Phú',
    subtitle: 'Rừng sen tỏa ngát hương — chạm trán đội hình khống chế & hộ thuẫn dày đặc.',
    accentHex: '#e3836b',
    baseStatMult: 0.96,
    stepStatMult: 0.05,
    mobPool: [
      { speciesId: 'vn_ca_sac', namePrefix: 'Sặc Bướm Lam Ngọc', variantCode: 'ca_sac_lam_ngoc', personalityId: PersonalityId.CALM },
      { speciesId: 'vn_ca_dieu_hong', namePrefix: 'Điêu Hồng Sen Đào', variantCode: 'dieu_hong_sen_dao', personalityId: PersonalityId.FRIENDLY },
      { speciesId: 'vn_ca_vang', namePrefix: 'Lưu Kim Đầm Sen', variantCode: 'ca_vang_luu_kim', personalityId: PersonalityId.PROUD },
      { speciesId: 'vn_ca_bong', namePrefix: 'Bống Tượng Cẩm Thạch', variantCode: 'ca_bong_cam_thach', personalityId: PersonalityId.ALERT },
      { speciesId: 'vn_lia_thia', namePrefix: 'Lia Thia Koi Việt', variantCode: 'lia_thia_koi_viet', personalityId: PersonalityId.ENERGETIC },
    ],
    miniBoss: {
      speciesId: 'vn_ca_sac',
      nickname: '👑 Sặc Hoàng Hậu Đầm Sen',
      variantCode: 'ca_sac_hoang_yen',
      personalityId: PersonalityId.INTELLIGENT,
      rarity: Rarity.SR,
      subtitle: 'Tiểu Thủ Lĩnh khống chế diện rộng với thân hình vượt trội và lá chắn dày!',
    },
    chapterBoss: {
      speciesId: 'vn_tai_tuong',
      nickname: '👑 Tai Tượng Hoàng Hậu Kim',
      variantCode: 'tai_tuong_hoang_hau',
      personalityId: PersonalityId.RESILIENT,
      rarity: Rarity.SSR,
      subtitle: 'Đại Thủ Lĩnh Chương 2 đồ sộ trấn giữ đầm sen — phòng ngự kiên cố cùng hai cận vệ hồi máu!',
    },
  },
  {
    chapter: 3,
    vnTitle: 'Chương 3: Phá Tam Giang & Sông Hương',
    regionTag: 'Miền Trung Di Sản',
    subtitle: 'Làn nước trong xanh xứ Huế — thử thách tốc độ chí mạng và kỹ năng bùng nổ liên hoàn.',
    accentHex: '#4f9be8',
    baseStatMult: 1.24,
    stepStatMult: 0.055,
    mobPool: [
      { speciesId: 'vn_thien_duong', namePrefix: 'Cờ Đỏ Lam Sông Hương', variantCode: 'thien_duong_co_do', personalityId: PersonalityId.PROUD },
      { speciesId: 'vn_lia_thia', namePrefix: 'Lia Thia Ngọc Lam', variantCode: 'lia_thia_ngoc_lam', personalityId: PersonalityId.INTELLIGENT },
      { speciesId: 'vn_ca_dieu_hong', namePrefix: 'Điêu Hồng Hoàng Huy', variantCode: 'dieu_hong_hoang_huy', personalityId: PersonalityId.CALM },
      { speciesId: 'vn_ca_that_lat', namePrefix: 'Thát Lát Ngân Cườm', variantCode: 'that_lat_ngan_cuom', personalityId: PersonalityId.ALERT },
      { speciesId: 'vn_bay_mau', namePrefix: 'Bảy Màu Ánh Lam', variantCode: 'bay_mau_full_red', personalityId: PersonalityId.ENERGETIC },
    ],
    miniBoss: {
      speciesId: 'vn_thien_duong',
      nickname: '👑 Thiên Đường Liệt Phong Đại Soái',
      variantCode: 'thien_duong_bach',
      personalityId: PersonalityId.PROUD,
      rarity: Rarity.SSR,
      subtitle: 'Tiểu Thủ Lĩnh siêu tốc với vây cờ rực sáng — tung liên hoàn chiêu chí mạng!',
    },
    chapterBoss: {
      speciesId: 'vn_lia_thia',
      nickname: '👑 Huyết Long Đế Vương Sông Hương',
      variantCode: 'lia_thia_huyet_long',
      personalityId: PersonalityId.AGGRESSIVE,
      rarity: Rarity.UR,
      subtitle: 'Đại Thủ Lĩnh Chương 3 khổng lồ — càng tụt máu càng bạo kích chết chóc!',
    },
  },
  {
    chapter: 4,
    vnTitle: 'Chương 4: Rừng Tràm U Minh',
    regionTag: 'Tây Nam Bộ Huyền Bí',
    subtitle: 'Vùng nước đen thâm sâu — sào huyệt những kẻ săn mồi khát máu & hồi phục lì đòn.',
    accentHex: '#b372eb',
    baseStatMult: 1.54,
    stepStatMult: 0.06,
    mobPool: [
      { speciesId: 'vn_chach_lau', namePrefix: 'Chạch Lấu Da Báo', variantCode: 'chach_lau_da_bao', personalityId: PersonalityId.TERRITORIAL },
      { speciesId: 'vn_ca_loc', namePrefix: 'Lóc Bông Ánh Lam', variantCode: 'ca_loc_bong_lam', personalityId: PersonalityId.AGGRESSIVE },
      { speciesId: 'vn_ca_tre', namePrefix: 'Trê Đen Tuyền U Minh', variantCode: 'ca_tre_den_tuyen', personalityId: PersonalityId.RESILIENT },
      { speciesId: 'vn_ro_dong', namePrefix: 'Rô Đồng Vàng Nghệ', variantCode: 'ro_dong_nghe', personalityId: PersonalityId.GLUTTONOUS },
      { speciesId: 'vn_ca_that_lat', namePrefix: 'Thát Lát Hoàng Kim', variantCode: 'that_lat_hoang_kim', personalityId: PersonalityId.ALERT },
    ],
    miniBoss: {
      speciesId: 'vn_chach_lau',
      nickname: '👑 Chạch Lấu Hỏa Diễm Cổ Thú',
      variantCode: 'chach_lau_hoa_diem',
      personalityId: PersonalityId.TERRITORIAL,
      rarity: Rarity.SSR,
      subtitle: 'Tiểu Thủ Lĩnh trườn nhanh xé giáp gây xuất huyết kéo dài cả đội hình!',
    },
    chapterBoss: {
      speciesId: 'vn_ca_loc',
      nickname: '👑 Thủy Quái Lóc Hoàng Kim U Minh',
      variantCode: 'ca_loc_hoang_kim',
      personalityId: PersonalityId.AGGRESSIVE,
      rarity: Rarity.UR,
      subtitle: 'Đại Thủ Lĩnh Chương 4 khổng lồ với sức đớp kinh hoàng — đòi hỏi Thủy Bảo cường hóa & Kích Hệ!',
    },
  },
  {
    chapter: 5,
    vnTitle: 'Chương 5: Long Mạch Cửu Long Cổ',
    regionTag: 'Huyền Thoại Ngũ Long',
    subtitle: 'Đỉnh cao Thủy Tộc Việt Nam — vượt 10 cửa ải tinh hoa để đối diện Kim Long Quá Bối Đại Đế!',
    accentHex: '#f0b840',
    baseStatMult: 1.88,
    stepStatMult: 0.065,
    mobPool: [
      { speciesId: 'vn_ca_rong', namePrefix: 'Thanh Long Bích Ngọc', variantCode: 'ca_rong_thanh_long', personalityId: PersonalityId.CALM },
      { speciesId: 'vn_ca_that_lat', namePrefix: 'Thát Lát Bạch Ngân', variantCode: 'that_lat_bach_ngan', personalityId: PersonalityId.INTELLIGENT },
      { speciesId: 'vn_tai_tuong', namePrefix: 'Tai Tượng Bạch Ngọc', variantCode: 'tai_tuong_bach_ngoc', personalityId: PersonalityId.RESILIENT },
      { speciesId: 'vn_ca_chep', namePrefix: 'Chép Tam Sắc Hóa Long', variantCode: 'ca_chep_tam_sac', personalityId: PersonalityId.PROUD },
      { speciesId: 'vn_ca_tre', namePrefix: 'Trê Bạch Ngọc Hộ Pháp', variantCode: 'ca_tre_bach_ngoc', personalityId: PersonalityId.GLUTTONOUS },
    ],
    miniBoss: {
      speciesId: 'vn_ca_that_lat',
      nickname: '👑 Thát Lát Bạch Ngân Kiếm Đế',
      variantCode: 'that_lat_bach_ngan',
      personalityId: PersonalityId.ALERT,
      rarity: Rarity.UR,
      subtitle: 'Tiểu Thủ Lĩnh Chương 5 khổng lồ — mỗi đòn chí mạng hồi Nộ phóng kiếm khí liên thanh!',
    },
    chapterBoss: {
      speciesId: 'vn_ca_rong',
      nickname: '👑 Kim Long Quá Bối Đại Đế',
      variantCode: 'ca_rong_kim_long',
      personalityId: PersonalityId.PROUD,
      rarity: Rarity.UR,
      subtitle: 'ĐẠI THỦ LĨNH TỐI THƯỢNG ✦ HUYỀN QUANG kích cỡ 1.68× — thử thách tối thượng của toàn bộ Thủy Tộc!',
      isHuyenQuang: true,
    },
  },
];

function rarityForNormalStage(chapter: number, stageNumber: number): Rarity {
  const score = (chapter - 1) * 10 + stageNumber;
  if (score >= 42) return Rarity.UR;
  if (score >= 30) return Rarity.SSR;
  if (score >= 16) return Rarity.SR;
  if (score >= 6) return Rarity.R;
  return Rarity.N;
}

function buildAllCampaignStages(): CampaignStageConfig[] {
  const stages: CampaignStageConfig[] = [];

  for (const ch of CHAPTER_BLUEPRINTS) {
    for (let s = 1; s <= 10; s++) {
      const code = `C${ch.chapter}-${s}`;
      const isMiniBoss = s === 5;
      const isChapterBoss = s === 10;
      const bossTier: 'MINI_BOSS' | 'CHAPTER_BOSS' | null = isChapterBoss
        ? 'CHAPTER_BOSS'
        : isMiniBoss
          ? 'MINI_BOSS'
          : null;

      const stageMult = Number((ch.baseStatMult + (s - 1) * ch.stepStatMult).toFixed(3));
      const mobRarity = rarityForNormalStage(ch.chapter, s);

      const pickMob = (offset: number): CampaignEnemyBlueprint => {
        const m = ch.mobPool[(s + offset) % ch.mobPool.length];
        return {
          speciesId: m.speciesId,
          nickname: m.namePrefix,
          variantCode: m.variantCode,
          rarity: mobRarity,
          personalityId: m.personalityId,
          statMult: stageMult,
        };
      };

      let enemies: CampaignEnemyBlueprint[];
      let vnTitle: string;
      let subtitle: string;
      let bossLeaderName: string | null = null;
      let bossLeaderSpeciesId: string | null = null;

      if (isMiniBoss) {
        const mb = ch.miniBoss;
        bossLeaderName = mb.nickname;
        bossLeaderSpeciesId = mb.speciesId;
        vnTitle = `Ải ${ch.chapter}-5 · Tiểu Thủ Lĩnh`;
        subtitle = mb.subtitle;
        enemies = [
          { ...pickMob(0), statMult: Number((stageMult * 0.92).toFixed(3)) },
          {
            speciesId: mb.speciesId,
            nickname: mb.nickname,
            variantCode: mb.variantCode,
            rarity: mb.rarity,
            personalityId: mb.personalityId,
            statMult: Number((stageMult * 1.28).toFixed(3)),
            isBossLeader: true,
            bossTier: 'MINI_BOSS',
            visualScale: 1.38,
          },
          { ...pickMob(2), statMult: Number((stageMult * 0.92).toFixed(3)) },
        ];
      } else if (isChapterBoss) {
        const cb = ch.chapterBoss;
        bossLeaderName = cb.nickname;
        bossLeaderSpeciesId = cb.speciesId;
        vnTitle = `Ải ${ch.chapter}-10 · Đại Thủ Lĩnh Chương ${ch.chapter}`;
        subtitle = cb.subtitle;
        enemies = [
          { ...pickMob(1), statMult: Number((stageMult * 0.98).toFixed(3)) },
          {
            speciesId: cb.speciesId,
            nickname: cb.nickname,
            variantCode: cb.variantCode,
            rarity: cb.rarity,
            personalityId: cb.personalityId,
            statMult: Number((stageMult * 1.46).toFixed(3)),
            isBossLeader: true,
            bossTier: 'CHAPTER_BOSS',
            visualScale: ch.chapter === 5 ? 1.68 : 1.62,
            isHuyenQuang: cb.isHuyenQuang,
          },
          { ...pickMob(3), statMult: Number((stageMult * 0.98).toFixed(3)) },
        ];
      } else {
        vnTitle = `Ải ${ch.chapter}-${s} · ${ch.regionTag}`;
        subtitle = `Đợt tuần tra số ${s} tại ${ch.vnTitle.replace(/^Chương \d+:\s*/, '')}.`;
        enemies = [pickMob(0), pickMob(1), pickMob(2)];
      }

      const progressIdx = (ch.chapter - 1) * 10 + s; // 1..50
      const recommendedPower = Math.round(
        760 + progressIdx * 62 + (isMiniBoss ? 220 : isChapterBoss ? 480 : 0),
      );
      const rewardGold = Math.round(
        130 + progressIdx * 18 + (isMiniBoss ? 140 : isChapterBoss ? 320 : 0),
      );
      const rewardJade = Math.round(
        15 + Math.floor(progressIdx * 1.6) + (isMiniBoss ? 35 : isChapterBoss ? 85 : 0),
      );
      const rewardPrestige = 12 + ch.chapter * 6 + (isChapterBoss ? 35 : isMiniBoss ? 18 : 0);
      // Gacha tickets on Chapter Bosses come from 1-time First-Clear Bonus (2..6 tickets), preventing infinite repeat ticket printing!
      const rewardTickets = 0;

      const firstClearBonus = isChapterBoss
        ? {
            gold: 300 + ch.chapter * 220,
            jade: 90 + ch.chapter * 95,
            gachaTickets: Math.min(6, 1 + ch.chapter),
          }
        : isMiniBoss
          ? {
              gold: 160 + ch.chapter * 110,
              jade: 45 + ch.chapter * 40,
              gachaTickets: 1,
            }
          : {
              gold: 60 + ch.chapter * 35,
              jade: 15 + ch.chapter * 10,
              gachaTickets: 0,
            };

      stages.push({
        code,
        chapter: ch.chapter,
        stageNumber: s,
        mode: BattleMode.PVE,
        vnTitle,
        subtitle,
        bossTier,
        bossLeaderName,
        bossLeaderSpeciesId,
        recommendedPower,
        rewardGold,
        rewardJade,
        rewardPrestige,
        rewardTickets,
        firstClearBonus,
        enemies,
      });
    }
  }

  return stages;
}

export const CAMPAIGN_STAGES: CampaignStageConfig[] = buildAllCampaignStages();

export const CAMPAIGN_STAGE_MAP: Record<string, CampaignStageConfig> = Object.fromEntries(
  CAMPAIGN_STAGES.map((st) => [st.code, st]),
);

export const CAMPAIGN_CHAPTERS: CampaignChapterSummaryDto[] = CHAPTER_BLUEPRINTS.map((ch) => ({
  chapter: ch.chapter,
  vnTitle: ch.vnTitle,
  regionTag: ch.regionTag,
  subtitle: ch.subtitle,
  accentHex: ch.accentHex,
  stages: CAMPAIGN_STAGES.filter((st) => st.chapter === ch.chapter).map<CampaignStageSummaryDto>((st) => ({
    code: st.code,
    chapter: st.chapter,
    stageNumber: st.stageNumber,
    mode: st.mode,
    vnTitle: st.vnTitle,
    subtitle: st.subtitle,
    bossTier: st.bossTier,
    bossLeaderName: st.bossLeaderName,
    bossLeaderSpeciesId: st.bossLeaderSpeciesId,
    recommendedPower: st.recommendedPower,
    rewardGold: st.rewardGold,
    rewardJade: st.rewardJade,
    rewardPrestige: st.rewardPrestige,
    rewardTickets: st.rewardTickets,
    firstClearBonus: st.firstClearBonus,
  })),
}));

// ============================================================================
// 8 VIETNAMESE TEAM SYNERGIES (KÍCH HỆ / TƯƠNG SINH ĐỘI HÌNH)
// ============================================================================

const DONG_BANG_SPECIES = new Set(['vn_ca_loc', 'vn_ro_dong', 'vn_ca_tre', 'vn_chach_lau']);
const MY_NGU_SPECIES = new Set(['vn_lia_thia', 'vn_ca_vang', 'vn_thien_duong', 'vn_bay_mau', 'vn_ca_dieu_hong']);
const CO_XUA_SPECIES = new Set(['vn_tai_tuong', 'vn_ca_that_lat', 'vn_ca_bong', 'vn_ca_sac', 'vn_ca_chep']);
const FIERCE_PERSONALITIES = new Set<PersonalityId>([
  PersonalityId.AGGRESSIVE,
  PersonalityId.TERRITORIAL,
  PersonalityId.PROUD,
]);
const SERENE_PERSONALITIES = new Set<PersonalityId>([
  PersonalityId.RESILIENT,
  PersonalityId.CALM,
  PersonalityId.FRIENDLY,
  PersonalityId.INTELLIGENT,
]);

export function evaluateTeamSynergies(
  team: Array<{
    speciesId: string;
    primaryPersonalityId: PersonalityId;
    combatRole?: string;
  }>,
): TeamSynergyDto[] {
  if (team.length < 2) return [];

  const active: TeamSynergyDto[] = [];
  const speciesSet = new Set(team.map((u) => u.speciesId));

  // 1. Song Long Xuất Thủy (Cá Rồng + Cá Chép)
  if (speciesSet.has('vn_ca_rong') && speciesSet.has('vn_ca_chep')) {
    active.push({
      code: 'SYN_SONG_LONG',
      vnName: 'Song Long Xuất Thủy',
      description: 'Cá Rồng + Cá Chép cùng xuất trận: +16% ATK & mở màn +20 Nộ toàn đội!',
      badgeColor: '#f5b83d',
      atkPct: 16,
      defPct: 0,
      hpPct: 0,
      spdPct: 0,
      critAdd: 4,
      resAdd: 0,
      startEnergy: 20,
    });
  }

  // 2. Tam Kiệt Đồng Bằng (2+ từ Lóc / Rô Đồng / Trê / Chạch Lấu)
  const dongBangCount = team.filter((u) => DONG_BANG_SPECIES.has(u.speciesId)).length;
  if (dongBangCount >= 2) {
    active.push({
      code: 'SYN_DONG_BANG',
      vnName: dongBangCount >= 3 ? 'Tam Kiệt Đồng Bằng (3/3)' : 'Hội Cá Đồng (2/3)',
      description:
        dongBangCount >= 3
          ? '3 cá đồng bản địa: +20% DEF & +12% Max HP cực lì đòn!'
          : '2 cá đồng bản địa: +12% DEF & +6% Max HP!',
      badgeColor: '#48b58a',
      atkPct: 0,
      defPct: dongBangCount >= 3 ? 20 : 12,
      hpPct: dongBangCount >= 3 ? 12 : 6,
      spdPct: 0,
      critAdd: 0,
      resAdd: 5,
      startEnergy: 0,
    });
  }

  // 3. Mỹ Ngư Triều Đình (2+ từ Lia Thia / Cá Vàng / Thiên Đường / Bảy Màu / Điêu Hồng)
  const myNguCount = team.filter((u) => MY_NGU_SPECIES.has(u.speciesId)).length;
  if (myNguCount >= 2) {
    active.push({
      code: 'SYN_MY_NGU',
      vnName: myNguCount >= 3 ? 'Mỹ Ngư Triều Đình (3/3)' : 'Song Mỹ Ngư (2/3)',
      description:
        myNguCount >= 3
          ? '3 loài cá cảnh cung đình: +14% CRIT & +12% SPD ra chiêu chớp nhoáng!'
          : '2 loài cá cảnh cung đình: +8% CRIT & +7% SPD!',
      badgeColor: '#e57a67',
      atkPct: 0,
      defPct: 0,
      hpPct: 0,
      spdPct: myNguCount >= 3 ? 12 : 7,
      critAdd: myNguCount >= 3 ? 14 : 8,
      resAdd: 0,
      startEnergy: 0,
    });
  }

  // 4. Thủy Tộc Cổ Xưa (2+ từ Tai Tượng / Thát Lát / Bống / Sặc / Chép)
  const coXuaCount = team.filter((u) => CO_XUA_SPECIES.has(u.speciesId)).length;
  if (coXuaCount >= 2) {
    active.push({
      code: 'SYN_CO_XUA',
      vnName: 'Linh Khí Thủy Cổ',
      description: '2+ loài thủy tộc cổ điển: +12% Max HP & +12% Kháng hiệu ứng (RES).',
      badgeColor: '#4f9be8',
      atkPct: 0,
      defPct: 6,
      hpPct: 12,
      spdPct: 0,
      critAdd: 0,
      resAdd: 12,
      startEnergy: 0,
    });
  }

  // 5. Trận Pháp Tam Tài (3+ cá có ít nhất 3 vai trò chiến đấu khác nhau — áp dụng cả 3v3 & 5v5)
  if (team.length >= 3) {
    const roles = new Set(
      team.map((u) => {
        const raw = u.combatRole || getSpeciesById(u.speciesId).combatRole;
        return raw.split('(')[0].trim();
      }),
    );
    if (roles.size >= 3) {
      active.push({
        code: 'SYN_TAM_TAI',
        vnName: 'Trận Pháp Tam Tài',
        description: 'Đội hình 3 vai trò khác biệt bổ trợ toàn diện: +10% ATK, +10% DEF & +8% SPD!',
        badgeColor: '#73cec0',
        atkPct: 10,
        defPct: 10,
        hpPct: 0,
        spdPct: 8,
        critAdd: 0,
        resAdd: 0,
        startEnergy: 0,
      });
    }
  }

  // 6. Thuần Chủng Đồng Điệu (2+ cá cùng 1 loài)
  const spCounts = new Map<string, number>();
  for (const u of team) spCounts.set(u.speciesId, (spCounts.get(u.speciesId) ?? 0) + 1);
  if (Array.from(spCounts.values()).some((c) => c >= 2)) {
    active.push({
      code: 'SYN_THUAN_CHUNG',
      vnName: 'Bầy Đàn Đồng Điệu',
      description: '2+ cá cùng loài phối hợp ăn ý: +12% ATK & +6% CRIT!',
      badgeColor: '#d99a44',
      atkPct: 12,
      defPct: 0,
      hpPct: 0,
      spdPct: 4,
      critAdd: 6,
      resAdd: 0,
      startEnergy: 0,
    });
  }

  // 7. Huyết Khí Cuồng Nộ (2+ tính cách Hung hăng / Lãnh thổ / Kiêu sa)
  const fierceCount = team.filter((u) => FIERCE_PERSONALITIES.has(u.primaryPersonalityId)).length;
  if (fierceCount >= 2) {
    active.push({
      code: 'SYN_HUYET_KHI',
      vnName: 'Huyết Khí Săn Mồi',
      description: '2+ cá tính cách Hung hăng/Lãnh thổ/Kiêu sa: +14% ATK & +5% CRIT!',
      badgeColor: '#e05858',
      atkPct: 14,
      defPct: 0,
      hpPct: 0,
      spdPct: 0,
      critAdd: 5,
      resAdd: 0,
      startEnergy: 0,
    });
  }

  // 8. Thủy Tĩnh Vững Chắc (2+ tính cách Bền bỉ / Điềm tĩnh / Thân thiện / Thông minh)
  const sereneCount = team.filter((u) => SERENE_PERSONALITIES.has(u.primaryPersonalityId)).length;
  if (sereneCount >= 2) {
    active.push({
      code: 'SYN_THUY_TINH',
      vnName: 'Thủy Tĩnh Vững Chắc',
      description: '2+ cá tính cách Bền bỉ/Điềm tĩnh/Thân thiện/Thông minh: +14% DEF, +10% RES & +12 Nộ đầu trận!',
      badgeColor: '#9f7ee8',
      atkPct: 0,
      defPct: 14,
      hpPct: 0,
      spdPct: 0,
      critAdd: 0,
      resAdd: 10,
      startEnergy: 12,
    });
  }

  return active;
}
