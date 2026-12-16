import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import crypto from 'node:crypto';
import {
  ExpeditionClaimResultDto,
  ExpeditionStatusDto,
  LifeStage,
  LockState,
  Rarity,
} from '@thuytoc/shared-types';
import {
  EXPEDITION_DAILY_LIMIT,
  EXPEDITION_REGION_MAP,
  EXPEDITION_REGIONS,
  FOOD_MAP,
  getSpeciesById,
  HIDDEN_TRAITS_LIST,
} from '@thuytoc/game-data';
import { generateFreshFishSeed } from '@thuytoc/game-core';
import { PrismaService } from '../../common/prisma.service';
import { mapFishToDto } from '../fish/fish.mapper';

function cryptoRandFloat(): number {
  return crypto.randomInt(0, 1_000_000) / 1_000_000;
}

function getTodayKey(): string {
  // VN UTC+7 daily reset boundary
  const nowVn = new Date(Date.now() + 7 * 3600 * 1000);
  return nowVn.toISOString().slice(0, 10);
}

@Injectable()
export class ExpeditionService {
  constructor(private readonly prisma: PrismaService) {}

  async getStatus(userId: string): Promise<ExpeditionStatusDto> {
    const todayKey = getTodayKey();
    const [dayRow, clearedCount] = await Promise.all([
      this.prisma.inventory.findUnique({
        where: { userId_itemType_itemCode: { userId, itemType: 'EXPEDITION_DAY', itemCode: todayKey } },
      }),
      this.prisma.inventory.count({
        where: { userId, itemType: 'CAMPAIGN_CLEAR' },
      }),
    ]);

    const usedToday = Math.min(EXPEDITION_DAILY_LIMIT, dayRow?.quantity ?? 0);
    return {
      dailyLimit: EXPEDITION_DAILY_LIMIT,
      usedToday,
      remainingToday: Math.max(0, EXPEDITION_DAILY_LIMIT - usedToday),
      clearedCampaignCount: clearedCount,
      regions: EXPEDITION_REGIONS.map((r) => ({
        code: r.code,
        vnName: r.vnName,
        subtitle: r.subtitle,
        accentHex: r.accentHex,
        unlockRequirementText: r.unlockRequirementText,
        minClearedStages: r.minClearedStages,
        speciesPool: r.speciesPool,
        shinyChancePct: r.shinyChancePct,
        hiddenTraitChancePct: r.hiddenTraitChancePct,
        unlocked: clearedCount >= r.minClearedStages,
      })),
    };
  }

