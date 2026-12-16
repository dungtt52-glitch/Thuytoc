import type {
  BattleFormat,
  FishDto,
  FormationConfigDto,
  FormationLane,
  Rarity,
} from '@thuytoc/shared-types';
import { getAwakeningMultipliers, getRelicEffectiveBonuses } from './relics';

// ============================================================================
// UNIFIED FISH COMBAT POWER (CHIẾN LỰC CÁ — CP)
// Used identically across Server Defense Auto-Pick, Collection, Inspector,
// Full Fish Detail & Tactical Formation Board!
// ============================================================================

const RARITY_CP_BONUS: Record<Rarity, number> = {
  N: 0,
  R: 35,
  SR: 85,
  SSR: 175,
  UR: 310,
};

export interface FishCombatPowerInput {
  combatStats: {
    hp: number;
    atk: number;
    def: number;
    spd: number;
    crit: number;
    res: number;
  };
  level: number;
  rarity: Rarity;
  condition?: number;
  bond?: number;
  equippedRelicCode?: string | null;
  relicLevel?: number;
  awakeningStars?: number;
  personality?: { hiddenTraitUnlocked?: boolean } | null;
}

export function computeFishCombatPower(fish: FishCombatPowerInput): number {
  const relic = fish.equippedRelicCode
    ? getRelicEffectiveBonuses(fish.equippedRelicCode, fish.relicLevel ?? 0)
    : null;
  const condFactor = 0.88 + (Math.min(100, fish.condition ?? 85) / 100) * 0.16;
  const bondFactor = 1 + Math.min(0.12, ((fish.bond ?? 0) / 1000) * 0.12);

  const effHp = fish.combatStats.hp * condFactor * bondFactor * (1 + (relic?.hpPct ?? 0) / 100);
  const effAtk = fish.combatStats.atk * condFactor * bondFactor * (1 + (relic?.atkPct ?? 0) / 100);
  const effDef = fish.combatStats.def * condFactor * bondFactor * (1 + (relic?.defPct ?? 0) / 100);
  const effSpd = fish.combatStats.spd * (1 + (relic?.spdPct ?? 0) / 100);
  const effCrit = Math.min(72, fish.combatStats.crit + (relic?.critAdd ?? 0));
  const effRes = Math.min(72, fish.combatStats.res + (relic?.resAdd ?? 0));

  const stars = fish.awakeningStars ?? 0;
  const awk = getAwakeningMultipliers(stars);

  // Core stat power
  let cp =
    effHp * 0.55 +
    effAtk * 3.8 +
    effDef * 2.8 +
    effSpd * 2.1 +
    effCrit * 6.5 +
    effRes * 4.5 +
    fish.level * 18 +
    (RARITY_CP_BONUS[fish.rarity] ?? 0);

  // Skill amplification (Awakening stars + Relic +10)
  const skillBoostPct = awk.skillDmgBonusPct + (relic?.skillDmgBonusPct ?? 0);
  cp += effAtk * (skillBoostPct / 100) * 2.4;

  // Relic +3 Lifesteal & +6 Opening Shield value
  if (relic?.lifestealPct) cp += 95;
  if (relic?.startShieldPct) cp += Math.round(effHp * 0.24);

  // Unlocked hidden trait bonus
  if (fish.personality?.hiddenTraitUnlocked) cp += 80;

  return Math.max(100, Math.round(cp));
}

// ============================================================================
// 5 TACTICAL FORMATION SHAPES (3v3 & 5v5) + 3 SOLO STANCES (1v1)
// Coordinates are normalized inside Side A's half of the tactical board:
// xPct: 0.15 (Back/Left) -> 0.85 (Front/Right facing enemy)
// yPct: 0.16 (Top) -> 0.84 (Bottom)
// ============================================================================

