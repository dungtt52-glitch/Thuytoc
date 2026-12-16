import {
  BattleCombatantSnapshot,
  BattleEventDto,
  BattleFormat,
  BattleMode,
  FormationBuffSpec,
  PersonalityId,
  Rarity,
  TeamSynergyDto,
} from '@thuytoc/shared-types';
import {
  getDefaultFormationCode,
  getFormationConfig,
  getSpeciesById,
  PERSONALITY_MAP,
} from '@thuytoc/game-data';
import { CAMPAIGN_STAGES, CampaignEnemyBlueprint, evaluateTeamSynergies } from './campaign';
import { SeededPrng } from './prng';

export interface PveStageConfig {
  code: string;
  mode: BattleMode.PVE | BattleMode.BOSS | BattleMode.TOURNAMENT;
  vnTitle: string;
  subtitle: string;
  recommendedPower: number;
  rewardGold: number;
  rewardJade: number;
  rewardPrestige: number;
  rewardTickets: number;
  chapter?: number;
  stageNumber?: number;
  bossTier?: 'MINI_BOSS' | 'CHAPTER_BOSS' | null;
  firstClearBonus?: { gold: number; jade: number; gachaTickets: number };
  enemies: CampaignEnemyBlueprint[];
}

export const PVE_STAGES: PveStageConfig[] = [
  {
    code: 'PVE_AO_LANG',
    mode: BattleMode.PVE,
    vnTitle: 'Ải 1: Ao Làng Khởi Thủy',
    subtitle: 'Đội hình nhẹ nhàng vùng đồng bằng — lý tưởng rèn đội hình 3 cá.',
    recommendedPower: 900,
    rewardGold: 180,
    rewardJade: 25,
    rewardPrestige: 15,
    rewardTickets: 0,
    enemies: [
      { speciesId: 'vn_bay_mau', nickname: 'Bảy Màu Đầu Đàn', variantCode: 'bay_mau_full_red', rarity: Rarity.N, personalityId: PersonalityId.ENERGETIC, statMult: 0.78 },
      { speciesId: 'vn_ro_dong', nickname: 'Rô Đồng Rêu Cổ', variantCode: 'ro_dong_reu', rarity: Rarity.N, personalityId: PersonalityId.RESILIENT, statMult: 0.80 },
      { speciesId: 'vn_ca_vang', nickname: 'Cá Vàng Ao Đình', variantCode: 'ca_vang_hoang_kim', rarity: Rarity.R, personalityId: PersonalityId.FRIENDLY, statMult: 0.82 },
    ],
  },
  {
    code: 'PVE_DAM_SEN',
    mode: BattleMode.PVE,
    vnTitle: 'Ải 2: Đầm Sen Miệt Vườn',
    subtitle: 'Kết hợp khống chế Cá Sặc Bướm, Cá Thiên Đường và Cá Bống Tượng.',
    recommendedPower: 1250,
    rewardGold: 300,
    rewardJade: 45,
    rewardPrestige: 30,
    rewardTickets: 0,
    enemies: [
      { speciesId: 'vn_ca_bong', nickname: 'Bống Tượng Cẩm Thạch', variantCode: 'ca_bong_cam_thach', rarity: Rarity.R, personalityId: PersonalityId.ALERT, statMult: 0.96 },
      { speciesId: 'vn_ca_sac', nickname: 'Sặc Bướm Lam Ngọc', variantCode: 'ca_sac_lam_ngoc', rarity: Rarity.SR, personalityId: PersonalityId.CALM, statMult: 0.98 },
      { speciesId: 'vn_thien_duong', nickname: 'Cờ Đỏ Lam Liệt Phong', variantCode: 'thien_duong_co_do', rarity: Rarity.SR, personalityId: PersonalityId.PROUD, statMult: 1.00 },
    ],
  },
  {
    code: 'PVE_CUU_LONG',
    mode: BattleMode.PVE,
    vnTitle: 'Ải 3: Sông Cửu Long Cổ',
    subtitle: 'Thử thách tinh anh với Cá Chép Hóa Rồng, Cá Lóc và Lia Thia Huyết Long.',
    recommendedPower: 1650,
    rewardGold: 480,
    rewardJade: 70,
    rewardPrestige: 55,
    rewardTickets: 1,
    enemies: [
      { speciesId: 'vn_ca_chep', nickname: 'Chép Bạch Kim Cổ', variantCode: 'ca_chep_bach_kim', rarity: Rarity.SSR, personalityId: PersonalityId.PROUD, statMult: 1.08 },
      { speciesId: 'vn_ca_loc', nickname: 'Lóc Bông Ánh Lam', variantCode: 'ca_loc_bong_lam', rarity: Rarity.SR, personalityId: PersonalityId.AGGRESSIVE, statMult: 1.08 },
      { speciesId: 'vn_lia_thia', nickname: 'Huyết Long Sông Hậu', variantCode: 'lia_thia_huyet_long', rarity: Rarity.SSR, personalityId: PersonalityId.INTELLIGENT, statMult: 1.06 },
    ],
  },
  {
    code: 'PVE_NGU_LONG',
    mode: BattleMode.PVE,
    vnTitle: 'Ải 4: Ngũ Long Hội Tụ (Mở Rộng)',
    subtitle: 'Chạm trán 3 loài quý mới: Cá Tai Tượng, Cá Thát Lát Cườm và Cá Rồng Kim Long Việt!',
    recommendedPower: 1850,
    rewardGold: 580,
    rewardJade: 90,
    rewardPrestige: 70,
    rewardTickets: 1,
    enemies: [
      { speciesId: 'vn_tai_tuong', nickname: 'Tai Tượng Bạch Ngọc', variantCode: 'tai_tuong_bach_ngoc', rarity: Rarity.SR, personalityId: PersonalityId.RESILIENT, statMult: 1.02 },
      { speciesId: 'vn_ca_that_lat', nickname: 'Thát Lát Ngân Cườm', variantCode: 'that_lat_ngan_cuom', rarity: Rarity.SR, personalityId: PersonalityId.ALERT, statMult: 1.04 },
      { speciesId: 'vn_ca_rong', nickname: 'Kim Long Quá Bối', variantCode: 'ca_rong_kim_long', rarity: Rarity.UR, personalityId: PersonalityId.PROUD, statMult: 1.12 },
    ],
  },
  {
    code: 'BOSS_THUY_QUAI',
    mode: BattleMode.BOSS,
    vnTitle: 'Boss: Thủy Quái Sông Hậu',
    subtitle: 'Cá Lóc Hoàng Kim Đại Vương cùng 2 hộ vệ tầng đáy — thưởng lớn Vàng & Vé Gacha!',
    recommendedPower: 1550,
    rewardGold: 620,
    rewardJade: 90,
    rewardPrestige: 80,
    rewardTickets: 1,
    enemies: [
      { speciesId: 'vn_ca_tre', nickname: 'Hộ Vệ Trê Đen', variantCode: 'ca_tre_den_tuyen', rarity: Rarity.SR, personalityId: PersonalityId.RESILIENT, statMult: 0.92 },
      { speciesId: 'vn_ca_loc', nickname: 'Lóc Hoàng Kim Đại Vương', variantCode: 'ca_loc_hoang_kim', rarity: Rarity.UR, personalityId: PersonalityId.TERRITORIAL, statMult: 1.32 },
      { speciesId: 'vn_ca_sac', nickname: 'Sặc Hoàng Yến Dẫn Thủy', variantCode: 'ca_sac_hoang_yen', rarity: Rarity.SR, personalityId: PersonalityId.FRIENDLY, statMult: 0.90 },
    ],
  },
  {
    code: 'TOURNAMENT_CUP_VN',
    mode: BattleMode.TOURNAMENT,
    vnTitle: 'Giải Đấu Thủy Tộc Mở Rộng',
    subtitle: 'Đấu cúp chuyên nghiệp với đội hình cân bằng Công – Thủ – Hồi phục thuần Việt.',
    recommendedPower: 1450,
    rewardGold: 520,
    rewardJade: 80,
    rewardPrestige: 95,
    rewardTickets: 1,
    enemies: [
      { speciesId: 'vn_ca_chep', nickname: 'Chép Tam Sắc Đấu Sĩ', variantCode: 'ca_chep_tam_sac', rarity: Rarity.SR, personalityId: PersonalityId.CALM, statMult: 1.02 },
      { speciesId: 'vn_thien_duong', nickname: 'Cờ Đen Chiến Thuật', variantCode: 'thien_duong_den', rarity: Rarity.SR, personalityId: PersonalityId.INTELLIGENT, statMult: 1.02 },
      { speciesId: 'vn_ca_vang', nickname: 'Lưu Kim Dưỡng Sinh', variantCode: 'ca_vang_luu_kim', rarity: Rarity.SR, personalityId: PersonalityId.FRIENDLY, statMult: 1.00 },
    ],
  },
];

