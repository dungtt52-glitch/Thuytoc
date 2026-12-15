import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import crypto from 'node:crypto';
import {
  FishShardDto,
  GachaBannerDto,
  GachaHistoryItemDto,
  GachaPityConfig,
  GachaPullItemDto,
  GachaPullResponseDto,
  GachaRatesConfig,
  LifeStage,
  LockState,
  Rarity,
} from '@thuytoc/shared-types';
import { getSpeciesById } from '@thuytoc/game-data';
import {
  DEFAULT_GACHA_RATES,
  DEFAULT_PITY_CONFIG,
  generateFreshFishSeed,
  rollSingleGacha,
  SHARD_EXCHANGE_COSTS,
  SynthesizedFishSeed,
} from '@thuytoc/game-core';
import { PrismaService } from '../../common/prisma.service';
import { RedisLockService } from '../../common/redis-lock.service';
import { mapFishToDto } from '../fish/fish.mapper';
import { ExchangeShardsDto, PullGachaDto } from './gacha.dto';

function cryptoRandFloat(): number {
  return crypto.randomInt(0, 1_000_000) / 1_000_000;
}

interface BannerFeaturedMeta {
  speciesIds?: string[];
  subtitle?: string;
  artAssetUrl?: string;
  costTicketPerPull?: number;
  costJadePerPull?: number;
  costGoldPerPull?: number | null;
}

