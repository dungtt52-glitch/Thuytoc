import {
  BreedingPreviewDto,
  CombatBaseStats,
  FishDto,
  FishGender,
  FishGeneticsDto,
  GeneLocusDto,
  InbreedingRiskLevel,
  LockState,
  PersonalityId,
  Rarity,
} from '@thuytoc/shared-types';
import {
  getSpeciesById,
  HIDDEN_TRAITS_LIST,
  PERSONALITIES_LIST,
  PERSONALITY_MAP,
} from '@thuytoc/game-data';
import { deriveTemperamentLabel } from './personality';
import type { SynthesizedFishSeed } from './gacha';

const RARITY_RANK: Record<Rarity, number> = {
  [Rarity.N]: 0,
  [Rarity.R]: 1,
  [Rarity.SR]: 2,
  [Rarity.SSR]: 3,
  [Rarity.UR]: 4,
};

const RANK_TO_RARITY: Rarity[] = [Rarity.N, Rarity.R, Rarity.SR, Rarity.SSR, Rarity.UR];
const GRADE_ORDER: GeneLocusDto['grade'][] = ['C', 'B', 'A', 'S', 'SS'];

export interface AncestorLineage {
  fishId: string;
  fatherId: string | null;
  motherId: string | null;
  grandParentIds: string[];
}

/**
 * Kiểm tra cận huyết nhiều thế hệ (F0..F3).
 * - Trùng cha/mẹ trực tiếp hoặc là cha-con: >= 0.50 (HIGH_RISK)
 * - Anh chị em cùng cha mẹ / bán anh chị em: 0.25..0.50 (CAUTION / HIGH_RISK)
 * - Trùng ông bà nội ngoại: 0.125 (CAUTION)
 * - Không trùng huyết thống gần: 0.00 (SAFE)
 */
export function computeInbreedingCoefficient(
  father: AncestorLineage,
  mother: AncestorLineage,
): number {
  if (father.fishId === mother.fishId) return 1.0;

  // Parent-child direct incest
  if (
    father.fatherId === mother.fishId ||
    father.motherId === mother.fishId ||
    mother.fatherId === father.fishId ||
    mother.motherId === father.fishId
  ) {
    return 0.5;
  }

  // Full siblings or half siblings
  let sharedParents = 0;
  if (father.fatherId && father.fatherId === mother.fatherId) sharedParents += 1;
  if (father.motherId && father.motherId === mother.motherId) sharedParents += 1;
  if (sharedParents === 2) return 0.5;
  if (sharedParents === 1) return 0.25;

  // Shared grandparents
  const fatherGps = new Set(father.grandParentIds.filter(Boolean));
  let sharedGps = 0;
  for (const gp of mother.grandParentIds) {
    if (gp && fatherGps.has(gp)) sharedGps += 1;
  }
  if (sharedGps > 0) {
    return Math.min(0.25, Number((sharedGps * 0.0625).toFixed(4)));
  }

  return 0;
}

export function classifyInbreedingRisk(coeff: number): {
  level: InbreedingRiskLevel;
  note: string;
} {
  if (coeff >= 0.5) {
    return {
      level: 'HIGH_RISK',
      note: 'Cảnh báo cận huyết rất cao (cha-con hoặc anh em ruột). Bị chặn lai tạo để bảo vệ nguồn gen.',
    };
  }
  if (coeff >= 0.125) {
    return {
      level: 'CAUTION',
      note: `Có họ hàng gần (hệ số ${(coeff * 100).toFixed(1)}%). Giảm tỷ lệ đột biến tốt và có thể suy giảm sinh lực cá con.`,
    };
  }
  return {
    level: 'SAFE',
    note: 'Huyết thống hoàn toàn độc lập — tối ưu khả năng thừa hưởng gen trội và đột biến đẹp.',
  };
}

