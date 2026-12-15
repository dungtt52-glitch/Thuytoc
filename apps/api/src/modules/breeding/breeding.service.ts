import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import crypto from 'node:crypto';
import {
  ActiveEggNestDto,
  BreedingPreviewDto,
  BreedingRecordDto,
  LifeStage,
  LockState,
} from '@thuytoc/shared-types';
import { getSpeciesById } from '@thuytoc/game-data';
import {
  AncestorLineage,
  breedOffspring,
  computeInbreedingCoefficient,
  previewBreedingPair,
} from '@thuytoc/game-core';
import { PrismaService } from '../../common/prisma.service';
import { RedisLockService } from '../../common/redis-lock.service';
import { mapFishToDto } from '../fish/fish.mapper';
import { BreedingPairDto } from './breeding.dto';

function cryptoRandFloat(): number {
  return crypto.randomInt(0, 1_000_000) / 1_000_000;
}

@Injectable()
export class BreedingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lockService: RedisLockService,
  ) {}

  private async loadLineage(fishId: string): Promise<AncestorLineage> {
    const rec = await this.prisma.fishInstance.findUnique({
      where: { fishId },
      select: {
        fishId: true,
        fatherId: true,
        motherId: true,
        father: { select: { fatherId: true, motherId: true } },
        mother: { select: { fatherId: true, motherId: true } },
      },
    });
    if (!rec) {
      return { fishId, fatherId: null, motherId: null, grandParentIds: [] };
    }
    const gps = [
      rec.father?.fatherId,
      rec.father?.motherId,
      rec.mother?.fatherId,
      rec.mother?.motherId,
    ].filter((x): x is string => Boolean(x));

    return {
      fishId: rec.fishId,
      fatherId: rec.fatherId,
      motherId: rec.motherId,
      grandParentIds: gps,
    };
  }

  async preview(userId: string, dto: BreedingPairDto): Promise<BreedingPreviewDto> {
    const [fatherRec, motherRec] = await Promise.all([
      this.prisma.fishInstance.findUnique({
        where: { fishId: dto.fatherId },
        include: { species: true, stats: true, genetics: true, personality: true, aquariumPlacement: true },
      }),
      this.prisma.fishInstance.findUnique({
        where: { fishId: dto.motherId },
        include: { species: true, stats: true, genetics: true, personality: true, aquariumPlacement: true },
      }),
    ]);

    if (!fatherRec || fatherRec.deletedAt || !motherRec || motherRec.deletedAt) {
      throw new NotFoundException({ code: 'PARENT_NOT_FOUND', message: 'Không tìm thấy cá bố hoặc cá mẹ.' });
    }
    if (fatherRec.ownerId !== userId || motherRec.ownerId !== userId) {
      throw new ForbiddenException({ code: 'PARENT_NOT_OWNED', message: 'Bạn phải sở hữu cả cá bố và cá mẹ.' });
    }

    const [fatherLineage, motherLineage] = await Promise.all([
      this.loadLineage(fatherRec.fishId),
      this.loadLineage(motherRec.fishId),
    ]);
    const coeff = computeInbreedingCoefficient(fatherLineage, motherLineage);

    return previewBreedingPair(mapFishToDto(fatherRec), mapFishToDto(motherRec), coeff);
  }

  async startBreeding(userId: string, dto: BreedingPairDto, idemHeader?: string) {
    const idemKey = idemHeader?.trim() || `breed:${userId}:${crypto.randomUUID()}`;
    const cached = await this.lockService.getIdempotent<unknown>(idemKey);
    if (cached) return cached;

    return this.lockService.withLock(`lock:wallet:${userId}`, 8000, async () => {
      const preview = await this.preview(userId, dto);
      if (!preview.compatible) {
        throw new BadRequestException({
          code: 'BREEDING_INCOMPATIBLE',
          message: preview.reasons[0] || 'Cặp cá không đủ điều kiện lai tạo.',
        });
      }

      const [fatherRec, motherRec] = await Promise.all([
        this.prisma.fishInstance.findUniqueOrThrow({
          where: { fishId: dto.fatherId },
          include: { species: true, stats: true, genetics: true, personality: true, aquariumPlacement: true },
        }),
        this.prisma.fishInstance.findUniqueOrThrow({
          where: { fishId: dto.motherId },
          include: { species: true, stats: true, genetics: true, personality: true, aquariumPlacement: true },
        }),
      ]);

      const fatherDto = mapFishToDto(fatherRec);
      const motherDto = mapFishToDto(motherRec);

      const result = await this.prisma.$transaction(async (tx) => {
        // Atomic wallet row lock
        const wallets = await tx.$queryRaw<
          Array<{ user_id: string; gold: bigint; ecology_points: number }>
        >`SELECT user_id, gold, ecology_points FROM player_wallets WHERE user_id = ${userId}::uuid FOR UPDATE`;

        const w = wallets[0];
        if (!w || w.gold < BigInt(preview.costGold)) {
          throw new BadRequestException({
            code: 'INSUFFICIENT_GOLD',
            message: `Cần ${preview.costGold} Vàng để lai tạo cặp cá này.`,
          });
        }
        if (w.ecology_points < preview.costEcology) {
          throw new BadRequestException({
            code: 'INSUFFICIENT_ECOLOGY',
            message: `Cần ${preview.costEcology} Điểm Sinh Thái để lai tạo cặp cá này.`,
          });
        }

        const updatedWallet = await tx.playerWallet.update({
          where: { userId },
          data: {
            gold: { decrement: BigInt(preview.costGold) },
            ecologyPoints: { decrement: preview.costEcology },
            version: { increment: 1 },
          },
        });

        await tx.currencyTransaction.createMany({
          data: [
            {
              userId,
              currencyType: 'GOLD',
              amountDelta: BigInt(-preview.costGold),
              balanceAfter: updatedWallet.gold,
              reasonCode: 'BREEDING_FEE',
              refId: `${fatherDto.fishId}:${motherDto.fishId}`,
              idempotencyKey: `${idemKey}:gold`,
            },
            {
              userId,
              currencyType: 'ECOLOGY',
              amountDelta: BigInt(-preview.costEcology),
              balanceAfter: BigInt(updatedWallet.ecologyPoints),
              reasonCode: 'BREEDING_FEE',
              refId: `${fatherDto.fishId}:${motherDto.fishId}`,
              idempotencyKey: `${idemKey}:eco`,
            },
          ],
        });

        const sp = getSpeciesById(fatherDto.speciesId);
        const now = new Date();

        // Phase 5: Optional Live Tank Egg Nest Incubation (20s floating bubble nest in 2.5D tank!)
        if (dto.incubateInTank) {
          const completesAt = new Date(now.getTime() + 20_000);
          const breedRec = await tx.breedingRecord.create({
            data: {
              ownerId: userId,
              fatherId: fatherDto.fishId,
              motherId: motherDto.fishId,
              inbreedingCoeff: preview.inbreedingCoeff,
              status: 'INCUBATING',
              completesAt,
              claimedAt: null,
              offspringIds: [],
            },
          });

          return {
            record: {
              id: breedRec.id,
              fatherId: fatherDto.fishId,
              fatherName: fatherDto.nickname,
              motherId: motherDto.fishId,
              motherName: motherDto.nickname,
              speciesId: sp.speciesId,
              speciesVnName: sp.vnName,
              inbreedingCoeff: preview.inbreedingCoeff,
              status: 'INCUBATING',
              createdAt: breedRec.createdAt.toISOString(),
              claimedAt: null,
              offspring: [],
            } as BreedingRecordDto,
            wallet: {
              gold: Number(updatedWallet.gold),
              jade: Number(updatedWallet.jade),
              gachaTickets: updatedWallet.gachaTickets,
              prestigePoints: updatedWallet.prestigePoints,
              ecologyPoints: updatedWallet.ecologyPoints,
            },
          };
        }

        const childSeed = breedOffspring(fatherDto, motherDto, preview.inbreedingCoeff, cryptoRandFloat);

        const createdChild = await tx.fishInstance.create({
          data: {
            speciesId: childSeed.speciesId,
            ownerId: userId,
            breederId: userId,
            nickname: childSeed.nickname,
            rarity: childSeed.rarity,
            ageHours: 6,
            lifeStage: LifeStage.JUVENILE,
            gender: childSeed.gender,
            health: preview.inbreedingRisk === 'CAUTION' ? 86 : 96,
            hunger: 90,
            mood: 94,
            condition: 90,
            bond: 100,
            colorVibrancy: 76,
            lockState: LockState.FREE,
            generation: childSeed.generation,
            fatherId: fatherDto.fishId,
            motherId: motherDto.fishId,
          },
        });

        await tx.fishGenetics.create({
          data: {
            fishId: createdChild.fishId,
            colorGene: childSeed.genetics.colorGene as object,
            patternGene: childSeed.genetics.patternGene as object,
            finGene: childSeed.genetics.finGene as object,
            sizeGene: childSeed.genetics.sizeGene as object,
            vitalGene: childSeed.genetics.vitalGene as object,
            combatGene: childSeed.genetics.combatGene as object,
            skillGene: childSeed.genetics.skillGene as object,
            personalityGene: childSeed.genetics.personalityGene as object,
            variantCode: childSeed.variantCode,
          },
        });

        await tx.fishStats.create({
          data: {
            fishId: createdChild.fishId,
            hp: childSeed.combatStats.hp,
            atk: childSeed.combatStats.atk,
            def: childSeed.combatStats.def,
            spd: childSeed.combatStats.spd,
            crit: childSeed.combatStats.crit,
            res: childSeed.combatStats.res,
            exhibitionScore: childSeed.exhibitionScore,
          },
        });

        await tx.fishPersonality.create({
          data: {
            fishId: createdChild.fishId,
            primaryPersonalityId: childSeed.primaryPersonalityId,
            secondaryPersonalityId: childSeed.secondaryPersonalityId,
            hiddenTraitId: childSeed.hiddenTraitId,
            vitalityAxis: childSeed.vitalityAxis,
            socialAxis: childSeed.socialAxis,
            temperamentLabel: childSeed.temperamentLabel,
          },
        });

        await tx.personalityGenetics.create({
          data: {
            fishId: createdChild.fishId,
            dominantAllele: childSeed.primaryPersonalityId,
            recessiveAllele: childSeed.secondaryPersonalityId,
            hiddenPotentialRate: childSeed.hiddenTraitId ? 0.42 : 0.2,
            inheritedFromMap: {
              fatherId: fatherDto.fishId,
              motherId: motherDto.fishId,
              fatherPrimary: fatherDto.personality.primaryPersonalityId,
              motherPrimary: motherDto.personality.primaryPersonalityId,
            },
          },
        });

        await tx.fishGrowthLog.create({
          data: {
            fishId: createdChild.fishId,
            eventType: 'BREEDING_BIRTH',
            message: `${childSeed.nickname} (${sp.vnName} · F${childSeed.generation}) chào đời từ ${fatherDto.nickname} × ${motherDto.nickname}!`,
          },
        });

        await tx.fishAuditLog.create({
          data: {
            fishId: createdChild.fishId,
            action: 'BREEDING_MINT',
            fromOwnerId: null,
            toOwnerId: userId,
            metaJson: {
              fatherId: fatherDto.fishId,
              motherId: motherDto.fishId,
              generation: childSeed.generation,
              inbreedingCoeff: preview.inbreedingCoeff,
            },
          },
        });

        const breedRec = await tx.breedingRecord.create({
          data: {
            ownerId: userId,
            fatherId: fatherDto.fishId,
            motherId: motherDto.fishId,
            inbreedingCoeff: preview.inbreedingCoeff,
            status: 'CLAIMED',
            completesAt: now,
            claimedAt: now,
            offspringIds: [createdChild.fishId],
          },
        });

        const fullChild = await tx.fishInstance.findUniqueOrThrow({
          where: { fishId: createdChild.fishId },
          include: {
            species: true,
            stats: true,
            genetics: true,
            personality: true,
            aquariumPlacement: true,
          },
        });

        return {
          record: {
            id: breedRec.id,
            fatherId: fatherDto.fishId,
            fatherName: fatherDto.nickname,
            motherId: motherDto.fishId,
            motherName: motherDto.nickname,
            speciesId: sp.speciesId,
            speciesVnName: sp.vnName,
            inbreedingCoeff: preview.inbreedingCoeff,
            status: breedRec.status,
            createdAt: breedRec.createdAt.toISOString(),
            claimedAt: breedRec.claimedAt?.toISOString() ?? null,
            offspring: [mapFishToDto(fullChild)],
          } as BreedingRecordDto,
          wallet: {
            gold: Number(updatedWallet.gold),
            jade: Number(updatedWallet.jade),
            gachaTickets: updatedWallet.gachaTickets,
            prestigePoints: updatedWallet.prestigePoints,
            ecologyPoints: updatedWallet.ecologyPoints,
          },
        };
      });

      await this.lockService.setIdempotent(idemKey, result);
      return result;
    });
  }

  async listRecords(userId: string): Promise<BreedingRecordDto[]> {
    const records = await this.prisma.breedingRecord.findMany({
      where: { ownerId: userId },
      include: {
        father: { include: { species: true } },
        mother: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });

    const allChildIds = records.flatMap((r) => (r.offspringIds as string[]) || []);
    const children =
      allChildIds.length > 0
        ? await this.prisma.fishInstance.findMany({
            where: { fishId: { in: allChildIds } },
            include: {
              species: true,
              stats: true,
              genetics: true,
              personality: true,
              aquariumPlacement: true,
            },
          })
        : [];
    const childMap = new Map(children.map((c) => [c.fishId, mapFishToDto(c)]));

    return records.map((r) => ({
      id: r.id,
      fatherId: r.fatherId,
      fatherName: r.father.nickname,
      motherId: r.motherId,
      motherName: r.mother.nickname,
      speciesId: r.father.speciesId,
      speciesVnName: r.father.species.vnName,
      inbreedingCoeff: r.inbreedingCoeff,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      claimedAt: r.claimedAt?.toISOString() ?? null,
      offspring: ((r.offspringIds as string[]) || [])
        .map((id) => childMap.get(id))
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    }));
  }

  async listActiveEggNests(userId: string): Promise<ActiveEggNestDto[]> {
    const rows = await this.prisma.breedingRecord.findMany({
      where: { ownerId: userId, status: 'INCUBATING' },
      include: { father: { include: { species: true } }, mother: true },
      orderBy: { createdAt: 'asc' },
    });
    const nowMs = Date.now();
    return rows.map((r) => {
      const rem = Math.max(0, Math.ceil((r.completesAt.getTime() - nowMs) / 1000));
      return {
        recordId: r.id,
        speciesId: r.father.speciesId,
        speciesVnName: r.father.species.vnName,
        fatherName: r.father.nickname,
        motherName: r.mother.nickname,
        completesAt: r.completesAt.toISOString(),
        readyToHatch: rem <= 0,
        secondsRemaining: rem,
      };
    });
  }

  async hatchEggNest(userId: string, recordId: string) {
    return this.lockService.withLock(`lock:hatch:${recordId}`, 6000, async () => {
      return this.prisma.$transaction(async (tx) => {
        const rec = await tx.breedingRecord.findUnique({
          where: { id: recordId },
          include: {
            father: { include: { species: true, stats: true, genetics: true, personality: true, aquariumPlacement: true } },
            mother: { include: { species: true, stats: true, genetics: true, personality: true, aquariumPlacement: true } },
          },
        });
        if (!rec || rec.ownerId !== userId) {
          throw new NotFoundException({ code: 'NEST_NOT_FOUND', message: 'Không tìm thấy ổ trứng trong hồ.' });
        }
        if (rec.status !== 'INCUBATING') {
          throw new BadRequestException({ code: 'ALREADY_HATCHED', message: 'Ổ trứng này đã nở rồi.' });
        }

        const fatherDto = mapFishToDto(rec.father);
        const motherDto = mapFishToDto(rec.mother);
        const childSeed = breedOffspring(fatherDto, motherDto, rec.inbreedingCoeff, cryptoRandFloat);
        const sp = getSpeciesById(childSeed.speciesId);

        const createdChild = await tx.fishInstance.create({
          data: {
            speciesId: childSeed.speciesId,
            ownerId: userId,
            breederId: userId,
            nickname: childSeed.nickname,
            rarity: childSeed.rarity,
            ageHours: 1,
            lifeStage: LifeStage.FRY,
            gender: childSeed.gender,
            health: 98,
            hunger: 92,
            mood: 96,
            condition: 94,
            bond: 120,
            colorVibrancy: 78,
            lockState: LockState.FREE,
            generation: childSeed.generation,
            fatherId: fatherDto.fishId,
            motherId: motherDto.fishId,
          },
        });

        await tx.fishGenetics.create({
          data: {
            fishId: createdChild.fishId,
            colorGene: childSeed.genetics.colorGene as object,
            patternGene: childSeed.genetics.patternGene as object,
            finGene: childSeed.genetics.finGene as object,
            sizeGene: childSeed.genetics.sizeGene as object,
            vitalGene: childSeed.genetics.vitalGene as object,
            combatGene: childSeed.genetics.combatGene as object,
            skillGene: childSeed.genetics.skillGene as object,
            personalityGene: childSeed.genetics.personalityGene as object,
            variantCode: childSeed.variantCode,
          },
        });

        await tx.fishStats.create({
          data: {
            fishId: createdChild.fishId,
            hp: childSeed.combatStats.hp,
            atk: childSeed.combatStats.atk,
            def: childSeed.combatStats.def,
            spd: childSeed.combatStats.spd,
            crit: childSeed.combatStats.crit,
            res: childSeed.combatStats.res,
            exhibitionScore: childSeed.exhibitionScore,
          },
        });

        await tx.fishPersonality.create({
          data: {
            fishId: createdChild.fishId,
            primaryPersonalityId: childSeed.primaryPersonalityId,
            secondaryPersonalityId: childSeed.secondaryPersonalityId,
            hiddenTraitId: childSeed.hiddenTraitId,
            vitalityAxis: childSeed.vitalityAxis,
            socialAxis: childSeed.socialAxis,
            temperamentLabel: childSeed.temperamentLabel,
          },
        });

        await tx.personalityGenetics.create({
          data: {
            fishId: createdChild.fishId,
            dominantAllele: childSeed.primaryPersonalityId,
            recessiveAllele: childSeed.secondaryPersonalityId,
            hiddenPotentialRate: childSeed.hiddenTraitId ? 0.45 : 0.22,
            inheritedFromMap: {
              fatherId: fatherDto.fishId,
              motherId: motherDto.fishId,
            },
          },
        });

        await tx.fishGrowthLog.create({
          data: {
            fishId: createdChild.fishId,
            eventType: 'EGG_HATCH',
            message: `🥚 ${childSeed.nickname} (${sp.vnName} · F${childSeed.generation}) vừa nở ra từ ổ trứng bong bóng trong hồ!`,
          },
        });

        await tx.breedingRecord.update({
          where: { id: recordId },
          data: { status: 'CLAIMED', claimedAt: new Date(), offspringIds: [createdChild.fishId] },
        });

        const fullChild = await tx.fishInstance.findUniqueOrThrow({
          where: { fishId: createdChild.fishId },
          include: { species: true, stats: true, genetics: true, personality: true, aquariumPlacement: true },
        });

        return { hatched: true, offspring: mapFishToDto(fullChild) };
      });
    });
  }
}
