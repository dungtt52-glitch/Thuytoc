import {
  CombatBaseStats,
  FishGender,
  FishGeneticsDto,
  GachaPityConfig,
  GachaRatesConfig,
  GeneLocusDto,
  PersonalityId,
  Rarity,
} from '@thuytoc/shared-types';
import {
  getSpeciesById,
  HIDDEN_TRAITS_LIST,
  PERSONALITIES_LIST,
  PERSONALITY_MAP,
  SPECIES_LIST,
} from '@thuytoc/game-data';
import { deriveTemperamentLabel } from './personality';

export const DEFAULT_GACHA_RATES: GachaRatesConfig = {
  N: 0.52,
  R: 0.30,
  SR: 0.135,
  SSR: 0.038,
  UR: 0.007,
};

export const DEFAULT_PITY_CONFIG: GachaPityConfig = {
  srPity: 10,
  softPityStart: 60,
  hardPitySsr: 80,
  hardPityUr: 160,
};

export const SHARD_EXCHANGE_COSTS: Record<Rarity, number> = {
  [Rarity.N]: 20,
  [Rarity.R]: 35,
  [Rarity.SR]: 60,
  [Rarity.SSR]: 100,
  [Rarity.UR]: 180,
};

export const SHARD_REWARD_PER_PULL: Record<Rarity, number> = {
  [Rarity.N]: 6,
  [Rarity.R]: 10,
  [Rarity.SR]: 16,
  [Rarity.SSR]: 30,
  [Rarity.UR]: 50,
};

export interface PityCounterState {
  pullsSinceSr: number;
  pullsSinceSsr: number;
  pullsSinceUrFeatured: number;
}

export interface GachaRollInput {
  rates: GachaRatesConfig;
  pityConfig: GachaPityConfig;
  featuredSpeciesIds: string[];
  poolSpeciesIds?: string[];
  pity: PityCounterState;
  randFloat: () => number;
}

export interface SynthesizedFishSeed {
  speciesId: string;
  rarity: Rarity;
  gender: FishGender;
  nickname: string;
  variantCode: string;
  genetics: FishGeneticsDto;
  primaryPersonalityId: PersonalityId;
  secondaryPersonalityId: PersonalityId;
  hiddenTraitId: string | null;
  vitalityAxis: number;
  socialAxis: number;
  temperamentLabel: string;
  combatStats: CombatBaseStats;
  exhibitionScore: number;
}

export interface GachaRollOutcome {
  rarity: Rarity;
  wasPityTriggered: boolean;
  pityNote: string | null;
  pityAtPull: number;
  nextPity: PityCounterState;
  fishSeed: SynthesizedFishSeed;
  shardsAmount: number;
}

const RARITY_STAT_MULT: Record<Rarity, number> = {
  [Rarity.N]: 0.96,
  [Rarity.R]: 1.04,
  [Rarity.SR]: 1.12,
  [Rarity.SSR]: 1.22,
  [Rarity.UR]: 1.32,
};

const NICKNAME_PREFIXES: Record<Rarity, string[]> = {
  [Rarity.N]: ['Bình An', 'Đồng Quê', 'Sông Xanh', 'Bến Nước', 'Lúa Non'],
  [Rarity.R]: ['Ngọc Bích', 'Hồng Hà', 'Lam Thủy', 'Phúc Lộc', 'Trúc Xanh'],
  [Rarity.SR]: ['Thanh Long', 'Bạch Liên', 'Cửu Long', 'Minh Châu', 'Hồng Ngọc'],
  [Rarity.SSR]: ['Hoàng Kim', 'Chu Đậu', 'Lạc Hồng', 'Thiên Hương', 'Kim Quy'],
  [Rarity.UR]: ['Huyền Long', 'Thái Cực', 'Ngọc Đế', 'Cửu Thiên', 'Linh Ngư'],
};

function pickFrom<T>(arr: readonly T[], randFloat: () => number): T {
  const idx = Math.min(arr.length - 1, Math.floor(randFloat() * arr.length));
  return arr[idx];
}

function rollGeneGrade(rarity: Rarity, randFloat: () => number): GeneLocusDto['grade'] {
  const r = randFloat();
  if (rarity === Rarity.UR) return r < 0.55 ? 'SS' : 'S';
  if (rarity === Rarity.SSR) return r < 0.25 ? 'SS' : r < 0.8 ? 'S' : 'A';
  if (rarity === Rarity.SR) return r < 0.08 ? 'SS' : r < 0.45 ? 'S' : r < 0.88 ? 'A' : 'B';
  if (rarity === Rarity.R) return r < 0.04 ? 'S' : r < 0.35 ? 'A' : r < 0.85 ? 'B' : 'C';
  // Common N fish can still occasionally roll A or S genes (anti-P2W!)
  return r < 0.05 ? 'S' : r < 0.22 ? 'A' : r < 0.65 ? 'B' : 'C';
}