@Injectable()
export class GachaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lockService: RedisLockService,
  ) {}

  async listBanners(userId: string): Promise<{ banners: GachaBannerDto[]; shards: FishShardDto[] }> {
    const now = new Date();
    const [banners, pityStates, shards] = await Promise.all([
      this.prisma.gachaBanner.findMany({
        where: { isActive: true, startsAt: { lte: now }, endsAt: { gte: now } },
        orderBy: { code: 'asc' },
      }),
      this.prisma.gachaPityState.findMany({ where: { userId } }),
      this.getUserShards(userId),
    ]);

    const pityByKey = new Map(pityStates.map((p) => [p.bannerTypeKey, p]));

    const bannerDtos: GachaBannerDto[] = banners.map((b) => {
      const meta = (b.featuredPoolJson as BannerFeaturedMeta) || {};
      const rates = (b.ratesJson as unknown as GachaRatesConfig) || DEFAULT_GACHA_RATES;
      const pityConfig = (b.pityConfigJson as unknown as GachaPityConfig) || DEFAULT_PITY_CONFIG;
      const pState = pityByKey.get(b.bannerType);

      return {
        id: b.id,
        code: b.code,
        title: b.title,
        subtitle: meta.subtitle ?? 'Triệu hồi cá bản địa thuần Việt kèm bảo hiểm Pity công khai.',
        bannerType: b.bannerType,
        artAssetUrl: meta.artAssetUrl ?? '/assets/banners/banner-standard.jpg',
        costTicketPerPull: meta.costTicketPerPull ?? 1,
        costJadePerPull: meta.costJadePerPull ?? 120,
        costGoldPerPull: meta.costGoldPerPull ?? null,
        rates,
        pityConfig,
        featuredSpeciesIds: meta.speciesIds ?? [],
        pityState: {
          pullsSinceSr: pState?.pullsSinceSr ?? 0,
          pullsSinceSsr: pState?.pullsSinceSsr ?? 0,
          pullsSinceUrFeatured: pState?.pullsSinceUrFeatured ?? 0,
        },
      };
    });

    return { banners: bannerDtos, shards };
  }

  async getHistory(userId: string): Promise<GachaHistoryItemDto[]> {
    const rows = await this.prisma.gachaHistory.findMany({
      where: { userId },
      include: {
        banner: true,
        grantedFish: { include: { species: true, genetics: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 60,
    });

    return rows.map((r) => ({
      id: r.id,
      bannerTitle: r.banner.title,
      rarity: r.rarity as Rarity,
      rewardType: r.rewardType,
      pityAtPull: r.pityAtPull,
      createdAt: r.createdAt.toISOString(),
      fish: r.grantedFish
        ? {
            fishId: r.grantedFish.fishId,
            speciesId: r.grantedFish.speciesId,
            speciesVnName: r.grantedFish.species.vnName,
            nickname: r.grantedFish.nickname,
            variantCode: r.grantedFish.genetics?.variantCode ?? 'default',
          }
        : null,
    }));
  }

  async getUserShards(userId: string): Promise<FishShardDto[]> {
    const rows = await this.prisma.fishShard.findMany({
      where: { userId, amount: { gt: 0 } },
      include: { species: true },
      orderBy: [{ amount: 'desc' }, { speciesId: 'asc' }],
    });
    return rows.map((r) => ({
      speciesId: r.speciesId,
      speciesVnName: r.species.vnName,
      rarity: r.rarity as Rarity,
      amount: r.amount,
      requiredToExchange: SHARD_EXCHANGE_COSTS[r.rarity as Rarity] ?? 60,
    }));
  }

  async pull(
    userId: string,
    dto: PullGachaDto,
    idemHeader?: string,
  ): Promise<GachaPullResponseDto> {
    const idemKey = idemHeader?.trim() || `gacha:${userId}:${crypto.randomUUID()}`;
    const cached = await this.lockService.getIdempotent<GachaPullResponseDto>(idemKey);
    if (cached) return cached;

    return this.lockService.withLock(`lock:wallet:${userId}`, 8000, async () => {
      const banner = await this.prisma.gachaBanner.findUnique({ where: { code: dto.bannerCode } });
      const now = new Date();
      if (!banner || !banner.isActive || banner.startsAt > now || banner.endsAt < now) {
        throw new NotFoundException({
          code: 'BANNER_NOT_ACTIVE',
          message: 'Banner Gacha không tồn tại hoặc đã kết thúc.',
        });
      }

      const meta = (banner.featuredPoolJson as BannerFeaturedMeta) || {};
      const rates = (banner.ratesJson as unknown as GachaRatesConfig) || DEFAULT_GACHA_RATES;
      const pityConfig = (banner.pityConfigJson as unknown as GachaPityConfig) || DEFAULT_PITY_CONFIG;
      const featuredSpeciesIds = meta.speciesIds ?? [];

      const unitCost =
        dto.currency === 'TICKET'
          ? (meta.costTicketPerPull ?? 1)
          : dto.currency === 'JADE'
            ? (meta.costJadePerPull ?? 120)
            : meta.costGoldPerPull;

      if (unitCost === null || unitCost === undefined) {
        throw new BadRequestException({
          code: 'CURRENCY_NOT_SUPPORTED',
          message: 'Banner này không hỗ trợ quay bằng loại tài nguyên đã chọn.',
        });
      }

      const totalCost = unitCost * dto.count;

      const response = await this.prisma.$transaction(async (tx) => {
        // Atomic row lock on player wallet
        const wallets = await tx.$queryRaw<
          Array<{
            user_id: string;
            gold: bigint;
            jade: bigint;
            gacha_tickets: number;
            prestige_points: number;
            ecology_points: number;
          }>
        >`SELECT user_id, gold, jade, gacha_tickets, prestige_points, ecology_points FROM player_wallets WHERE user_id = ${userId}::uuid FOR UPDATE`;

        const w = wallets[0];
        if (!w) {
          throw new NotFoundException({ code: 'WALLET_NOT_FOUND', message: 'Không tìm thấy ví người chơi.' });
        }

        if (dto.currency === 'TICKET' && w.gacha_tickets < totalCost) {
          throw new BadRequestException({
            code: 'INSUFFICIENT_TICKETS',
            message: `Cần ${totalCost} Vé Gacha (hiện có ${w.gacha_tickets}).`,
          });
        }
        if (dto.currency === 'JADE' && w.jade < BigInt(totalCost)) {
          throw new BadRequestException({
            code: 'INSUFFICIENT_JADE',
            message: `Cần ${totalCost} Ngọc (hiện có ${Number(w.jade)}).`,
          });
        }
        if (dto.currency === 'GOLD' && w.gold < BigInt(totalCost)) {
          throw new BadRequestException({
            code: 'INSUFFICIENT_GOLD',
            message: `Cần ${totalCost} Vàng (hiện có ${Number(w.gold)}).`,
          });
        }

        const updatedWallet = await tx.playerWallet.update({
          where: { userId },
          data: {
            ...(dto.currency === 'TICKET' ? { gachaTickets: { decrement: totalCost } } : {}),
            ...(dto.currency === 'JADE' ? { jade: { decrement: BigInt(totalCost) } } : {}),
            ...(dto.currency === 'GOLD' ? { gold: { decrement: BigInt(totalCost) } } : {}),
            version: { increment: 1 },
          },
        });

        const balanceAfter =
          dto.currency === 'TICKET'
            ? BigInt(updatedWallet.gachaTickets)
            : dto.currency === 'JADE'
              ? updatedWallet.jade
              : updatedWallet.gold;

        await tx.currencyTransaction.create({
          data: {
            userId,
            currencyType: dto.currency === 'TICKET' ? 'GACHA_TICKET' : dto.currency,
            amountDelta: BigInt(-totalCost),
            balanceAfter,
            reasonCode: 'GACHA_PULL',
            refId: banner.code,
            idempotencyKey: idemKey,
          },
        });

        // Load or create pity state
        const pityRecord = await tx.gachaPityState.upsert({
          where: { userId_bannerTypeKey: { userId, bannerTypeKey: banner.bannerType } },
          update: {},
          create: { userId, bannerTypeKey: banner.bannerType },
        });

        let currentPity = {
          pullsSinceSr: pityRecord.pullsSinceSr,
          pullsSinceSsr: pityRecord.pullsSinceSsr,
          pullsSinceUrFeatured: pityRecord.pullsSinceUrFeatured,
        };

        const activeSpecies = await tx.fishSpecies.findMany({
          where: { isActive: true },
          select: { speciesId: true },
        });
        const poolSpeciesIds = activeSpecies.map((s) => s.speciesId);

        const items: GachaPullItemDto[] = [];

        for (let i = 0; i < dto.count; i++) {
          const outcome = rollSingleGacha({
            rates,
            pityConfig,
            featuredSpeciesIds,
            poolSpeciesIds,
            pity: currentPity,
            randFloat: cryptoRandFloat,
          });
          currentPity = outcome.nextPity;

          const mintedFish = await this.mintFishFromSeed(tx, userId, outcome.fishSeed, 'GACHA_MINT', {
            bannerCode: banner.code,
            pityAtPull: outcome.pityAtPull,
          });

          await tx.gachaHistory.create({
            data: {
              userId,
              bannerId: banner.id,
              rarity: outcome.rarity,
              rewardType: 'FISH',
              grantedFishId: mintedFish.fishId,
              pityAtPull: outcome.pityAtPull,
            },
          });

          // Award Fish Shards (so players can exchange shards directly!)
          await tx.fishShard.upsert({
            where: {
              userId_speciesId_rarity: {
                userId,
                speciesId: outcome.fishSeed.speciesId,
                rarity: outcome.rarity,
              },
            },
            update: { amount: { increment: outcome.shardsAmount } },
            create: {
              userId,
              speciesId: outcome.fishSeed.speciesId,
              rarity: outcome.rarity,
              amount: outcome.shardsAmount,
            },
          });

          const sp = getSpeciesById(outcome.fishSeed.speciesId);
          items.push({
            rarity: outcome.rarity,
            wasPityTriggered: outcome.wasPityTriggered,
            pityNote: outcome.pityNote,
            fish: mintedFish,
            shardsAwarded: {
              speciesId: outcome.fishSeed.speciesId,
              speciesVnName: sp.vnName,
              rarity: outcome.rarity,
              amount: outcome.shardsAmount,
            },
          });
        }

        await tx.gachaPityState.update({
          where: { id: pityRecord.id },
          data: {
            pullsSinceSr: currentPity.pullsSinceSr,
            pullsSinceSsr: currentPity.pullsSinceSsr,
            pullsSinceUrFeatured: currentPity.pullsSinceUrFeatured,
          },
        });

        const updatedShards = await tx.fishShard.findMany({
          where: { userId, amount: { gt: 0 } },
          include: { species: true },
          orderBy: [{ amount: 'desc' }, { speciesId: 'asc' }],
        });

        return {
          bannerCode: banner.code,
          currencyUsed: dto.currency,
          totalCost,
          items,
          pityState: currentPity,
          wallet: {
            gold: Number(updatedWallet.gold),
            jade: Number(updatedWallet.jade),
            gachaTickets: updatedWallet.gachaTickets,
            prestigePoints: updatedWallet.prestigePoints,
            ecologyPoints: updatedWallet.ecologyPoints,
          },
          shards: updatedShards.map((r) => ({
            speciesId: r.speciesId,
            speciesVnName: r.species.vnName,
            rarity: r.rarity as Rarity,
            amount: r.amount,
            requiredToExchange: SHARD_EXCHANGE_COSTS[r.rarity as Rarity] ?? 60,
          })),
        };
      });

      await this.lockService.setIdempotent(idemKey, response);
      return response;
    });
  }

  async exchangeShards(userId: string, dto: ExchangeShardsDto) {
    const rarity = dto.rarity as Rarity;
    const required = SHARD_EXCHANGE_COSTS[rarity];
    const sp = getSpeciesById(dto.speciesId);

    return this.lockService.withLock(`lock:shards:${userId}`, 5000, async () => {
      return this.prisma.$transaction(async (tx) => {
        const shard = await tx.fishShard.findUnique({
          where: {
            userId_speciesId_rarity: {
              userId,
              speciesId: dto.speciesId,
              rarity,
            },
          },
        });
        if (!shard || shard.amount < required) {
          throw new BadRequestException({
            code: 'INSUFFICIENT_SHARDS',
            message: `Cần ${required} mảnh ${sp.vnName} (${rarity}), hiện có ${shard?.amount ?? 0}.`,
          });
        }

        await tx.fishShard.update({
          where: { id: shard.id },
          data: { amount: { decrement: required } },
        });

        const seed = generateFreshFishSeed(dto.speciesId, rarity, cryptoRandFloat);
        const fish = await this.mintFishFromSeed(tx, userId, seed, 'SHARD_EXCHANGE', {
          requiredShards: required,
        });

        const remainingShards = await tx.fishShard.findMany({
          where: { userId, amount: { gt: 0 } },
          include: { species: true },
          orderBy: [{ amount: 'desc' }, { speciesId: 'asc' }],
        });

        return {
          fish,
          shards: remainingShards.map((r) => ({
            speciesId: r.speciesId,
            speciesVnName: r.species.vnName,
            rarity: r.rarity as Rarity,
            amount: r.amount,
            requiredToExchange: SHARD_EXCHANGE_COSTS[r.rarity as Rarity] ?? 60,
          })),
        };
      });
    });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private async mintFishFromSeed(tx: any, userId: string, seed: SynthesizedFishSeed, auditAction: string, metaJson: object) {
    const sp = getSpeciesById(seed.speciesId);
    const created = await tx.fishInstance.create({
      data: {
        speciesId: seed.speciesId,
        ownerId: userId,
        breederId: null,
        nickname: seed.nickname,
        rarity: seed.rarity,
        ageHours: 48,
        lifeStage: LifeStage.ADULT,
        gender: seed.gender,
        health: 96,
        hunger: 88,
        mood: 92,
        condition: 90,
        bond: 60,
        colorVibrancy: 72,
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
        hiddenPotentialRate: seed.hiddenTraitId ? 0.35 : 0.18,
      },
    });

    await tx.fishGrowthLog.create({
      data: {
        fishId: created.fishId,
        eventType: auditAction,
        message: `${seed.nickname} (${sp.vnName} · ${seed.rarity}) vừa gia nhập Kho cá của nghệ nhân.`,
      },
    });

    await tx.fishAuditLog.create({
      data: {
        fishId: created.fishId,
        action: auditAction,
        fromOwnerId: null,
        toOwnerId: userId,
        metaJson,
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
    return mapFishToDto(full);
  }
}