export const PVE_STAGE_MAP: Record<string, PveStageConfig> = Object.fromEntries(
  [...PVE_STAGES, ...CAMPAIGN_STAGES].map((s) => [s.code, s]),
);

export function buildEnemySnapshotsFromStage(
  stage: PveStageConfig,
  format: BattleFormat = '3v3',
  formationCode?: string,
): BattleCombatantSnapshot[] {
  const formCfg = getFormationConfig(format, formationCode ?? getDefaultFormationCode(format));
  let chosenEnemies = [...stage.enemies];

  if (format === '1v1') {
    // Pick the Boss Leader (Stage 5 / 10) or highest-statMult champion for 1v1 duel!
    const champion =
      chosenEnemies.find((e) => e.isBossLeader) ??
      [...chosenEnemies].sort((a, b) => b.statMult - a.statMult)[0];
    chosenEnemies = [champion];
  } else if (format === '5v5' && chosenEnemies.length < 5) {
    // Expand 3-enemy PvE stage cleanly to 5v5 by adding 2 regional flank guards (1 tank + 1 support/striker)
    const avgMult =
      chosenEnemies.reduce((sum, e) => sum + e.statMult, 0) / Math.max(1, chosenEnemies.length);
    const guard1: CampaignEnemyBlueprint = {
      speciesId: stage.chapter && stage.chapter >= 4 ? 'vn_tai_tuong' : 'vn_ro_dong',
      nickname: 'Hộ Vệ Tiên Phong',
      variantCode: stage.chapter && stage.chapter >= 4 ? 'tai_tuong_chau_phi' : 'ro_dong_reu',
      rarity: avgMult >= 1.35 ? Rarity.SSR : avgMult >= 1.05 ? Rarity.SR : Rarity.R,
      personalityId: PersonalityId.RESILIENT,
      statMult: Number((avgMult * 0.92).toFixed(3)),
    };
    const guard2: CampaignEnemyBlueprint = {
      speciesId: stage.chapter && stage.chapter >= 3 ? 'vn_ca_dieu_hong' : 'vn_ca_sac',
      nickname: 'Hỗ Trợ Hậu Tuyến',
      variantCode: stage.chapter && stage.chapter >= 3 ? 'dieu_hong_sen_dao' : 'ca_sac_lam_ngoc',
      rarity: avgMult >= 1.35 ? Rarity.SSR : avgMult >= 1.05 ? Rarity.SR : Rarity.R,
      personalityId: PersonalityId.FRIENDLY,
      statMult: Number((avgMult * 0.90).toFixed(3)),
    };
    // Keep Boss Leader in center/slot 1 or slot 0 so it towers majestically!
    chosenEnemies = [guard1, chosenEnemies[0], chosenEnemies[1], chosenEnemies[2], guard2].filter(Boolean);
  }

  return chosenEnemies.map((e, idx) => {
    const sp = getSpeciesById(e.speciesId);
    const pCfg = PERSONALITY_MAP[e.personalityId];
    const bossHpBoost =
      e.bossTier === 'CHAPTER_BOSS' ? 1.85 : e.bossTier === 'MINI_BOSS' ? 1.45 : 1.0;
    const bossDefBoost =
      e.bossTier === 'CHAPTER_BOSS' ? 1.18 : e.bossTier === 'MINI_BOSS' ? 1.1 : 1.0;
    const slotLayout = formCfg.slots[idx];
    return {
      unitId: `B_${idx}`,
      side: 'B',
      slot: idx,
      lane: slotLayout?.lane ?? (idx === 0 ? 'FRONT' : idx === chosenEnemies.length - 1 ? 'BACK' : 'MID'),
      slotX: slotLayout?.xPct,
      slotY: slotLayout?.yPct,
      fishId: null,
      speciesId: sp.speciesId,
      speciesVnName: sp.vnName,
      nickname: e.nickname,
      variantCode: e.variantCode,
      rarity: e.rarity,
      primaryPersonalityId: e.personalityId,
      primaryPersonalityVn: pCfg.vnName,
      combatRole: sp.combatRole,
      activeSkillName: sp.activeSkill.vnName,
      maxHp: Math.round(sp.baseStats.hp * 2.1 * e.statMult * bossHpBoost),
      atk: Math.round(sp.baseStats.atk * e.statMult),
      def: Math.round(sp.baseStats.def * e.statMult * bossDefBoost),
      spd: Math.round(sp.baseStats.spd * Math.min(1.25, 0.85 + e.statMult * 0.16)),
      crit: sp.baseStats.crit + (e.bossTier === 'CHAPTER_BOSS' ? 8 : e.bossTier === 'MINI_BOSS' ? 4 : 0),
      res: sp.baseStats.res + (e.bossTier === 'CHAPTER_BOSS' ? 10 : e.bossTier === 'MINI_BOSS' ? 5 : 0),
      isBossLeader: Boolean(e.isBossLeader),
      bossTier: e.bossTier ?? null,
      visualScale: e.visualScale ?? 1,
      isHuyenQuang: Boolean(e.isHuyenQuang),
    };
  });
}

