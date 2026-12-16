import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AdminEconomyDashboardDto, AdminGrantCurrencyResponseDto, PersonalityId, Rarity } from '@thuytoc/shared-types';
import { PERSONALITIES_LIST, SPECIES_LIST } from '@thuytoc/game-data';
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
}