export const FORMATIONS_5V5: FormationConfigDto[] = [
  {
    code: 'MUI_TEN',
    format: '5v5',
    vnName: 'Mũi Tên (1-2-2)',
    shortTag: '1-2-2',
    description: '1 Tiên Phong mũi nhọn mở đường, 2 Trung Quân giữ nhịp, 2 Hậu Vệ xả sát thương tối đa.',
    buffSummary: 'Tiên Phong +12% DEF · Hậu Vệ +10% ATK',
    accentHex: '#4bc6b1',
    buffs: { frontDefPct: 12, backAtkPct: 10 },
    slots: [
      { index: 0, lane: 'FRONT', label: '#1 Tiên Phong', xPct: 0.82, yPct: 0.50 },
      { index: 1, lane: 'MID', label: '#2 Trung Quân Trên', xPct: 0.50, yPct: 0.26 },
      { index: 2, lane: 'MID', label: '#3 Trung Quân Dưới', xPct: 0.50, yPct: 0.74 },
      { index: 3, lane: 'BACK', label: '#4 Hậu Vệ Trên', xPct: 0.19, yPct: 0.28 },
      { index: 4, lane: 'BACK', label: '#5 Hậu Vệ Dưới', xPct: 0.19, yPct: 0.72 },
    ],
  },
  {
    code: 'KHIEN_TUONG',
    format: '5v5',
    vnName: 'Khiên Tường (2-2-1)',
    shortTag: '2-2-1',
    description: '2 Tiên Phong dựng tường thép che chắn, bảo vệ tuyệt đối 1 Chủ Lực tuyến sau.',
    buffSummary: 'Toàn đội +10% DEF & +8% Max HP',
    accentHex: '#e5b857',
    buffs: { allDefPct: 10, allHpPct: 8 },
    slots: [
      { index: 0, lane: 'FRONT', label: '#1 Tiên Phong Trên', xPct: 0.81, yPct: 0.30 },
      { index: 1, lane: 'FRONT', label: '#2 Tiên Phong Dưới', xPct: 0.81, yPct: 0.70 },
      { index: 2, lane: 'MID', label: '#3 Trung Quân Trên', xPct: 0.49, yPct: 0.28 },
      { index: 3, lane: 'MID', label: '#4 Trung Quân Dưới', xPct: 0.49, yPct: 0.72 },
      { index: 4, lane: 'BACK', label: '#5 Chủ Lực Hậu Vệ', xPct: 0.19, yPct: 0.50 },
    ],
  },
  {
    code: 'CANH_EN',
    format: '5v5',
    vnName: 'Cánh Én (2-1-2)',
    shortTag: '2-1-2',
    description: 'Đội hình cơ động hai cánh kẹp chặt, ra đòn phủ đầu tốc độ & chí mạng cao.',
    buffSummary: 'Toàn đội +10% SPD & +6% CRIT',
    accentHex: '#e0765f',
    buffs: { allSpdPct: 10, allCritAdd: 6 },
    slots: [
      { index: 0, lane: 'FRONT', label: '#1 Cánh Trên', xPct: 0.81, yPct: 0.24 },
      { index: 1, lane: 'FRONT', label: '#2 Cánh Dưới', xPct: 0.81, yPct: 0.76 },
      { index: 2, lane: 'MID', label: '#3 Tâm Trận', xPct: 0.50, yPct: 0.50 },
      { index: 3, lane: 'BACK', label: '#4 Hậu Vệ Trên', xPct: 0.19, yPct: 0.26 },
      { index: 4, lane: 'BACK', label: '#5 Hậu Vệ Dưới', xPct: 0.19, yPct: 0.74 },
    ],
  },
  {
    code: 'SONG_LONG',
    format: '5v5',
    vnName: 'Song Long (1-3-1)',
    shortTag: '1-3-1',
    description: '3 cá Trung Quân xoay vòng kỹ năng, hồi máu & buff liên tục nuôi Chủ Lực.',
    buffSummary: 'Trung Quân +12 Nộ đầu trận & +10% HP/ATK',
    accentHex: '#63b4f0',
    buffs: { midStartEnergy: 12, midAtkPct: 10, midHpPct: 10 },
    slots: [
      { index: 0, lane: 'FRONT', label: '#1 Tiên Phong', xPct: 0.82, yPct: 0.50 },
      { index: 1, lane: 'MID', label: '#2 Trung Quân Trên', xPct: 0.50, yPct: 0.20 },
      { index: 2, lane: 'MID', label: '#3 Trung Quân Giữa', xPct: 0.50, yPct: 0.50 },
      { index: 3, lane: 'MID', label: '#4 Trung Quân Dưới', xPct: 0.50, yPct: 0.80 },
      { index: 4, lane: 'BACK', label: '#5 Hậu Vệ Chủ Lực', xPct: 0.18, yPct: 0.50 },
    ],
  },
  {
    code: 'NGU_HANH',
    format: '5v5',
    vnName: 'Ngũ Hành Trận',
    shortTag: 'Hoa Sen',
    description: 'Ngũ hành tương sinh ngũ vị hoa sen — công thủ toàn diện, kháng khống chế cực tốt.',
    buffSummary: 'Toàn đội +6% HP · +6% ATK · +6% DEF · +8% RES',
    accentHex: '#b38ef5',
    buffs: { allHpPct: 6, allAtkPct: 6, allDefPct: 6, allResAdd: 8 },
    slots: [
      { index: 0, lane: 'FRONT', label: '#1 Kim (Tiên Phong)', xPct: 0.82, yPct: 0.50 },
      { index: 1, lane: 'MID', label: '#2 Mộc (Tả Trung)', xPct: 0.56, yPct: 0.22 },
      { index: 2, lane: 'MID', label: '#3 Thủy (Hữu Trung)', xPct: 0.56, yPct: 0.78 },
      { index: 3, lane: 'BACK', label: '#4 Hỏa (Tả Hậu)', xPct: 0.21, yPct: 0.30 },
      { index: 4, lane: 'BACK', label: '#5 Thổ (Hữu Hậu)', xPct: 0.21, yPct: 0.70 },
    ],
  },
];

