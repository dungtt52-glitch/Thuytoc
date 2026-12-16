import { PersonalityId } from '@thuytoc/shared-types';
import type { FishDto } from '@thuytoc/shared-types';
import {
  getAwakeningMultipliers,
  getRelicEffectiveBonuses,
  getSpeciesById,
  PERSONALITY_MAP,
  RELIC_MAP,
} from '@thuytoc/game-data';

export interface SkillNumericSummary {
  activeName: string;
  activeTargetLabel: string;
  activeEffectFormula: string;
  activeEstimatedValue: string;
  activeStatusNote: string | null;
  passiveName: string;
  passiveEffectExact: string;
  basicAttackNote: string;
}

export interface EffectiveFishStats {
  hp: number;
  battleMaxHp: number;
  atk: number;
  def: number;
  spd: number;
  crit: number;
  res: number;
  relicName: string | null;
  relicLevel: number;
  relicUnlockedAffixes: string[];
  relicSkillDmgBonusPct: number;
  relicBonusMap: {
    hpPct: number;
    atkPct: number;
    defPct: number;
    spdPct: number;
    critAdd: number;
    resAdd: number;
    exhibitionBonusPct: number;
  };
}

export function computeEffectiveFishStats(
  fish: Pick<FishDto, 'combatStats' | 'equippedRelicCode' | 'relicLevel'>,
): EffectiveFishStats {
  const relicCfg = fish.equippedRelicCode ? RELIC_MAP[fish.equippedRelicCode] : null;
  const relic = fish.equippedRelicCode
    ? getRelicEffectiveBonuses(fish.equippedRelicCode, fish.relicLevel ?? 0)
    : null;
  const hp = Math.round(fish.combatStats.hp * (1 + (relic?.hpPct ?? 0) / 100));
  const atk = Math.round(fish.combatStats.atk * (1 + (relic?.atkPct ?? 0) / 100));
  const def = Math.round(fish.combatStats.def * (1 + (relic?.defPct ?? 0) / 100));
  const spd = Math.round(fish.combatStats.spd * (1 + (relic?.spdPct ?? 0) / 100));
  const crit = Math.min(68, fish.combatStats.crit + (relic?.critAdd ?? 0));
  const res = Math.min(68, fish.combatStats.res + (relic?.resAdd ?? 0));
  const battleMaxHp = Math.round(hp * 2.15);

  return {
    hp,
    battleMaxHp,
    atk,
    def,
    spd,
    crit,
    res,
    relicName: relicCfg?.vnName ?? null,
    relicLevel: relic?.level ?? 0,
    relicUnlockedAffixes: relic?.unlockedAffixes ?? [],
    relicSkillDmgBonusPct: relic?.skillDmgBonusPct ?? 0,
    relicBonusMap: {
      hpPct: relic?.hpPct ?? 0,
      atkPct: relic?.atkPct ?? 0,
      defPct: relic?.defPct ?? 0,
      spdPct: relic?.spdPct ?? 0,
      critAdd: relic?.critAdd ?? 0,
      resAdd: relic?.resAdd ?? 0,
      exhibitionBonusPct: relic?.exhibitionBonusPct ?? 0,
    },
  };
}

/**
 * Trả về mô tả kỹ năng Chủ động & Bị động với đúng công thức % và con số ước tính thật từ battle.ts!
 */