export function previewBreedingPair(
  father: FishDto,
  mother: FishDto,
  inbreedingCoeff: number,
): BreedingPreviewDto {
  const reasons: string[] = [];
  const sp = getSpeciesById(father.speciesId);

  if (father.fishId === mother.fishId) {
    reasons.push('Không thể chọn cùng một cá thể làm cả bố và mẹ.');
  }
  if (father.speciesId !== mother.speciesId) {
    reasons.push('Hai cá thể phải cùng một loài cá Việt Nam để lai tạo.');
  }
  if (father.gender !== FishGender.MALE) {
    reasons.push(`${father.nickname} không phải cá Đực (♂).`);
  }
  if (mother.gender !== FishGender.FEMALE) {
    reasons.push(`${mother.nickname} không phải cá Cái (♀).`);
  }
  if (father.lockState !== LockState.FREE) {
    reasons.push(`${father.nickname} đang ở trạng thái khóa (${father.lockState}).`);
  }
  if (mother.lockState !== LockState.FREE) {
    reasons.push(`${mother.nickname} đang ở trạng thái khóa (${mother.lockState}).`);
  }
  if (father.health < 50 || mother.health < 50) {
    reasons.push('Cả cá bố và cá mẹ cần Sức khỏe >= 50 để đảm bảo an toàn sinh sản.');
  }

  const risk = classifyInbreedingRisk(inbreedingCoeff);
  if (risk.level === 'HIGH_RISK') {
    reasons.push(risk.note);
  }

  const avgRank = (RARITY_RANK[father.rarity] + RARITY_RANK[mother.rarity]) / 2;
  const baseRank = Math.floor(avgRank);
  const upRank = Math.min(4, baseRank + 1);
  const upChance = risk.level === 'CAUTION' ? 12 : 24;
  const rarityOdds =
    upRank === baseRank
      ? [{ rarity: RANK_TO_RARITY[baseRank], chancePct: 100 }]
      : [
          { rarity: RANK_TO_RARITY[baseRank], chancePct: 100 - upChance },
          { rarity: RANK_TO_RARITY[upRank], chancePct: upChance },
        ];

  const varCounts = new Map<string, number>();
  const addVar = (code: string, weight: number) => {
    varCounts.set(code, (varCounts.get(code) ?? 0) + weight);
  };
  addVar(father.genetics.variantCode, 45);
  addVar(mother.genetics.variantCode, 45);
  const rareVar = sp.variants[2]?.code;
  if (rareVar) addVar(rareVar, risk.level === 'CAUTION' ? 4 : 10);

  const totalVarW = Array.from(varCounts.values()).reduce((a, b) => a + b, 0) || 100;
  const possibleVariants = Array.from(varCounts.entries()).map(([code, w]) => {
    const found = sp.variants.find((v) => v.code === code) ?? sp.variants[0];
    return { code: found.code, vnName: found.vnName, chancePct: Math.round((w / totalVarW) * 100) };
  });

  const persWeights = new Map<PersonalityId, number>();
  const addP = (id: PersonalityId, w: number) => persWeights.set(id, (persWeights.get(id) ?? 0) + w);
  addP(father.personality.primaryPersonalityId, 38);
  addP(mother.personality.primaryPersonalityId, 38);
  addP(father.personality.secondaryPersonalityId, 12);
  addP(mother.personality.secondaryPersonalityId, 12);

  const possiblePersonalities = Array.from(persWeights.entries())
    .map(([id, w]) => ({
      id,
      vnName: PERSONALITY_MAP[id].vnName,
      chancePct: w,
    }))
    .sort((a, b) => b.chancePct - a.chancePct);

  const projectedGeneration = Math.max(father.generation, mother.generation) + 1;
  const costGold = 200 + baseRank * 120;
  const costEcology = 10 + baseRank * 5;
  const hiddenTraitChancePct =
    father.personality.hiddenTraitId || mother.personality.hiddenTraitId ? 58 : 34;

  return {
    compatible: reasons.length === 0,
    reasons,
    speciesId: sp.speciesId,
    speciesVnName: sp.vnName,
    inbreedingCoeff,
    inbreedingRisk: risk.level,
    inbreedingNote: risk.note,
    costGold,
    costEcology,
    projectedGeneration,
    possibleVariants,
    possiblePersonalities,
    rarityOdds,
    hiddenTraitChancePct,
  };
}

