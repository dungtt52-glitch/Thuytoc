import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FishDto,
  FishGender,
  LifeStage,
  LockState,
  PersonalityId,
  Rarity,
} from '@thuytoc/shared-types';
import {
  breedOffspring,
  computeInbreedingCoefficient,
  SeededPrng,
  DEFAULT_GACHA_RATES,
  DEFAULT_PITY_CONFIG,
  generateFreshFishSeed,
  previewBreedingPair,
  rollSingleGacha,
} from './index';

function makeFishDto(
  fishId: string,
  speciesId: string,
  gender: FishGender,
  rarity: Rarity,
  primary: PersonalityId,
  generation = 0,
): FishDto {
  const rng = new SeededPrng(fishId.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
  const seed = generateFreshFishSeed(speciesId, rarity, () => rng.next());
  return {
    fishId,
    speciesId,
    speciesVnName: 'Cá Lia Thia',
    ownerId: 'u1',
    breederId: null,
    nickname: seed.nickname,
    rarity,
    level: 1,
    xp: 0,
    ageHours: 72,
    lifeStage: LifeStage.ADULT,
    gender,
    health: 95,
    hunger: 85,
    mood: 90,
    condition: 90,
    bond: 150,
    colorVibrancy: 75,
    lockState: LockState.FREE,
    generation,
    fatherId: null,
    motherId: null,
    bornAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    lastSimulatedAt: new Date().toISOString(),
    combatStats: {
      ...seed.combatStats,
      battleStamina: 100,
      skillLevel: 1,
      exhibitionScore: seed.exhibitionScore,
    },
    personality: {
      primaryPersonalityId: primary,
      primaryVnName: primary,
      secondaryPersonalityId: seed.secondaryPersonalityId,
      secondaryVnName: seed.secondaryPersonalityId,
      hiddenTraitId: seed.hiddenTraitId,
      hiddenTraitVnName: null,
      hiddenTraitUnlocked: false,
      hiddenTraitProgress: 0,
      vitalityAxis: seed.vitalityAxis,
      socialAxis: seed.socialAxis,
      temperamentLabel: seed.temperamentLabel,
      shortBehaviorDesc: '',
    },
    genetics: seed.genetics,
  };
}

test('Gacha 10-pull SR+ Pity guarantees at least SR on pull 10 even with worst RNG roll', () => {
  const outcome = rollSingleGacha({
    rates: DEFAULT_GACHA_RATES,
    pityConfig: DEFAULT_PITY_CONFIG,
    featuredSpeciesIds: ['vn_lia_thia', 'vn_ca_chep'],
    pity: { pullsSinceSr: 9, pullsSinceSsr: 9, pullsSinceUrFeatured: 9 },
    randFloat: () => 0.9999, // worst possible roll -> would be N without pity
  });
  assert.equal(outcome.rarity, Rarity.SR);
  assert.equal(outcome.wasPityTriggered, true);
  assert.equal(outcome.nextPity.pullsSinceSr, 0);
  assert.ok(outcome.shardsAmount > 0);
});

test('Gacha 80-pull Hard Pity guarantees SSR or UR and resets SSR counter', () => {
  const outcome = rollSingleGacha({
    rates: DEFAULT_GACHA_RATES,
    pityConfig: DEFAULT_PITY_CONFIG,
    featuredSpeciesIds: ['vn_ca_loc', 'vn_ca_chep'],
    pity: { pullsSinceSr: 3, pullsSinceSsr: 79, pullsSinceUrFeatured: 79 },
    randFloat: () => 0.95,
  });
  assert.ok(outcome.rarity === Rarity.SSR || outcome.rarity === Rarity.UR);
  assert.equal(outcome.wasPityTriggered, true);
  assert.equal(outcome.nextPity.pullsSinceSsr, 0);
});

test('Inbreeding detector flags full siblings & parent-child as HIGH_RISK (0.5) and blocks breeding', () => {
  const coeff = computeInbreedingCoefficient(
    { fishId: 'child-1', fatherId: 'dad-0', motherId: 'mom-0', grandParentIds: [] },
    { fishId: 'child-2', fatherId: 'dad-0', motherId: 'mom-0', grandParentIds: [] },
  );
  assert.equal(coeff, 0.5);

  const dad = makeFishDto('child-1', 'vn_lia_thia', FishGender.MALE, Rarity.SR, PersonalityId.PROUD, 1);
  const mom = makeFishDto('child-2', 'vn_lia_thia', FishGender.FEMALE, Rarity.SR, PersonalityId.CALM, 1);
  const preview = previewBreedingPair(dad, mom, coeff);
  assert.equal(preview.compatible, false);
  assert.equal(preview.inbreedingRisk, 'HIGH_RISK');
});

test('8-Gene & Personality breeding synthesizes F(n+1) offspring inheriting parent traits', () => {
  const dad = makeFishDto('dad-1', 'vn_lia_thia', FishGender.MALE, Rarity.SR, PersonalityId.PROUD, 0);
  const mom = makeFishDto('mom-1', 'vn_lia_thia', FishGender.FEMALE, Rarity.SR, PersonalityId.CURIOUS, 0);
  const rng = new SeededPrng(4242);
  const child = breedOffspring(dad, mom, 0, () => rng.next());

  assert.equal(child.speciesId, 'vn_lia_thia');
  assert.equal(child.generation, 1);
  assert.ok(child.genetics.colorGene.dominant.length > 0);
  assert.ok(child.genetics.personalityGene.dominant === child.primaryPersonalityId);
  assert.ok(child.combatStats.hp > 200);
});
