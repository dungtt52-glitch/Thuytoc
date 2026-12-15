import {
  PersonalityBehaviorVector,
  PersonalityId,
  RelationshipStatus,
} from '@thuytoc/shared-types';
import { getSpeciesById, PERSONALITY_MAP } from '@thuytoc/game-data';

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Kết hợp Tính cách chính (100%) + Tính cách phụ (40%) thành vector hành vi hiệu dụng.
 */
export function computeEffectiveBehavior(
  primaryId: PersonalityId,
  secondaryId: PersonalityId,
): PersonalityBehaviorVector {
  const p = PERSONALITY_MAP[primaryId].behavior;
  const s = PERSONALITY_MAP[secondaryId].behavior;
  const blend = (a: number, b: number) => Number((a * 0.72 + b * 0.28).toFixed(3));
  return {
    feedingAffinity: blend(p.feedingAffinity, s.feedingAffinity),
    hungerRateMult: blend(p.hungerRateMult, s.hungerRateMult),
    careBondMult: blend(p.careBondMult, s.careBondMult),
    waterStressSensitivity: blend(p.waterStressSensitivity, s.waterStressSensitivity),
    swimSpeedMult: blend(p.swimSpeedMult, s.swimSpeedMult),
    curiosityRadius: Math.round(blend(p.curiosityRadius, s.curiosityRadius)),
    hidingTendency: blend(p.hidingTendency, s.hidingTendency),
    aggressionWeight: blend(p.aggressionWeight, s.aggressionWeight),
    schoolingFactor: blend(p.schoolingFactor, s.schoolingFactor),
    skillGrowthMult: blend(p.skillGrowthMult, s.skillGrowthMult),
    exhibitionMult: blend(p.exhibitionMult, s.exhibitionMult),
    battleTargetPolicy: p.battleTargetPolicy,
    battleStatNotes: p.battleStatNotes,
  };
}

/**
 * Khí chất hiện tại luôn bị giới hạn trôi trong biên độ ±maxDrift (±45) quanh điểm neo bẩm sinh,
 * đảm bảo cá có thể thay đổi sắc thái tâm lý nhưng không biến thành tính cách khác hoàn toàn.
 */
export function applyBoundedTemperamentDrift(
  primaryId: PersonalityId,
  currentVitality: number,
  currentSocial: number,
  deltaVitality: number,
  deltaSocial: number,
): { vitalityAxis: number; socialAxis: number; temperamentLabel: string } {
  const cfg = PERSONALITY_MAP[primaryId];
  const minV = clamp(cfg.baseVitality - cfg.maxDrift, -100, 100);
  const maxV = clamp(cfg.baseVitality + cfg.maxDrift, -100, 100);
  const minS = clamp(cfg.baseSocial - cfg.maxDrift, -100, 100);
  const maxS = clamp(cfg.baseSocial + cfg.maxDrift, -100, 100);

  const vitalityAxis = Number(clamp(currentVitality + deltaVitality, minV, maxV).toFixed(1));
  const socialAxis = Number(clamp(currentSocial + deltaSocial, minS, maxS).toFixed(1));

  return {
    vitalityAxis,
    socialAxis,
    temperamentLabel: deriveTemperamentLabel(vitalityAxis, socialAxis),
  };
}

export function deriveTemperamentLabel(vitality: number, social: number): string {
  if (vitality >= 25 && social >= 20) return 'Hứng khởi hòa hợp';
  if (vitality >= 25 && social <= -20) return 'Sục sôi cảnh giác';
  if (vitality >= 15 && social > -20) return 'Tự tin sáng nước';
  if (vitality <= -25 && social <= -15) return 'Rụt rè căng thẳng';
  if (vitality <= -20) return 'Trầm lắng nghỉ ngơi';
  if (social >= 25) return 'Hòa hợp ấm áp';
  if (social <= -25) return 'Dè chừng phòng thủ';
  return 'Điềm đạm cân bằng';
}

export interface PairCompatibilityInput {
  speciesA: string;
  personalityA: PersonalityId;
  speciesB: string;
  personalityB: PersonalityId;
  hidingSpots: number;
  densityRatio: number; // 0..1.5
}

/**
 * Tính điểm hòa hợp giữa 2 cá thể trong cùng một hồ (-100..+100).
 * Phản ánh cả tính cách (Aggressive vs Shy, Friendly/Calm bonus, Intelligent né xung đột)
 * lẫn bản năng sinh học (cá săn mồi lớn nuôi chung cá nhỏ khi thiếu cây trú ẩn).
 */
export function computeFishPairCompatibility(input: PairCompatibilityInput): {
  affinityScore: number;
  status: RelationshipStatus;
} {
  let score = 15;
  const pA = input.personalityA;
  const pB = input.personalityB;
  const spA = getSpeciesById(input.speciesA);
  const spB = getSpeciesById(input.speciesB);

  const pair = new Set([pA, pB]);

  // Positive personality synergies
  if (pA === PersonalityId.FRIENDLY || pB === PersonalityId.FRIENDLY) score += 24;
  if (pA === PersonalityId.CALM || pB === PersonalityId.CALM) score += 16;

  // Aggressive / Territorial conflicts
  if (pA === PersonalityId.AGGRESSIVE && pB === PersonalityId.AGGRESSIVE) score -= 45;
  if (pair.has(PersonalityId.AGGRESSIVE) && pair.has(PersonalityId.SHY)) score -= 42;
  if (pA === PersonalityId.TERRITORIAL && pB === PersonalityId.TERRITORIAL && spA.careConfig.swimLayer === spB.careConfig.swimLayer) {
    score -= 36;
  }

  // Intelligent fish avoids conflict by -40%
  if (pair.has(PersonalityId.INTELLIGENT) && score < 15) {
    score = Math.round(15 - (15 - score) * 0.6);
  }

  // Natural predation / size incompatibility (e.g., Cá Lóc LARGE + Cá Bảy Màu SMALL)
  const predatorVsPrey =
    (spA.careConfig.predatoryRisk >= 7 && spB.careConfig.sizeClass === 'SMALL') ||
    (spB.careConfig.predatoryRisk >= 7 && spA.careConfig.sizeClass === 'SMALL');
  if (predatorVsPrey) {
    score -= 70;
  }

  // Tank ecology & hiding spots mitigation
  if (input.hidingSpots >= 3 && score < 20) {
    score += Math.min(20, input.hidingSpots * 4);
  }
  if (input.densityRatio > 0.9) {
    score -= Math.round((input.densityRatio - 0.9) * 55);
  }

  const affinityScore = clamp(Math.round(score), -100, 100);
  let status = RelationshipStatus.NEUTRAL;
  if (affinityScore >= 35) status = RelationshipStatus.FRIENDLY;
  else if (affinityScore <= -70) status = RelationshipStatus.INCOMPATIBLE;
  else if (affinityScore <= -35) status = RelationshipStatus.RIVAL;

  return { affinityScore, status };
}