export const FORMATIONS_3V3: FormationConfigDto[] = [
  {
    code: 'MUI_TEN',
    format: '3v3',
    vnName: 'Mũi Tên (1-1-1)',
    shortTag: '1-1-1',
    description: 'Tam Tài chuẩn mực: Tiên Phong chặn đòn, Trung Quân điều nhịp, Hậu Vệ dứt điểm.',
    buffSummary: 'Tiên Phong +12% DEF · Hậu Vệ +10% ATK',
    accentHex: '#4bc6b1',
    buffs: { frontDefPct: 12, backAtkPct: 10 },
    slots: [
      { index: 0, lane: 'FRONT', label: '#1 Tiên Phong', xPct: 0.80, yPct: 0.50 },
      { index: 1, lane: 'MID', label: '#2 Trung Quân', xPct: 0.50, yPct: 0.28 },
      { index: 2, lane: 'BACK', label: '#3 Hậu Vệ', xPct: 0.22, yPct: 0.70 },
    ],
  },
  {
    code: 'KHIEN_TUONG',
    format: '3v3',
    vnName: 'Song Thủ (2-0-1)',
    shortTag: '2-0-1',
    description: '2 Tiên Phong che chắn toàn diện phía trước cho 1 Chủ Lực gánh đội phía sau.',
    buffSummary: 'Toàn đội +10% DEF & +8% Max HP',
    accentHex: '#e5b857',
    buffs: { allDefPct: 10, allHpPct: 8 },
    slots: [
      { index: 0, lane: 'FRONT', label: '#1 Tiên Phong Trên', xPct: 0.79, yPct: 0.30 },
      { index: 1, lane: 'FRONT', label: '#2 Tiên Phong Dưới', xPct: 0.79, yPct: 0.70 },
      { index: 2, lane: 'BACK', label: '#3 Hậu Vệ Chủ Lực', xPct: 0.23, yPct: 0.50 },
    ],
  },
  {
    code: 'CANH_EN',
    format: '3v3',
    vnName: 'Song Công (1-0-2)',
    shortTag: '1-0-2',
    description: '1 Tiên Phong mở giao tranh + 2 Sát Thủ tuyến sau áp đảo tốc độ & chí mạng.',
    buffSummary: 'Toàn đội +10% SPD & +6% CRIT',
    accentHex: '#e0765f',
    buffs: { allSpdPct: 10, allCritAdd: 6 },
    slots: [
      { index: 0, lane: 'FRONT', label: '#1 Tiên Phong', xPct: 0.80, yPct: 0.50 },
      { index: 1, lane: 'BACK', label: '#2 Hậu Vệ Trên', xPct: 0.24, yPct: 0.28 },
      { index: 2, lane: 'BACK', label: '#3 Hậu Vệ Dưới', xPct: 0.24, yPct: 0.72 },
    ],
  },
  {
    code: 'SONG_LONG',
    format: '3v3',
    vnName: 'Song Long (1-2-0)',
    shortTag: '1-2-0',
    description: 'Bộ đôi Trung Quân nổ kỹ năng cực sớm kết hợp 1 Tiên Phong ép sân.',
    buffSummary: 'Trung Quân +12 Nộ đầu trận & +10% HP/ATK',
    accentHex: '#63b4f0',
    buffs: { midStartEnergy: 12, midAtkPct: 10, midHpPct: 10 },
    slots: [
      { index: 0, lane: 'FRONT', label: '#1 Tiên Phong', xPct: 0.80, yPct: 0.50 },
      { index: 1, lane: 'MID', label: '#2 Trung Quân Trên', xPct: 0.44, yPct: 0.28 },
      { index: 2, lane: 'MID', label: '#3 Trung Quân Dưới', xPct: 0.44, yPct: 0.72 },
    ],
  },
  {
    code: 'NGU_HANH',
    format: '3v3',
    vnName: 'Tam Hợp Trận',
    shortTag: 'Cân Bằng',
    description: 'Thế tam giác vàng cân bằng tuyệt đối mọi chỉ số Công – Thủ – Kháng hiệu ứng.',
    buffSummary: 'Toàn đội +6% HP · +6% ATK · +6% DEF · +8% RES',
    accentHex: '#b38ef5',
    buffs: { allHpPct: 6, allAtkPct: 6, allDefPct: 6, allResAdd: 8 },
    slots: [
      { index: 0, lane: 'FRONT', label: '#1 Tiên Phong', xPct: 0.78, yPct: 0.50 },
      { index: 1, lane: 'MID', label: '#2 Trung Quân', xPct: 0.48, yPct: 0.74 },
      { index: 2, lane: 'BACK', label: '#3 Hậu Vệ', xPct: 0.24, yPct: 0.30 },
    ],
  },
];

