import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AquariumDetailDto,
  AquariumEquipmentDto,
  AquariumLedMode,
  LifeStage,
  OfflineCatchupSummary,
  PersonalityId,
  RelationshipStatus,
} from '@thuytoc/shared-types';
import {
  calculateCleanResult,
  calculateFeedingResult,
  calculateInteractionResult,
  computeDensityRatio,
  computeEcologyScore,
  computeFishPairCompatibility,
  SimEnvironmentInput,
  SimFishInput,
  simulateAquariumCatchUp,
} from '@thuytoc/game-core';
import {
  AQUARIUM_TEMPLATE_MAP,
  AQUARIUM_TEMPLATES,
  DECOR_CATALOG,
  DECOR_CATALOG_MAP,
  HIDDEN_TRAIT_MAP,
  TANK_EQUIPMENT_UPGRADE_COSTS,
} from '@thuytoc/game-data';
import { PrismaService } from '../../common/prisma.service';
import { RedisLockService } from '../../common/redis-lock.service';
import { mapFishToDto } from '../fish/fish.mapper';
import {
  BuyPlaceDecorDto,
  FeedAquariumDto,
  InteractFishDto,
  ManualCleanDto,
  UnlockAquariumDto,
  UpdateDecorLayoutDto,
  UpdateEnvironmentDto,
  UpdateEquipmentDto,
  UpdateFeedingSchedulesDto,
} from './aquarium.dto';

