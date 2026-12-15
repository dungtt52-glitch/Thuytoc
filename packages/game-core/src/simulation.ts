import {
  FoodCategory,
  LifeStage,
  OfflineCatchupSummary,
  PersonalityId,
} from '@thuytoc/shared-types';
import { getFoodById, getSpeciesById } from '@thuytoc/game-data';
import {
  applyBoundedTemperamentDrift,
  clamp,
  computeEffectiveBehavior,
  computeFishPairCompatibility,
} from './personality';

export interface SimFishInput {
  fishId: string;
  speciesId: string;
  nickname: string;
  ageHours: number;
  lifeStage: LifeStage;
  health: number;
  hunger: number;
  mood: number;
  condition: number;
  bond: number;
  colorVibrancy: number;
  primaryPersonalityId: PersonalityId;
  secondaryPersonalityId: PersonalityId;
  vitalityAxis: number;
  socialAxis: number;
  temperamentLabel: string;
}

export interface SimEnvironmentInput {
  capacityLiters: number;
  temperatureC: number;
  waterQuality: number;
  cleanliness: number;
  filterTier: number;
  filterDurability: number;
  plantBiofilterPower: number;
  hidingSpots: number;
}

export interface SimScheduleInput {
  foodId: string;
  hourLocal: number;
  minuteLocal: number;
  quantity: number;
  isEnabled: boolean;
}

export interface SimCatchupResult {
  fishes: SimFishInput[];
  environment: SimEnvironmentInput & { ecologyScore: number; densityRatio: number };
  inventoryConsumed: Record<string, number>;
  relationships: Array<{ fishAId: string; fishBId: string; affinityScore: number; status: string }>;
  temperamentChanges: Array<{ fishId: string; oldLabel: string; newLabel: string; cause: string }>;
  stagePromotions: Array<{ fishId: string; oldStage: LifeStage; newStage: LifeStage }>;
  summary: OfflineCatchupSummary;
}

const STEP_SECONDS = 900; // 15 phút mỗi bước mô phỏng
const MAX_CATCHUP_STEPS = 672; // Tối đa 7 ngày chi tiết (7 * 24 * 4)
export const SAFE_OFFLINE_HEALTH_FLOOR = 15;
export const SAFE_OFFLINE_CONDITION_FLOOR = 20;

export function deriveLifeStage(ageHours: number): LifeStage {
  if (ageHours < 24) return LifeStage.FRY;
  if (ageHours < 72) return LifeStage.JUVENILE;
  if (ageHours < 2160) return LifeStage.ADULT;
  return LifeStage.ELDER;
}

export function computeDensityRatio(fishes: SimFishInput[], capacityLiters: number): number {
  const totalBioload = fishes.reduce((acc, f) => acc + getSpeciesById(f.speciesId).careConfig.bioload, 0);
  return Number((totalBioload / Math.max(15, capacityLiters)).toFixed(3));
}

export function computeEcologyScore(
  env: SimEnvironmentInput,
  densityRatio: number,
  avgRelationshipScore: number,
): number {
  const densityPenalty = densityRatio > 1 ? Math.min(35, (densityRatio - 1) * 60) : 0;
  const relComponent = clamp((avgRelationshipScore + 100) / 2, 0, 100);
  const raw =
    env.waterQuality * 0.42 +
    env.cleanliness * 0.33 +
    relComponent * 0.15 +
    clamp(env.plantBiofilterPower * 4, 0, 100) * 0.1 -
    densityPenalty;
  return Number(clamp(raw, 0, 100).toFixed(1));
}

/**
 * Lazy Deterministic Offline Catch-up Simulation Engine.
 * Chạy trên server mỗi khi người chơi đồng bộ, cho ăn, vệ sinh hoặc ghé thăm hồ.
 * Tuyệt đối không giết cá vĩnh viễn khi người chơi offline lâu (sàn an toàn health >= 15).
 */