interface LiveUnit extends BattleCombatantSnapshot {
  hp: number;
  energy: number;
  shield: number;
  stunTicks: number;
  bleedTicks: number;
  defDownTicks: number;
  atkUpTicks: number;
  dragonStacks: number;
  cheatDeathUsed: boolean;
  actionGauge: number;
}

function applyPersonalityStatModifiers(
  unit: BattleCombatantSnapshot,
  synergies: TeamSynergyDto[] = [],
  formationBuffs?: FormationBuffSpec | null,
): LiveUnit {
  let maxHp = unit.maxHp;
  let atk = unit.atk;
  let def = unit.def;
  let spd = unit.spd;
  let crit = unit.crit;
  let res = unit.res;
  let startEnergy = unit.primaryPersonalityId === PersonalityId.INTELLIGENT ? 35 : 20;

  switch (unit.primaryPersonalityId) {
    case PersonalityId.AGGRESSIVE:
      atk = Math.round(atk * 1.12);
      def = Math.round(def * 0.94);
      break;
    case PersonalityId.PROUD:
      atk = Math.round(atk * 1.06);
      crit = Math.min(55, crit + 8);
      break;
    case PersonalityId.RESILIENT:
      def = Math.round(def * 1.16);
      res = Math.min(55, res + 8);
      break;
    case PersonalityId.CALM:
      def = Math.round(def * 1.08);
      res = Math.min(55, res + 10);
      break;
    case PersonalityId.ENERGETIC:
      spd = Math.round(spd * 1.14);
      break;
    case PersonalityId.ALERT:
      spd = Math.round(spd * 1.08);
      crit = Math.min(55, crit + 6);
      break;
    case PersonalityId.GLUTTONOUS:
      maxHp = Math.round(maxHp * 1.12);
      break;
    default:
      break;
  }

  // Apply active Vietnamese Team Synergies (Kích Hệ)
  for (const syn of synergies) {
    if (syn.hpPct) maxHp = Math.round(maxHp * (1 + syn.hpPct / 100));
    if (syn.atkPct) atk = Math.round(atk * (1 + syn.atkPct / 100));
    if (syn.defPct) def = Math.round(def * (1 + syn.defPct / 100));
    if (syn.spdPct) spd = Math.round(spd * (1 + syn.spdPct / 100));
    if (syn.critAdd) crit = Math.min(75, crit + syn.critAdd);
    if (syn.resAdd) res = Math.min(75, res + syn.resAdd);
    if (syn.startEnergy) startEnergy = Math.min(95, startEnergy + syn.startEnergy);
  }

  // Apply Tactical Formation Buffs symmetrically to both Attack & Defense sides
  if (formationBuffs) {
    const lane = unit.lane ?? (unit.slot === 0 ? 'FRONT' : 'MID');
    const hpPct =
      (formationBuffs.allHpPct ?? 0) +
      (lane === 'FRONT' ? (formationBuffs.frontHpPct ?? 0) : 0) +
      (lane === 'MID' ? (formationBuffs.midHpPct ?? 0) : 0);
    const atkPct =
      (formationBuffs.allAtkPct ?? 0) +
      (lane === 'MID' ? (formationBuffs.midAtkPct ?? 0) : 0) +
      (lane === 'BACK' ? (formationBuffs.backAtkPct ?? 0) : 0);
    const defPct =
      (formationBuffs.allDefPct ?? 0) +
      (lane === 'FRONT' ? (formationBuffs.frontDefPct ?? 0) : 0);
    const spdPct = formationBuffs.allSpdPct ?? 0;
    const critAdd =
      (formationBuffs.allCritAdd ?? 0) +
      (lane === 'BACK' ? (formationBuffs.backCritAdd ?? 0) : 0);
    const resAdd = formationBuffs.allResAdd ?? 0;
    const energyAdd =
      (lane === 'FRONT' ? (formationBuffs.frontStartEnergy ?? 0) : 0) +
      (lane === 'MID' ? (formationBuffs.midStartEnergy ?? 0) : 0);

    if (hpPct) maxHp = Math.round(maxHp * (1 + hpPct / 100));
    if (atkPct) atk = Math.round(atk * (1 + atkPct / 100));
    if (defPct) def = Math.round(def * (1 + defPct / 100));
    if (spdPct) spd = Math.round(spd * (1 + spdPct / 100));
    if (critAdd) crit = Math.min(75, crit + critAdd);
    if (resAdd) res = Math.min(75, res + resAdd);
    if (energyAdd) startEnergy = Math.min(95, startEnergy + energyAdd);
  }

  // Opening shield from Relic Enhancement (+6 Hộ Thân Gốm Ngọc)
  const initialShield = unit.startShieldPct ? Math.round(maxHp * (unit.startShieldPct / 100)) : 0;

  return {
    ...unit,
    maxHp,
    atk,
    def,
    spd,
    crit,
    res,
    hp: maxHp,
    energy: startEnergy,
    shield: initialShield,
    stunTicks: 0,
    bleedTicks: 0,
    defDownTicks: 0,
    atkUpTicks: 0,
    dragonStacks: 0,
    cheatDeathUsed: false,
    actionGauge: 0,
  };
}

