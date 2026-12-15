import test from 'node:test';
import assert from 'node:assert/strict';
import { BattleCombatantSnapshot, PersonalityId, Rarity } from '@thuytoc/shared-types';
import {
  buildEnemySnapshotsFromStage,
  computeEloDelta,
  PVE_STAGE_MAP,
  simulateAutoBattle,
} from './index';

function makeSquadA(p1: PersonalityId = PersonalityId.PROUD): BattleCombatantSnapshot[] {
  return [
    {
      unitId: 'A_0',
      side: 'A',
      slot: 0,
      fishId: 'f1',
      speciesId: 'vn_lia_thia',
      speciesVnName: 'Cá Lia Thia',
      nickname: 'Lam Ngọc',
      variantCode: 'lia_thia_ngoc_lam',
      rarity: Rarity.SR,
      primaryPersonalityId: p1,
      primaryPersonalityVn: p1,
      combatRole: 'Striker',
      activeSkillName: 'Phồng Mang Xung Kích',
      maxHp: 850,
      atk: 112,
      def: 58,
      spd: 118,
      crit: 24,
      res: 15,
    },
    {
      unitId: 'A_1',
      side: 'A',
      slot: 1,
      fishId: 'f2',
      speciesId: 'vn_ca_vang',
      speciesVnName: 'Cá Vàng',
      nickname: 'Hồng Phúc',
      variantCode: 'ca_vang_hoang_kim',
      rarity: Rarity.R,
      primaryPersonalityId: PersonalityId.FRIENDLY,
      primaryPersonalityVn: 'Thân thiện',
      combatRole: 'Healer',
      activeSkillName: 'Ngọc Lộ Dưỡng Sinh',
      maxHp: 1020,
      atk: 65,
      def: 72,
      spd: 92,
      crit: 10,
      res: 24,
    },
    {
      unitId: 'A_2',
      side: 'A',
      slot: 2,
      fishId: 'f3',
      speciesId: 'vn_ca_tre',
      speciesVnName: 'Cá Trê Vàng',
      nickname: 'Kim Râu',
      variantCode: 'ca_tre_vang_dong',
      rarity: Rarity.SR,
      primaryPersonalityId: PersonalityId.RESILIENT,
      primaryPersonalityVn: 'Bền bỉ',
      combatRole: 'Sustain Tank',
      activeSkillName: 'Bão Râu Quét Đáy',
      maxHp: 1220,
      atk: 86,
      def: 84,
      spd: 86,
      crit: 12,
      res: 26,
    },
  ];
}

test('Auto Battle simulation is 100% deterministic for identical seed & squads (anti-cheat replay)', () => {
  const stage = PVE_STAGE_MAP['PVE_AO_LANG'];
  const teamA = makeSquadA();
  const teamB = buildEnemySnapshotsFromStage(stage);

  const run1 = simulateAutoBattle({ teamA, teamB, seed: 987654 });
  const run2 = simulateAutoBattle({ teamA, teamB, seed: 987654 });

  assert.equal(run1.winnerSide, run2.winnerSide);
  assert.equal(run1.durationSec, run2.durationSec);
  assert.deepEqual(run1.events, run2.events);
  assert.ok(run1.events.length >= 10);
  assert.ok(run1.durationSec <= 120);
});

test('Personality changes observable Auto Battle stats & targeting behavior', () => {
  const stage = PVE_STAGE_MAP['PVE_DAM_SEN'];
  const aggRun = simulateAutoBattle({
    teamA: makeSquadA(PersonalityId.AGGRESSIVE),
    teamB: buildEnemySnapshotsFromStage(stage),
    seed: 12345,
  });
  const resRun = simulateAutoBattle({
    teamA: makeSquadA(PersonalityId.RESILIENT),
    teamB: buildEnemySnapshotsFromStage(stage),
    seed: 12345,
  });

  assert.ok(aggRun.teamA[0].atk > resRun.teamA[0].atk, 'AGGRESSIVE must boost ATK vs RESILIENT');
  assert.ok(resRun.teamA[0].def > aggRun.teamA[0].def, 'RESILIENT must boost DEF vs AGGRESSIVE');
});

test('Ranked ELO calculation rewards wins and deducts fairly on loss', () => {
  const winDelta = computeEloDelta(1000, 1000, true);
  const upsetDelta = computeEloDelta(1000, 1250, true);
  const lossDelta = computeEloDelta(1000, 1000, false);

  assert.equal(winDelta, 16);
  assert.ok(upsetDelta > winDelta, 'Beating higher-ranked opponent yields more ELO');
  assert.equal(lossDelta, -16);
});
