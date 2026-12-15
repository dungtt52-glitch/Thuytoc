import {
  ExhibitionScoreBreakdownDto,
  PersonalityId,
  Rarity,
} from '@thuytoc/shared-types';
import { getSpeciesById, RELIC_MAP } from '@thuytoc/game-data';

const RARITY_BASE_BEAUTY: Record<Rarity, number> = {
  [Rarity.N]: 115,
  [Rarity.R]: 145,
  [Rarity.SR]: 185,
  [Rarity.SSR]: 230,
  [Rarity.UR]: 280,
};

/**
 * Pure server-authoritative Fish Beauty Exhibition scoring engine (PHẦN 4A).
 * Tính cách Kiêu sa, Thân thiện, Điềm tĩnh mang lại ưu thế thẩm mỹ rõ rệt,
 * đồng thời cá độ hiếm N/R được nuôi chăm chuốt, gắn kết cao & thế hệ lai tạo đẹp
 * hoàn toàn có thể đạt hạng S / S+ (không phụ thuộc tuyệt đối vào độ hiếm).
 */
export function evaluateFishExhibition(input: {
  speciesId: string;
  variantCode: string;
  rarity: Rarity;
  colorVibrancy: number; // 0..100
  condition: number; // 0..100
  mood: number; // 0..100
  bond: number; // 0..1000
  generation: number; // 0..n
  primaryPersonalityId: PersonalityId;
  hiddenTraitUnlocked: boolean;
  aquariumEcologyScore: number; // 0..100
  equippedRelicCode?: string | null;
  isHuyenQuang?: boolean;
}): ExhibitionScoreBreakdownDto {
  const sp = getSpeciesById(input.speciesId);
  const variant = sp.variants.find((v) => v.code === input.variantCode) ?? sp.variants[0];

  // Rare morph variants (lower rarityWeight) receive higher aesthetic appreciation
  const variantBonus = variant.rarityWeight <= 15 ? 75 : variant.rarityWeight <= 35 ? 40 : 15;
  const speciesEleganceBonus =
    input.speciesId === 'vn_ca_vang' ||
    input.speciesId === 'vn_ca_dieu_hong' ||
    input.speciesId === 'vn_ca_rong' ||
    input.speciesId === 'vn_lia_thia'
      ? 30
      : 10;
  const rarityBeautyPts = Math.round(RARITY_BASE_BEAUTY[input.rarity] + variantBonus + speciesEleganceBonus);

  const vibrancyConditionPts = Math.round(
    input.colorVibrancy * 1.45 + input.condition * 0.95 + input.mood * 0.65,
  );

  const bondHarmonyPts = Math.round((input.bond / 1000) * 165 + (input.aquariumEcologyScore / 100) * 55);

  const geneticsLineagePts = Math.round(
    Math.min(90, input.generation * 26) + (input.hiddenTraitUnlocked ? 65 : 0),
  );

  // Personality Exhibition Impact (PHẦN 4A: observable gameplay differentiation)
  let personalityMult = 1.0;
  let personalityNote = 'Phong thái ổn định trước ban giám khảo.';
  switch (input.primaryPersonalityId) {
    case PersonalityId.PROUD:
      personalityMult = 1.22;
      personalityNote = 'Tính cách Kiêu sa xòe vây khoe sắc lộng lẫy (+22% điểm Triển lãm)!';
      break;
    case PersonalityId.FRIENDLY:
      personalityMult = 1.14;
      personalityNote = 'Tính cách Thân thiện bơi sát kính giao lưu duyên dáng (+14%).';
      break;
    case PersonalityId.CALM:
      personalityMult = 1.12;
      personalityNote = 'Tính cách Điềm tĩnh giữ dáng bơi thanh tao chuẩn mực (+12%).';
      break;
    case PersonalityId.INTELLIGENT:
      personalityMult = 1.10;
      personalityNote = 'Tính cách Thông minh biểu diễn nhịp nhàng theo ánh đèn (+10%).';
      break;
    case PersonalityId.CURIOUS:
    case PersonalityId.ENERGETIC:
      personalityMult = 1.07;
      personalityNote = 'Phong thái linh hoạt tạo sức sống thu hút (+7%).';
      break;
    case PersonalityId.SHY:
      personalityMult = 0.96;
      personalityNote = 'Hơi nhút nhát trước ánh đèn triển lãm (-4%, nên tăng Gắn kết).';
      break;
    case PersonalityId.AGGRESSIVE:
      personalityMult = 0.95;
      personalityNote = 'Hơi hung hăng khi trình diễn (-5%, mạnh hơn ở Đấu trường).';
      break;
    default:
      break;
  }

  const relicCfg = input.equippedRelicCode ? RELIC_MAP[input.equippedRelicCode] : null;
  const relicMult = relicCfg ? 1 + relicCfg.exhibitionBonusPct / 100 : 1.0;
  const shinyMult = input.isHuyenQuang ? 1.12 : 1.0;

  const rawSubtotal = rarityBeautyPts + vibrancyConditionPts + bondHarmonyPts + geneticsLineagePts;
  const totalScore = Math.max(100, Math.round(rawSubtotal * personalityMult * relicMult * shinyMult));
  const personalityBonusPts = totalScore - rawSubtotal;

  const grade: ExhibitionScoreBreakdownDto['grade'] =
    totalScore >= 820
      ? 'S+'
      : totalScore >= 680
        ? 'S'
        : totalScore >= 540
          ? 'A'
          : totalScore >= 400
            ? 'B'
            : 'C';

  return {
    totalScore,
    grade,
    rarityBeautyPts,
    vibrancyConditionPts,
    bondHarmonyPts,
    personalityBonusPts,
    personalityNote,
    geneticsLineagePts,
  };
}