export function simulateAquariumCatchUp(params: {
  fishes: SimFishInput[];
  environment: SimEnvironmentInput;
  schedules: SimScheduleInput[];
  foodStock: Record<string, number>;
  fromTime: Date;
  toTime: Date;
}): SimCatchupResult {
  const deltaSec = Math.max(0, Math.floor((params.toTime.getTime() - params.fromTime.getTime()) / 1000));
  const totalSteps = Math.min(MAX_CATCHUP_STEPS, Math.floor(deltaSec / STEP_SECONDS));

  const fishes: SimFishInput[] = params.fishes.map((f) => ({ ...f }));
  const env: SimEnvironmentInput = { ...params.environment };
  const stock: Record<string, number> = { ...params.foodStock };
  const inventoryConsumed: Record<string, number> = {};
  const temperamentChanges: SimCatchupResult['temperamentChanges'] = [];
  const stagePromotions: SimCatchupResult['stagePromotions'] = [];
  const events: string[] = [];

  let autoFeedCount = 0;
  let ecologyPointsEarned = 0;
  const stepHours = STEP_SECONDS / 3600; // 0.25h

  const densityRatio = computeDensityRatio(fishes, env.capacityLiters);

  for (let step = 0; step < totalSteps; step++) {
    const stepTime = new Date(params.fromTime.getTime() + (step + 1) * STEP_SECONDS * 1000);
    const localHour = stepTime.getHours();
    const localMinute = stepTime.getMinutes();

    // 1. Auto-Feed Schedule Check (chạy nếu đúng khung giờ 15 phút & kho còn thức ăn)
    for (const sched of params.schedules) {
      if (!sched.isEnabled) continue;
      if (sched.hourLocal === localHour && Math.abs(sched.minuteLocal - localMinute) < 15) {
        const available = stock[sched.foodId] ?? 0;
        if (available >= sched.quantity && fishes.length > 0) {
          stock[sched.foodId] = available - sched.quantity;
          inventoryConsumed[sched.foodId] = (inventoryConsumed[sched.foodId] ?? 0) + sched.quantity;
          autoFeedCount += 1;
          const fed = calculateFeedingResult({
            fishes,
            environment: env,
            foodId: sched.foodId,
            quantity: sched.quantity,
          });
          fed.fishes.forEach((nf, idx) => {
            fishes[idx] = nf;
          });
          env.cleanliness = fed.newCleanliness;
          env.waterQuality = fed.newWaterQuality;
        }
      }
    }

    // 2. Water Quality & Cleanliness Decay
    const filterPower = env.filterTier * 1.15 * (env.filterDurability / 100);
    const bioNet = Math.max(0.15, densityRatio * 1.4 - filterPower * 0.22 - env.plantBiofilterPower * 0.04);
    env.cleanliness = Number(clamp(env.cleanliness - bioNet * stepHours * 0.9, 12, 100).toFixed(2));
    env.waterQuality = Number(clamp(env.waterQuality - bioNet * stepHours * 0.75, 18, 100).toFixed(2));
    env.filterDurability = Number(clamp(env.filterDurability - stepHours * 0.06, 20, 100).toFixed(2));

    // 3. Fish biological step
    for (const f of fishes) {
      const sp = getSpeciesById(f.speciesId);
      const beh = computeEffectiveBehavior(f.primaryPersonalityId, f.secondaryPersonalityId);

      // Age & LifeStage promotion
      const prevStage = f.lifeStage;
      f.ageHours = Number((f.ageHours + stepHours).toFixed(2));
      f.lifeStage = deriveLifeStage(f.ageHours);
      if (f.lifeStage !== prevStage) {
        stagePromotions.push({ fishId: f.fishId, oldStage: prevStage, newStage: f.lifeStage });
        events.push(`${f.nickname} đã trưởng thành lên giai đoạn ${f.lifeStage}!`);
      }

      // Hunger decay
      f.hunger = Number(
        clamp(f.hunger - sp.careConfig.metabolicRate * beh.hungerRateMult * stepHours, 0, 100).toFixed(2),
      );

      // Environment stress check
      const tempStress =
        env.temperatureC < sp.careConfig.tempMinC || env.temperatureC > sp.careConfig.tempMaxC ? 1 : 0;
      const waterStress = env.waterQuality < sp.careConfig.minWaterQuality ? 1 : 0;
      const hungerStress = f.hunger < 20 ? 1 : 0;

      const healthDelta =
        (tempStress === 0 && waterStress === 0 && f.hunger >= 45
          ? 0.65 * (f.primaryPersonalityId === PersonalityId.RESILIENT ? 1.25 : 1)
          : -(tempStress * 0.55 + waterStress * 0.7 + hungerStress * 0.65) * beh.waterStressSensitivity) *
        stepHours;

      // Safe floor: Cá KHÔNG BAO GIỜ chết vĩnh viễn khi người chơi offline!
      f.health = Number(clamp(f.health + healthDelta, SAFE_OFFLINE_HEALTH_FLOOR, 100).toFixed(2));

      const moodDelta =
        (env.cleanliness >= 75 && f.hunger >= 40
          ? 0.5
          : -(waterStress * 0.8 + hungerStress * 0.7) * beh.waterStressSensitivity) * stepHours;
      f.mood = Number(clamp(f.mood + moodDelta, 15, 100).toFixed(2));

      f.condition = Number(
        clamp(
          f.health * 0.35 + f.hunger * 0.25 + f.mood * 0.2 + env.waterQuality * 0.2,
          SAFE_OFFLINE_CONDITION_FLOOR,
          100,
        ).toFixed(2),
      );

      // Gentle bounded temperament drift
      const prevLabel = f.temperamentLabel;
      const drifted = applyBoundedTemperamentDrift(
        f.primaryPersonalityId,
        f.vitalityAxis,
        f.socialAxis,
        (f.hunger >= 55 ? 0.12 : -0.18) * stepHours,
        (env.waterQuality >= 75 ? 0.14 : -0.2) * stepHours,
      );
      f.vitalityAxis = drifted.vitalityAxis;
      f.socialAxis = drifted.socialAxis;
      f.temperamentLabel = drifted.temperamentLabel;
      if (f.temperamentLabel !== prevLabel) {
        temperamentChanges.push({
          fishId: f.fishId,
          oldLabel: prevLabel,
          newLabel: f.temperamentLabel,
          cause: env.waterQuality < 60 ? 'CAUSE_ENVIRONMENT' : 'CAUSE_CARE',
        });
      }
    }

    // Daily ecology points reward for keeping a healthy ecosystem (every 96 steps = 24h)
    if ((step + 1) % 96 === 0 && env.waterQuality >= 80 && env.cleanliness >= 75) {
      ecologyPointsEarned += 10;
    }
  }

  // Compute pairwise fish relationships inside aquarium
  const relationships: SimCatchupResult['relationships'] = [];
  for (let i = 0; i < fishes.length; i++) {
    for (let j = i + 1; j < fishes.length; j++) {
      const [first, second] = fishes[i].fishId < fishes[j].fishId ? [fishes[i], fishes[j]] : [fishes[j], fishes[i]];
      const rel = computeFishPairCompatibility({
        speciesA: first.speciesId,
        personalityA: first.primaryPersonalityId,
        speciesB: second.speciesId,
        personalityB: second.primaryPersonalityId,
        hidingSpots: env.hidingSpots,
        densityRatio,
      });
      relationships.push({
        fishAId: first.fishId,
        fishBId: second.fishId,
        affinityScore: rel.affinityScore,
        status: rel.status,
      });
    }
  }

  const avgRel =
    relationships.length > 0
      ? relationships.reduce((acc, r) => acc + r.affinityScore, 0) / relationships.length
      : 40;
  const ecologyScore = computeEcologyScore(env, densityRatio, avgRel);

  if (autoFeedCount > 0) {
    events.unshift(`Lịch chăm sóc tự động đã cho đàn cá ăn ${autoFeedCount} lần khi bạn vắng mặt.`);
  }

  return {
    fishes,
    environment: { ...env, ecologyScore, densityRatio },
    inventoryConsumed,
    relationships,
    temperamentChanges,
    stagePromotions,
    summary: {
      simulatedMinutes: totalSteps * 15,
      autoFeedCount,
      ecologyPointsEarned,
      events,
    },
  };
}