function selectTarget(actor: LiveUnit, enemies: LiveUnit[], rng: SeededPrng): LiveUnit {
  if (enemies.length === 1) return enemies[0];
  switch (actor.primaryPersonalityId) {
    case PersonalityId.INTELLIGENT:
      // Finisher: lowest current HP
      return [...enemies].sort((a, b) => a.hp - b.hp)[0];
    case PersonalityId.AGGRESSIVE:
      // Duelist: highest ATK threat
      return [...enemies].sort((a, b) => b.atk - a.atk)[0];
    case PersonalityId.PROUD:
      // Proud: challenges highest HP foe
      return [...enemies].sort((a, b) => b.hp - a.hp)[0];
    case PersonalityId.ALERT:
      // Tactical disrupter: highest energy enemy
      return [...enemies].sort((a, b) => b.energy - a.energy)[0];
    case PersonalityId.CURIOUS:
      return enemies[rng.nextInt(0, enemies.length - 1)];
    default:
      return enemies[0];
  }
}

export interface AutoBattleSimulationOutput {
  winnerSide: 'A' | 'B';
  durationTicks: number;
  durationSec: number;
  teamA: BattleCombatantSnapshot[];
  teamB: BattleCombatantSnapshot[];
  activeSynergiesA: TeamSynergyDto[];
  activeSynergiesB: TeamSynergyDto[];
  events: BattleEventDto[];
}

/**
 * Deterministic 1v1 / 3v3 / 5v5 Auto Battle Engine (target duration 60–120s, server-authoritative).
 */