export function getDetailedFishSkills(
  fish: Pick<FishDto, 'speciesId' | 'combatStats' | 'equippedRelicCode' | 'relicLevel' | 'awakeningStars' | 'personality'>,
): SkillNumericSummary {
  const sp = getSpeciesById(fish.speciesId);
  const eff = computeEffectiveFishStats(fish);
  const awaken = getAwakeningMultipliers(fish.awakeningStars ?? 0);
  const skillBoostMult = 1 + (awaken.skillDmgBonusPct + eff.relicSkillDmgBonusPct) / 100;
  const friendlyMult = fish.personality.primaryPersonalityId === PersonalityId.FRIENDLY ? 1.18 : 1.0;
  const estDmg = (mult: number) => Math.round(eff.atk * mult * skillBoostMult);
  const estBasic = (mult: number) => Math.round(eff.atk * mult);
  const estHp = (pct: number, useFriendly = false) =>
    Math.round(eff.battleMaxHp * pct * (useFriendly ? friendlyMult : 1));
  const energyGain = fish.personality.primaryPersonalityId === PersonalityId.INTELLIGENT ? 34 : 28;
  const awakenNote =
    awaken.skillDmgBonusPct > 0 || eff.relicSkillDmgBonusPct > 0
      ? ` (đã khuếch đại +${awaken.skillDmgBonusPct + eff.relicSkillDmgBonusPct}% ST Kỹ năng)`
      : '';
  const basicAttackNote = `Đánh thường gây 88% ATK (~${estBasic(0.88)} ST gốc) và hồi +${energyGain} Nộ. Đủ 100 Nộ tự tung kỹ năng Chủ động${awakenNote}.`;

  switch (fish.speciesId) {
    case 'vn_lia_thia':
      return {
        activeName: sp.activeSkill.vnName,
        activeTargetLabel: '1 mục tiêu địch',
        activeEffectFormula: 'Gây 156% ATK sát thương đơn mục tiêu',
        activeEstimatedValue: `~${estDmg(1.56)} ST gốc`,
        activeStatusNote: 'Gây Xuất huyết 3 lượt (mất 3.5% Max HP địch/lượt)',
        passiveName: sp.passiveSkill.vnName,
        passiveEffectExact: 'Khi HP bản thân tụt dưới 50%, tăng trực tiếp +15% CRIT (tỷ lệ Chí mạng 150% ST).',
        basicAttackNote,
      };
    case 'vn_ca_vang':
      return {
        activeName: sp.activeSkill.vnName,
        activeTargetLabel: '1 đồng minh thấp máu nhất',
        activeEffectFormula: `Hồi phục ${Math.round(22 * friendlyMult)}% Max HP mục tiêu`,
        activeEstimatedValue: `~+${estHp(0.22, true)} HP`,
        activeStatusNote: 'Tịnh hóa xóa sạch Xuất huyết & Phá Giáp trên mục tiêu',
        passiveName: sp.passiveSkill.vnName,
        passiveEffectExact: 'Hào quang bảo hộ giảm sát thương Chí mạng địch đánh vào toàn đội từ 150% xuống 138%.',
        basicAttackNote,
      };
    case 'vn_ca_tre':
      return {
        activeName: sp.activeSkill.vnName,
        activeTargetLabel: '2 mục tiêu địch',
        activeEffectFormula: 'Quét 118% ATK lên mỗi mục tiêu (tối đa 2 địch)',
        activeEstimatedValue: `~${estDmg(1.18)} ST × 2 địch`,
        activeStatusNote: 'Hút máu hồi cho bản thân bằng 35% tổng sát thương thực gây ra',
        passiveName: sp.passiveSkill.vnName,
        passiveEffectExact: `Đầu mỗi lượt tự hồi 2.5% Max HP (~+${estHp(0.025)} HP/lượt) liên tục suốt trận.`,
        basicAttackNote,
      };
    case 'vn_ca_loc':
      return {
        activeName: sp.activeSkill.vnName,
        activeTargetLabel: '1 mục tiêu địch',
        activeEffectFormula: 'Đớp bộc phát 156% ATK sát thương đơn mục tiêu',
        activeEstimatedValue: `~${estDmg(1.56)} ST gốc`,
        activeStatusNote: 'Có tỷ lệ gây Choáng 1 lượt (bỏ lượt địch, tính theo kháng RES địch)',
        passiveName: sp.passiveSkill.vnName,
        passiveEffectExact: 'Tăng +18% sát thương cuối cùng lên mục tiêu có SPD chậm hơn hoặc đang bị Phá Giáp.',
        basicAttackNote,
      };
    case 'vn_ro_dong':
      return {
        activeName: sp.activeSkill.vnName,
        activeTargetLabel: 'Bản thân + 1 địch',
        activeEffectFormula: `Tạo Giáp ${Math.round(24 * friendlyMult)}% Max HP + phản công 115% ATK`,
        activeEstimatedValue: `Giáp +${estHp(0.24, true)} • ~${estDmg(1.15)} ST`,
        activeStatusNote: 'Giáp hấp thụ sát thương trực tiếp trước khi trừ máu',
        passiveName: sp.passiveSkill.vnName,
        passiveEffectExact: `Khi HP tụt dưới 20%, tự động kích hoạt hồi +18% Max HP (~+${estHp(0.18)} HP, 1 lần/trận).`,
        basicAttackNote,
      };
    case 'vn_ca_sac':
      return {
        activeName: sp.activeSkill.vnName,
        activeTargetLabel: '1 mục tiêu địch',
        activeEffectFormula: 'Gây 138% ATK sát thương xoáy nước',
        activeEstimatedValue: `~${estDmg(1.38)} ST gốc`,
        activeStatusNote: 'Áp đặt Phá Giáp -25% DEF lên mục tiêu trong 3 lượt',
        passiveName: sp.passiveSkill.vnName,
        passiveEffectExact: 'Mọi đòn kỹ năng giữ áp lực Phá Giáp -25% DEF, mở đường cho đồng minh kết liễu nhanh.',
        basicAttackNote,
      };
    case 'vn_ca_bong':
      return {
        activeName: sp.activeSkill.vnName,
        activeTargetLabel: '1 mục tiêu địch',
        activeEffectFormula: 'Gây 138% ATK sát thương cát xoáy tầng đáy',
        activeEstimatedValue: `~${estDmg(1.38)} ST gốc`,
        activeStatusNote: 'Áp đặt Phá Giáp -25% DEF trong 3 lượt',
        passiveName: sp.passiveSkill.vnName,
        passiveEffectExact: 'Giảm trực tiếp 20% mọi sát thương nhận vào trong 6 lượt đầu trận (12 giây đầu).',
        basicAttackNote,
      };
    case 'vn_bay_mau':
      return {
        activeName: sp.activeSkill.vnName,
        activeTargetLabel: 'Toàn đội hình đồng minh (3 cá)',
        activeEffectFormula: `Hồi ${Math.round(14 * friendlyMult)}% Max HP cho toàn đội`,
        activeEstimatedValue: `~+${estHp(0.14, true)} HP cả đội`,
        activeStatusNote: 'Tiếp thêm +18 Nộ tức thì cho tất cả đồng minh để tung kỹ năng sớm',
        passiveName: sp.passiveSkill.vnName,
        passiveEffectExact: 'Đẩy nhanh vòng quay kỹ năng toàn đội nhờ tốc độ cơ bản cao và tiếp Nộ liên tục.',
        basicAttackNote,
      };
    case 'vn_ca_chep':
      return {
        activeName: sp.activeSkill.vnName,
        activeTargetLabel: 'Toàn đội hình địch (AoE 3 mục tiêu)',
        activeEffectFormula: 'Quét 105% ATK lên toàn bộ địch + tăng +15% ATK cả đội (3 lượt)',
        activeEstimatedValue: `~${estDmg(1.05)} ST mỗi địch`,
        activeStatusNote: 'Tích +1 tầng Long Khí (+5% ATK vĩnh viễn mỗi tầng, tối đa 5 tầng = +25% ATK)',
        passiveName: sp.passiveSkill.vnName,
        passiveEffectExact: 'Càng đánh dài càng mạnh: mỗi lần tung kỹ năng cộng dồn +5% ATK (tối đa +25% ATK).',
        basicAttackNote,
      };
    case 'vn_thien_duong':
      return {
        activeName: sp.activeSkill.vnName,
        activeTargetLabel: '1 mục tiêu địch + Bản thân',
        activeEffectFormula: 'Gây 138% ATK + tự tạo Giáp 12% Max HP',
        activeEstimatedValue: `~${estDmg(1.38)} ST • Giáp +${estHp(0.12)}`,
        activeStatusNote: 'Áp đặt Phá Giáp -25% DEF lên địch trong 3 lượt',
        passiveName: sp.passiveSkill.vnName,
        passiveEffectExact: 'Công thủ toàn diện: vừa phá giáp tuyến đầu địch vừa tự tạo lớp khiên trụ giao tranh.',
        basicAttackNote,
      };
    case 'vn_tai_tuong':
      return {
        activeName: sp.activeSkill.vnName,
        activeTargetLabel: 'Toàn đội hình đồng minh (3 cá)',
        activeEffectFormula: `Bọc Giáp ${Math.round(18 * friendlyMult)}% Max HP + hồi 6% Max HP cho cả đội`,
        activeEstimatedValue: `Giáp +${estHp(0.18, true)} • +${estHp(0.06)} HP`,
        activeStatusNote: 'Khiên nước toàn đội giảm mạnh sát thương dồn từ các kỹ năng diện rộng',
        passiveName: sp.passiveSkill.vnName,
        passiveEffectExact: 'Thể lực nền rất cao giúp lượng Giáp nước % Max HP che chắn bền bỉ cho cả đội.',
        basicAttackNote,
      };
    case 'vn_chach_lau':
      return {
        activeName: sp.activeSkill.vnName,
        activeTargetLabel: '2 mục tiêu địch',
        activeEffectFormula: 'Lướt điện xuyên 2 địch gây 124% ATK mỗi mục tiêu',
        activeEstimatedValue: `~${estDmg(1.24)} ST × 2 địch`,
        activeStatusNote: 'Gây Xuất huyết 3 lượt (mất 3.5% Max HP/lượt) lên cả 2 mục tiêu',
        passiveName: sp.passiveSkill.vnName,
        passiveEffectExact: 'Tăng +20% sát thương khi tấn công các mục tiêu đang chịu hiệu ứng Xuất huyết.',
        basicAttackNote,
      };
    case 'vn_ca_that_lat':
      return {
        activeName: sp.activeSkill.vnName,
        activeTargetLabel: '1 mục tiêu địch',
        activeEffectFormula: 'Chém bạc chuẩn xác 156% ATK đơn mục tiêu',
        activeEstimatedValue: `~${estDmg(1.56)} ST gốc`,
        activeStatusNote: 'Dễ kích hoạt đòn Chí mạng 150% ST khi địch dưới 60% HP',
        passiveName: sp.passiveSkill.vnName,
        passiveEffectExact: 'Tăng +16% CRIT lên mục tiêu dưới 60% HP; mỗi đòn Chí mạng tự hồi ngay +15 Nộ.',
        basicAttackNote,
      };
    case 'vn_ca_dieu_hong':
      return {
        activeName: sp.activeSkill.vnName,
        activeTargetLabel: 'Toàn đội hình đồng minh (3 cá)',
        activeEffectFormula: `Hồi ${Math.round(16 * friendlyMult)}% Max HP cho toàn đội`,
        activeEstimatedValue: `~+${estHp(0.16, true)} HP cả đội`,
        activeStatusNote: 'Tăng +15% ATK cho tất cả đồng minh trong 3 lượt',
        passiveName: sp.passiveSkill.vnName,
        passiveEffectExact: 'Vừa duy trì máu ổn định cả đội vừa khuếch đại sức tấn công cho các đồng minh chủ lực.',
        basicAttackNote,
      };
    case 'vn_ca_rong':
      return {
        activeName: sp.activeSkill.vnName,
        activeTargetLabel: 'Toàn đội hình địch (AoE 3 mục tiêu)',
        activeEffectFormula: 'Phóng sóng rồng 116% ATK toàn địch + tự bọc Giáp 15% Max HP',
        activeEstimatedValue: `~${estDmg(1.16)} ST/địch • Giáp +${estHp(0.15)}`,
        activeStatusNote: 'Tích +1 tầng Long Khí (+5% ATK vĩnh viễn mỗi tầng, tối đa 5 tầng = +25% ATK)',
        passiveName: sp.passiveSkill.vnName,
        passiveEffectExact: 'Tích lũy uy áp Long Khí qua từng lần tung chiêu, càng cuối trận sức công phá càng áp đảo.',
        basicAttackNote,
      };
    default:
      return {
        activeName: sp.activeSkill.vnName,
        activeTargetLabel: '1 mục tiêu địch',
        activeEffectFormula: 'Gây 138% ATK sát thương',
        activeEstimatedValue: `~${estDmg(1.38)} ST`,
        activeStatusNote: null,
        passiveName: sp.passiveSkill.vnName,
        passiveEffectExact: sp.passiveSkill.description,
        basicAttackNote,
      };
  }
}

