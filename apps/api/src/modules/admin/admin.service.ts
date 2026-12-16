import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  AdminEconomyDashboardDto,
  AdminGrantCurrencyResponseDto,
  FishGender,
  LifeStage,
  LockState,
  PersonalityId,
  Rarity,
} from '@thuytoc/shared-types';
import {
  computeFishCombatPower,
  getSpeciesById,
  HIDDEN_TRAIT_MAP,
  MAX_AWAKENING_STARS,
  MAX_RELIC_LEVEL,
  PERSONALITIES_LIST,
  PERSONALITY_MAP,
  RELIC_MAP,
  SPECIES_LIST,
} from '@thuytoc/game-data';
import { deriveTemperamentLabel } from '@thuytoc/game-core';
import { PrismaService } from '../../common/prisma.service';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async assertAdmin(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
    if (!user || user.role !== 'ADMIN') {
      throw new ForbiddenException({
        code: 'ADMIN_ROLE_REQUIRED',
        message: 'Chỉ Quản trị viên (ADMIN) mới có quyền truy cập bảng điều hành kinh tế.',
      });
    }
  }

  /**
   * Computes all 9 mandatory PHẦN 10 Game Economy & Meta Balance metrics live from PostgreSQL.
   */
  async getEconomyDashboard(): Promise<AdminEconomyDashboardDto> {
    const [
      totalUsers,
      totalFishInstances,
      walletSums,
      faucetGold,
      sinkGold,
      faucetJade,
      sinkJade,
      activeListingsCount,
      totalListingsCount,
      tradeStats,
      rarityGroups,
      personalityGroups,
      battleParticipants,
    ] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.fishInstance.count({ where: { deletedAt: null } }),
      this.prisma.playerWallet.aggregate({ _sum: { gold: true, jade: true } }),
      this.prisma.currencyTransaction.aggregate({
        where: { currencyType: 'GOLD', amountDelta: { gt: BigInt(0) } },
        _sum: { amountDelta: true },
      }),
      this.prisma.currencyTransaction.aggregate({
        where: { currencyType: 'GOLD', amountDelta: { lt: BigInt(0) } },
        _sum: { amountDelta: true },
      }),
      this.prisma.currencyTransaction.aggregate({
        where: { currencyType: 'JADE', amountDelta: { gt: BigInt(0) } },
        _sum: { amountDelta: true },
      }),
      this.prisma.currencyTransaction.aggregate({
        where: { currencyType: 'JADE', amountDelta: { lt: BigInt(0) } },
        _sum: { amountDelta: true },
      }),
      this.prisma.marketplaceListing.count({ where: { status: 'ACTIVE' } }),
      this.prisma.marketplaceListing.count(),
      this.prisma.tradeTransaction.aggregate({
        _count: { id: true },
        _avg: { grossGold: true },
      }),
      this.prisma.fishInstance.groupBy({
        by: ['rarity'],
        where: { deletedAt: null },
        _count: { fishId: true },
      }),
      this.prisma.fishPersonality.groupBy({
        by: ['primaryPersonalityId'],
        _count: { fishId: true },
      }),
      this.prisma.battleParticipant.findMany({
        include: { match: { select: { initialSnapshotJson: true } } },
        take: 400,
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const rarityOrder: Rarity[] = [Rarity.N, Rarity.R, Rarity.SR, Rarity.SSR, Rarity.UR];
    const rarityMap = new Map(rarityGroups.map((g) => [g.rarity, g._count.fishId]));
    const raritySupply = rarityOrder.map((rarity) => {
      const count = rarityMap.get(rarity) ?? 0;
      const pct = totalFishInstances > 0 ? Number(((count / totalFishInstances) * 100).toFixed(1)) : 0;
      return { rarity, count, pct };
    });

    // Species win rates across recorded Auto Battle matches
    const spStats = new Map<string, { matches: number; wins: number }>();
    for (const sp of SPECIES_LIST) spStats.set(sp.speciesId, { matches: 0, wins: 0 });
    for (const bp of battleParticipants) {
      const snap = (bp.match.initialSnapshotJson as { winnerSide?: string }) || {};
      const sideWon = snap.winnerSide === bp.side;
      const spIds = (bp.speciesIds as string[]) || [];
      for (const spId of spIds) {
        const cur = spStats.get(spId) ?? { matches: 0, wins: 0 };
        cur.matches += 1;
        if (sideWon) cur.wins += 1;
        spStats.set(spId, cur);
      }
    }
    const speciesWinRates = SPECIES_LIST.map((sp) => {
      const st = spStats.get(sp.speciesId) ?? { matches: 0, wins: 0 };
      const winRatePct = st.matches > 0 ? Number(((st.wins / st.matches) * 100).toFixed(1)) : 0;
      return {
        speciesId: sp.speciesId,
        speciesVnName: sp.vnName,
        matches: st.matches,
        wins: st.wins,
        winRatePct,
      };
    }).sort((a, b) => b.matches - a.matches || b.winRatePct - a.winRatePct);

    const pTotal = personalityGroups.reduce((a, g) => a + g._count.fishId, 0);
    const pMap = new Map(personalityGroups.map((g) => [g.primaryPersonalityId, g._count.fishId]));
    const personalityUsage = PERSONALITIES_LIST.map((p) => {
      const fishCount = pMap.get(p.personalityId) ?? 0;
      const sharePct = pTotal > 0 ? Number(((fishCount / pTotal) * 100).toFixed(1)) : 0;
      return {
        personalityId: p.personalityId as PersonalityId,
        vnName: p.vnName,
        fishCount,
        sharePct,
      };
    }).sort((a, b) => b.fishCount - a.fishCount);

    const completedTradesCount = tradeStats._count.id;
    const listingConversionRatePct =
      totalListingsCount > 0 ? Number(((completedTradesCount / totalListingsCount) * 100).toFixed(1)) : 0;

    return {
      generatedAt: new Date().toISOString(),
      totalUsers,
      totalFishInstances,
      totalGoldInCirculation: Number(walletSums._sum.gold ?? BigInt(0)),
      totalJadeInCirculation: Number(walletSums._sum.jade ?? BigInt(0)),
      totalFaucetGold: Number(faucetGold._sum.amountDelta ?? BigInt(0)),
      totalSinkGold: Math.abs(Number(sinkGold._sum.amountDelta ?? BigInt(0))),
      totalFaucetJade: Number(faucetJade._sum.amountDelta ?? BigInt(0)),
      totalSinkJade: Math.abs(Number(sinkJade._sum.amountDelta ?? BigInt(0))),
      avgMarketFishPriceGold: Math.round(Number(tradeStats._avg.grossGold ?? 0)),
      activeListingsCount,
      completedTradesCount,
      listingConversionRatePct,
      raritySupply,
      speciesWinRates,
      personalityUsage,
    };
  }

  /**
   * Audited Admin currency grant (ADMIN role strictly enforced by controller).
   */
  async grantCurrency(
    adminUserId: string,
    input: {
      identifier: string;
      gold?: number;
      jade?: number;
      gachaTickets?: number;
      ecologyPoints?: number;
      reason?: string;
    },
  ): Promise<AdminGrantCurrencyResponseDto> {
    const cleanId = input.identifier.trim();
    const gold = Math.max(0, Math.floor(input.gold ?? 0));
    const jade = Math.max(0, Math.floor(input.jade ?? 0));
    const gachaTickets = Math.max(0, Math.floor(input.gachaTickets ?? 0));
    const ecologyPoints = Math.max(0, Math.floor(input.ecologyPoints ?? 0));

    if (gold === 0 && jade === 0 && gachaTickets === 0 && ecologyPoints === 0) {
      throw new BadRequestException({
        code: 'EMPTY_GRANT',
        message: 'Phải chỉ định ít nhất 1 loại tài nguyên (> 0) để cấp phát.',
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const target = await tx.user.findFirst({
        where: {
          deletedAt: null,
          OR: [
            { username: { equals: cleanId, mode: 'insensitive' } },
            { email: { equals: cleanId, mode: 'insensitive' } },
          ],
        },
        select: { id: true, username: true, email: true },
      });

      if (!target) {
        throw new NotFoundException({
          code: 'USER_NOT_FOUND',
          message: `Không tìm thấy tài khoản "${cleanId}".`,
        });
      }

      const wallet = await tx.playerWallet.update({
        where: { userId: target.id },
        data: {
          ...(gold > 0 ? { gold: { increment: BigInt(gold) } } : {}),
          ...(jade > 0 ? { jade: { increment: BigInt(jade) } } : {}),
          ...(gachaTickets > 0 ? { gachaTickets: { increment: gachaTickets } } : {}),
          ...(ecologyPoints > 0 ? { ecologyPoints: { increment: ecologyPoints } } : {}),
          version: { increment: 1 },
        },
      });

      const ts = Date.now();
      const reasonTag = input.reason?.trim() || 'ADMIN_GRANT';
      if (gold > 0) {
        await tx.currencyTransaction.create({
          data: {
            userId: target.id,
            currencyType: 'GOLD',
            amountDelta: BigInt(gold),
            balanceAfter: wallet.gold,
            reasonCode: 'ADMIN_GRANT',
            refId: `${adminUserId}:${reasonTag}`.slice(0, 64),
            idempotencyKey: `admin_grant:gold:${target.id.slice(0, 8)}:${ts}`,
          },
        });
      }
      if (jade > 0) {
        await tx.currencyTransaction.create({
          data: {
            userId: target.id,
            currencyType: 'JADE',
            amountDelta: BigInt(jade),
            balanceAfter: wallet.jade,
            reasonCode: 'ADMIN_GRANT',
            refId: `${adminUserId}:${reasonTag}`.slice(0, 64),
            idempotencyKey: `admin_grant:jade:${target.id.slice(0, 8)}:${ts}`,
          },
        });
      }
      if (ecologyPoints > 0) {
        await tx.currencyTransaction.create({
          data: {
            userId: target.id,
            currencyType: 'ECOLOGY',
            amountDelta: BigInt(ecologyPoints),
            balanceAfter: BigInt(wallet.ecologyPoints),
            reasonCode: 'ADMIN_GRANT',
            refId: `${adminUserId}:${reasonTag}`.slice(0, 64),
            idempotencyKey: `admin_grant:eco:${target.id.slice(0, 8)}:${ts}`,
          },
        });
      }

      return {
        targetUser: target,
        granted: { gold, jade, gachaTickets, ecologyPoints },
        wallet: {
          gold: Number(wallet.gold),
          jade: Number(wallet.jade),
          gachaTickets: wallet.gachaTickets,
          prestigePoints: wallet.prestigePoints,
          ecologyPoints: wallet.ecologyPoints,
        },
      };
    });
  }

  /**
   * Audited Admin fish grant (ADMIN role strictly enforced by controller).
   */
  async grantFish(
    adminUserId: string,
    input: {
      identifier: string;
      speciesId: string;
      rarity: Rarity;
      nickname?: string;
      variantCode?: string;
      level?: number;
      awakeningStars?: number;
      maxStats?: boolean;
      isHuyenQuang?: boolean;
      primaryPersonalityId?: PersonalityId;
      secondaryPersonalityId?: PersonalityId;
      hiddenTraitId?: string;
      equipRelicCode?: string;
      relicLevel?: number;
      isFavorite?: boolean;
      reason?: string;
    },
  ) {
    const cleanId = input.identifier.trim();
    const sp = getSpeciesById(input.speciesId);
    if (!sp) {
      throw new BadRequestException({
        code: 'INVALID_SPECIES',
        message: `Không tìm thấy loài cá "${input.speciesId}".`,
      });
    }

    const rarity = input.rarity;
    const rarityMultMap: Record<Rarity, number> = {
      [Rarity.N]: 0.96,
      [Rarity.R]: 1.04,
      [Rarity.SR]: 1.12,
      [Rarity.SSR]: 1.22,
      [Rarity.UR]: 1.32,
    };
    const rarityMult = rarityMultMap[rarity] ?? 1.0;
    const level = Math.max(1, Math.min(50, Math.floor(input.level ?? (input.maxStats ? 50 : 1))));
    const awakeningStars = Math.max(
      0,
      Math.min(MAX_AWAKENING_STARS, Math.floor(input.awakeningStars ?? (input.maxStats ? MAX_AWAKENING_STARS : 0))),
    );
    const maxStats = Boolean(input.maxStats);
    const ivMult = maxStats ? 1.04 : 1.0;

    // Exact legitimate growth curve from Lv.1 Max IV -> Lv.N -> ★Awakening
    let hp = Math.round(sp.baseStats.hp * rarityMult * ivMult);
    let atk = Math.round(sp.baseStats.atk * rarityMult * ivMult);
    let def = Math.round(sp.baseStats.def * rarityMult * ivMult);
    let spd = Math.round(sp.baseStats.spd * rarityMult * ivMult);
    for (let lv = 1; lv < level; lv++) {
      hp = Math.round(hp * 1.045);
      atk = Math.round(atk * 1.035);
      def = Math.round(def * 1.035);
      spd = Math.min(180, spd + 1);
    }
    for (let st = 0; st < awakeningStars; st++) {
      hp = Math.round(hp * 1.08);
      atk = Math.round(atk * 1.08);
      def = Math.round(def * 1.08);
      spd = Math.round(spd * 1.04);
    }
    const crit = maxStats
      ? 48
      : Math.min(45, Math.round(sp.baseStats.crit + (rarity === Rarity.UR ? 5 : rarity === Rarity.SSR ? 3 : 0)));
    const res = maxStats
      ? 48
      : Math.min(45, Math.round(sp.baseStats.res + (rarity === Rarity.UR ? 5 : rarity === Rarity.SSR ? 3 : 0)));

    const variant =
      (input.variantCode ? sp.variants.find((v) => v.code === input.variantCode) : null) ??
      sp.variants[sp.variants.length - 1] ??
      sp.variants[0];
    const recessiveVariant = sp.variants[0];

    const primaryPersonalityId = input.primaryPersonalityId ?? PersonalityId.RESILIENT;
    const secondaryPersonalityId =
      input.secondaryPersonalityId && input.secondaryPersonalityId !== primaryPersonalityId
        ? input.secondaryPersonalityId
        : primaryPersonalityId === PersonalityId.CALM
          ? PersonalityId.RESILIENT
          : PersonalityId.CALM;
    const hiddenTraitId =
      input.hiddenTraitId && HIDDEN_TRAIT_MAP[input.hiddenTraitId] ? input.hiddenTraitId : 'ht_unyielding';

    const equipRelicCode = input.equipRelicCode && RELIC_MAP[input.equipRelicCode] ? input.equipRelicCode : null;
    const relicLevel = equipRelicCode
      ? Math.max(0, Math.min(MAX_RELIC_LEVEL, Math.floor(input.relicLevel ?? (maxStats ? MAX_RELIC_LEVEL : 0))))
      : 0;

    const pCfg = PERSONALITY_MAP[primaryPersonalityId];
    const isHuyenQuang = input.isHuyenQuang ?? maxStats;
    const isFavorite = input.isFavorite ?? true;
    const nickname = (input.nickname?.trim() || `${sp.vnName} Thái Cực`).slice(0, 40);
    const bond = maxStats ? 1000 : 120;
    const geneGrade = maxStats || rarity === Rarity.UR ? 'SS' : 'S';

    return this.prisma.$transaction(async (tx) => {
      const target = await tx.user.findFirst({
        where: {
          deletedAt: null,
          OR: [
            { username: { equals: cleanId, mode: 'insensitive' } },
            { email: { equals: cleanId, mode: 'insensitive' } },
          ],
        },
        select: { id: true, username: true, email: true },
      });

      if (!target) {
        throw new NotFoundException({
          code: 'USER_NOT_FOUND',
          message: `Không tìm thấy tài khoản "${cleanId}".`,
        });
      }

      const combatPower = computeFishCombatPower({
        rarity,
        level,
        bond,
        condition: 100,
        awakeningStars,
        equippedRelicCode: equipRelicCode,
        relicLevel,
        combatStats: { hp, atk, def, spd, crit, res },
        personality: { hiddenTraitUnlocked: true },
      });

      const created = await tx.fishInstance.create({
        data: {
          speciesId: sp.speciesId,
          ownerId: target.id,
          breederId: target.id,
          nickname,
          rarity,
          level,
          xp: 0,
          ageHours: 168,
          lifeStage: LifeStage.ADULT,
          gender: FishGender.MALE,
          fertilityCharges: 6,
          health: 100,
          hunger: 100,
          mood: 100,
          condition: 100,
          bond,
          colorVibrancy: 100,
          lockState: LockState.FREE,
          generation: 0,
          stats: {
            create: {
              hp,
              atk,
              def,
              spd,
              crit,
              res,
              battleStamina: 100,
              skillLevel: Math.max(1, awakeningStars + 1),
              exhibitionScore: maxStats ? 999 : Math.round(520 * rarityMult),
              powerRating: combatPower,
            },
          },
          genetics: {
            create: {
              variantCode: variant.code,
              colorGene: {
                dominant: variant.vnName,
                recessive: recessiveVariant.vnName,
                grade: geneGrade,
                mutation: 'Ánh Men Ngọc Cổ',
              },
              patternGene: {
                dominant: 'Vân Thủy Mặc Hoàng Kim',
                recessive: 'Sóng Bạch Liên',
                grade: geneGrade,
                isHuyenQuang,
                mutation: isHuyenQuang ? 'Huyền Quang Bạch Liên' : null,
              },
              finGene: {
                dominant: variant.finMorph,
                recessive: recessiveVariant.finMorph,
                grade: geneGrade,
                mutation: 'Vây Ngọc Ngự Uyển',
              },
              sizeGene: {
                dominant: '1.16x',
                recessive: '1.12x',
                grade: geneGrade,
                mutation: null,
              },
              vitalGene: {
                dominant: 'Bất Hoại Thần Lực',
                recessive: 'Khỏe mạnh',
                grade: geneGrade,
                mutation: null,
              },
              combatGene: {
                dominant: sp.combatRole.split(' ')[0],
                recessive: 'Tối Thượng',
                grade: geneGrade,
                mutation: null,
              },
              skillGene: {
                dominant: sp.activeSkill.vnName,
                recessive: sp.passiveSkill.vnName,
                grade: geneGrade,
                mutation: null,
                equippedRelicCode: equipRelicCode,
                awakeningStars,
                isFavorite,
              },
              personalityGene: {
                dominant: primaryPersonalityId,
                recessive: secondaryPersonalityId,
                grade: geneGrade,
                mutation: null,
              },
            },
          },
          personality: {
            create: {
              primaryPersonalityId,
              secondaryPersonalityId,
              hiddenTraitId,
              hiddenTraitUnlocked: true,
              unlockProgressJson: { interactions: 12 },
              vitalityAxis: pCfg.baseVitality,
              socialAxis: pCfg.baseSocial,
              temperamentLabel: deriveTemperamentLabel(pCfg.baseVitality, pCfg.baseSocial),
            },
          },
          personalityGenetics: {
            create: {
              dominantAllele: primaryPersonalityId,
              recessiveAllele: secondaryPersonalityId,
              hiddenPotentialRate: 0.85,
              inheritedFromMap: { source: 'ADMIN_GRANT_FISH', adminUserId },
            },
          },
          growthLogs: {
            create: {
              eventType: 'ADMIN_GRANT',
              message: `Ngự ban ${nickname} (${sp.vnName} ${rarity} Lv.${level} ★${awakeningStars}) — Chiến Lực ⚡${combatPower.toLocaleString('vi-VN')}!`,
            },
          },
          auditLogs: {
            create: {
              action: 'ADMIN_GRANT_FISH',
              fromOwnerId: adminUserId,
              toOwnerId: target.id,
              metaJson: {
                speciesId: sp.speciesId,
                rarity,
                level,
                awakeningStars,
                maxStats,
                equipRelicCode,
                relicLevel,
                reason: input.reason?.trim() || 'ADMIN_GRANT_FISH',
              },
            },
          },
        },
      });

      if (equipRelicCode) {
        const existingRelic = await tx.inventory.findUnique({
          where: {
            userId_itemType_itemCode: {
              userId: target.id,
              itemType: 'RELIC',
              itemCode: equipRelicCode,
            },
          },
        });
        if (!existingRelic || existingRelic.quantity < 1) {
          await tx.inventory.upsert({
            where: {
              userId_itemType_itemCode: {
                userId: target.id,
                itemType: 'RELIC',
                itemCode: equipRelicCode,
              },
            },
            update: { quantity: 1 },
            create: {
              userId: target.id,
              itemType: 'RELIC',
              itemCode: equipRelicCode,
              quantity: 1,
            },
          });
        }
        if (relicLevel > 0) {
          const existingLv = await tx.inventory.findUnique({
            where: {
              userId_itemType_itemCode: {
                userId: target.id,
                itemType: 'RELIC_LEVEL',
                itemCode: equipRelicCode,
              },
            },
          });
          const nextLv = Math.max(existingLv?.quantity ?? 0, relicLevel);
          await tx.inventory.upsert({
            where: {
              userId_itemType_itemCode: {
                userId: target.id,
                itemType: 'RELIC_LEVEL',
                itemCode: equipRelicCode,
              },
            },
            update: { quantity: nextLv },
            create: {
              userId: target.id,
              itemType: 'RELIC_LEVEL',
              itemCode: equipRelicCode,
              quantity: nextLv,
            },
          });
        }
      }

      return {
        targetUser: target,
        fish: {
          fishId: created.fishId,
          speciesId: sp.speciesId,
          speciesVnName: sp.vnName,
          nickname,
          rarity,
          variantCode: variant.code,
          variantVnName: variant.vnName,
          level,
          awakeningStars,
          isHuyenQuang,
          primaryPersonalityId,
          secondaryPersonalityId,
          hiddenTraitId,
          equipRelicCode,
          relicVnName: equipRelicCode ? RELIC_MAP[equipRelicCode].vnName : null,
          relicLevel,
          combatStats: { hp, atk, def, spd, crit, res },
          combatPower,
        },
      };
    });
  }
}