export const FORMATIONS_1V1: FormationConfigDto[] = [
  {
    code: 'SOLO_CONG',
    format: '1v1',
    vnName: 'Thế Cường Công',
    shortTag: 'Công',
    description: 'Đơn đấu áp đảo sát thương, kết liễu nhanh kỳ phùng địch thủ.',
    buffSummary: 'Chủ Lực +10% ATK & +5% CRIT',
    accentHex: '#e0765f',
    buffs: { allAtkPct: 10, allCritAdd: 5 },
    slots: [{ index: 0, lane: 'FRONT', label: '#1 Chủ Lực Đơn Đấu', xPct: 0.56, yPct: 0.50 }],
  },
  {
    code: 'SOLO_THU',
    format: '1v1',
    vnName: 'Thế Bất Động',
    shortTag: 'Thủ',
    description: 'Tăng dày giáp & sinh lực, lấy nhu thắng cương bào mòn đối thủ.',
    buffSummary: 'Chủ Lực +14% DEF · +8% Max HP · +8% RES',
    accentHex: '#e5b857',
    buffs: { allDefPct: 14, allHpPct: 8, allResAdd: 8 },
    slots: [{ index: 0, lane: 'FRONT', label: '#1 Chủ Lực Đơn Đấu', xPct: 0.56, yPct: 0.50 }],
  },
  {
    code: 'SOLO_LINH_HOAT',
    format: '1v1',
    vnName: 'Thế Du Long',
    shortTag: 'Tốc',
    description: 'Chiếm tiên cơ tốc độ và tích Nộ cực sớm để tung chiêu trước.',
    buffSummary: 'Chủ Lực +12% SPD · +14 Nộ đầu trận',
    accentHex: '#4bc6b1',
    buffs: { allSpdPct: 12, midStartEnergy: 14, frontStartEnergy: 14 },
    slots: [{ index: 0, lane: 'FRONT', label: '#1 Chủ Lực Đơn Đấu', xPct: 0.56, yPct: 0.50 }],
  },
  {
    code: 'MUI_TEN',
    format: '1v1',
    vnName: 'Thế Toàn Diện',
    shortTag: 'Cân Bằng',
    description: 'Cân bằng Công – Thủ – Tốc độ ổn định cho mọi loài cá Việt.',
    buffSummary: 'Chủ Lực +6% HP · +6% ATK · +6% DEF · +5% SPD',
    accentHex: '#b38ef5',
    buffs: { allHpPct: 6, allAtkPct: 6, allDefPct: 6, allSpdPct: 5 },
    slots: [{ index: 0, lane: 'FRONT', label: '#1 Chủ Lực Đơn Đấu', xPct: 0.56, yPct: 0.50 }],
  },
];

export function getFormationsForFormat(format: BattleFormat): FormationConfigDto[] {
  if (format === '1v1') return FORMATIONS_1V1;
  if (format === '5v5') return FORMATIONS_5V5;
  return FORMATIONS_3V3;
}

export function getFormationConfig(
  format: BattleFormat,
  code?: string | null,
): FormationConfigDto {
  const list = getFormationsForFormat(format);
  if (code) {
    const found = list.find((f) => f.code === code);
    if (found) return found;
  }
  return list[0];
}

export function getFormatSlotCount(format: BattleFormat): 1 | 3 | 5 {
  if (format === '1v1') return 1;
  if (format === '5v5') return 5;
  return 3;
}

export function getDefaultFormationCode(format: BattleFormat): string {
  return format === '1v1' ? 'SOLO_CONG' : 'MUI_TEN';
}

export function getLaneForSlot(format: BattleFormat, code: string | null | undefined, slotIdx: number): FormationLane {
  const cfg = getFormationConfig(format, code);
  return cfg.slots[slotIdx]?.lane ?? (slotIdx === 0 ? 'FRONT' : slotIdx === cfg.slots.length - 1 ? 'BACK' : 'MID');
}
