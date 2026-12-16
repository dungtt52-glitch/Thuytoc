import { Rarity, RelicItemConfig } from '@thuytoc/shared-types';

/**
 * 6 Vietnamese Thủy Bảo (Relics) — Non-P2W tactical equipment bought with earned Gold.
 * Equippable on individual fish to customize Auto Battle & Exhibition builds.
 */
export const RELICS_CATALOG: RelicItemConfig[] = [
  {
    code: 'relic_sen_ngoc_an_hoa',
    vnName: 'Liên Hoa Ngọc Tịnh',
    rarity: Rarity.R,
    description: 'Bùa sen gốm ngọc giúp cá điềm tĩnh, bền sức và tỏa sáng rực rỡ trên sàn Triển lãm.',
    priceGold: 340,
    hpPct: 12,
    atkPct: 0,
    defPct: 6,
    spdPct: 0,
    critAdd: 0,
    resAdd: 12,
    exhibitionBonusPct: 15,
  },
  {
    code: 'relic_vu_gio_song_hau',
    vnName: 'Phù Gió Sông Hậu',
    rarity: Rarity.SR,
    description: 'Tăng tốc độ bơi và ra đòn chớp nhoáng — tối ưu cho Cá Bảy Màu, Cá Thiên Đường & Cá Chạch Lấu.',
    priceGold: 360,
    hpPct: 0,
    atkPct: 6,
    defPct: 0,
    spdPct: 14,
    critAdd: 6,
    resAdd: 0,
    exhibitionBonusPct: 5,
  },
  {
    code: 'relic_ngoc_luc_bao',
    vnName: 'Ngọc Lục Bảo Chu Đậu',
    rarity: Rarity.SR,
    description: 'Viên ngọc men lam bảo hộ thân thể — gia tăng HP và Phòng thủ mạnh cho tuyến đầu.',
    priceGold: 380,
    hpPct: 18,
    atkPct: 0,
    defPct: 12,
    spdPct: 0,
    critAdd: 0,
    resAdd: 6,
    exhibitionBonusPct: 6,
  },
  {
    code: 'relic_nanh_loc_dong',
    vnName: 'Nanh Lóc Đồng Cổ',
    rarity: Rarity.SR,
    description: 'Khai mở bản năng săn mồi quyết đoán, tăng mạnh Sát thương & Tỷ lệ Chí mạng.',
    priceGold: 400,
    hpPct: 0,
    atkPct: 12,
    defPct: 0,
    spdPct: 4,
    critAdd: 10,
    resAdd: 0,
    exhibitionBonusPct: 4,
  },
  {
    code: 'relic_vay_rong_co',
    vnName: 'Vảy Rồng Cổ Sông Hồng',
    rarity: Rarity.SSR,
    description: 'Huyền bảo truyền thuyết Cá Chép Hóa Rồng — cường hóa uy lực tấn công cực đại.',
    priceGold: 480,
    hpPct: 6,
    atkPct: 16,
    defPct: 4,
    spdPct: 4,
    critAdd: 6,
    resAdd: 0,
    exhibitionBonusPct: 10,
  },
  {
    code: 'relic_chau_ngoc_cuu_long',
    vnName: 'Châu Ngọc Cửu Long',
    rarity: Rarity.UR,
    description: 'Thủy bảo đỉnh cao hội tụ linh khí chín nhánh sông — nâng đều toàn bộ chỉ số chiến đấu & thẩm mỹ.',
    priceGold: 680,
    hpPct: 12,
    atkPct: 12,
    defPct: 10,
    spdPct: 10,
    critAdd: 6,
    resAdd: 8,
    exhibitionBonusPct: 14,
  },
];

export const RELIC_MAP: Record<string, RelicItemConfig> = Object.fromEntries(
  RELICS_CATALOG.map((r) => [r.code, r]),
);