/**
 * Xử lý cho ăn (thủ công hoặc tự động) có phản ánh thực tế Tính cách & Đánh đổi 5 nhóm thức ăn.
 */
export function calculateFeedingResult(params: {
  fishes: SimFishInput[];
  environment: SimEnvironmentInput;
  foodId: string;
  quantity: number;
  targetFishId?: string;
}): {
  fishes: SimFishInput[];
  newCleanliness: number;
  newWaterQuality: number;
  temperamentChanges: Array<{ fishId: string; oldLabel: string; newLabel: string }>;
} {
  const food = getFoodById(params.foodId);
  const qty = Math.max(1, params.quantity);
  const temperamentChanges: Array<{ fishId: string; oldLabel: string; newLabel: string }> = [];

  const updated = params.fishes.map((orig) => {
    const f = { ...orig };
    // Nếu chọn cho ăn riêng 1 cá thể, cá mục tiêu nhận 100%, cá khác nhận 25% rơi vãi
    const shareFactor = params.targetFishId
      ? f.fishId === params.targetFishId
        ? 1.0
        : 0.25
      : 1.0;

    const sp = getSpeciesById(f.speciesId);
    const beh = computeEffectiveBehavior(f.primaryPersonalityId, f.secondaryPersonalityId);

    // Tính cách thực sự tạo khác biệt khi tiếp nhận thức ăn!
    let foodAffinity = beh.feedingAffinity;
    if (f.primaryPersonalityId === PersonalityId.PROUD) {
      if (food.category === FoodCategory.BASIC) foodAffinity *= 0.9;
      if (food.category === FoodCategory.PIGMENT || food.category === FoodCategory.SPECIAL) {
        foodAffinity *= 1.25;
      }
    }
    if (f.primaryPersonalityId === PersonalityId.AGGRESSIVE && food.category === FoodCategory.HIGH_PROTEIN) {
      foodAffinity *= 1.15;
    }
    if (sp.preferredFoodCategories.includes(food.category)) {
      foodAffinity *= 1.1;
    }

    const mult = shareFactor * foodAffinity * Math.min(2, qty);
    f.hunger = Number(clamp(f.hunger + food.hungerRestore * mult, 0, 100).toFixed(2));
    f.health = Number(clamp(f.health + food.healthRestore * mult, SAFE_OFFLINE_HEALTH_FLOOR, 100).toFixed(2));
    f.mood = Number(clamp(f.mood + food.moodDelta * mult, 0, 100).toFixed(2));
    f.colorVibrancy = Number(clamp(f.colorVibrancy + food.vibrancyDelta * mult, 0, 100).toFixed(2));

    const bondMult =
      f.primaryPersonalityId === PersonalityId.GLUTTONOUS ? 1.3 : beh.careBondMult;
    f.bond = Math.round(clamp(f.bond + food.bondDelta * mult * bondMult, 0, 1000));

    f.condition = Number(
      clamp(
        f.health * 0.35 + f.hunger * 0.25 + f.mood * 0.2 + params.environment.waterQuality * 0.2,
        SAFE_OFFLINE_CONDITION_FLOOR,
        100,
      ).toFixed(2),
    );

    const prevLabel = f.temperamentLabel;
    const drifted = applyBoundedTemperamentDrift(
      f.primaryPersonalityId,
      f.vitalityAxis,
      f.socialAxis,
      food.vitalityDrift * shareFactor,
      food.socialDrift * shareFactor,
    );
    f.vitalityAxis = drifted.vitalityAxis;
    f.socialAxis = drifted.socialAxis;
    f.temperamentLabel = drifted.temperamentLabel;
    if (f.temperamentLabel !== prevLabel) {
      temperamentChanges.push({ fishId: f.fishId, oldLabel: prevLabel, newLabel: f.temperamentLabel });
    }
    return f;
  });

  const gluttonExtraFouling = params.fishes.some((f) => f.primaryPersonalityId === PersonalityId.GLUTTONOUS) ? 1.15 : 1.0;
  const cleanDrop = food.cleanlinessDelta * qty * gluttonExtraFouling;
  const newCleanliness = Number(clamp(params.environment.cleanliness + cleanDrop, 10, 100).toFixed(2));
  const newWaterQuality = Number(clamp(params.environment.waterQuality + cleanDrop * 0.55, 15, 100).toFixed(2));

  return { fishes: updated, newCleanliness, newWaterQuality, temperamentChanges };
}