export interface PersonalityGuideEntry {
  personalityId: PersonalityId;
  vnName: string;
  enName: string;
  shortDesc: string;
  battleImpact: string;
  careImpact: string;
  exhibitionImpact: string;
  tankBehavior: string;
}

const BATTLE_REAL_IMPACTS: Record<PersonalityId, string> = {
  [PersonalityId.AGGRESSIVE]: '+12% ATK, -6% DEF • Ưu tiên nhắm kẻ địch có ATK cao nhất.',
  [PersonalityId.SHY]: 'Giảm 15% sát thương nhận vào khi HP tụt dưới 50% • Đánh an toàn tuyến đầu.',
  [PersonalityId.ENERGETIC]: '+14% SPD (tốc độ ra đòn nhanh vượt trội, tích Nộ sớm).',
  [PersonalityId.CALM]: '+8% DEF & +10% RES (kháng Choáng/Hiệu ứng xấu cực tốt).',
  [PersonalityId.CURIOUS]: 'Đổi mục tiêu linh hoạt gây rối loạn tuyến sau đối thủ.',
  [PersonalityId.FRIENDLY]: '+18% hiệu lực kỹ năng Hồi máu & Tạo Giáp hỗ trợ đồng đội.',
  [PersonalityId.TERRITORIAL]: '+14% sát thương khi giao chiến với địch cùng tầng bơi (Mặt / Giữa / Đáy).',
  [PersonalityId.GLUTTONOUS]: '+12% Max HP + tự hút máu hồi 8% sát thương gây ra mỗi đòn.',
  [PersonalityId.RESILIENT]: '+16% DEF & +8% RES — cực kỳ lỳ đòn ở vị trí chống chịu.',
  [PersonalityId.PROUD]: '+6% ATK & +8% CRIT • Tự tôn thách đấu mục tiêu nhiều HP nhất.',
  [PersonalityId.ALERT]: '+8% SPD & +6% CRIT • Ưu tiên triệt hạ kẻ địch sắp đầy Nộ nhất.',
  [PersonalityId.INTELLIGENT]: 'Khởi đầu trận với 35 Nộ (thay vì 20), mỗi đòn hồi +34 Nộ (thay vì 28) • Chuyên kết liễu địch thấp máu nhất.',
};