function inheritLocus(
  a: GeneLocusDto,
  b: GeneLocusDto,
  inbreedingCoeff: number,
  randFloat: () => number,
): GeneLocusDto {
  const fromA = randFloat() < 0.7 ? a.dominant : a.recessive;
  const fromB = randFloat() < 0.7 ? b.dominant : b.recessive;
  const dominantFirst = randFloat() < 0.5;
  const dominant = dominantFirst ? fromA : fromB;
  const recessive = dominantFirst ? fromB : fromA;

  const idxA = GRADE_ORDER.indexOf(a.grade);
  const idxB = GRADE_ORDER.indexOf(b.grade);
  let gradeIdx = Math.round((idxA + idxB) / 2);

  const mutateRoll = randFloat();
  let mutation: string | null = null;
  if (inbreedingCoeff >= 0.125 && mutateRoll < 0.25) {
    gradeIdx = Math.max(0, gradeIdx - 1);
    mutation = 'Suy giảm nhẹ do cận huyết';
  } else if (inbreedingCoeff === 0 && mutateRoll < 0.16) {
    gradeIdx = Math.min(GRADE_ORDER.length - 1, gradeIdx + 1);
    mutation = 'Đột biến thuần Việt ưu tú';
  }

  return {
    dominant,
    recessive,
    grade: GRADE_ORDER[gradeIdx],
    mutation,
  };
}

/**
 * Lai tạo 8 gen + di truyền tính cách + kiểm soát cận huyết cho cá con thế hệ F(n+1).
 */
