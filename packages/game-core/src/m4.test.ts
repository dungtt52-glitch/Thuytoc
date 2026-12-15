import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PersonalityId, Rarity } from '@thuytoc/shared-types';
import { AQUARIUM_TEMPLATES, DECOR_CATALOG, SPECIES_LIST } from '@thuytoc/game-data';
import { buildEnemySnapshotsFromStage, evaluateFishExhibition, PVE_STAGE_MAP, simulateAutoBattle } from './index';

describe('Phase 4 Core Engines (15 Species, Exhibition, Decor & Stage 4)', () => {
  it('registers all 15 unique Vietnamese species (45 variants) + 8 decor items + 3 tank templates', () => {
    assert.equal(SPECIES_LIST.length, 15);
    const totalVariants = SPECIES_LIST.reduce((sum, sp) => sum + sp.variants.length, 0);
    assert.equal(totalVariants, 45);
    assert.equal(DECOR_CATALOG.length, 8);
    assert.equal(AQUARIUM_TEMPLATES.length, 3);
  });

  it('simulates Auto Battle Stage 4 (Ngũ Long Hội Tụ) featuring Cá Tai Tượng, Cá Thát Lát & Cá Rồng cleanly', () => {
    const stage4 = PVE_STAGE_MAP['PVE_NGU_LONG'];
    assert.ok(stage4, 'Stage 4 PVE_NGU_LONG must exist');
    const enemies = buildEnemySnapshotsFromStage(stage4);
    const teamA = enemies.map((e, i) => ({
      ...e,
      unitId: `A_${i}`,
      side: 'A' as const,
      speciesId: i === 0 ? 'vn_chach_lau' : i === 1 ? 'vn_ca_dieu_hong' : 'vn_ca_rong',
      activeSkillName: i === 0 ? 'Lôi Chạch Xuyên Lưu' : i === 1 ? 'Hồng Liên Khai Vận' : 'Kim Long Đằng Vân',
    }));

    const out = simulateAutoBattle({ teamA, teamB: enemies, seed: 20261215 });
    assert.ok(out.events.length >= 10);
    assert.ok(out.events.some((e) => e.actionType === 'SKILL' || e.actionType === 'HEAL' || e.actionType === 'SHIELD'));
    assert.equal(out.events[out.events.length - 1].actionType, 'END');
  });

  it('Exhibition scoring gives Proud personality observable aesthetic advantage over Aggressive (PHẦN 4A)', () => {
    const base = {
      speciesId: 'vn_ca_rong',
      variantCode: 'ca_rong_kim_long',
      rarity: Rarity.UR,
      colorVibrancy: 85,
      condition: 90,
      mood: 90,
      bond: 600,
      generation: 2,
      hiddenTraitUnlocked: true,
      aquariumEcologyScore: 95,
    };
    const proud = evaluateFishExhibition({ ...base, primaryPersonalityId: PersonalityId.PROUD });
    const aggressive = evaluateFishExhibition({ ...base, primaryPersonalityId: PersonalityId.AGGRESSIVE });

    assert.ok(proud.totalScore > aggressive.totalScore + 120);
    assert.ok(proud.personalityBonusPts > 0);
    assert.ok(aggressive.personalityBonusPts < 0);
    assert.equal(proud.grade, 'S+');
  });
});
