import {
  FishDto,
  FishGender,
  FishGeneticsDto,
  LifeStage,
  LockState,
  PersonalityId,
  Rarity,
} from '@thuytoc/shared-types';
import { HIDDEN_TRAIT_MAP, PERSONALITY_MAP } from '@thuytoc/game-data';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapFishToDto(record: any, relicLevelMap?: Record<string, number>): FishDto {
  const primaryId = (record.personality?.primaryPersonalityId ?? PersonalityId.CALM) as PersonalityId;
  const secondaryId = (record.personality?.secondaryPersonalityId ?? PersonalityId.CURIOUS) as PersonalityId;
  const primaryCfg = PERSONALITY_MAP[primaryId];
  const secondaryCfg = PERSONALITY_MAP[secondaryId];
  const hiddenId = record.personality?.hiddenTraitId as string | null;
  const hiddenCfg = hiddenId ? HIDDEN_TRAIT_MAP[hiddenId] : null;
  const interactions = Number(record.personality?.unlockProgressJson?.interactions ?? 0);
  const reqInt = hiddenCfg?.requiredInteractions ?? 8;
  const hiddenProgress = record.personality?.hiddenTraitUnlocked
    ? 100
    : Math.min(99, Math.round((interactions / reqInt) * 100));

  const skillMeta = (record.genetics?.skillGene as {
    equippedRelicCode?: string | null;
    awakeningStars?: number;
    isFavorite?: boolean;
  } | null) ?? null;
  const equippedRelicCode = skillMeta?.equippedRelicCode ?? null;
  const relicLevel = equippedRelicCode ? (relicLevelMap?.[equippedRelicCode] ?? 0) : 0;

  const genetics: FishGeneticsDto = {
    colorGene: record.genetics?.colorGene,
    patternGene: record.genetics?.patternGene,
    finGene: record.genetics?.finGene,
    sizeGene: record.genetics?.sizeGene,
    vitalGene: record.genetics?.vitalGene,
    combatGene: record.genetics?.combatGene,
    skillGene: record.genetics?.skillGene,
    personalityGene: record.genetics?.personalityGene,
    variantCode: record.genetics?.variantCode ?? 'default',
  };

  return {
    fishId: record.fishId,
    speciesId: record.speciesId,
    speciesVnName: record.species?.vnName ?? record.speciesId,
    ownerId: record.ownerId,
    breederId: record.breederId ?? null,
    nickname: record.nickname,
    rarity: record.rarity as Rarity,
    level: record.level,
    xp: record.xp,
    ageHours: Number(record.ageHours.toFixed(1)),
    lifeStage: record.lifeStage as LifeStage,
    gender: record.gender as FishGender,
    health: Math.round(record.health),
    hunger: Math.round(record.hunger),
    mood: Math.round(record.mood),
    condition: Math.round(record.condition),
    bond: record.bond,
    colorVibrancy: Math.round(record.colorVibrancy),
    lockState: record.lockState as LockState,
    generation: record.generation,
    fatherId: record.fatherId ?? null,
    motherId: record.motherId ?? null,
    bornAt: record.bornAt.toISOString(),
    createdAt: record.createdAt.toISOString(),
    lastSimulatedAt: record.lastSimulatedAt.toISOString(),
    combatStats: {
      hp: record.stats?.hp ?? 350,
      atk: record.stats?.atk ?? 70,
      def: record.stats?.def ?? 55,
      spd: record.stats?.spd ?? 95,
      crit: record.stats?.crit ?? 12,
      res: record.stats?.res ?? 15,
      battleStamina: record.stats?.battleStamina ?? 100,
      skillLevel: record.stats?.skillLevel ?? 1,
      exhibitionScore: record.stats?.exhibitionScore ?? 100,
    },
    personality: {
      primaryPersonalityId: primaryId,
      primaryVnName: primaryCfg?.vnName ?? primaryId,
      secondaryPersonalityId: secondaryId,
      secondaryVnName: secondaryCfg?.vnName ?? secondaryId,
      hiddenTraitId: hiddenId,
      hiddenTraitVnName: record.personality?.hiddenTraitUnlocked ? (hiddenCfg?.vnName ?? null) : null,
      hiddenTraitUnlocked: Boolean(record.personality?.hiddenTraitUnlocked),
      hiddenTraitProgress: hiddenProgress,
      vitalityAxis: record.personality?.vitalityAxis ?? 0,
      socialAxis: record.personality?.socialAxis ?? 0,
      temperamentLabel: record.personality?.temperamentLabel ?? 'Điềm đạm cân bằng',
      shortBehaviorDesc: primaryCfg?.gameplaySummary ?? '',
    },
    genetics,
    inAquariumId: record.aquariumPlacement?.aquariumId ?? null,
    equippedRelicCode,
    relicLevel,
    awakeningStars: Number(skillMeta?.awakeningStars ?? 0),
    isFavorite: Boolean(skillMeta?.isFavorite),
    isHuyenQuang: Boolean(
      (record.genetics?.patternGene as { isHuyenQuang?: boolean; mutation?: string | null } | null)?.isHuyenQuang ||
        String((record.genetics?.patternGene as { mutation?: string | null } | null)?.mutation ?? '').includes(
          'Huyền Quang',
        ),
    ),
  };
}