@Injectable()
export class AquariumService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lockService: RedisLockService,
  ) {}

  async listAquariums(ownerId: string) {
    const aquariums = await this.prisma.aquarium.findMany({
      where: { ownerId, deletedAt: null },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });
    const results: AquariumDetailDto[] = [];
    for (const aq of aquariums) {
      results.push(await this.getAquariumWithCatchUp(ownerId, aq.id));
    }
    return results;
  }

  /**
   * Luôn chạy Lazy Deterministic Offline Catch-up trên server trước khi trả dữ liệu hồ
   * hoặc thực hiện bất kỳ thao tác chăm sóc nào (chống lệch trạng thái client/server).
   */
  async getAquariumWithCatchUp(ownerId: string, aquariumId: string): Promise<AquariumDetailDto> {
    return this.lockService.withLock(`lock:aquarium:${aquariumId}`, 5000, async () => {
      const now = new Date();
      let offlineDeltaSummary: OfflineCatchupSummary | undefined;

      await this.prisma.$transaction(async (tx) => {
        const aq = await tx.aquarium.findUnique({
          where: { id: aquariumId },
          include: {
            environment: true,
            feedingSchedules: true,
            fishPlacements: {
              include: {
                fish: {
                  include: { personality: true, species: true },
                },
              },
            },
          },
        });
        if (!aq || aq.deletedAt) {
          throw new NotFoundException({ code: 'AQUARIUM_NOT_FOUND', message: 'Không tìm thấy hồ cá.' });
        }
        if (aq.ownerId !== ownerId) {
          throw new ForbiddenException({ code: 'AQUARIUM_FORBIDDEN', message: 'Bạn không có quyền truy cập hồ này.' });
        }
        if (!aq.environment) return;

        const elapsedSec = Math.floor((now.getTime() - aq.environment.lastSimulatedAt.getTime()) / 1000);
        if (elapsedSec < 900) return; // Chưa đủ 1 bước 15 phút

        const invRows = await tx.inventory.findMany({
          where: { userId: ownerId, itemType: 'FOOD' },
        });
        const foodStock = Object.fromEntries(invRows.map((r) => [r.itemCode, r.quantity]));
        const plants = (aq.environment.plantsJson as Array<{ biofilterPower?: number; hidingSpots?: number }>) || [];
        const plantBio = plants.reduce((a, p) => a + (p.biofilterPower ?? 5), 0);
        const hidingSpots = plants.reduce((a, p) => a + (p.hidingSpots ?? 1), 0);

        const simFishes: SimFishInput[] = aq.fishPlacements.map((fp) => ({
          fishId: fp.fish.fishId,
          speciesId: fp.fish.speciesId,
          nickname: fp.fish.nickname,
          ageHours: fp.fish.ageHours,
          lifeStage: fp.fish.lifeStage as LifeStage,
          health: fp.fish.health,
          hunger: fp.fish.hunger,
          mood: fp.fish.mood,
          condition: fp.fish.condition,
          bond: fp.fish.bond,
          colorVibrancy: fp.fish.colorVibrancy,
          primaryPersonalityId: (fp.fish.personality?.primaryPersonalityId ?? PersonalityId.CALM) as PersonalityId,
          secondaryPersonalityId: (fp.fish.personality?.secondaryPersonalityId ?? PersonalityId.CURIOUS) as PersonalityId,
          vitalityAxis: fp.fish.personality?.vitalityAxis ?? 0,
          socialAxis: fp.fish.personality?.socialAxis ?? 0,
          temperamentLabel: fp.fish.personality?.temperamentLabel ?? 'Điềm đạm cân bằng',
        }));

        const simEnv: SimEnvironmentInput = {
          capacityLiters: aq.capacityLiters,
          temperatureC: aq.environment.temperatureC,
          waterQuality: aq.environment.waterQuality,
          cleanliness: aq.environment.cleanliness,
          filterTier: aq.environment.filterTier,
          filterDurability: aq.environment.filterDurability,
          plantBiofilterPower: plantBio,
          hidingSpots,
        };

        const catchup = simulateAquariumCatchUp({
          fishes: simFishes,
          environment: simEnv,
          schedules: aq.feedingSchedules.map((s) => ({
            foodId: s.foodId,
            hourLocal: s.hourLocal,
            minuteLocal: s.minuteLocal,
            quantity: s.quantity,
            isEnabled: s.isEnabled,
          })),
          foodStock,
          fromTime: aq.environment.lastSimulatedAt,
          toTime: now,
        });

        // Persist updated environment
        await tx.aquariumEnvironment.update({
          where: { aquariumId },
          data: {
            waterQuality: catchup.environment.waterQuality,
            cleanliness: catchup.environment.cleanliness,
            filterDurability: catchup.environment.filterDurability,
            ecologyScore: catchup.environment.ecologyScore,
            lastSimulatedAt: now,
          },
        });

        // Persist updated fish & personalities
        for (const f of catchup.fishes) {
          await tx.fishInstance.update({
            where: { fishId: f.fishId },
            data: {
              ageHours: f.ageHours,
              lifeStage: f.lifeStage,
              health: f.health,
              hunger: f.hunger,
              mood: f.mood,
              condition: f.condition,
              bond: f.bond,
              colorVibrancy: f.colorVibrancy,
              lastSimulatedAt: now,
            },
          });
          await tx.fishPersonality.update({
            where: { fishId: f.fishId },
            data: {
              vitalityAxis: f.vitalityAxis,
              socialAxis: f.socialAxis,
              temperamentLabel: f.temperamentLabel,
            },
          });
        }

        // Persist consumed auto-feed inventory & logs
        for (const [foodId, qty] of Object.entries(catchup.inventoryConsumed)) {
          if (qty <= 0) continue;
          await tx.inventory.updateMany({
            where: { userId: ownerId, itemType: 'FOOD', itemCode: foodId, quantity: { gte: qty } },
            data: { quantity: { decrement: qty } },
          });
          await tx.feedingLog.create({
            data: { aquariumId, foodId, fedByUserId: ownerId, quantity: qty, source: 'AUTO_SCHEDULE' },
          });
        }

        // Persist temperament history & stage promotions
        for (const tc of catchup.temperamentChanges) {
          const cf = catchup.fishes.find((x) => x.fishId === tc.fishId);
          await tx.personalityHistory.create({
            data: {
              fishId: tc.fishId,
              oldLabel: tc.oldLabel,
              newLabel: tc.newLabel,
              vitalityAxis: cf?.vitalityAxis ?? 0,
              socialAxis: cf?.socialAxis ?? 0,
              causeCode: tc.cause,
            },
          });
        }
        for (const sp of catchup.stagePromotions) {
          await tx.fishGrowthLog.create({
            data: {
              fishId: sp.fishId,
              eventType: 'STAGE_PROMOTION',
              message: `Trưởng thành từ ${sp.oldStage} lên ${sp.newStage}.`,
            },
          });
        }

        // Grant offline ecology points if earned
        if (catchup.summary.ecologyPointsEarned > 0) {
          const wallet = await tx.playerWallet.update({
            where: { userId: ownerId },
            data: { ecologyPoints: { increment: catchup.summary.ecologyPointsEarned }, version: { increment: 1 } },
          });
          await tx.currencyTransaction.create({
            data: {
              userId: ownerId,
              currencyType: 'ECOLOGY',
              amountDelta: BigInt(catchup.summary.ecologyPointsEarned),
              balanceAfter: BigInt(wallet.ecologyPoints),
              reasonCode: 'OFFLINE_ECOLOGY_REWARD',
              refId: aquariumId,
              idempotencyKey: `eco:offline:${aquariumId}:${Math.floor(now.getTime() / 60000)}`,
            },
          });
        }

        offlineDeltaSummary = catchup.summary;
      });

      const full = await this.loadAquariumDto(ownerId, aquariumId);
      if (offlineDeltaSummary && offlineDeltaSummary.simulatedMinutes > 0) {
        full.offlineDeltaSummary = offlineDeltaSummary;
      }
      return full;
    });
  }

  async feedAquarium(ownerId: string, aquariumId: string, dto: FeedAquariumDto) {
    // Sync offline state first
    await this.getAquariumWithCatchUp(ownerId, aquariumId);

    return this.lockService.withLock(`lock:aquarium:${aquariumId}`, 5000, async () => {
      const qty = dto.quantity ?? 1;

      await this.prisma.$transaction(async (tx) => {
        const aq = await tx.aquarium.findUnique({
          where: { id: aquariumId },
          include: {
            environment: true,
            fishPlacements: { include: { fish: { include: { personality: true } } } },
          },
        });
        if (!aq || aq.deletedAt || !aq.environment) {
          throw new NotFoundException({ code: 'AQUARIUM_NOT_FOUND', message: 'Không tìm thấy hồ cá.' });
        }
        if (aq.ownerId !== ownerId) {
          throw new ForbiddenException({ code: 'AQUARIUM_FORBIDDEN', message: 'Bạn không sở hữu hồ này.' });
        }
        if (aq.fishPlacements.length === 0) {
          throw new BadRequestException({ code: 'AQUARIUM_EMPTY', message: 'Hồ đang trống, không có cá để cho ăn.' });
        }

        // Atomic inventory check & decrement
        const inv = await tx.inventory.findUnique({
          where: {
            userId_itemType_itemCode: {
              userId: ownerId,
              itemType: 'FOOD',
              itemCode: dto.foodId,
            },
          },
        });
        if (!inv || inv.quantity < qty) {
          throw new BadRequestException({
            code: 'INSUFFICIENT_FOOD',
            message: 'Trong kho không đủ loại thức ăn này. Bạn có thể mua thêm bằng Vàng.',
          });
        }

        await tx.inventory.update({
          where: { id: inv.id },
          data: { quantity: { decrement: qty } },
        });

        const simFishes: SimFishInput[] = aq.fishPlacements.map((fp) => ({
          fishId: fp.fish.fishId,
          speciesId: fp.fish.speciesId,
          nickname: fp.fish.nickname,
          ageHours: fp.fish.ageHours,
          lifeStage: fp.fish.lifeStage as LifeStage,
          health: fp.fish.health,
          hunger: fp.fish.hunger,
          mood: fp.fish.mood,
          condition: fp.fish.condition,
          bond: fp.fish.bond,
          colorVibrancy: fp.fish.colorVibrancy,
          primaryPersonalityId: (fp.fish.personality?.primaryPersonalityId ?? PersonalityId.CALM) as PersonalityId,
          secondaryPersonalityId: (fp.fish.personality?.secondaryPersonalityId ?? PersonalityId.CURIOUS) as PersonalityId,
          vitalityAxis: fp.fish.personality?.vitalityAxis ?? 0,
          socialAxis: fp.fish.personality?.socialAxis ?? 0,
          temperamentLabel: fp.fish.personality?.temperamentLabel ?? 'Điềm đạm cân bằng',
        }));

        const plants = (aq.environment.plantsJson as Array<{ biofilterPower?: number; hidingSpots?: number }>) || [];
        const simEnv: SimEnvironmentInput = {
          capacityLiters: aq.capacityLiters,
          temperatureC: aq.environment.temperatureC,
          waterQuality: aq.environment.waterQuality,
          cleanliness: aq.environment.cleanliness,
          filterTier: aq.environment.filterTier,
          filterDurability: aq.environment.filterDurability,
          plantBiofilterPower: plants.reduce((a, p) => a + (p.biofilterPower ?? 5), 0),
          hidingSpots: plants.reduce((a, p) => a + (p.hidingSpots ?? 1), 0),
        };

        const res = calculateFeedingResult({
          fishes: simFishes,
          environment: simEnv,
          foodId: dto.foodId,
          quantity: qty,
          targetFishId: dto.targetFishId,
        });

        const densityRatio = computeDensityRatio(res.fishes, aq.capacityLiters);
        const rels = await tx.fishRelationship.findMany({ where: { aquariumId } });
        const avgRel = rels.length > 0 ? rels.reduce((a, r) => a + r.affinityScore, 0) / rels.length : 40;
        const ecoScore = computeEcologyScore(
          { ...simEnv, cleanliness: res.newCleanliness, waterQuality: res.newWaterQuality },
          densityRatio,
          avgRel,
        );

        await tx.aquariumEnvironment.update({
          where: { aquariumId },
          data: {
            cleanliness: res.newCleanliness,
            waterQuality: res.newWaterQuality,
            ecologyScore: ecoScore,
            lastSimulatedAt: new Date(),
          },
        });

        for (const f of res.fishes) {
          await tx.fishInstance.update({
            where: { fishId: f.fishId },
            data: {
              health: f.health,
              hunger: f.hunger,
              mood: f.mood,
              condition: f.condition,
              bond: f.bond,
              colorVibrancy: f.colorVibrancy,
              lastSimulatedAt: new Date(),
            },
          });
          await tx.fishPersonality.update({
            where: { fishId: f.fishId },
            data: {
              vitalityAxis: f.vitalityAxis,
              socialAxis: f.socialAxis,
              temperamentLabel: f.temperamentLabel,
            },
          });
        }

        for (const tc of res.temperamentChanges) {
          const cf = res.fishes.find((x) => x.fishId === tc.fishId);
          await tx.personalityHistory.create({
            data: {
              fishId: tc.fishId,
              oldLabel: tc.oldLabel,
              newLabel: tc.newLabel,
              vitalityAxis: cf?.vitalityAxis ?? 0,
              socialAxis: cf?.socialAxis ?? 0,
              causeCode: 'CAUSE_FEEDING',
            },
          });
        }

        await tx.feedingLog.create({
          data: {
            aquariumId,
            foodId: dto.foodId,
            fedByUserId: ownerId,
            quantity: qty,
            source: 'MANUAL',
          },
        });
      });

      const [aquarium, inventory] = await Promise.all([
        this.loadAquariumDto(ownerId, aquariumId),
        this.prisma.inventory.findMany({ where: { userId: ownerId, itemType: 'FOOD' } }),
      ]);
      return { aquarium, inventory };
    });
  }

  async cleanAquarium(ownerId: string, aquariumId: string) {
    await this.getAquariumWithCatchUp(ownerId, aquariumId);

    let ecoGained = 0;
    await this.prisma.$transaction(async (tx) => {
      const aq = await tx.aquarium.findUnique({
        where: { id: aquariumId },
        include: {
          environment: true,
          fishPlacements: { include: { fish: { include: { personality: true } } } },
        },
      });
      if (!aq || aq.deletedAt || !aq.environment) {
        throw new NotFoundException({ code: 'AQUARIUM_NOT_FOUND', message: 'Không tìm thấy hồ cá.' });
      }
      if (aq.ownerId !== ownerId) {
        throw new ForbiddenException({ code: 'AQUARIUM_FORBIDDEN', message: 'Bạn không sở hữu hồ này.' });
      }

      const plants = (aq.environment.plantsJson as Array<{ biofilterPower?: number; hidingSpots?: number }>) || [];
      const simEnv: SimEnvironmentInput = {
        capacityLiters: aq.capacityLiters,
        temperatureC: aq.environment.temperatureC,
        waterQuality: aq.environment.waterQuality,
        cleanliness: aq.environment.cleanliness,
        filterTier: aq.environment.filterTier,
        filterDurability: aq.environment.filterDurability,
        plantBiofilterPower: plants.reduce((a, p) => a + (p.biofilterPower ?? 5), 0),
        hidingSpots: plants.reduce((a, p) => a + (p.hidingSpots ?? 1), 0),
      };

      const cleaned = calculateCleanResult(simEnv);
      ecoGained = cleaned.ecologyPointsGained;

      const simFishes: SimFishInput[] = aq.fishPlacements.map((fp) => ({
        fishId: fp.fish.fishId,
        speciesId: fp.fish.speciesId,
        nickname: fp.fish.nickname,
        ageHours: fp.fish.ageHours,
        lifeStage: fp.fish.lifeStage as LifeStage,
        health: fp.fish.health,
        hunger: fp.fish.hunger,
        mood: fp.fish.mood,
        condition: fp.fish.condition,
        bond: fp.fish.bond,
        colorVibrancy: fp.fish.colorVibrancy,
        primaryPersonalityId: (fp.fish.personality?.primaryPersonalityId ?? PersonalityId.CALM) as PersonalityId,
        secondaryPersonalityId: (fp.fish.personality?.secondaryPersonalityId ?? PersonalityId.CURIOUS) as PersonalityId,
        vitalityAxis: fp.fish.personality?.vitalityAxis ?? 0,
        socialAxis: fp.fish.personality?.socialAxis ?? 0,
        temperamentLabel: fp.fish.personality?.temperamentLabel ?? 'Điềm đạm cân bằng',
      }));
      const densityRatio = computeDensityRatio(simFishes, aq.capacityLiters);
      const rels = await tx.fishRelationship.findMany({ where: { aquariumId } });
      const avgRel = rels.length > 0 ? rels.reduce((a, r) => a + r.affinityScore, 0) / rels.length : 40;
      const ecoScore = computeEcologyScore(
        {
          ...simEnv,
          cleanliness: cleaned.newCleanliness,
          waterQuality: cleaned.newWaterQuality,
          filterDurability: cleaned.newFilterDurability,
        },
        densityRatio,
        avgRel,
      );

      await tx.aquariumEnvironment.update({
        where: { aquariumId },
        data: {
          cleanliness: cleaned.newCleanliness,
          waterQuality: cleaned.newWaterQuality,
          filterDurability: cleaned.newFilterDurability,
          ecologyScore: ecoScore,
          lastSimulatedAt: new Date(),
        },
      });

      const wallet = await tx.playerWallet.update({
        where: { userId: ownerId },
        data: { ecologyPoints: { increment: ecoGained }, version: { increment: 1 } },
      });

      await tx.currencyTransaction.create({
        data: {
          userId: ownerId,
          currencyType: 'ECOLOGY',
          amountDelta: BigInt(ecoGained),
          balanceAfter: BigInt(wallet.ecologyPoints),
          reasonCode: 'AQUARIUM_CLEAN',
          refId: aquariumId,
          idempotencyKey: `clean:${aquariumId}:${Date.now()}`,
        },
      });
    });

    const [aquarium, wallet] = await Promise.all([
      this.loadAquariumDto(ownerId, aquariumId),
      this.prisma.playerWallet.findUnique({ where: { userId: ownerId } }),
    ]);

    return {
      aquarium,
      ecologyPointsGained: ecoGained,
      wallet: wallet
        ? {
            gold: Number(wallet.gold),
            jade: Number(wallet.jade),
            gachaTickets: wallet.gachaTickets,
            prestigePoints: wallet.prestigePoints,
            ecologyPoints: wallet.ecologyPoints,
          }
        : undefined,
    };
  }

  async manualCleanAquarium(ownerId: string, aquariumId: string, dto: ManualCleanDto) {
    const units = Math.max(1, Math.min(12, Math.floor(dto.unitsCleaned)));
    let cleanlinessGained = 0;
    let waterQualityGained = 0;
    const ecologyPointsGained = Math.min(16, units * 2);
    const goldGained = Math.min(64, units * 8);

    const updatedWallet = await this.prisma.$transaction(async (tx) => {
      const aq = await tx.aquarium.findUnique({
        where: { id: aquariumId },
        include: {
          environment: true,
          fishPlacements: { include: { fish: { include: { personality: true } } } },
        },
      });
      if (!aq || aq.deletedAt || !aq.environment) {
        throw new NotFoundException({ code: 'AQUARIUM_NOT_FOUND', message: 'Không tìm thấy hồ cá.' });
      }
      if (aq.ownerId !== ownerId) {
        throw new ForbiddenException({ code: 'AQUARIUM_FORBIDDEN', message: 'Bạn không sở hữu hồ này.' });
      }

      const cleanDelta =
        dto.tool === 'SIPHON' ? units * 4 : dto.tool === 'SHEARS' ? units * 3 : units * 2;
      const wqDelta =
        dto.tool === 'SCRAPER' ? units * 4 : dto.tool === 'SHEARS' ? units * 2 : units * 2;
      const nextClean = Math.min(100, aq.environment.cleanliness + cleanDelta);
      const nextWq = Math.min(100, aq.environment.waterQuality + wqDelta);
      cleanlinessGained = Math.max(0, nextClean - aq.environment.cleanliness);
      waterQualityGained = Math.max(0, nextWq - aq.environment.waterQuality);

      const plants = (aq.environment.plantsJson as Array<{ biofilterPower?: number; hidingSpots?: number }>) || [];
      const simFishes: SimFishInput[] = aq.fishPlacements.map((fp) => ({
        fishId: fp.fish.fishId,
        speciesId: fp.fish.speciesId,
        nickname: fp.fish.nickname,
        ageHours: fp.fish.ageHours,
        lifeStage: fp.fish.lifeStage as LifeStage,
        health: fp.fish.health,
        hunger: fp.fish.hunger,
        mood: fp.fish.mood,
        condition: fp.fish.condition,
        bond: fp.fish.bond,
        colorVibrancy: fp.fish.colorVibrancy,
        primaryPersonalityId: (fp.fish.personality?.primaryPersonalityId ?? PersonalityId.CALM) as PersonalityId,
        secondaryPersonalityId: (fp.fish.personality?.secondaryPersonalityId ?? PersonalityId.CURIOUS) as PersonalityId,
        vitalityAxis: fp.fish.personality?.vitalityAxis ?? 0,
        socialAxis: fp.fish.personality?.socialAxis ?? 0,
        temperamentLabel: fp.fish.personality?.temperamentLabel ?? 'Điềm đạm cân bằng',
      }));
      const densityRatio = computeDensityRatio(simFishes, aq.capacityLiters);
      const rels = await tx.fishRelationship.findMany({ where: { aquariumId } });
      const avgRel = rels.length > 0 ? rels.reduce((a, r) => a + r.affinityScore, 0) / rels.length : 40;
      const ecoScore = computeEcologyScore(
        {
          capacityLiters: aq.capacityLiters,
          temperatureC: aq.environment.temperatureC,
          waterQuality: nextWq,
          cleanliness: nextClean,
          filterTier: aq.environment.filterTier,
          filterDurability: aq.environment.filterDurability,
          plantBiofilterPower: plants.reduce((a, p) => a + (p.biofilterPower ?? 5), 0),
          hidingSpots: plants.reduce((a, p) => a + (p.hidingSpots ?? 1), 0),
        },
        densityRatio,
        avgRel,
      );

      await tx.aquariumEnvironment.update({
        where: { aquariumId },
        data: {
          cleanliness: nextClean,
          waterQuality: nextWq,
          ecologyScore: ecoScore,
          lastSimulatedAt: new Date(),
        },
      });

      const wallet = await tx.playerWallet.update({
        where: { userId: ownerId },
        data: {
          gold: { increment: BigInt(goldGained) },
          ecologyPoints: { increment: ecologyPointsGained },
          version: { increment: 1 },
        },
      });

      await tx.currencyTransaction.create({
        data: {
          userId: ownerId,
          currencyType: 'GOLD',
          amountDelta: BigInt(goldGained),
          balanceAfter: wallet.gold,
          reasonCode: dto.tool === 'SIPHON' ? 'MANUAL_SIPHON' : 'MANUAL_SCRAPER',
          refId: aquariumId,
          idempotencyKey: `mclean:${dto.tool}:${aquariumId}:${Date.now()}:${Math.random().toString(36).slice(2, 6)}`,
        },
      });

      return wallet;
    });

    const aquarium = await this.loadAquariumDto(ownerId, aquariumId);
    return {
      tool: dto.tool,
      unitsCleaned: units,
      cleanlinessGained,
      waterQualityGained,
      ecologyPointsGained,
      goldGained,
      aquarium,
      wallet: {
        gold: Number(updatedWallet.gold),
        jade: Number(updatedWallet.jade),
        gachaTickets: updatedWallet.gachaTickets,
        prestigePoints: updatedWallet.prestigePoints,
        ecologyPoints: updatedWallet.ecologyPoints,
      },
    };
  }

  async updateEnvironment(ownerId: string, aquariumId: string, dto: UpdateEnvironmentDto) {
    const aq = await this.prisma.aquarium.findUnique({ where: { id: aquariumId } });
    if (!aq || aq.deletedAt) {
      throw new NotFoundException({ code: 'AQUARIUM_NOT_FOUND', message: 'Không tìm thấy hồ cá.' });
    }
    if (aq.ownerId !== ownerId) {
      throw new ForbiddenException({ code: 'AQUARIUM_FORBIDDEN', message: 'Bạn không sở hữu hồ này.' });
    }
    if (dto.temperatureC !== undefined) {
      await this.prisma.aquariumEnvironment.update({
        where: { aquariumId },
        data: { temperatureC: dto.temperatureC },
      });
    }
    return this.loadAquariumDto(ownerId, aquariumId);
  }

  async interactWithFish(ownerId: string, aquariumId: string, dto: InteractFishDto) {
    let bondGained = 0;
    let reactionMessage = '';
    let unlockedTraitName: string | null = null;

    await this.prisma.$transaction(async (tx) => {
      const aq = await tx.aquarium.findUnique({
        where: { id: aquariumId },
        include: { environment: true },
      });
      if (!aq || aq.deletedAt || !aq.environment) {
        throw new NotFoundException({ code: 'AQUARIUM_NOT_FOUND', message: 'Không tìm thấy hồ cá.' });
      }
      if (aq.ownerId !== ownerId) {
        throw new ForbiddenException({ code: 'AQUARIUM_FORBIDDEN', message: 'Bạn không sở hữu hồ này.' });
      }

      const placement = await tx.aquariumFish.findFirst({
        where: { aquariumId, fishId: dto.fishId },
        include: { fish: { include: { personality: true } } },
      });
      if (!placement || !placement.fish.personality) {
        throw new NotFoundException({ code: 'FISH_NOT_IN_AQUARIUM', message: 'Cá thể không ở trong hồ này.' });
      }

      const fRec = placement.fish;
      const pRec = placement.fish.personality;

      const simFish: SimFishInput = {
        fishId: fRec.fishId,
        speciesId: fRec.speciesId,
        nickname: fRec.nickname,
        ageHours: fRec.ageHours,
        lifeStage: fRec.lifeStage as LifeStage,
        health: fRec.health,
        hunger: fRec.hunger,
        mood: fRec.mood,
        condition: fRec.condition,
        bond: fRec.bond,
        colorVibrancy: fRec.colorVibrancy,
        primaryPersonalityId: pRec.primaryPersonalityId as PersonalityId,
        secondaryPersonalityId: pRec.secondaryPersonalityId as PersonalityId,
        vitalityAxis: pRec.vitalityAxis,
        socialAxis: pRec.socialAxis,
        temperamentLabel: pRec.temperamentLabel,
      };

      const simEnv: SimEnvironmentInput = {
        capacityLiters: aq.capacityLiters,
        temperatureC: aq.environment.temperatureC,
        waterQuality: aq.environment.waterQuality,
        cleanliness: aq.environment.cleanliness,
        filterTier: aq.environment.filterTier,
        filterDurability: aq.environment.filterDurability,
        plantBiofilterPower: 14,
        hidingSpots: 4,
      };

      const res = calculateInteractionResult({ fish: simFish, environment: simEnv });
      bondGained = res.bondGained;
      reactionMessage = res.reactionMessage;

      const prevProgress = (pRec.unlockProgressJson as { interactions?: number })?.interactions ?? 0;
      const nextInteractions = prevProgress + 1;
      const hiddenCfg = pRec.hiddenTraitId ? HIDDEN_TRAIT_MAP[pRec.hiddenTraitId] : null;
      const justUnlocked =
        !pRec.hiddenTraitUnlocked &&
        Boolean(hiddenCfg) &&
        nextInteractions >= (hiddenCfg?.requiredInteractions ?? 8);

      if (justUnlocked && hiddenCfg) {
        unlockedTraitName = hiddenCfg.vnName;
      }

      await tx.fishInstance.update({
        where: { fishId: fRec.fishId },
        data: {
          bond: res.fish.bond,
          mood: res.fish.mood,
          lastSimulatedAt: new Date(),
        },
      });

      await tx.fishPersonality.update({
        where: { fishId: fRec.fishId },
        data: {
          vitalityAxis: res.fish.vitalityAxis,
          socialAxis: res.fish.socialAxis,
          temperamentLabel: res.fish.temperamentLabel,
          unlockProgressJson: { interactions: nextInteractions },
          ...(justUnlocked ? { hiddenTraitUnlocked: true } : {}),
        },
      });

      if (justUnlocked && hiddenCfg) {
        await tx.fishGrowthLog.create({
          data: {
            fishId: fRec.fishId,
            eventType: 'HIDDEN_TRAIT_UNLOCKED',
            message: `${fRec.nickname} đã khai mở Tính cách ẩn: ${hiddenCfg.vnName}!`,
          },
        });
      }
    });

    const aquarium = await this.loadAquariumDto(ownerId, aquariumId);
    return { aquarium, bondGained, reactionMessage, unlockedTraitName };
  }

  async updateFeedingSchedules(ownerId: string, aquariumId: string, dto: UpdateFeedingSchedulesDto) {
    const aq = await this.prisma.aquarium.findUnique({ where: { id: aquariumId } });
    if (!aq || aq.deletedAt) {
      throw new NotFoundException({ code: 'AQUARIUM_NOT_FOUND', message: 'Không tìm thấy hồ cá.' });
    }
    if (aq.ownerId !== ownerId) {
      throw new ForbiddenException({ code: 'AQUARIUM_FORBIDDEN', message: 'Bạn không sở hữu hồ này.' });
    }
    if (dto.schedules.length > 4) {
      throw new BadRequestException({ code: 'TOO_MANY_SCHEDULES', message: 'Tối đa 4 khung giờ tự động.' });
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.feedingSchedule.deleteMany({ where: { aquariumId } });
      if (dto.schedules.length > 0) {
        await tx.feedingSchedule.createMany({
          data: dto.schedules.map((s) => ({
            aquariumId,
            foodId: s.foodId,
            hourLocal: s.hourLocal,
            minuteLocal: s.minuteLocal,
            quantity: s.quantity,
            isEnabled: s.isEnabled,
          })),
        });
      }
    });

    return this.loadAquariumDto(ownerId, aquariumId);
  }

  async placeFishInAquarium(ownerId: string, aquariumId: string, fishId: string) {
    return this.lockService.withLock(`lock:aquarium:${aquariumId}`, 5000, async () => {
      await this.prisma.$transaction(async (tx) => {
        const aq = await tx.aquarium.findUnique({
          where: { id: aquariumId },
          include: {
            environment: true,
            fishPlacements: {
              include: { fish: { include: { personality: true } } },
            },
          },
        });
        if (!aq || aq.deletedAt || !aq.environment) {
          throw new NotFoundException({ code: 'AQUARIUM_NOT_FOUND', message: 'Không tìm thấy hồ cá.' });
        }
        if (aq.ownerId !== ownerId) {
          throw new ForbiddenException({ code: 'AQUARIUM_FORBIDDEN', message: 'Bạn không sở hữu hồ này.' });
        }
        const maxFishCap = Math.max(8, Math.floor(aq.capacityLiters / 12));
        if (aq.fishPlacements.length >= maxFishCap) {
          throw new BadRequestException({
            code: 'AQUARIUM_FULL',
            message: `${aq.name} (${aq.capacityLiters}L) tối đa ${maxFishCap} cá thể cùng lúc. Hãy mở hồ lớn hơn hoặc cất bớt 1 cá vào Kho.`,
          });
        }

        const fish = await tx.fishInstance.findUnique({
          where: { fishId },
          include: { personality: true, aquariumPlacement: true },
        });
        if (!fish || fish.deletedAt) {
          throw new NotFoundException({ code: 'FISH_NOT_FOUND', message: 'Không tìm thấy cá thể.' });
        }
        if (fish.ownerId !== ownerId) {
          throw new ForbiddenException({ code: 'FISH_NOT_OWNED', message: 'Bạn không sở hữu cá thể này.' });
        }
        if (fish.aquariumPlacement) {
          if (fish.aquariumPlacement.aquariumId === aquariumId) {
            return; // Already in this aquarium
          }
          await tx.aquariumFish.delete({ where: { fishId } });
        }

        await tx.aquariumFish.create({
          data: { aquariumId, fishId },
        });

        // Compute pairwise relationships with existing tankmates
        const plants = (aq.environment.plantsJson as Array<{ hidingSpots?: number }>) || [];
        const hidingSpots = plants.reduce((a, p) => a + (p.hidingSpots ?? 1), 0);
        const newCount = aq.fishPlacements.length + 1;
        const approxDensity = Math.min(1.4, newCount / 6);

        for (const existing of aq.fishPlacements) {
          if (existing.fishId === fishId) continue;
          const a = existing.fish.fishId < fish.fishId ? existing.fish : fish;
          const b = existing.fish.fishId < fish.fishId ? fish : existing.fish;
          const compat = computeFishPairCompatibility({
            speciesA: a.speciesId,
            personalityA: (a.personality?.primaryPersonalityId ?? PersonalityId.CALM) as PersonalityId,
            speciesB: b.speciesId,
            personalityB: (b.personality?.primaryPersonalityId ?? PersonalityId.CALM) as PersonalityId,
            hidingSpots,
            densityRatio: approxDensity,
          });
          await tx.fishRelationship.upsert({
            where: { fishAId_fishBId: { fishAId: a.fishId, fishBId: b.fishId } },
            update: {
              aquariumId,
              affinityScore: compat.affinityScore,
              status: compat.status,
            },
            create: {
              aquariumId,
              fishAId: a.fishId,
              fishBId: b.fishId,
              affinityScore: compat.affinityScore,
              status: compat.status,
            },
          });
        }
      });

      return this.loadAquariumDto(ownerId, aquariumId);
    });
  }

  async removeFishFromAquarium(ownerId: string, aquariumId: string, fishId: string) {
    return this.lockService.withLock(`lock:aquarium:${aquariumId}`, 5000, async () => {
      await this.prisma.$transaction(async (tx) => {
        const aq = await tx.aquarium.findUnique({ where: { id: aquariumId } });
        if (!aq || aq.deletedAt) {
          throw new NotFoundException({ code: 'AQUARIUM_NOT_FOUND', message: 'Không tìm thấy hồ cá.' });
        }
        if (aq.ownerId !== ownerId) {
          throw new ForbiddenException({ code: 'AQUARIUM_FORBIDDEN', message: 'Bạn không sở hữu hồ này.' });
        }

        await tx.aquariumFish.deleteMany({
          where: { aquariumId, fishId },
        });
        await tx.fishRelationship.deleteMany({
          where: {
            aquariumId,
            OR: [{ fishAId: fishId }, { fishBId: fishId }],
          },
        });
      });

      return this.loadAquariumDto(ownerId, aquariumId);
    });
  }

  async getDecorAndTankCatalog(ownerId: string) {
    const [ownedAquariums, decorInv] = await Promise.all([
      this.prisma.aquarium.findMany({
        where: { ownerId, deletedAt: null },
        select: { id: true, themeCode: true, name: true, capacityLiters: true },
      }),
      this.prisma.inventory.findMany({
        where: { userId: ownerId, itemType: 'DECOR' },
      }),
    ]);

    return {
      decorCatalog: DECOR_CATALOG,
      aquariumTemplates: AQUARIUM_TEMPLATES,
      ownedThemeCodes: ownedAquariums.map((a) => a.themeCode),
      ownedDecorCounts: Object.fromEntries(decorInv.map((i) => [i.itemCode, i.quantity])),
    };
  }

  async unlockAquarium(ownerId: string, dto: UnlockAquariumDto) {
    const tpl = AQUARIUM_TEMPLATE_MAP[dto.themeCode];
    if (!tpl) {
      throw new BadRequestException({ code: 'INVALID_TANK_THEME', message: 'Mẫu hồ cá không hợp lệ.' });
    }

    let createdId = '';
    const updatedWallet = await this.prisma.$transaction(async (tx) => {
      const existingCount = await tx.aquarium.count({
        where: { ownerId, deletedAt: null },
      });
      if (existingCount >= 5) {
        throw new BadRequestException({ code: 'MAX_AQUARIUMS_REACHED', message: 'Bạn đã đạt giới hạn 5 hồ cá.' });
      }

      const [wallet] = await tx.$queryRaw<
        Array<{ user_id: string; gold: bigint; jade: bigint; gacha_tickets: number; prestige_points: number; ecology_points: number }>
      >`SELECT user_id, gold, jade, gacha_tickets, prestige_points, ecology_points FROM player_wallets WHERE user_id = ${ownerId}::uuid FOR UPDATE`;

      if (!wallet) {
        throw new NotFoundException({ code: 'WALLET_NOT_FOUND', message: 'Không tìm thấy ví người chơi.' });
      }
      if (Number(wallet.gold) < tpl.priceGold) {
        throw new BadRequestException({
          code: 'INSUFFICIENT_GOLD',
          message: `Cần ${tpl.priceGold} Vàng để mở khóa ${tpl.vnName}.`,
        });
      }
      if (wallet.ecology_points < tpl.minEcologyPoints) {
        throw new BadRequestException({
          code: 'INSUFFICIENT_ECOLOGY',
          message: `Cần ít nhất ${tpl.minEcologyPoints} Điểm Sinh Thái để mở ${tpl.vnName}.`,
        });
      }

      const nextGold = Number(wallet.gold) - tpl.priceGold;
      await tx.playerWallet.update({
        where: { userId: ownerId },
        data: { gold: BigInt(nextGold), version: { increment: 1 } },
      });

      if (tpl.priceGold > 0) {
        await tx.currencyTransaction.create({
          data: {
            userId: ownerId,
            currencyType: 'GOLD',
            amountDelta: BigInt(-tpl.priceGold),
            balanceAfter: BigInt(nextGold),
            reasonCode: 'UNLOCK_AQUARIUM',
            refId: tpl.themeCode,
            idempotencyKey: `tank:${tpl.themeCode}:${Date.now()}`,
          },
        });
      }

      const aq = await tx.aquarium.create({
        data: {
          ownerId,
          name: (dto.customName?.trim() || tpl.vnName).slice(0, 60),
          capacityLiters: tpl.capacityLiters,
          themeCode: tpl.themeCode,
          isPublic: true,
        },
      });
      createdId = aq.id;

      await tx.aquariumEnvironment.create({
        data: {
          aquariumId: aq.id,
          temperatureC: 26.0,
          waterQuality: 96,
          cleanliness: 96,
          filterTier: tpl.capacityLiters >= 100 ? 2 : 1,
          filterDurability: 100,
          ecologyScore: 95,
          plantsJson: [
            { code: 'decor_rong_duoi_cho', vnName: 'Rừng Rong Đuôi Chó', x: 0.16, biofilterPower: 7, hidingSpots: 2 },
          ],
          decorJson:
            tpl.themeCode === 'NON_BO_SON_THUY'
              ? [{ code: 'decor_non_bo_ninh_binh', vnName: 'Đá Non Bộ Ninh Bình', x: 0.48, y: 0.83 }]
              : tpl.themeCode === 'LONG_MON_CAM_THACH'
                ? [
                    { code: 'decor_tuong_chep_bat_trang', vnName: 'Tượng Cá Chép Bát Tràng', x: 0.72, y: 0.84 },
                    { code: 'decor_non_bo_ninh_binh', vnName: 'Đá Non Bộ Ninh Bình', x: 0.28, y: 0.83 },
                  ]
                : [{ code: 'decor_chum_chu_dau', vnName: 'Chum Gốm Chu Đậu', x: 0.65, y: 0.84 }],
        },
      });

      return {
        gold: nextGold,
        jade: Number(wallet.jade),
        gachaTickets: wallet.gacha_tickets,
        prestigePoints: wallet.prestige_points,
        ecologyPoints: wallet.ecology_points,
      };
    });

    const [aquarium, aquariums] = await Promise.all([
      this.loadAquariumDto(ownerId, createdId),
      this.listAquariums(ownerId),
    ]);
    return { aquarium, aquariums, wallet: updatedWallet };
  }

  async buyAndPlaceDecor(ownerId: string, aquariumId: string, dto: BuyPlaceDecorDto) {
    const cfg = DECOR_CATALOG_MAP[dto.code];
    if (!cfg) {
      throw new BadRequestException({ code: 'INVALID_DECOR', message: 'Vật phẩm trang trí không tồn tại.' });
    }

    const wallet = await this.prisma.$transaction(async (tx) => {
      const aq = await tx.aquarium.findUnique({
        where: { id: aquariumId },
        include: { environment: true },
      });
      if (!aq || aq.deletedAt || !aq.environment) {
        throw new NotFoundException({ code: 'AQUARIUM_NOT_FOUND', message: 'Không tìm thấy hồ cá.' });
      }
      if (aq.ownerId !== ownerId) {
        throw new ForbiddenException({ code: 'AQUARIUM_FORBIDDEN', message: 'Bạn không sở hữu hồ này.' });
      }

      const [wRow] = await tx.$queryRaw<
        Array<{ user_id: string; gold: bigint; jade: bigint; gacha_tickets: number; prestige_points: number; ecology_points: number }>
      >`SELECT user_id, gold, jade, gacha_tickets, prestige_points, ecology_points FROM player_wallets WHERE user_id = ${ownerId}::uuid FOR UPDATE`;

      if (!wRow || Number(wRow.gold) < cfg.priceGold) {
        throw new BadRequestException({
          code: 'INSUFFICIENT_GOLD',
          message: `Cần ${cfg.priceGold} Vàng để mua ${cfg.vnName}.`,
        });
      }

      const nextGold = Number(wRow.gold) - cfg.priceGold;
      const nextEcoPts = wRow.ecology_points + Math.round(cfg.ecologyBonus / 2);

      await tx.playerWallet.update({
        where: { userId: ownerId },
        data: {
          gold: BigInt(nextGold),
          ecologyPoints: nextEcoPts,
          version: { increment: 1 },
        },
      });

      await tx.currencyTransaction.create({
        data: {
          userId: ownerId,
          currencyType: 'GOLD',
          amountDelta: BigInt(-cfg.priceGold),
          balanceAfter: BigInt(nextGold),
          reasonCode: 'BUY_DECOR',
          refId: cfg.code,
          idempotencyKey: `decor:${cfg.code}:${Date.now()}`,
        },
      });

      await tx.inventory.upsert({
        where: { userId_itemType_itemCode: { userId: ownerId, itemType: 'DECOR', itemCode: cfg.code } },
        update: { quantity: { increment: 1 } },
        create: { userId: ownerId, itemType: 'DECOR', itemCode: cfg.code, quantity: 1 },
      });

      const currentDecor =
        (aq.environment.decorJson as Array<{ code: string; vnName: string; x: number; y: number }>) || [];
      const currentPlants =
        (aq.environment.plantsJson as Array<{
          code: string;
          vnName: string;
          x: number;
          biofilterPower: number;
          hidingSpots: number;
        }>) || [];

      const placeX = dto.x ?? cfg.defaultX;
      const placeY = dto.y ?? cfg.defaultY;
      const nextDecor = [
        ...currentDecor.filter((d) => d.code !== cfg.code),
        { code: cfg.code, vnName: cfg.vnName, x: placeX, y: placeY },
      ].slice(0, 10);

      const nextPlants =
        cfg.category === 'PLANT'
          ? [
              ...currentPlants.filter((p) => p.code !== cfg.code),
              {
                code: cfg.code,
                vnName: cfg.vnName,
                x: placeX,
                biofilterPower: cfg.biofilterBonus,
                hidingSpots: cfg.hidingSpotsBonus,
              },
            ]
          : currentPlants;

      const nextFilterTier =
        cfg.category === 'FILTER' ? Math.min(4, aq.environment.filterTier + 1) : aq.environment.filterTier;
      const nextEcoScore = Math.min(100, Math.round(aq.environment.ecologyScore + cfg.ecologyBonus * 0.45));
      const nextWq = Math.min(100, Math.round(aq.environment.waterQuality + cfg.biofilterBonus * 0.5));

      await tx.aquariumEnvironment.update({
        where: { aquariumId },
        data: {
          decorJson: nextDecor as object,
          plantsJson: nextPlants as object,
          filterTier: nextFilterTier,
          ecologyScore: nextEcoScore,
          waterQuality: nextWq,
        },
      });

      return {
        gold: nextGold,
        jade: Number(wRow.jade),
        gachaTickets: wRow.gacha_tickets,
        prestigePoints: wRow.prestige_points,
        ecologyPoints: nextEcoPts,
      };
    });

    const aquarium = await this.loadAquariumDto(ownerId, aquariumId);
    return { aquarium, wallet };
  }

  async updateDecorLayout(ownerId: string, aquariumId: string, dto: UpdateDecorLayoutDto) {
    const aq = await this.prisma.aquarium.findUnique({
      where: { id: aquariumId },
      include: { environment: true },
    });
    if (!aq || aq.deletedAt || !aq.environment) {
      throw new NotFoundException({ code: 'AQUARIUM_NOT_FOUND', message: 'Không tìm thấy hồ cá.' });
    }
    if (aq.ownerId !== ownerId) {
      throw new ForbiddenException({ code: 'AQUARIUM_FORBIDDEN', message: 'Bạn không sở hữu hồ này.' });
    }

    const sanitized = dto.decor
      .filter((item) => Boolean(DECOR_CATALOG_MAP[item.code]))
      .slice(0, 10)
      .map((item) => ({
        code: item.code,
        vnName: DECOR_CATALOG_MAP[item.code].vnName,
        x: Math.max(0.08, Math.min(0.92, item.x)),
        y: Math.max(0.08, Math.min(0.92, item.y)),
      }));

    await this.prisma.aquariumEnvironment.update({
      where: { aquariumId },
      data: { decorJson: sanitized as object },
    });

    return this.loadAquariumDto(ownerId, aquariumId);
  }

  private async loadEquipmentForAquarium(ownerId: string, aquariumId: string): Promise<AquariumEquipmentDto> {
    const rows = await this.prisma.inventory.findMany({
      where: {
        userId: ownerId,
        itemType: 'TANK_GEAR',
        itemCode: { startsWith: `${aquariumId}:` },
      },
    });
    const map = new Map(rows.map((r) => [r.itemCode, r.quantity]));
    const ledIdx = map.get(`${aquariumId}:led`) ?? 1; // Default NATURAL soft daylight!
    const ledModes: AquariumLedMode[] = ['OFF', 'NATURAL', 'LOTUS_PINK', 'MOON_CYAN'];
    return {
      airStoneLevel: Math.max(0, Math.min(3, map.get(`${aquariumId}:airStone`) ?? 0)),
      waterfallLevel: Math.max(0, Math.min(3, map.get(`${aquariumId}:waterfall`) ?? 0)),
      ledMode: ledModes[Math.max(0, Math.min(3, ledIdx))] ?? 'NATURAL',
    };
  }

  /**
   * Phase 7 (Pack 2): Nâng cấp & điều khiển thiết bị bể 2.5D hiển thị trực tiếp (Sục khí Oxy, Lọc Thác, Đèn LED quang phổ)
   */
  async updateAquariumEquipment(ownerId: string, aquariumId: string, dto: UpdateEquipmentDto) {
    const ledModeToIdx: Record<AquariumLedMode, number> = {
      OFF: 0,
      NATURAL: 1,
      LOTUS_PINK: 2,
      MOON_CYAN: 3,
    };

    const wallet = await this.prisma.$transaction(async (tx) => {
      const aq = await tx.aquarium.findUnique({
        where: { id: aquariumId },
        include: { environment: true },
      });
      if (!aq || aq.deletedAt || !aq.environment) {
        throw new NotFoundException({ code: 'AQUARIUM_NOT_FOUND', message: 'Không tìm thấy hồ cá.' });
      }
      if (aq.ownerId !== ownerId) {
        throw new ForbiddenException({ code: 'AQUARIUM_FORBIDDEN', message: 'Bạn không sở hữu hồ này.' });
      }

      const [wRow] = await tx.$queryRaw<
        Array<{ gold: bigint; jade: bigint; gacha_tickets: number; prestige_points: number; ecology_points: number }>
      >`SELECT gold, jade, gacha_tickets, prestige_points, ecology_points FROM player_wallets WHERE user_id = ${ownerId}::uuid FOR UPDATE`;

      let nextGold = Number(wRow.gold);

      if (dto.action === 'SET_LED') {
        const mode: AquariumLedMode = dto.ledMode ?? 'NATURAL';
        const key = `${aquariumId}:led`;
        await tx.inventory.upsert({
          where: { userId_itemType_itemCode: { userId: ownerId, itemType: 'TANK_GEAR', itemCode: key } },
          update: { quantity: ledModeToIdx[mode] },
          create: { userId: ownerId, itemType: 'TANK_GEAR', itemCode: key, quantity: ledModeToIdx[mode] },
        });
      } else {
        const isAir = dto.action === 'UPGRADE_AIRSTONE';
        const key = isAir ? `${aquariumId}:airStone` : `${aquariumId}:waterfall`;
        const cur = await tx.inventory.findUnique({
          where: { userId_itemType_itemCode: { userId: ownerId, itemType: 'TANK_GEAR', itemCode: key } },
        });
        const curLv = cur?.quantity ?? 0;
        if (curLv >= 3) {
          throw new BadRequestException({
            code: 'EQUIPMENT_MAX_LEVEL',
            message: `${isAir ? 'Máy sục khí Oxy' : 'Lọc thác gốm Việt'} đã đạt Cấp 3 tối đa!`,
          });
        }
        const nextLv = curLv + 1;
        const costGold = isAir
          ? TANK_EQUIPMENT_UPGRADE_COSTS.airStone[nextLv]
          : TANK_EQUIPMENT_UPGRADE_COSTS.waterfall[nextLv];
        if (nextGold < costGold) {
          throw new BadRequestException({
            code: 'INSUFFICIENT_GOLD',
            message: `Cần ${costGold} Vàng để nâng cấp thiết bị lên Cấp ${nextLv}.`,
          });
        }
        nextGold -= costGold;
        await tx.playerWallet.update({
          where: { userId: ownerId },
          data: { gold: BigInt(nextGold), version: { increment: 1 } },
        });
        await tx.inventory.upsert({
          where: { userId_itemType_itemCode: { userId: ownerId, itemType: 'TANK_GEAR', itemCode: key } },
          update: { quantity: nextLv },
          create: { userId: ownerId, itemType: 'TANK_GEAR', itemCode: key, quantity: nextLv },
        });
        await tx.aquariumEnvironment.update({
          where: { aquariumId },
          data: {
            waterQuality: Math.min(100, aq.environment.waterQuality + 8),
            ecologyScore: Math.min(100, aq.environment.ecologyScore + 4),
          },
        });
        await tx.currencyTransaction.create({
          data: {
            userId: ownerId,
            currencyType: 'GOLD',
            amountDelta: BigInt(-costGold),
            balanceAfter: BigInt(nextGold),
            reasonCode: isAir ? 'UPGRADE_AIRSTONE' : 'UPGRADE_WATERFALL',
            refId: `${aquariumId}:lv${nextLv}`,
            idempotencyKey: `equip:${key}:${nextLv}:${Date.now()}`,
          },
        });
      }

      return {
        gold: nextGold,
        jade: Number(wRow.jade),
        gachaTickets: wRow.gacha_tickets,
        prestigePoints: wRow.prestige_points,
        ecologyPoints: wRow.ecology_points,
      };
    });

    const aquarium = await this.loadAquariumDto(ownerId, aquariumId);
    return { aquarium, wallet };
  }

  private async loadAquariumDto(ownerId: string, aquariumId: string): Promise<AquariumDetailDto> {
    const aq = await this.prisma.aquarium.findUnique({
      where: { id: aquariumId },
      include: {
        environment: true,
        feedingSchedules: { orderBy: [{ hourLocal: 'asc' }, { minuteLocal: 'asc' }] },
        relationships: true,
        fishPlacements: {
          orderBy: { placedAt: 'asc' },
          include: {
            fish: {
              include: { species: true, stats: true, genetics: true, personality: true, aquariumPlacement: true },
            },
          },
        },
      },
    });
    if (!aq || aq.deletedAt || !aq.environment) {
      throw new NotFoundException({ code: 'AQUARIUM_NOT_FOUND', message: 'Không tìm thấy hồ cá.' });
    }
    if (aq.ownerId !== ownerId) {
      throw new ForbiddenException({ code: 'AQUARIUM_FORBIDDEN', message: 'Không có quyền truy cập hồ.' });
    }

    const [fishDtos, equipment] = await Promise.all([
      Promise.resolve(aq.fishPlacements.map((fp) => mapFishToDto(fp.fish))),
      this.loadEquipmentForAquarium(ownerId, aquariumId),
    ]);
    const densityRatio = computeDensityRatio(
      aq.fishPlacements.map((fp) => ({
        fishId: fp.fish.fishId,
        speciesId: fp.fish.speciesId,
        nickname: fp.fish.nickname,
        ageHours: fp.fish.ageHours,
        lifeStage: fp.fish.lifeStage as LifeStage,
        health: fp.fish.health,
        hunger: fp.fish.hunger,
        mood: fp.fish.mood,
        condition: fp.fish.condition,
        bond: fp.fish.bond,
        colorVibrancy: fp.fish.colorVibrancy,
        primaryPersonalityId: (fp.fish.personality?.primaryPersonalityId ?? PersonalityId.CALM) as PersonalityId,
        secondaryPersonalityId: (fp.fish.personality?.secondaryPersonalityId ?? PersonalityId.CURIOUS) as PersonalityId,
        vitalityAxis: fp.fish.personality?.vitalityAxis ?? 0,
        socialAxis: fp.fish.personality?.socialAxis ?? 0,
        temperamentLabel: fp.fish.personality?.temperamentLabel ?? 'Điềm đạm cân bằng',
      })),
      aq.capacityLiters,
    );

    return {
      id: aq.id,
      ownerId: aq.ownerId,
      name: aq.name,
      capacityLiters: aq.capacityLiters,
      themeCode: aq.themeCode,
      isPublic: aq.isPublic,
      environment: {
        aquariumId: aq.environment.aquariumId,
        temperatureC: aq.environment.temperatureC,
        waterQuality: Math.round(aq.environment.waterQuality),
        cleanliness: Math.round(aq.environment.cleanliness),
        filterTier: aq.environment.filterTier,
        filterDurability: Math.round(aq.environment.filterDurability),
        ecologyScore: Math.round(aq.environment.ecologyScore),
        densityRatio,
        plants: (aq.environment.plantsJson as AquariumDetailDto['environment']['plants']) || [],
        decor: (aq.environment.decorJson as AquariumDetailDto['environment']['decor']) || [],
        equipment,
        lastSimulatedAt: aq.environment.lastSimulatedAt.toISOString(),
      },
      fish: fishDtos,
      relationships: aq.relationships.map((r) => ({
        fishAId: r.fishAId,
        fishBId: r.fishBId,
        affinityScore: r.affinityScore,
        status: r.status as RelationshipStatus,
      })),
      feedingSchedules: aq.feedingSchedules.map((s) => ({
        id: s.id,
        aquariumId: s.aquariumId,
        foodId: s.foodId,
        hourLocal: s.hourLocal,
        minuteLocal: s.minuteLocal,
        quantity: s.quantity,
        isEnabled: s.isEnabled,
      })),
    };
  }
}