const EXHIBITION_REAL_IMPACTS: Record<PersonalityId, string> = {
  [PersonalityId.PROUD]: '+22% điểm Triển lãm (Vua sân khấu khoe vây!).',
  [PersonalityId.FRIENDLY]: '+14% điểm Triển lãm (bơi sát kính giao lưu duyên dáng).',
  [PersonalityId.CALM]: '+12% điểm Triển lãm (dáng bơi chuẩn mực thanh tao).',
  [PersonalityId.INTELLIGENT]: '+10% điểm Triển lãm (biểu diễn nhịp nhàng theo ánh sáng).',
  [PersonalityId.CURIOUS]: '+7% điểm Triển lãm (phong thái sinh động thu hút).',
  [PersonalityId.ENERGETIC]: '+7% điểm Triển lãm (tạo sức sống mạnh mẽ).',
  [PersonalityId.SHY]: '-4% điểm Triển lãm (hơi rụt rè ánh đèn, nên tăng Gắn kết).',
  [PersonalityId.AGGRESSIVE]: '-5% điểm Triển lãm (thiên về thực chiến Đấu trường).',
  [PersonalityId.TERRITORIAL]: 'Chuẩn 100% điểm Triển lãm (ổn định).',
  [PersonalityId.GLUTTONOUS]: 'Chuẩn 100% điểm Triển lãm (ổn định).',
  [PersonalityId.RESILIENT]: 'Chuẩn 100% điểm Triển lãm (ổn định).',
  [PersonalityId.ALERT]: 'Chuẩn 100% điểm Triển lãm (ổn định).',
};