/**
 * Xử lý tương tác vuốt ve cá thể — phản hồi khác biệt theo tính cách & mức sạch hồ.
 */
export function calculateInteractionResult(params: {
  fish: SimFishInput;
  environment: SimEnvironmentInput;
}): {
  fish: SimFishInput;
  bondGained: number;
  reactionMessage: string;
} {
  const f = { ...params.fish };
  const beh = computeEffectiveBehavior(f.primaryPersonalityId, f.secondaryPersonalityId);
  let baseBond = 10 * beh.careBondMult;
  let reactionMessage = `${f.nickname} vẫy vây đón nhận sự chăm sóc của bạn.`;

  if (f.primaryPersonalityId === PersonalityId.PROUD) {
    if (params.environment.cleanliness >= 85) {
      baseBond *= 1.3;
      reactionMessage = `${f.nickname} (Kiêu sa) xòe rộng vây lụa rực rỡ trong làn nước trong!`;
    } else {
      baseBond *= 0.7;
      reactionMessage = `${f.nickname} (Kiêu sa) có vẻ không hài lòng vì nước hồ chưa đủ sạch (>85%).`;
    }
  } else if (f.primaryPersonalityId === PersonalityId.SHY) {
    reactionMessage =
      f.bond >= 250
        ? `${f.nickname} (Nhút nhát) đã quen hơi và mạnh dạn bơi lại gần tay bạn!`
        : `${f.nickname} (Nhút nhát) hơi rụt rè lùi nhẹ gần chum gốm nhưng vẫn vui hơn.`;
  } else if (f.primaryPersonalityId === PersonalityId.FRIENDLY) {
    reactionMessage = `${f.nickname} (Thân thiện) xoay tròn hào hứng quanh ngón tay bạn!`;
  } else if (f.primaryPersonalityId === PersonalityId.CURIOUS) {
    reactionMessage = `${f.nickname} (Tò mò) lập tức bơi áp sát kính quan sát bạn!`;
  }

  const bondGained = Math.max(4, Math.round(baseBond));
  f.bond = Math.min(1000, f.bond + bondGained);
  f.mood = Number(clamp(f.mood + 6, 0, 100).toFixed(2));

  const drifted = applyBoundedTemperamentDrift(
    f.primaryPersonalityId,
    f.vitalityAxis,
    f.socialAxis,
    1.5,
    3.5,
  );
  f.vitalityAxis = drifted.vitalityAxis;
  f.socialAxis = drifted.socialAxis;
  f.temperamentLabel = drifted.temperamentLabel;

  return { fish: f, bondGained, reactionMessage };
}

/**
 * Xử lý vệ sinh / thay nước hồ cá.
 */
export function calculateCleanResult(env: SimEnvironmentInput): {
  newCleanliness: number;
  newWaterQuality: number;
  newFilterDurability: number;
  ecologyPointsGained: number;
} {
  const wasDirty = env.cleanliness < 85 || env.waterQuality < 85;
  const newCleanliness = Number(clamp(env.cleanliness + 42, 0, 100).toFixed(2));
  const newWaterQuality = Number(clamp(env.waterQuality + 36, 0, 100).toFixed(2));
  const newFilterDurability = Number(clamp(env.filterDurability + 20, 0, 100).toFixed(2));
  const ecologyPointsGained = wasDirty ? 5 : 1;
  return { newCleanliness, newWaterQuality, newFilterDurability, ecologyPointsGained };
}