  /**
   * Sông Quê Du Ký: Xác thực giới hạn 5 lượt/ngày phía server, sinh cá hoang dã gen ẩn/Huyền Quang hoặc rương kho báu!
   */
  async claimCatch(
    userId: string,
    regionCode: string,
    catchQuality: 'PERFECT' | 'GOOD' | 'NORMAL',
  ): Promise<ExpeditionClaimResultDto> {
    const region = EXPEDITION_REGION_MAP[regionCode];
    if (!region) {
      throw new NotFoundException({ code: 'REGION_NOT_FOUND', message: 'Không tìm thấy vùng sông quê này.' });
    }

    const todayKey = getTodayKey();

    return this.prisma.$transaction(async (tx) => {
      const clearedCount = await tx.inventory.count({
        where: { userId, itemType: 'CAMPAIGN_CLEAR' },
      });
      if (clearedCount < region.minClearedStages) {
        throw new BadRequestException({
          code: 'REGION_LOCKED',
          message: `Cần vượt ${region.minClearedStages} ải Chiến Dịch để mở khóa ${region.vnName} (hiện đã vượt ${clearedCount}).`,
        });
      }

      const [wRow] = await tx.$queryRaw<
        Array<{ gold: bigint; jade: bigint; gacha_tickets: number; prestige_points: number; ecology_points: number }>
      >`SELECT gold, jade, gacha_tickets, prestige_points, ecology_points FROM player_wallets WHERE user_id = ${userId}::uuid FOR UPDATE`;

      const dayRow = await tx.inventory.findUnique({
        where: { userId_itemType_itemCode: { userId, itemType: 'EXPEDITION_DAY', itemCode: todayKey } },
      });
      const usedToday = dayRow?.quantity ?? 0;
      if (usedToday >= EXPEDITION_DAILY_LIMIT) {
        throw new BadRequestException({
          code: 'EXPEDITION_DAILY_LIMIT_REACHED',
          message: `Bạn đã dùng hết ${EXPEDITION_DAILY_LIMIT}/${EXPEDITION_DAILY_LIMIT} lượt Sông Quê Du Ký hôm nay. Hẹn gặp lại ngày mai!`,
        });
      }

      const nextUsed = usedToday + 1;
      await tx.inventory.upsert({
        where: { userId_itemType_itemCode: { userId, itemType: 'EXPEDITION_DAY', itemCode: todayKey } },
        update: { quantity: nextUsed },
        create: { userId, itemType: 'EXPEDITION_DAY', itemCode: todayKey, quantity: nextUsed },
      });

      const catchFishChance =
        catchQuality === 'PERFECT' ? 0.92 : catchQuality === 'GOOD' ? 0.78 : 0.62;
      const caughtFish = cryptoRandFloat() < catchFishChance;

      let fishDto = null;
      let bonusGold = catchQuality === 'PERFECT' ? 85 : catchQuality === 'GOOD' ? 55 : 35;
      let bonusEcology = catchQuality === 'PERFECT' ? 24 : catchQuality === 'GOOD' ? 16 : 10;
      let bonusFoodId: string | null = null;
      let bonusFoodVnName: string | null = null;

      if (caughtFish) {
        const speciesId = region.speciesPool[crypto.randomInt(0, region.speciesPool.length)];
        const rarity = this.rollRarity(region.rarityWeights, catchQuality);
        const seed = generateFreshFishSeed(speciesId, rarity, cryptoRandFloat);

        // Apply regional enhanced ✦ Huyền Quang & Hidden Trait odds!
        const isRegionalShiny = cryptoRandFloat() * 100 < region.shinyChancePct;
        if (isRegionalShiny) {
          seed.genetics.patternGene.mutation = `Huyền Quang ${region.vnName.split(' ')[0]}`;
        }
        const hasWildHiddenTrait = cryptoRandFloat() * 100 < region.hiddenTraitChancePct;
        if (hasWildHiddenTrait && !seed.hiddenTraitId && HIDDEN_TRAITS_LIST.length > 0) {
          seed.hiddenTraitId = HIDDEN_TRAITS_LIST[crypto.randomInt(0, HIDDEN_TRAITS_LIST.length)].traitId;
        }

        const sp = getSpeciesById(speciesId);
        const created = await tx.fishInstance.create({
          data: {
            speciesId,
            ownerId: userId,
            breederId: null,
            nickname: seed.nickname,
            rarity: seed.rarity,
            level: 1,
            xp: 0,
            ageHours: 54,
            lifeStage: LifeStage.ADULT,
            gender: seed.gender,
            health: 96,
            hunger: 85,
            mood: 92,
            condition: 94,
            bond: 55,
            colorVibrancy: 78,
            lockState: LockState.FREE,
            generation: 0,
          },
        });

        await tx.fishGenetics.create({
          data: {
            fishId: created.fishId,
            colorGene: seed.genetics.colorGene as object,
            patternGene: seed.genetics.patternGene as object,
            finGene: seed.genetics.finGene as object,
            sizeGene: seed.genetics.sizeGene as object,
            vitalGene: seed.genetics.vitalGene as object,
            combatGene: seed.genetics.combatGene as object,
            skillGene: seed.genetics.skillGene as object,
            personalityGene: seed.genetics.personalityGene as object,
            variantCode: seed.variantCode,
          },
        });

        await tx.fishStats.create({
          data: {
            fishId: created.fishId,
            hp: seed.combatStats.hp,
            atk: seed.combatStats.atk,
            def: seed.combatStats.def,
            spd: seed.combatStats.spd,
            crit: seed.combatStats.crit,
            res: seed.combatStats.res,
            exhibitionScore: seed.exhibitionScore,
          },
        });

        await tx.fishPersonality.create({
          data: {
            fishId: created.fishId,
            primaryPersonalityId: seed.primaryPersonalityId,
            secondaryPersonalityId: seed.secondaryPersonalityId,
            hiddenTraitId: seed.hiddenTraitId,
            vitalityAxis: seed.vitalityAxis,
            socialAxis: seed.socialAxis,
            temperamentLabel: seed.temperamentLabel,
          },
        });

        await tx.personalityGenetics.create({
          data: {
            fishId: created.fishId,
            dominantAllele: seed.primaryPersonalityId,
            recessiveAllele: seed.secondaryPersonalityId,
            hiddenPotentialRate: seed.hiddenTraitId ? 0.42 : 0.2,
          },
        });

        await tx.fishGrowthLog.create({
          data: {
            fishId: created.fishId,
            eventType: 'WILD_EXPEDITION',
            message: `🎣 Vớt được ${seed.nickname} (${sp.vnName} · ${seed.rarity}) hoang dã tại ${region.vnName}!`,
          },
        });

        await tx.fishAuditLog.create({
          data: {
            fishId: created.fishId,
            action: 'WILD_EXPEDITION',
            fromOwnerId: null,
            toOwnerId: userId,
            metaJson: { regionCode, catchQuality },
          },
        });

        const full = await tx.fishInstance.findUnique({
          where: { fishId: created.fishId },
          include: {
            species: true,
            stats: true,
            genetics: true,
            personality: true,
            aquariumPlacement: true,
          },
        });
        fishDto = mapFishToDto(full);
      } else {
        // Treasure haul: extra Gold + Live Shrimp Food!
        bonusGold += 140;
        bonusEcology += 18;
        bonusFoodId = 'food_live_shrimp';
        bonusFoodVnName = FOOD_MAP['food_live_shrimp']?.vnName ?? 'Tép riu sông tươi';
        await tx.inventory.upsert({
          where: { userId_itemType_itemCode: { userId, itemType: 'FOOD', itemCode: bonusFoodId } },
          update: { quantity: { increment: 3 } },
          create: { userId, itemType: 'FOOD', itemCode: bonusFoodId, quantity: 3 },
        });
      }

      const nextGold = Number(wRow.gold) + bonusGold;
      const nextEco = wRow.ecology_points + bonusEcology;
      await tx.playerWallet.update({
        where: { userId },
        data: {
          gold: BigInt(nextGold),
          ecologyPoints: nextEco,
          version: { increment: 1 },
        },
      });

      await tx.currencyTransaction.create({
        data: {
          userId,
          currencyType: 'GOLD',
          amountDelta: BigInt(bonusGold),
          balanceAfter: BigInt(nextGold),
          reasonCode: 'EXPEDITION_CATCH',
          refId: `${regionCode}:${catchQuality}`,
          idempotencyKey: `exp:${userId.slice(0, 8)}:${todayKey}:${nextUsed}`,
        },
      });

      return {
        regionCode,
        regionVnName: region.vnName,
        catchQuality,
        rewardType: caughtFish ? 'WILD_FISH' : 'TREASURE',
        fish: fishDto,
        bonusGold,
        bonusEcology,
        bonusFoodId,
        bonusFoodVnName,
        remainingToday: Math.max(0, EXPEDITION_DAILY_LIMIT - nextUsed),
        wallet: {
          gold: nextGold,
          jade: Number(wRow.jade),
          gachaTickets: wRow.gacha_tickets,
          prestigePoints: wRow.prestige_points,
          ecologyPoints: nextEco,
        },
      };
    });
  }

  private rollRarity(
    weights: { N: number; R: number; SR: number; SSR: number; UR: number },
    quality: 'PERFECT' | 'GOOD' | 'NORMAL',
  ): Rarity {
    // Perfect timing gives fair skill-based luck bump toward higher rarity
    const bump = quality === 'PERFECT' ? 1.55 : quality === 'GOOD' ? 1.2 : 1.0;
    const ur = weights.UR * bump;
    const ssr = weights.SSR * bump;
    const sr = weights.SR * (quality === 'PERFECT' ? 1.25 : 1.05);
    const r = weights.R;
    const n = Math.max(5, 100 - ur - ssr - sr - r);
    const total = ur + ssr + sr + r + n;
    const roll = cryptoRandFloat() * total;
    if (roll < ur) return Rarity.UR;
    if (roll < ur + ssr) return Rarity.SSR;
    if (roll < ur + ssr + sr) return Rarity.SR;
    if (roll < ur + ssr + sr + r) return Rarity.R;
    return Rarity.N;
  }
}