const TANK_BEHAVIOR_DESC: Record<PersonalityId, string> = {
  [PersonalityId.AGGRESSIVE]: 'Bơi lao nhanh (1.22×), tranh mồi mạnh; gõ kính sẽ phồng mang thách thức.',
  [PersonalityId.SHY]: 'Thích nấp gần bụi cây/chum gốm; gõ kính sẽ giật mình lẩn sâu xuống đáy.',
  [PersonalityId.ENERGETIC]: 'Bơi lượn tốc độ cao nhất (1.32×), mau đói hơn (+20%) nhưng rất nhanh thân chủ.',
  [PersonalityId.CALM]: 'Bơi khoan thai (0.84×), chịu biến động chất lượng nước tốt, làm dịu mâu thuẫn trong hồ.',
  [PersonalityId.CURIOUS]: 'Bán kính tò mò rộng nhất — thích bơi sát theo con trỏ chuột & gõ kính chạy lại xem ngay.',
  [PersonalityId.FRIENDLY]: 'Bơi theo đàn với bạn hồ, dễ kết bạn Thân thiện và tăng điểm Gắn kết nhanh (+25%).',
  [PersonalityId.TERRITORIAL]: 'Giữ góc lãnh thổ gần lũa/đá, dễ xung khắc nếu bể quá chật; gõ kính sẽ phồng mang.',
  [PersonalityId.GLUTTONOUS]: 'Đớp mồi gấp 1.3× và cực vui khi cho ăn; gõ kính sẽ lao lên mặt nước đòi ăn.',
  [PersonalityId.RESILIENT]: 'Kháng stress môi trường tốt nhất (ít giảm sức khỏe khi nước đục/lệch nhiệt).',
  [PersonalityId.PROUD]: 'Chuộng nước sạch >85% và thức ăn Sắc tố; gõ kính sẽ xòe vây khoe dáng.',
  [PersonalityId.ALERT]: 'Cảnh giác cao độ, phản xạ nhanh, gõ kính sẽ lập tức né tránh an toàn.',
  [PersonalityId.INTELLIGENT]: 'Bơi theo con trỏ khi tương tác, né xung đột tốt và mở khóa Tính cách Ẩn nhanh (+25%).',
};

export function getPersonalityGuideEntry(id: PersonalityId): PersonalityGuideEntry {
  const cfg = PERSONALITY_MAP[id];
  return {
    personalityId: id,
    vnName: cfg.vnName,
    enName: cfg.enName,
    shortDesc: cfg.shortDesc,
    battleImpact: BATTLE_REAL_IMPACTS[id],
    careImpact: cfg.gameplaySummary,
    exhibitionImpact: EXHIBITION_REAL_IMPACTS[id],
    tankBehavior: TANK_BEHAVIOR_DESC[id],
  };
}
