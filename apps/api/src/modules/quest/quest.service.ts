import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { QuestItemDto } from '@thuytoc/shared-types';
import { PrismaService } from '../../common/prisma.service';
import { RedisLockService } from '../../common/redis-lock.service';

interface QuestTargetJson {
  action: string;
  count: number;
}

export interface QuestRewardJson {
  gold?: number;
  jade?: number;
  gachaTickets?: number;
  prestigePoints?: number;
  ecologyPoints?: number;
}

@Injectable()
export class QuestService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lockService: RedisLockService,
  ) {}

  private getTodayPeriodKey(): string {
    return new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  }

  /**
   * Computes authentic live quest progress directly from PostgreSQL activity tables
   * (feeding_logs, gacha_history, breeding_records, battle_participants, trade_transactions, fish_instances).
   */
  private async computeLiveProgressMap(userId: string): Promise<Record<string, number>> {
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);

    const [
      feedsToday,
      gachaTotal,
      breedTotal,
      battlesTotal,
      tradesTotal,
      speciesRows,
      cleanToday,
    ] = await Promise.all([
      this.prisma.feedingLog.count({ where: { fedByUserId: userId, fedAt: { gte: startOfDay } } }),
      this.prisma.gachaHistory.count({ where: { userId } }),
      this.prisma.breedingRecord.count({ where: { ownerId: userId } }),
      this.prisma.battleParticipant.count({ where: { userId, side: 'A' } }),
      this.prisma.tradeTransaction.count({ where: { OR: [{ buyerId: userId }, { sellerId: userId }] } }),
      this.prisma.fishInstance.findMany({
        where: { ownerId: userId, deletedAt: null },
        select: { speciesId: true },
      }),
      this.prisma.currencyTransaction.count({
        where: { userId, reasonCode: 'AQUARIUM_CLEAN', createdAt: { gte: startOfDay } },
      }),
    ]);

    return {
      FEED: feedsToday,
      CLEAN: cleanToday,
      GACHA: gachaTotal,
      BREED: breedTotal,
      BATTLE: battlesTotal,
      TRADE: tradesTotal,
      COLLECT_SPECIES: new Set(speciesRows.map((s) => s.speciesId)).size,
    };
  }

  async listPlayerQuests(userId: string): Promise<QuestItemDto[]> {
    const [quests, progressMap] = await Promise.all([
      this.prisma.quest.findMany({
        where: { isActive: true },
        orderBy: [{ questType: 'asc' }, { questId: 'asc' }],
      }),
      this.computeLiveProgressMap(userId),
    ]);

    const todayKey = this.getTodayPeriodKey();
    const existingClaims = await this.prisma.playerQuest.findMany({
      where: { userId },
    });
    const claimLookup = new Map(existingClaims.map((c) => [`${c.questId}:${c.periodKey}`, c]));

    return quests.map((q) => {
      const target = (q.targetJson as unknown as QuestTargetJson) || { action: 'FEED', count: 1 };
      const rewards = (q.rewardJson as unknown as QuestRewardJson) || {};
      const periodKey = q.questType === 'DAILY' ? todayKey : 'LIFETIME';
      const claimed = claimLookup.get(`${q.questId}:${periodKey}`);
      const liveCount = progressMap[target.action] ?? 0;
      const clampedProgress = Math.min(target.count, liveCount);

      let status: QuestItemDto['status'] = 'ACTIVE';
      if (claimed?.status === 'CLAIMED') status = 'CLAIMED';
      else if (clampedProgress >= target.count) status = 'COMPLETED';

      return {
        questId: q.questId,
        questType: q.questType,
        title: q.title,
        description: q.description,
        targetAction: target.action,
        targetCount: target.count,
        progress: clampedProgress,
        status,
        rewards,
      };
    });
  }

  async claimQuest(userId: string, questId: string) {
    return this.lockService.withLock(`lock:quest:${userId}:${questId}`, 5000, async () => {
      const quest = await this.prisma.quest.findUnique({ where: { questId } });
      if (!quest || !quest.isActive) {
        throw new NotFoundException({ code: 'QUEST_NOT_FOUND', message: 'Không tìm thấy nhiệm vụ.' });
      }
      const target = quest.targetJson as unknown as QuestTargetJson;
      const rewards = quest.rewardJson as unknown as QuestRewardJson;
      const periodKey = quest.questType === 'DAILY' ? this.getTodayPeriodKey() : 'LIFETIME';

      const progressMap = await this.computeLiveProgressMap(userId);
      const currentProgress = progressMap[target.action] ?? 0;
      if (currentProgress < target.count) {
        throw new BadRequestException({
          code: 'QUEST_NOT_COMPLETED',
          message: `Chưa hoàn thành tiến độ (${currentProgress}/${target.count}).`,
        });
      }

      return this.prisma.$transaction(async (tx) => {
        const existing = await tx.playerQuest.findUnique({
          where: { userId_questId_periodKey: { userId, questId, periodKey } },
        });
        if (existing?.status === 'CLAIMED') {
          throw new BadRequestException({
            code: 'QUEST_ALREADY_CLAIMED',
            message: 'Bạn đã nhận thưởng nhiệm vụ này rồi.',
          });
        }

        await tx.playerQuest.upsert({
          where: { userId_questId_periodKey: { userId, questId, periodKey } },
          update: { progress: target.count, status: 'CLAIMED', claimedAt: new Date() },
          create: {
            userId,
            questId,
            periodKey,
            progress: target.count,
            status: 'CLAIMED',
            claimedAt: new Date(),
          },
        });

        const wallet = await tx.playerWallet.update({
          where: { userId },
          data: {
            gold: { increment: BigInt(rewards.gold ?? 0) },
            jade: { increment: BigInt(rewards.jade ?? 0) },
            gachaTickets: { increment: rewards.gachaTickets ?? 0 },
            prestigePoints: { increment: rewards.prestigePoints ?? 0 },
            ecologyPoints: { increment: rewards.ecologyPoints ?? 0 },
            version: { increment: 1 },
          },
        });

        const idemBase = `quest:${userId}:${questId}:${periodKey}`;
        if (rewards.gold) {
          await tx.currencyTransaction.create({
            data: {
              userId,
              currencyType: 'GOLD',
              amountDelta: BigInt(rewards.gold),
              balanceAfter: wallet.gold,
              reasonCode: 'QUEST_REWARD',
              refId: questId,
              idempotencyKey: `${idemBase}:gold`,
            },
          });
        }
        if (rewards.jade) {
          await tx.currencyTransaction.create({
            data: {
              userId,
              currencyType: 'JADE',
              amountDelta: BigInt(rewards.jade),
              balanceAfter: wallet.jade,
              reasonCode: 'QUEST_REWARD',
              refId: questId,
              idempotencyKey: `${idemBase}:jade`,
            },
          });
        }

        return {
          claimed: true,
          questId,
          rewards,
          wallet: {
            gold: Number(wallet.gold),
            jade: Number(wallet.jade),
            gachaTickets: wallet.gachaTickets,
            prestigePoints: wallet.prestigePoints,
            ecologyPoints: wallet.ecologyPoints,
          },
        };
      });
    });
  }
}