export const CODEX_MILESTONES = [
  {
    code: 'codex_3_species',
    title: 'Khởi Hành Sông Nước (3 loài)',
    requiredSpecies: 3,
    rewards: { gold: 300, jade: 60, gachaTickets: 1 },
  },
  {
    code: 'codex_6_species',
    title: 'Nghệ Nhân Đồng Bằng (6 loài)',
    requiredSpecies: 6,
    rewards: { gold: 500, jade: 120, gachaTickets: 2 },
  },
  {
    code: 'codex_10_species',
    title: 'Bậc Thầy Thủy Tộc (10 loài)',
    requiredSpecies: 10,
    rewards: { gold: 900, jade: 240, gachaTickets: 3 },
  },
  {
    code: 'codex_15_species',
    title: 'Huyền Thoại Cửu Long (Đủ 15 loài)',
    requiredSpecies: 15,
    rewards: { gold: 1800, jade: 500, gachaTickets: 5 },
  },
] as const;

export function xpRequiredForNextLevel(level: number): number {
  return Math.max(100, level * 100);
}

// ============================================================================
// PHASE 7: RELIC ENHANCEMENT (+0 -> +10), FISH AWAKENING (★0 -> ★5) & TANK HARDWARE
// ============================================================================

export const MAX_RELIC_LEVEL = 10;

export function relicUpgradeCost(currentLevel: number): { gold: number; ecologyPoints: number } {
  const next = Math.min(MAX_RELIC_LEVEL, currentLevel + 1);
  return {
    gold: 180 + next * 140,
    ecologyPoints: 10 + next * 6,
  };
}

export interface RelicEffectiveBonuses {
  level: number;
  hpPct: number;
  atkPct: number;
  defPct: number;
  spdPct: number;
  critAdd: number;
  resAdd: number;
  exhibitionBonusPct: number;
  lifestealPct: number;
  startShieldPct: number;
  skillDmgBonusPct: number;
  unlockedAffixes: string[];
}

export function getRelicEffectiveBonuses(code: string, rawLevel = 0): RelicEffectiveBonuses | null {
  const cfg = RELIC_MAP[code];
  if (!cfg) return null;
  const level = Math.max(0, Math.min(MAX_RELIC_LEVEL, Math.floor(rawLevel)));
  const mult = 1 + level * 0.15;
  const unlockedAffixes: string[] = [];
  let lifestealPct = 0;
  let startShieldPct = 0;
  let skillDmgBonusPct = 0;
  let extraCrit = 0;

  if (level >= 3) {
    lifestealPct = 8;
    unlockedAffixes.push('+3 Huyết Mạch: Hút máu 8% sát thương gây ra');
  }
  if (level >= 6) {
    startShieldPct = 12;
    unlockedAffixes.push('+6 Hộ Thân Gốm Ngọc: Khiên khởi trận 12% Max HP');
  }
  if (level >= 10) {
    skillDmgBonusPct = 14;
    extraCrit = 6;
    unlockedAffixes.push('+10 Thủy Bảo Đỉnh Cao: +14% ST Kỹ năng & +6% CRIT');
  }

  return {
    level,
    hpPct: Math.round(cfg.hpPct * mult),
    atkPct: Math.round(cfg.atkPct * mult),
    defPct: Math.round(cfg.defPct * mult),
    spdPct: Math.round(cfg.spdPct * mult),
    critAdd: Math.round(cfg.critAdd * mult) + extraCrit,
    resAdd: Math.round(cfg.resAdd * mult),
    exhibitionBonusPct: Math.round(cfg.exhibitionBonusPct * mult),
    lifestealPct,
    startShieldPct,
    skillDmgBonusPct,
    unlockedAffixes,
  };
}

export const MAX_AWAKENING_STARS = 5;

export function awakeningCost(currentStars: number): { gold: number; shards: number } {
  const next = Math.min(MAX_AWAKENING_STARS, currentStars + 1);
  return {
    gold: 260 * next,
    shards: 8 + (next - 1) * 7,
  };
}

export function getAwakeningMultipliers(stars = 0): {
  statMult: number;
  skillDmgBonusPct: number;
} {
  const s = Math.max(0, Math.min(MAX_AWAKENING_STARS, Math.floor(stars)));
  return {
    statMult: 1 + s * 0.08,
    skillDmgBonusPct: s * 12,
  };
}

export const TANK_EQUIPMENT_UPGRADE_COSTS = {
  airStone: [0, 220, 420, 720], // Lv 1..3 gold cost
  waterfall: [0, 280, 520, 880], // Lv 1..3 gold cost
  ledUnlockGold: 260,
} as const;
