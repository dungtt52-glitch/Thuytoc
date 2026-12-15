import test from 'node:test';
import assert from 'node:assert/strict';
import { LifeStage, PersonalityId, RelationshipStatus } from '@thuytoc/shared-types';
import {
  applyBoundedTemperamentDrift,
  calculateFeedingResult,
  computeFishPairCompatibility,
  SAFE_OFFLINE_HEALTH_FLOOR,
  simulateAquariumCatchUp,
  SimEnvironmentInput,
  SimFishInput,
} from './index';

function makeFish(overrides: Partial<SimFishInput> = {}): SimFishInput {
  return {
    fishId: 'fish-1',
    speciesId: 'vn_lia_thia',
    nickname: 'Lam Ngọc',
    ageHours: 80,
    lifeStage: LifeStage.ADULT,
    health: 90,
    hunger: 80,
    mood: 85,
    condition: 88,
    bond: 100,
    colorVibrancy: 50,
    primaryPersonalityId: PersonalityId.PROUD,
    secondaryPersonalityId: PersonalityId.CURIOUS,
    vitalityAxis: 16,
    socialAxis: -8,
    temperamentLabel: 'Tự tin sáng nước',
    ...overrides,
  };
}

function makeEnv(overrides: Partial<SimEnvironmentInput> = {}): SimEnvironmentInput {
  return {
    capacityLiters: 40,
    temperatureC: 26,
    waterQuality: 92,
    cleanliness: 90,
    filterTier: 1,
    filterDurability: 95,
    plantBiofilterPower: 14,
    hidingSpots: 3,
    ...overrides,
  };
}

test('Offline simulation never kills fish even after 10 days offline without food', () => {
  const from = new Date('2026-12-01T00:00:00Z');
  const to = new Date('2026-12-11T00:00:00Z');
  const res = simulateAquariumCatchUp({
    fishes: [makeFish({ hunger: 40, health: 70 })],
    environment: makeEnv(),
    schedules: [],
    foodStock: {},
    fromTime: from,
    toTime: to,
  });

  assert.equal(res.fishes.length, 1);
  assert.ok(res.fishes[0].health >= SAFE_OFFLINE_HEALTH_FLOOR, 'Health must respect non-lethal floor >= 15');
  assert.equal(res.summary.simulatedMinutes, 672 * 15, 'Detailed catch-up capped at 7 days');
});

test('Auto-feed schedule consumes inventory and feeds fish while offline', () => {
  const from = new Date('2026-12-15T07:00:00');
  const to = new Date('2026-12-15T10:00:00');
  const res = simulateAquariumCatchUp({
    fishes: [makeFish({ hunger: 35 })],
    environment: makeEnv(),
    schedules: [
      { foodId: 'food_basic_pellet', hourLocal: 8, minuteLocal: 0, quantity: 1, isEnabled: true },
    ],
    foodStock: { food_basic_pellet: 5 },
    fromTime: from,
    toTime: to,
  });

  assert.equal(res.summary.autoFeedCount, 1);
  assert.equal(res.inventoryConsumed['food_basic_pellet'], 1);
  assert.ok(res.fishes[0].hunger > 35, 'Fish hunger should increase from auto-feeding');
});

test('Proud personality gains more from Pigment food than Basic food (observable personality effect)', () => {
  const proudFish = makeFish({ primaryPersonalityId: PersonalityId.PROUD, hunger: 40, colorVibrancy: 40 });
  const env = makeEnv();

  const basicRes = calculateFeedingResult({ fishes: [proudFish], environment: env, foodId: 'food_basic_pellet', quantity: 1 });
  const pigmentRes = calculateFeedingResult({ fishes: [proudFish], environment: env, foodId: 'food_pigment_spirulina', quantity: 1 });

  assert.ok(
    pigmentRes.fishes[0].colorVibrancy - 40 > (basicRes.fishes[0].colorVibrancy - 40) * 5,
    'Pigment food must dramatically boost color vibrancy for Proud fish',
  );
  assert.ok(
    pigmentRes.fishes[0].mood > basicRes.fishes[0].mood,
    'Proud fish prefers Pigment food over Basic food',
  );
});

test('Temperament drift is strictly bounded within ±45 of innate primary anchor', () => {
  const extremePositive = applyBoundedTemperamentDrift(PersonalityId.SHY, -25, -28, +500, +500);
  // Shy anchor: baseVitality = -25, baseSocial = -28, maxDrift = 45 -> max (+20, +17)
  assert.equal(extremePositive.vitalityAxis, 20);
  assert.equal(extremePositive.socialAxis, 17);
});

test('Predatory Cá Lóc + tiny Cá Bảy Màu without hiding spots triggers INCOMPATIBLE relationship', () => {
  const rel = computeFishPairCompatibility({
    speciesA: 'vn_ca_loc',
    personalityA: PersonalityId.AGGRESSIVE,
    speciesB: 'vn_bay_mau',
    personalityB: PersonalityId.SHY,
    hidingSpots: 0,
    densityRatio: 0.9,
  });

  assert.equal(rel.status, RelationshipStatus.INCOMPATIBLE);
  assert.ok(rel.affinityScore <= -70);
});