export function simulateAutoBattle(input: {
  teamA: BattleCombatantSnapshot[];
  teamB: BattleCombatantSnapshot[];
  seed: number;
  format?: BattleFormat;
  formationCodeA?: string;
  formationCodeB?: string;
}): AutoBattleSimulationOutput {
  const rng = new SeededPrng(input.seed);
  const effectiveFormat: BattleFormat =
    input.format ??
    (Math.max(input.teamA.length, input.teamB.length) >= 4
      ? '5v5'
      : Math.max(input.teamA.length, input.teamB.length) === 1
        ? '1v1'
        : '3v3');
  const formBuffA = input.formationCodeA
    ? getFormationConfig(effectiveFormat, input.formationCodeA).buffs
    : null;
  const formBuffB = input.formationCodeB
    ? getFormationConfig(effectiveFormat, input.formationCodeB).buffs
    : null;

  const activeSynergiesA = evaluateTeamSynergies(input.teamA);
  const activeSynergiesB = evaluateTeamSynergies(input.teamB);
  const unitsA = input.teamA.map((u) => applyPersonalityStatModifiers(u, activeSynergiesA, formBuffA));
  const unitsB = input.teamB.map((u) => applyPersonalityStatModifiers(u, activeSynergiesB, formBuffB));
  const allUnits = [...unitsA, ...unitsB];
  const events: BattleEventDto[] = [];

  const snapshotHp = () =>
    Object.fromEntries(allUnits.map((u) => [u.unitId, Math.max(0, Math.round(u.hp))]));
  const snapshotEnergy = () =>
    Object.fromEntries(allUnits.map((u) => [u.unitId, Math.min(100, Math.round(u.energy))]));

  const applyDamage = (
    attacker: LiveUnit,
    defender: LiveUnit,
    multiplier: number,
    tick: number,
  ): { dmg: number; isCrit: boolean; killed: boolean } => {
    const attSp = getSpeciesById(attacker.speciesId);
    const defSp = getSpeciesById(defender.speciesId);

    const effAtk = attacker.atk * (1 + attacker.dragonStacks * 0.05) * (attacker.atkUpTicks > 0 ? 1.15 : 1);
    const effDef = defender.def * (defender.defDownTicks > 0 ? 0.75 : 1);

    let dmg = (effAtk * multiplier) * (100 / (100 + effDef * 1.15));

    // Personality & Passive combat interactions
    if (
      attacker.primaryPersonalityId === PersonalityId.TERRITORIAL &&
      attSp.careConfig.swimLayer === defSp.careConfig.swimLayer
    ) {
      dmg *= 1.14;
    }
    if (attacker.speciesId === 'vn_ca_loc' && (defender.defDownTicks > 0 || defender.spd < attacker.spd)) {
      dmg *= 1.18;
    }
    if (attacker.speciesId === 'vn_chach_lau' && defender.bleedTicks > 0) {
      dmg *= 1.2;
    }
    if (defender.primaryPersonalityId === PersonalityId.SHY && defender.hp < defender.maxHp * 0.5) {
      dmg *= 0.85;
    }
    if (defender.speciesId === 'vn_ca_bong' && tick <= 6) {
      dmg *= 0.80;
    }

    // Critical roll (Cá Lia Thia & Cá Thát Lát passive boost CRIT)
    let effCrit = attacker.crit;
    if (attacker.speciesId === 'vn_lia_thia' && attacker.hp < attacker.maxHp * 0.5) {
      effCrit += 15;
    }
    if (attacker.speciesId === 'vn_ca_that_lat' && defender.hp < defender.maxHp * 0.6) {
      effCrit += 16;
    }
    const isCrit = rng.next() * 100 < effCrit;
    if (isCrit) {
      if (attacker.speciesId === 'vn_ca_that_lat') {
        attacker.energy = Math.min(100, attacker.energy + 15);
      }
      const hasCaVangAura = (defender.side === 'A' ? unitsA : unitsB).some(
        (a) => a.hp > 0 && a.speciesId === 'vn_ca_vang',
      );
      dmg *= hasCaVangAura ? 1.38 : 1.5;
    }

    // Awakening Stars & +10 Relic Skill Damage Boost (applied when multiplier > 1.05 i.e. Active Skills)
    if (multiplier > 1.05 && attacker.skillDmgBonusPct) {
      dmg *= 1 + attacker.skillDmgBonusPct / 100;
    }

    // Gentle variance 0.94..1.06
    dmg *= 0.94 + rng.next() * 0.12;
    const finalDmg = Math.max(12, Math.round(dmg));

    // Absorb shield first
    let remaining = finalDmg;
    if (defender.shield > 0) {
      const absorbed = Math.min(defender.shield, remaining);
      defender.shield -= absorbed;
      remaining -= absorbed;
    }

    defender.hp = Math.max(0, defender.hp - remaining);

    // Cá Rô Đồng passive: Vượt Vũ Môn (cheat-death once below 20% HP)
    if (
      defender.speciesId === 'vn_ro_dong' &&
      !defender.cheatDeathUsed &&
      defender.hp > 0 &&
      defender.hp < defender.maxHp * 0.2
    ) {
      defender.cheatDeathUsed = true;
      const heal = Math.round(defender.maxHp * 0.18);
      defender.hp = Math.min(defender.maxHp, defender.hp + heal);
      events.push({
        tick,
        timeSec: tick * 2,
        actorUnitId: defender.unitId,
        targetUnitIds: [defender.unitId],
        actionType: 'PASSIVE',
        skillName: 'Vượt Vũ Môn',
        amount: heal,
        hpAfter: snapshotHp(),
        energyAfter: snapshotEnergy(),
        message: `${defender.nickname} kích hoạt Vượt Vũ Môn, hồi +${heal} HP!`,
      });
    }

    // Gluttonous + Relic (+3 Huyết Mạch) lifesteal
    const totalLifestealPct =
      (attacker.primaryPersonalityId === PersonalityId.GLUTTONOUS ? 8 : 0) +
      (attacker.lifestealPct ?? 0);
    if (totalLifestealPct > 0 && remaining > 0) {
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + Math.round(remaining * (totalLifestealPct / 100)));
    }

    return { dmg: finalDmg, isCrit, killed: defender.hp <= 0 };
  };

  let lastTick = 1;
  const MAX_TICKS = 60; // 60 * 2s = 120 seconds ceiling

  for (let tick = 1; tick <= MAX_TICKS; tick++) {
    lastTick = tick;
    const aliveA = unitsA.filter((u) => u.hp > 0);
    const aliveB = unitsB.filter((u) => u.hp > 0);
    if (aliveA.length === 0 || aliveB.length === 0) break;

    // Tick-start periodic effects (Bleed, Cá Trê Da Trơn regen, debuff decay)
    for (const u of [...aliveA, ...aliveB]) {
      if (u.bleedTicks > 0) {
        const bleedDmg = Math.max(10, Math.round(u.maxHp * 0.035));
        u.hp = Math.max(1, u.hp - bleedDmg);
        u.bleedTicks -= 1;
      }
      if (u.speciesId === 'vn_ca_tre' && u.hp < u.maxHp) {
        u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * 0.025));
      }
      if (u.defDownTicks > 0) u.defDownTicks -= 1;
      if (u.atkUpTicks > 0) u.atkUpTicks -= 1;

      // Advance action gauge by SPD
      u.actionGauge += u.spd;
    }

    // Units with gauge >= 100 act in descending gauge order; seeded 50/50 tie-breaker removes Side A first-strike bias!
    const readyList = [...aliveA, ...aliveB].filter((u) => u.hp > 0 && u.actionGauge >= 100);
    const tieRoll = new Map<string, number>();
    for (const u of readyList) tieRoll.set(u.unitId, rng.next());
    const readyUnits = readyList.sort((a, b) => {
      if (b.actionGauge !== a.actionGauge) return b.actionGauge - a.actionGauge;
      return (tieRoll.get(b.unitId) ?? 0) - (tieRoll.get(a.unitId) ?? 0);
    });

    for (const actor of readyUnits) {
      if (actor.hp <= 0) continue;
      actor.actionGauge -= 100;

      const allies = (actor.side === 'A' ? unitsA : unitsB).filter((u) => u.hp > 0);
      const enemies = (actor.side === 'A' ? unitsB : unitsA).filter((u) => u.hp > 0);
      if (enemies.length === 0) break;

      if (actor.stunTicks > 0) {
        actor.stunTicks -= 1;
        events.push({
          tick,
          timeSec: tick * 2,
          actorUnitId: actor.unitId,
          targetUnitIds: [],
          actionType: 'PASSIVE',
          amount: 0,
          hpAfter: snapshotHp(),
          energyAfter: snapshotEnergy(),
          message: `${actor.nickname} đang bị Choáng, bỏ qua lượt này.`,
        });
        continue;
      }

      const energyGain = actor.primaryPersonalityId === PersonalityId.INTELLIGENT ? 34 : 28;
      const useSkill = actor.energy >= 100;

      if (useSkill) {
        actor.energy = 0;
        const friendlyMult = actor.primaryPersonalityId === PersonalityId.FRIENDLY ? 1.18 : 1.0;

        if (actor.speciesId === 'vn_ca_vang') {
          const wounded = [...allies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
          const heal = Math.round(wounded.maxHp * 0.22 * friendlyMult);
          wounded.hp = Math.min(wounded.maxHp, wounded.hp + heal);
          wounded.defDownTicks = 0;
          wounded.bleedTicks = 0;
          events.push({
            tick,
            timeSec: tick * 2,
            actorUnitId: actor.unitId,
            targetUnitIds: [wounded.unitId],
            actionType: 'HEAL',
            skillName: actor.activeSkillName,
            amount: heal,
            hpAfter: snapshotHp(),
            energyAfter: snapshotEnergy(),
            message: `${actor.nickname} tung ${actor.activeSkillName}, hồi +${heal} HP & tịnh hóa cho ${wounded.nickname}!`,
          });
        } else if (actor.speciesId === 'vn_bay_mau') {
          const heal = Math.round(actor.maxHp * 0.14 * friendlyMult);
          for (const al of allies) {
            al.hp = Math.min(al.maxHp, al.hp + heal);
            al.energy = Math.min(100, al.energy + 18);
          }
          events.push({
            tick,
            timeSec: tick * 2,
            actorUnitId: actor.unitId,
            targetUnitIds: allies.map((a) => a.unitId),
            actionType: 'HEAL',
            skillName: actor.activeSkillName,
            amount: heal,
            hpAfter: snapshotHp(),
            energyAfter: snapshotEnergy(),
            message: `${actor.nickname} gọi ${actor.activeSkillName}, hồi +${heal} HP & tiếp năng lượng cả đội!`,
          });
        } else if (actor.speciesId === 'vn_ro_dong') {
          const shieldAmt = Math.round(actor.maxHp * 0.24 * friendlyMult);
          actor.shield += shieldAmt;
          const target = selectTarget(actor, enemies, rng);
          const hit = applyDamage(actor, target, 1.15, tick);
          events.push({
            tick,
            timeSec: tick * 2,
            actorUnitId: actor.unitId,
            targetUnitIds: [target.unitId],
            actionType: 'SHIELD',
            skillName: actor.activeSkillName,
            amount: hit.dmg,
            isCrit: hit.isCrit,
            statusApplied: `Giáp +${shieldAmt}`,
            hpAfter: snapshotHp(),
            energyAfter: snapshotEnergy(),
            message: `${actor.nickname} dựng ${actor.activeSkillName} (+${shieldAmt} Giáp) và phản ${hit.dmg} sát thương lên ${target.nickname}!`,
          });
        } else if (actor.speciesId === 'vn_ca_chep') {
          actor.dragonStacks = Math.min(5, actor.dragonStacks + 1);
          for (const al of allies) al.atkUpTicks = 3;
          let totalDmg = 0;
          for (const en of enemies) {
            const hit = applyDamage(actor, en, 1.05, tick);
            totalDmg += hit.dmg;
          }
          events.push({
            tick,
            timeSec: tick * 2,
            actorUnitId: actor.unitId,
            targetUnitIds: enemies.map((e) => e.unitId),
            actionType: 'SKILL',
            skillName: actor.activeSkillName,
            amount: totalDmg,
            statusApplied: 'ATK +15%',
            hpAfter: snapshotHp(),
            energyAfter: snapshotEnergy(),
            message: `${actor.nickname} khai phóng ${actor.activeSkillName} quét toàn đội hình địch (${totalDmg} tổng ST) & tăng công đồng minh!`,
          });
        } else if (actor.speciesId === 'vn_ca_tre') {
          const targets = enemies.slice(0, 2);
          let sumDmg = 0;
          for (const t of targets) {
            sumDmg += applyDamage(actor, t, 1.18, tick).dmg;
          }
          const drain = Math.round(sumDmg * 0.35);
          actor.hp = Math.min(actor.maxHp, actor.hp + drain);
          events.push({
            tick,
            timeSec: tick * 2,
            actorUnitId: actor.unitId,
            targetUnitIds: targets.map((t) => t.unitId),
            actionType: 'SKILL',
            skillName: actor.activeSkillName,
            amount: sumDmg,
            statusApplied: `Hút +${drain} HP`,
            hpAfter: snapshotHp(),
            energyAfter: snapshotEnergy(),
            message: `${actor.nickname} quét ${actor.activeSkillName} gây ${sumDmg} ST và hút +${drain} HP!`,
          });
        } else if (actor.speciesId === 'vn_tai_tuong') {
          const shieldAmt = Math.round(actor.maxHp * 0.18 * friendlyMult);
          for (const al of allies) {
            al.shield += shieldAmt;
            al.hp = Math.min(al.maxHp, al.hp + Math.round(al.maxHp * 0.06));
          }
          events.push({
            tick,
            timeSec: tick * 2,
            actorUnitId: actor.unitId,
            targetUnitIds: allies.map((a) => a.unitId),
            actionType: 'SHIELD',
            skillName: actor.activeSkillName,
            amount: shieldAmt,
            statusApplied: `Giáp toàn đội +${shieldAmt}`,
            hpAfter: snapshotHp(),
            energyAfter: snapshotEnergy(),
            message: `${actor.nickname} dựng ${actor.activeSkillName}, bọc +${shieldAmt} Giáp nước cho cả đội!`,
          });
        } else if (actor.speciesId === 'vn_ca_dieu_hong') {
          const heal = Math.round(actor.maxHp * 0.16 * friendlyMult);
          for (const al of allies) {
            al.hp = Math.min(al.maxHp, al.hp + heal);
            al.atkUpTicks = 3;
          }
          events.push({
            tick,
            timeSec: tick * 2,
            actorUnitId: actor.unitId,
            targetUnitIds: allies.map((a) => a.unitId),
            actionType: 'HEAL',
            skillName: actor.activeSkillName,
            amount: heal,
            statusApplied: 'ATK +15%',
            hpAfter: snapshotHp(),
            energyAfter: snapshotEnergy(),
            message: `${actor.nickname} nở ${actor.activeSkillName}, hồi +${heal} HP & tăng +15% ATK cho toàn đội!`,
          });
        } else if (actor.speciesId === 'vn_chach_lau') {
          const targets = enemies.slice(0, 2);
          let sumDmg = 0;
          for (const t of targets) {
            sumDmg += applyDamage(actor, t, 1.24, tick).dmg;
            t.bleedTicks = 3;
          }
          events.push({
            tick,
            timeSec: tick * 2,
            actorUnitId: actor.unitId,
            targetUnitIds: targets.map((t) => t.unitId),
            actionType: 'SKILL',
            skillName: actor.activeSkillName,
            amount: sumDmg,
            statusApplied: 'Xuất huyết',
            hpAfter: snapshotHp(),
            energyAfter: snapshotEnergy(),
            message: `${actor.nickname} lướt ${actor.activeSkillName} xuyên ${targets.length} mục tiêu gây ${sumDmg} ST + Xuất huyết!`,
          });
        } else if (actor.speciesId === 'vn_ca_rong') {
          actor.dragonStacks = Math.min(5, actor.dragonStacks + 1);
          actor.shield += Math.round(actor.maxHp * 0.15);
          let sumDmg = 0;
          for (const en of enemies) {
            sumDmg += applyDamage(actor, en, 1.16, tick).dmg;
          }
          events.push({
            tick,
            timeSec: tick * 2,
            actorUnitId: actor.unitId,
            targetUnitIds: enemies.map((e) => e.unitId),
            actionType: 'SKILL',
            skillName: actor.activeSkillName,
            amount: sumDmg,
            statusApplied: `Long Khí x${actor.dragonStacks}`,
            hpAfter: snapshotHp(),
            energyAfter: snapshotEnergy(),
            message: `${actor.nickname} gầm vang ${actor.activeSkillName}, phóng sóng rồng vàng quét toàn đội địch (${sumDmg} tổng ST)!`,
          });
        } else {
          // Single-target impactful skill (Lia Thia, Cá Lóc, Cá Sặc, Cá Bống, Cá Thiên Đường, Cá Thát Lát)
          const target = selectTarget(actor, enemies, rng);
          const mult =
            actor.speciesId === 'vn_lia_thia' ||
            actor.speciesId === 'vn_ca_loc' ||
            actor.speciesId === 'vn_ca_that_lat'
              ? 1.56
              : 1.38;
          const hit = applyDamage(actor, target, mult, tick);
          let statusApplied: string | undefined;
          if (actor.speciesId === 'vn_lia_thia') {
            target.bleedTicks = 3;
            statusApplied = 'Xuất huyết';
          } else if (actor.speciesId === 'vn_ca_loc' && rng.next() * 100 > target.res) {
            target.stunTicks = 1;
            statusApplied = 'Choáng';
          } else if (actor.speciesId === 'vn_thien_duong' || actor.speciesId === 'vn_ca_sac' || actor.speciesId === 'vn_ca_bong') {
            target.defDownTicks = 3;
            statusApplied = 'Phá Giáp -25%';
            if (actor.speciesId === 'vn_thien_duong') {
              actor.shield += Math.round(actor.maxHp * 0.12);
            }
          }
          events.push({
            tick,
            timeSec: tick * 2,
            actorUnitId: actor.unitId,
            targetUnitIds: [target.unitId],
            actionType: 'SKILL',
            skillName: actor.activeSkillName,
            amount: hit.dmg,
            isCrit: hit.isCrit,
            statusApplied,
            hpAfter: snapshotHp(),
            energyAfter: snapshotEnergy(),
            message: `${actor.nickname} thi triển ${actor.activeSkillName} gây ${hit.dmg}${hit.isCrit ? ' CHÍ MẠNG' : ''} ST lên ${target.nickname}${statusApplied ? ` (${statusApplied})` : ''}!`,
          });
        }
      } else {
        // Standard basic attack shaped by personality targeting
        const target = selectTarget(actor, enemies, rng);
        const hit = applyDamage(actor, target, 0.88, tick);
        actor.energy = Math.min(100, actor.energy + energyGain);
        target.energy = Math.min(100, target.energy + 12);

        events.push({
          tick,
          timeSec: tick * 2,
          actorUnitId: actor.unitId,
          targetUnitIds: [target.unitId],
          actionType: 'ATTACK',
          amount: hit.dmg,
          isCrit: hit.isCrit,
          hpAfter: snapshotHp(),
          energyAfter: snapshotEnergy(),
          message: `${actor.nickname} (${actor.primaryPersonalityVn}) công kích ${target.nickname} gây ${hit.dmg}${hit.isCrit ? ' chí mạng' : ''} ST.`,
        });
      }

      // Check instant KOs
      for (const u of allUnits) {
        if (u.hp <= 0 && !events.some((e) => e.actionType === 'KO' && e.targetUnitIds[0] === u.unitId)) {
          events.push({
            tick,
            timeSec: tick * 2,
            actorUnitId: actor.unitId,
            targetUnitIds: [u.unitId],
            actionType: 'KO',
            amount: 0,
            hpAfter: snapshotHp(),
            energyAfter: snapshotEnergy(),
            message: `${u.nickname} đã kiệt sức và rút về hồ dưỡng sức!`,
          });
        }
      }
    }
  }

  const totalHpPctA = unitsA.reduce((s, u) => s + u.hp / u.maxHp, 0);
  const totalHpPctB = unitsB.reduce((s, u) => s + u.hp / u.maxHp, 0);
  const aliveCountA = unitsA.filter((u) => u.hp > 0).length;
  const aliveCountB = unitsB.filter((u) => u.hp > 0).length;

  let winnerSide: 'A' | 'B' = 'A';
  if (aliveCountA === 0 && aliveCountB > 0) winnerSide = 'B';
  else if (aliveCountB === 0 && aliveCountA > 0) winnerSide = 'A';
  else if (Math.abs(totalHpPctA - totalHpPctB) < 0.0001) winnerSide = rng.next() < 0.5 ? 'A' : 'B';
  else winnerSide = totalHpPctA > totalHpPctB ? 'A' : 'B';

  const durationSec = Math.min(120, Math.max(12, lastTick * 2));
  events.push({
    tick: lastTick,
    timeSec: durationSec,
    actorUnitId: winnerSide === 'A' ? unitsA[0].unitId : unitsB[0].unitId,
    targetUnitIds: [],
    actionType: 'END',
    amount: 0,
    hpAfter: snapshotHp(),
    energyAfter: snapshotEnergy(),
    message:
      winnerSide === 'A'
        ? 'Chiến thắng thuộc về đội hình Thủy Tộc của bạn!'
        : 'Đội hình đã chiến đấu kiên cường — đàn cá rút về hồ an toàn để dưỡng sức.',
  });

  return {
    winnerSide,
    durationTicks: lastTick,
    durationSec,
    teamA: unitsA.map(({ hp: _h, energy: _e, shield: _s, stunTicks: _st, bleedTicks: _bl, defDownTicks: _dd, atkUpTicks: _au, dragonStacks: _ds, cheatDeathUsed: _cd, actionGauge: _ag, ...snap }) => snap),
    teamB: unitsB.map(({ hp: _h, energy: _e, shield: _s, stunTicks: _st, bleedTicks: _bl, defDownTicks: _dd, atkUpTicks: _au, dragonStacks: _ds, cheatDeathUsed: _cd, actionGauge: _ag, ...snap }) => snap),
    activeSynergiesA,
    activeSynergiesB,
    events,
  };
}

/**
 * Standard Elo delta for Ranked PvP matches.
 */
export function computeEloDelta(playerElo: number, opponentElo: number, playerWon: boolean): number {
  const expected = 1 / (1 + Math.pow(10, (opponentElo - playerElo) / 400));
  const actual = playerWon ? 1 : 0;
  return Math.round(32 * (actual - expected));
}
