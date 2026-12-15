import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { GameEventDto } from '@thuytoc/shared-types';
import { PrismaService } from '../../common/prisma.service';

interface EventConfigShape {
  subtitle?: string;
  themeColor?: string;
  bonusSummary?: string;
  rewards?: {
    gold?: number;
    jade?: number;
    gachaTickets?: number;
    ecologyPoints?: number;
  };
}

@Injectable()
export class EventService {
  constructor(private readonly prisma: PrismaService) {}

  async listActiveEvents(userId: string): Promise<GameEventDto[]> {
    const now = new Date();
    const [events, claimedTx] = await Promise.all([
      this.prisma.gameEvent.findMany({
        where: { isActive: true, startsAt: { lte: now }, endsAt: { gte: now } },
        orderBy: { startsAt: 'asc' },
      }),
      this.prisma.currencyTransaction.findMany({
        where: { userId, reasonCode: 'SEASONAL_EVENT_CLAIM' },
        select: { refId: true },
      }),
    ]);

    const claimedCodes = new Set(claimedTx.map((t) => t.refId));

    return events.map((ev) => {
      const cfg = (ev.configJson as EventConfigShape) || {};
      return {
        id: ev.id,
        code: ev.code,
        title: ev.title,
        subtitle: cfg.subtitle ?? 'Sự kiện đặc biệt cộng đồng Thủy Tộc.',
        themeColor: cfg.themeColor ?? '#2b9b8a',
        startsAt: ev.startsAt.toISOString(),
        endsAt: ev.endsAt.toISOString(),
        bonusSummary: cfg.bonusSummary ?? 'Quà tặng Nghệ nhân mùa lễ hội.',
        rewards: {
          gold: cfg.rewards?.gold ?? 300,
          jade: cfg.rewards?.jade ?? 80,
          gachaTickets: cfg.rewards?.gachaTickets ?? 1,
          ecologyPoints: cfg.rewards?.ecologyPoints ?? 20,
        },
        claimed: claimedCodes.has(ev.code),
      };
    });
  }

  async claimEventBonus(userId: string, eventCode: string) {
    const ev = await this.prisma.gameEvent.findUnique({ where: { code: eventCode } });
    if (!ev || !ev.isActive) {
      throw new NotFoundException({ code: 'EVENT_NOT_FOUND', message: 'Sự kiện không tồn tại hoặc đã kết thúc.' });
    }
    const cfg = (ev.configJson as EventConfigShape) || {};
    const gold = cfg.rewards?.gold ?? 300;
    const jade = cfg.rewards?.jade ?? 80;
    const gachaTickets = cfg.rewards?.gachaTickets ?? 1;
    const ecologyPoints = cfg.rewards?.ecologyPoints ?? 20;

    return this.prisma.$transaction(async (tx) => {
      const already = await tx.currencyTransaction.findFirst({
        where: { userId, reasonCode: 'SEASONAL_EVENT_CLAIM', refId: eventCode },
      });
      if (already) {
        throw new BadRequestException({
          code: 'EVENT_ALREADY_CLAIMED',
          message: 'Bạn đã nhận phần thưởng của sự kiện này rồi.',
        });
      }

      const wallet = await tx.playerWallet.update({
        where: { userId },
        data: {
          gold: { increment: BigInt(gold) },
          jade: { increment: BigInt(jade) },
          gachaTickets: { increment: gachaTickets },
          ecologyPoints: { increment: ecologyPoints },
          version: { increment: 1 },
        },
      });

      await tx.currencyTransaction.create({
        data: {
          userId,
          currencyType: 'GOLD',
          amountDelta: BigInt(gold),
          balanceAfter: wallet.gold,
          reasonCode: 'SEASONAL_EVENT_CLAIM',
          refId: eventCode,
          idempotencyKey: `evt:${eventCode}:${userId.slice(0, 8)}`,
        },
      });

      return {
        claimed: true,
        eventCode,
        rewards: { gold, jade, gachaTickets, ecologyPoints },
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