export function breedOffspring(
  father: FishDto,
  mother: FishDto,
  inbreedingCoeff: number,
  randFloat: () => number,
): SynthesizedFishSeed & { generation: number } {
  const sp = getSpeciesById(father.speciesId);
  const gender = randFloat() < 0.5 ? FishGender.MALE : FishGender.FEMALE;

  // Rarity synthesis (dedication to breeding can promote rarity up to UR!)
  const avgRank = (RARITY_RANK[father.rarity] + RARITY_RANK[mother.rarity]) / 2;
  const baseRank = Math.floor(avgRank);
  const promoteChance = inbreedingCoeff > 0 ? 0.12 : 0.24;
  const childRank =
    randFloat() < promoteChance ? Math.min(4, baseRank + 1) : baseRank;
  const rarity = RANK_TO_RARITY[childRank];

  // Variant inheritance (father 45%, mother 45%, rare morph mutation 10% when clean lineage)
  const varRoll = randFloat();
  let variantCode = father.genetics.variantCode;
  if (inbreedingCoeff === 0 && varRoll < 0.1 && sp.variants[2]) {
    variantCode = sp.variants[2].code;
  } else if (varRoll < 0.55) {
    variantCode = father.genetics.variantCode;
  } else {
    variantCode = mother.genetics.variantCode;
  }

  // 8-Gene Mendelian Crossing
  const colorGene = inheritLocus(father.genetics.colorGene, mother.genetics.colorGene, inbreedingCoeff, randFloat);
  const patternGene = inheritLocus(father.genetics.patternGene, mother.genetics.patternGene, inbreedingCoeff, randFloat);
  // Phase 6: Huyền Quang (Shiny Việt) Mendelian inheritance (18% if parent carries it, 7% clean lineage)
  const parentShiny = Boolean(father.isHuyenQuang || mother.isHuyenQuang);
  const huyenQuangChance = parentShiny ? 0.18 : inbreedingCoeff === 0 ? 0.07 : 0.03;
  if (randFloat() < huyenQuangChance) {
    patternGene.mutation = 'Huyền Quang Di Truyền';
  }
  const finGene = inheritLocus(father.genetics.finGene, mother.genetics.finGene, inbreedingCoeff, randFloat);
  const sizeGene = inheritLocus(father.genetics.sizeGene, mother.genetics.sizeGene, inbreedingCoeff, randFloat);
  const vitalGene = inheritLocus(father.genetics.vitalGene, mother.genetics.vitalGene, inbreedingCoeff, randFloat);
  const combatGene = inheritLocus(father.genetics.combatGene, mother.genetics.combatGene, inbreedingCoeff, randFloat);
  const skillGene = inheritLocus(father.genetics.skillGene, mother.genetics.skillGene, inbreedingCoeff, randFloat);

  // Personality Inheritance (PHẦN 4.B & 6)
  const pPool: PersonalityId[] = [
    father.personality.primaryPersonalityId,
    father.personality.primaryPersonalityId,
    mother.personality.primaryPersonalityId,
    mother.personality.primaryPersonalityId,
    father.personality.secondaryPersonalityId,
    mother.personality.secondaryPersonalityId,
  ];
  const allP = PERSONALITIES_LIST.map((p) => p.personalityId);

  const primaryPersonalityId =
    randFloat() < 0.12
      ? allP[Math.floor(randFloat() * allP.length)]
      : pPool[Math.floor(randFloat() * pPool.length)];

  const secCandidates = pPool.filter((id) => id !== primaryPersonalityId);
  const secondaryPersonalityId =
    secCandidates.length > 0 && randFloat() < 0.82
      ? secCandidates[Math.floor(randFloat() * secCandidates.length)]
      : allP.filter((id) => id !== primaryPersonalityId)[
          Math.floor(randFloat() * (allP.length - 1))
        ];

  const personalityGene: GeneLocusDto = {
    dominant: primaryPersonalityId,
    recessive: secondaryPersonalityId,
    grade: inheritLocus(
      father.genetics.personalityGene,
      mother.genetics.personalityGene,
      inbreedingCoeff,
      randFloat,
    ).grade,
    mutation:
      primaryPersonalityId !== father.personality.primaryPersonalityId &&
      primaryPersonalityId !== mother.personality.primaryPersonalityId
        ? 'Biến dị tính cách hiếm'
        : null,
  };

  // Hidden trait inheritance (available across all rarities, higher if either parent carries one)
  const parentHidden = [father.personality.hiddenTraitId, mother.personality.hiddenTraitId].filter(
    (x): x is string => Boolean(x),
  );
  let hiddenTraitId: string | null = null;
  if (parentHidden.length > 0 && randFloat() < 0.58) {
    hiddenTraitId = parentHidden[Math.floor(randFloat() * parentHidden.length)];
  } else if (randFloat() < 0.34) {
    hiddenTraitId = HIDDEN_TRAITS_LIST[Math.floor(randFloat() * HIDDEN_TRAITS_LIST.length)].traitId;
  }

  const pCfg = PERSONALITY_MAP[primaryPersonalityId];
  const vitalityAxis = Number((pCfg.baseVitality + (randFloat() * 8 - 4)).toFixed(1));
  const socialAxis = Number((pCfg.baseSocial + (randFloat() * 8 - 4)).toFixed(1));

  // Combat stats inherit average of parents + clean-lineage hybrid vigor (+4%) or inbreeding penalty (-8%)
  const vigor = inbreedingCoeff >= 0.125 ? 0.92 : 1.04;
  const avgStat = (a: number, b: number) => Math.round(((a + b) / 2) * vigor * (0.97 + randFloat() * 0.06));
  const combatStats: CombatBaseStats = {
    hp: avgStat(father.combatStats.hp, mother.combatStats.hp),
    atk: avgStat(father.combatStats.atk, mother.combatStats.atk),
    def: avgStat(father.combatStats.def, mother.combatStats.def),
    spd: avgStat(father.combatStats.spd, mother.combatStats.spd),
    crit: Math.min(48, Math.round((father.combatStats.crit + mother.combatStats.crit) / 2 + (vigor > 1 ? 1 : 0))),
    res: Math.min(48, Math.round((father.combatStats.res + mother.combatStats.res) / 2 + (vigor > 1 ? 1 : 0))),
  };

  const generation = Math.max(father.generation, mother.generation) + 1;
  const shortSp = sp.vnName.replace(/^Cá\s+/i, '').split(' ')[0];
  const nickname = `${shortSp} F${generation}-${Math.floor(10 + randFloat() * 89)}`.slice(0, 20);

  const genetics: FishGeneticsDto = {
    colorGene,
    patternGene,
    finGene,
    sizeGene,
    vitalGene,
    combatGene,
    skillGene,
    personalityGene,
    variantCode,
  };

  return {
    speciesId: sp.speciesId,
    rarity,
    gender,
    nickname,
    variantCode,
    genetics,
    primaryPersonalityId,
    secondaryPersonalityId,
    hiddenTraitId,
    vitalityAxis,
    socialAxis,
    temperamentLabel: deriveTemperamentLabel(vitalityAxis, socialAxis),
    combatStats,
    exhibitionScore: Math.round(((father.combatStats.exhibitionScore + mother.combatStats.exhibitionScore) / 2) * vigor),
    generation,
  };
}