export function generateFreshFishSeed(
  speciesId: string,
  rarity: Rarity,
  randFloat: () => number,
): SynthesizedFishSeed {
  const sp = getSpeciesById(speciesId);
  const gender = randFloat() < 0.5 ? FishGender.MALE : FishGender.FEMALE;

  // Weighted variant selection (higher rarity shifts odds toward rarer variants)
  const variantRoll = randFloat() * 100;
  let variant = sp.variants[0];
  if (rarity === Rarity.UR || rarity === Rarity.SSR) {
    variant = variantRoll < 50 ? sp.variants[2] : variantRoll < 85 ? sp.variants[1] : sp.variants[0];
  } else if (rarity === Rarity.SR) {
    variant = variantRoll < 25 ? sp.variants[2] : variantRoll < 70 ? sp.variants[1] : sp.variants[0];
  } else {
    variant = variantRoll < 12 ? sp.variants[2] : variantRoll < 42 ? sp.variants[1] : sp.variants[0];
  }
  const recessiveVariant = sp.variants[(sp.variants.indexOf(variant) + 1) % sp.variants.length];

  const allPersonalities = PERSONALITIES_LIST.map((p) => p.personalityId);
  const primaryPersonalityId = pickFrom(allPersonalities, randFloat);
  const secondaryCandidates = allPersonalities.filter((id) => id !== primaryPersonalityId);
  const secondaryPersonalityId = pickFrom(secondaryCandidates, randFloat);

  // Hidden traits are NOT exclusive to SSR/UR (PHẦN 4.D): 35% on N/R, 55% on SR, 85% on SSR/UR
  const hiddenRate =
    rarity === Rarity.UR || rarity === Rarity.SSR ? 0.85 : rarity === Rarity.SR ? 0.55 : 0.38;
  const hiddenTraitId =
    randFloat() < hiddenRate ? pickFrom(HIDDEN_TRAITS_LIST, randFloat).traitId : null;

  const pCfg = PERSONALITY_MAP[primaryPersonalityId];
  const vitalityAxis = Number((pCfg.baseVitality + (randFloat() * 10 - 5)).toFixed(1));
  const socialAxis = Number((pCfg.baseSocial + (randFloat() * 10 - 5)).toFixed(1));

  const sizeRoll = Number((0.92 + randFloat() * 0.24).toFixed(2));
  // Phase 6: Biến thể Huyền Quang (Shiny Việt — 5% across all rarities, zero PvP P2W)
  const isHuyenQuang = randFloat() < 0.05;
  const genetics: FishGeneticsDto = {
    colorGene: {
      dominant: variant.vnName,
      recessive: recessiveVariant.vnName,
      grade: rollGeneGrade(rarity, randFloat),
      mutation: rarity === Rarity.UR ? 'Ánh Men Ngọc Cổ' : null,
    },
    patternGene: {
      dominant: rarity === Rarity.SSR || rarity === Rarity.UR ? 'Vân Thủy Mặc' : 'Bản địa thuần',
      recessive: 'Sóng nước nhẹ',
      grade: rollGeneGrade(rarity, randFloat),
      mutation: isHuyenQuang ? 'Huyền Quang Bạch Liên' : null,
    },
    finGene: {
      dominant: variant.finMorph,
      recessive: recessiveVariant.finMorph,
      grade: rollGeneGrade(rarity, randFloat),
      mutation: null,
    },
    sizeGene: {
      dominant: `${sizeRoll}x`,
      recessive: '1.00x',
      grade: rollGeneGrade(rarity, randFloat),
      mutation: null,
    },
    vitalGene: {
      dominant: rarity === Rarity.N ? 'Ổn định' : 'Khỏe mạnh',
      recessive: 'Bền bỉ',
      grade: rollGeneGrade(rarity, randFloat),
      mutation: null,
    },
    combatGene: {
      dominant: sp.combatRole.split(' ')[0],
      recessive: 'Cân bằng',
      grade: rollGeneGrade(rarity, randFloat),
      mutation: null,
    },
    skillGene: {
      dominant: sp.activeSkill.vnName,
      recessive: sp.passiveSkill.vnName,
      grade: rollGeneGrade(rarity, randFloat),
      mutation: null,
    },
    personalityGene: {
      dominant: primaryPersonalityId,
      recessive: secondaryPersonalityId,
      grade: rollGeneGrade(rarity, randFloat),
      mutation: null,
    },
    variantCode: variant.code,
  };

  const mult = RARITY_STAT_MULT[rarity];
  const jitter = () => 0.96 + randFloat() * 0.08;
  const combatStats: CombatBaseStats = {
    hp: Math.round(sp.baseStats.hp * mult * jitter()),
    atk: Math.round(sp.baseStats.atk * mult * jitter()),
    def: Math.round(sp.baseStats.def * mult * jitter()),
    spd: Math.round(sp.baseStats.spd * mult * jitter()),
    crit: Math.min(45, Math.round(sp.baseStats.crit + (rarity === Rarity.UR ? 5 : rarity === Rarity.SSR ? 3 : 0))),
    res: Math.min(45, Math.round(sp.baseStats.res + (rarity === Rarity.UR ? 5 : rarity === Rarity.SSR ? 3 : 0))),
  };

  const prefix = pickFrom(NICKNAME_PREFIXES[rarity], randFloat);
  const shortSp = sp.vnName.replace(/^Cá\s+/i, '').split(' ')[0];
  const nickname = `${prefix} ${shortSp}`.slice(0, 20);

  return {
    speciesId,
    rarity,
    gender,
    nickname,
    variantCode: variant.code,
    genetics,
    primaryPersonalityId,
    secondaryPersonalityId,
    hiddenTraitId,
    vitalityAxis,
    socialAxis,
    temperamentLabel: deriveTemperamentLabel(vitalityAxis, socialAxis),
    combatStats,
    exhibitionScore: Math.round(520 * mult),
  };
}

/**
 * Server-authoritative Gacha roll engine with transparent public rates & guaranteed Pity.
 */
export function rollSingleGacha(input: GachaRollInput): GachaRollOutcome {
  const { rates, pityConfig, featuredSpeciesIds, pity, randFloat } = input;
  const pool =
    input.poolSpeciesIds && input.poolSpeciesIds.length > 0
      ? input.poolSpeciesIds
      : SPECIES_LIST.map((s) => s.speciesId);

  const nextSr = pity.pullsSinceSr + 1;
  const nextSsr = pity.pullsSinceSsr + 1;
  const nextUr = pity.pullsSinceUrFeatured + 1;

  let rarity: Rarity = Rarity.N;
  let wasPityTriggered = false;
  let pityNote: string | null = null;

  if (nextUr >= pityConfig.hardPityUr) {
    rarity = Rarity.UR;
    wasPityTriggered = true;
    pityNote = `Bảo hiểm UR tối thượng (${pityConfig.hardPityUr} lượt)!`;
  } else if (nextSsr >= pityConfig.hardPitySsr) {
    rarity = randFloat() < 0.18 ? Rarity.UR : Rarity.SSR;
    wasPityTriggered = true;
    pityNote = `Bảo hiểm SSR/UR (${pityConfig.hardPitySsr} lượt)!`;
  } else {
    // Soft pity ramp from pull 60..79 (+3.8% SSR/UR per pull)
    const softBonus =
      nextSsr >= pityConfig.softPityStart
        ? Math.min(0.65, (nextSsr - pityConfig.softPityStart + 1) * 0.038)
        : 0;

    const urProb = rates.UR + softBonus * 0.15;
    const ssrProb = rates.SSR + softBonus * 0.85;
    const srProb = rates.SR;
    const rProb = rates.R;

    const roll = randFloat();
    if (roll < urProb) rarity = Rarity.UR;
    else if (roll < urProb + ssrProb) rarity = Rarity.SSR;
    else if (roll < urProb + ssrProb + srProb) rarity = Rarity.SR;
    else if (roll < urProb + ssrProb + srProb + rProb) rarity = Rarity.R;
    else rarity = Rarity.N;

    // 10-pull SR+ guarantee
    if (nextSr >= pityConfig.srPity && (rarity === Rarity.N || rarity === Rarity.R)) {
      rarity = Rarity.SR;
      wasPityTriggered = true;
      pityNote = `Bảo hiểm SR+ (${pityConfig.srPity} lượt)!`;
    }
  }

  // Featured rate-up: 60% chance to pull from banner featured species on SR/SSR/UR
  const validFeatured = featuredSpeciesIds.filter((id) => pool.includes(id));
  const useFeatured =
    validFeatured.length > 0 &&
    (rarity === Rarity.UR ||
      ((rarity === Rarity.SSR || rarity === Rarity.SR) && randFloat() < 0.6));

  const speciesId = useFeatured ? pickFrom(validFeatured, randFloat) : pickFrom(pool, randFloat);

  const nextPity: PityCounterState = {
    pullsSinceSr: rarity === Rarity.N || rarity === Rarity.R ? nextSr : 0,
    pullsSinceSsr: rarity === Rarity.SSR || rarity === Rarity.UR ? 0 : nextSsr,
    pullsSinceUrFeatured: rarity === Rarity.UR ? 0 : nextUr,
  };

  const fishSeed = generateFreshFishSeed(speciesId, rarity, randFloat);

  return {
    rarity,
    wasPityTriggered,
    pityNote,
    pityAtPull: nextSsr,
    nextPity,
    fishSeed,
    shardsAmount: SHARD_REWARD_PER_PULL[rarity],
  };
}
