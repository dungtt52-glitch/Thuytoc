import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AquariumDetailDto,
  ExhibitionResultDto,
  FriendItemDto,
  LeaderboardEntryDto,
  PersonalityId,
  PublicPlayerSummaryDto,
  Rarity,
  RelationshipStatus,
} from '@thuytoc/shared-types';
import { evaluateFishExhibition } from '@thuytoc/game-core';
import { EXHIBITION_DAILY_REWARD_LIMIT, getVietnamDateKey, SPECIES_LIST } from '@thuytoc/game-data';
import { PrismaService } from '../../common/prisma.service';
import { mapFishToDto } from '../fish/fish.mapper';
import { RealtimeService } from '../realtime/realtime.service';

@Injectable()
export class MultiplayerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  async searchPlayers(viewerId: string, query?: string): Promise<PublicPlayerSummaryDto[]> {
    const q = (query || '').trim();
    const users = await this.prisma.user.findMany({
      where: {
        id: { not: viewerId },
        deletedAt: null,
        ...(q
          ? {
              OR: [
                { username: { contains: q, mode: 'insensitive' } },
                { profile: { displayName: { contains: q, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      include: {
        profile: true,
        aquariums: { where: { deletedAt: null }, include: { environment: true }, take: 1 },
        _count: { select: { ownedFish: true } },
      },
      take: 20,
      orderBy: { createdAt: 'desc' },
    });

    const friendships = await this.prisma.playerFriend.findMany({
      where: { OR: [{ userAId: viewerId }, { userBId: viewerId }] },
    });

    return users
      .filter((u) => u.profile)
      .map((u) => {
        const rel = friendships.find(
          (f) =>
            (f.userAId === viewerId && f.userBId === u.id) ||
            (f.userBId === viewerId && f.userAId === u.id),
        );
        let friendStatus: PublicPlayerSummaryDto['friendStatus'] = 'NONE';
        if (rel) {
          if (rel.status === 'ACCEPTED') friendStatus = 'ACCEPTED';
          else friendStatus = rel.requesterId === viewerId ? 'PENDING_SENT' : 'PENDING_RECEIVED';
        }
        return {
          userId: u.id,
          username: u.username,
          displayName: u.profile!.displayName,
          title: u.profile!.title,
          level: u.profile!.level,
          pvpElo: u.profile!.pvpElo,
          prestigeScore: u.profile!.prestigeScore,
          fishCount: u._count.ownedFish,
          aquariumEcologyScore: Math.round(u.aquariums[0]?.environment?.ecologyScore ?? 85),
          friendStatus,
        };
      });
  }

  async listFriends(userId: string): Promise<FriendItemDto[]> {
    const rows = await this.prisma.playerFriend.findMany({
      where: { OR: [{ userAId: userId }, { userBId: userId }] },
      include: {
        userA: { include: { profile: true } },
        userB: { include: { profile: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    return rows.map((r) => {
      const other = r.userAId === userId ? r.userB : r.userA;
      return {
        friendshipId: r.id,
        userId: other.id,
        username: other.username,
        displayName: other.profile?.displayName ?? other.username,
        title: other.profile?.title ?? 'Nghệ nhân',
        pvpElo: other.profile?.pvpElo ?? 1000,
        status: r.status as 'PENDING' | 'ACCEPTED',
        isIncoming: r.status === 'PENDING' && r.requesterId !== userId,
        canGiftToday: !r.lastGiftAt || r.lastGiftAt < startOfToday,
      };
    });
  }

  async sendFriendRequest(requesterId: string, targetUserId: string) {
    if (requesterId === targetUserId) {
      throw new BadRequestException({ code: 'SELF_FRIEND', message: 'Không thể kết bạn với chính mình.' });
    }
    const target = await this.prisma.user.findUnique({ where: { id: targetUserId } });
    if (!target || target.deletedAt) {
      throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'Không tìm thấy nghệ nhân này.' });
    }
    const [userAId, userBId] =
      requesterId < targetUserId ? [requesterId, targetUserId] : [targetUserId, requesterId];

    const existing = await this.prisma.playerFriend.findUnique({
      where: { userAId_userBId: { userAId, userBId } },
    });
    if (existing) {
      if (existing.status === 'ACCEPTED') {
        return { friendshipId: existing.id, status: 'ACCEPTED' };
      }
      if (existing.requesterId !== requesterId) {
        // Mutual request -> auto-accept!
        const accepted = await this.prisma.playerFriend.update({
          where: { id: existing.id },
          data: { status: 'ACCEPTED' },
        });
        return { friendshipId: accepted.id, status: 'ACCEPTED' };
      }
      return { friendshipId: existing.id, status: 'PENDING' };
    }

    const created = await this.prisma.playerFriend.create({
      data: { userAId, userBId, requesterId, status: 'PENDING' },
    });
    this.realtime.pushToUser(targetUserId, {
      type: 'FRIEND_REQUEST',
      title: 'Lời mời kết bạn mới!',
      message: 'Một nghệ nhân Thủy Tộc vừa gửi lời mời kết bạn cho bạn.',
    });
    return { friendshipId: created.id, status: created.status };
  }

  async respondFriendRequest(userId: string, friendshipId: string, accept: boolean) {
    const rec = await this.prisma.playerFriend.findUnique({ where: { id: friendshipId } });
    if (!rec) {
      throw new NotFoundException({ code: 'FRIEND_REQ_NOT_FOUND', message: 'Không tìm thấy lời mời kết bạn.' });
    }
    if (rec.userAId !== userId && rec.userBId !== userId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Bạn không có quyền phản hồi lời mời này.' });
    }
    if (!accept) {
      await this.prisma.playerFriend.delete({ where: { id: friendshipId } });
      return { status: 'DECLINED' };
    }
    const updated = await this.prisma.playerFriend.update({
      where: { id: friendshipId },
      data: { status: 'ACCEPTED' },
    });
    return { friendshipId: updated.id, status: updated.status };
  }

  async visitAquarium(targetUserId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      include: {
        profile: true,
        aquariums: {
          where: { deletedAt: null, isPublic: true },
          orderBy: { createdAt: 'asc' },
          include: {
            environment: true,
            fishPlacements: {
              include: {
                fish: { include: { species: true, stats: true, genetics: true, personality: true } },
              },
            },
          },
          take: 5,
        },
      },
    });
    if (!user || user.deletedAt || !user.profile) {
      throw new NotFoundException({ code: 'PLAYER_NOT_FOUND', message: 'Không tìm thấy hồ cá của nghệ nhân này.' });
    }
    const aq = user.aquariums.find((a) => a.fishPlacements.length > 0) ?? user.aquariums[0];
    if (!aq || !aq.environment) {
      throw new NotFoundException({ code: 'AQUARIUM_PRIVATE', message: 'Nghệ nhân này chưa công khai hồ cá.' });
    }
    const fishDtos = aq.fishPlacements.map((fp) => mapFishToDto(fp.fish));
    const aquariumDetail: AquariumDetailDto = {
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
        densityRatio: Number((fishDtos.length / Math.max(4, aq.capacityLiters / 8)).toFixed(2)),
        plants: (aq.environment.plantsJson as AquariumDetailDto['environment']['plants']) || [],
        decor: (aq.environment.decorJson as AquariumDetailDto['environment']['decor']) || [],
        lastSimulatedAt: aq.environment.lastSimulatedAt.toISOString(),
      },
      fish: fishDtos,
      relationships: [] as Array<{ fishAId: string; fishBId: string; affinityScore: number; status: RelationshipStatus }>,
      feedingSchedules: [],
    };
    return {
      owner: {
        userId: user.id,
        username: user.username,
        displayName: user.profile.displayName,
        title: user.profile.title,
        pvpElo: user.profile.pvpElo,
        level: user.profile.level,
      },
      aquarium: {
        id: aq.id,
        name: aq.name,
        capacityLiters: aq.capacityLiters,
        temperatureC: aq.environment.temperatureC,
        waterQuality: Math.round(aq.environment.waterQuality),
        cleanliness: Math.round(aq.environment.cleanliness),
        ecologyScore: Math.round(aq.environment.ecologyScore),
        fish: fishDtos,
      },
      aquariumDetail,
    };
  }

  /**
   * Tặng thức ăn khi thăm hồ bạn bè: cho cá bạn ăn (+mood/hunger) & thưởng Điểm Sinh Thái + Danh vọng cho người tặng.
   */
  async giftFoodToTank(senderId: string, targetUserId: string) {
    if (senderId === targetUserId) {
      throw new BadRequestException({ code: 'SELF_GIFT', message: 'Không thể tự tặng thức ăn cho chính mình.' });
    }
    const aq = await this.prisma.aquarium.findFirst({
      where: { ownerId: targetUserId, deletedAt: null, isPublic: true },
      include: { fishPlacements: true },
    });
    if (!aq) {
      throw new NotFoundException({ code: 'AQUARIUM_NOT_FOUND', message: 'Không tìm thấy hồ công khai của nghệ nhân này.' });
    }

    const result = await this.prisma.$transaction(async (tx) => {
      // Boost target aquarium fish gently
      for (const fp of aq.fishPlacements) {
        await tx.fishInstance.update({
          where: { fishId: fp.fishId },
          data: {
            hunger: { increment: 12 },
            mood: { increment: 8 },
          },
        });
        await tx.$executeRaw`UPDATE fish_instances SET hunger = LEAST(100, hunger), mood = LEAST(100, mood) WHERE fish_id = ${fp.fishId}::uuid`;
      }

      await tx.feedingLog.create({
        data: {
          aquariumId: aq.id,
          foodId: 'food_basic_pellet',
          fedByUserId: senderId,
          quantity: 1,
          source: 'FRIEND_GIFT',
        },
      });

      const [userAId, userBId] =
        senderId < targetUserId ? [senderId, targetUserId] : [targetUserId, senderId];
      await tx.playerFriend.updateMany({
        where: { userAId, userBId },
        data: { lastGiftAt: new Date() },
      });

      const wallet = await tx.playerWallet.update({
        where: { userId: senderId },
        data: {
          ecologyPoints: { increment: 10 },
          prestigePoints: { increment: 8 },
          version: { increment: 1 },
        },
      });

      return {
        gifted: true,
        rewardEcology: 10,
        rewardPrestige: 8,
        wallet: {
          gold: Number(wallet.gold),
          jade: Number(wallet.jade),
          gachaTickets: wallet.gachaTickets,
          prestigePoints: wallet.prestigePoints,
          ecologyPoints: wallet.ecologyPoints,
        },
      };
    });

    this.realtime.pushToUser(targetUserId, {
      type: 'FRIEND_GIFT',
      title: 'Bạn bè vừa thả thức ăn cho hồ!',
      message: 'Đàn cá trong hồ của bạn vừa được bạn bè ghé thăm tặng thức ăn (+12 Độ no, +8 Tâm trạng).',
    });

    return result;
  }

  /**
   * Dọn dẹp hồ giúp bạn bè khi ghé thăm:
   * - Làm sạch đáy hồ (+18% Độ sạch), lọc trong nước (+10% Chất lượng nước), +3 Điểm Sinh Thái cho hồ bạn
   * - Thưởng người dọn +35 Vàng, +12 Điểm Sinh Thái, +6 Danh vọng (cooldown 2 giờ / mỗi bạn bè)
   */
  async cleanFriendTank(helperId: string, targetUserId: string) {
    if (helperId === targetUserId) {
      throw new BadRequestException({
        code: 'SELF_CLEAN_VISIT',
        message: 'Hãy dùng Ống hút hoặc Lau rêu trực tiếp trong hồ của bạn.',
      });
    }

    const cooldownSince = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const recentClean = await this.prisma.currencyTransaction.findFirst({
      where: {
        userId: helperId,
        reasonCode: 'FRIEND_HELP_CLEAN',
        refId: targetUserId,
        createdAt: { gte: cooldownSince },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (recentClean) {
      const remainMins = Math.max(
        1,
        Math.ceil((recentClean.createdAt.getTime() + 2 * 60 * 60 * 1000 - Date.now()) / 60000),
      );
      throw new BadRequestException({
        code: 'FRIEND_CLEAN_COOLDOWN',
        message: `Bạn vừa dọn hồ giúp nghệ nhân này rồi. Quay lại sau ${remainMins} phút nữa nhé!`,
      });
    }

    const aquariums = await this.prisma.aquarium.findMany({
      where: { ownerId: targetUserId, deletedAt: null, isPublic: true },
      orderBy: { createdAt: 'asc' },
      include: { environment: true, fishPlacements: { select: { fishId: true } } },
      take: 5,
    });
    const aq = aquariums.find((a) => a.fishPlacements.length > 0) ?? aquariums[0];
    if (!aq || !aq.environment) {
      throw new NotFoundException({
        code: 'AQUARIUM_NOT_FOUND',
        message: 'Không tìm thấy hồ công khai của nghệ nhân này.',
      });
    }

    const helperUser = await this.prisma.user.findUnique({
      where: { id: helperId },
      include: { profile: true },
    });
    const helperName = helperUser?.profile?.displayName || helperUser?.username || 'Một nghệ nhân';

    const rewardGold = 35;
    const rewardEcology = 12;
    const rewardPrestige = 6;

    const result = await this.prisma.$transaction(async (tx) => {
      const nextCleanliness = Math.min(100, Math.round(aq.environment!.cleanliness + 18));
      const nextWaterQuality = Math.min(100, Math.round(aq.environment!.waterQuality + 10));
      const nextEcologyScore = Math.min(100, Math.round(aq.environment!.ecologyScore + 3));

      await tx.aquariumEnvironment.update({
        where: { aquariumId: aq.id },
        data: {
          cleanliness: nextCleanliness,
          waterQuality: nextWaterQuality,
          ecologyScore: nextEcologyScore,
        },
      });

      const wallet = await tx.playerWallet.update({
        where: { userId: helperId },
        data: {
          gold: { increment: BigInt(rewardGold) },
          ecologyPoints: { increment: rewardEcology },
          prestigePoints: { increment: rewardPrestige },
          version: { increment: 1 },
        },
      });

      await tx.currencyTransaction.create({
        data: {
          userId: helperId,
          currencyType: 'GOLD',
          amountDelta: BigInt(rewardGold),
          balanceAfter: wallet.gold,
          reasonCode: 'FRIEND_HELP_CLEAN',
          refId: targetUserId,
          idempotencyKey: `friend_clean:${helperId.slice(0, 8)}:${targetUserId.slice(0, 8)}:${Date.now()}`,
        },
      });

      return {
        cleaned: true,
        rewardGold,
        rewardEcology,
        rewardPrestige,
        aquariumEnvironment: {
          cleanliness: nextCleanliness,
          waterQuality: nextWaterQuality,
          ecologyScore: nextEcologyScore,
        },
        wallet: {
          gold: Number(wallet.gold),
          jade: Number(wallet.jade),
          gachaTickets: wallet.gachaTickets,
          prestigePoints: wallet.prestigePoints,
          ecologyPoints: wallet.ecologyPoints,
        },
      };
    });

    this.realtime.pushToUser(targetUserId, {
      type: 'FRIEND_CLEANED_TANK',
      title: `${helperName} vừa dọn sạch hồ cá giúp bạn!`,
      message: `Hồ ${aq.name} vừa được bạn bè vệ sinh (+18% Độ sạch, +10% Chất lượng nước).`,
    });

    return result;
  }

  /**
   * Phase 4: Triển Lãm Cá Cảnh (PHẦN 4A — Tính cách Kiêu sa / Thân thiện / Điềm tĩnh tỏa sáng)
   */
  async enterExhibition(userId: string, fishId: string): Promise<ExhibitionResultDto> {
    return this.prisma.$transaction(async (tx) => {
      const fish = await tx.fishInstance.findUnique({
        where: { fishId },
        include: {
          species: true,
          stats: true,
          genetics: true,
          personality: true,
          aquariumPlacement: { include: { aquarium: { include: { environment: true } } } },
        },
      });
      if (!fish || fish.deletedAt) {
        throw new NotFoundException({ code: 'FISH_NOT_FOUND', message: 'Không tìm thấy cá thể dự thi.' });
      }
      if (fish.ownerId !== userId) {
        throw new ForbiddenException({ code: 'FISH_NOT_OWNED', message: 'Bạn không sở hữu cá thể này.' });
      }

      const aqEco = fish.aquariumPlacement?.aquarium?.environment?.ecologyScore ?? 85;
      const breakdown = evaluateFishExhibition({
        speciesId: fish.speciesId,
        variantCode: fish.genetics?.variantCode ?? '',
        rarity: fish.rarity as Rarity,
        colorVibrancy: fish.colorVibrancy,
        condition: fish.condition,
        mood: fish.mood,
        bond: fish.bond,
        generation: fish.generation,
        primaryPersonalityId: (fish.personality?.primaryPersonalityId ?? PersonalityId.CALM) as PersonalityId,
        hiddenTraitUnlocked: Boolean(fish.personality?.hiddenTraitUnlocked),
        aquariumEcologyScore: aqEco,
        equippedRelicCode: (fish.genetics?.skillGene as { equippedRelicCode?: string } | null)?.equippedRelicCode ?? null,
        isHuyenQuang: Boolean(
          (fish.genetics?.patternGene as { isHuyenQuang?: boolean; mutation?: string | null } | null)?.isHuyenQuang ||
            String((fish.genetics?.patternGene as { mutation?: string | null } | null)?.mutation ?? '').includes(
              'Huyền Quang',
            ),
        ),
      });

      const prevBest = fish.stats?.exhibitionScore ?? 0;
      const newPersonalBest = breakdown.totalScore > prevBest;
      if (newPersonalBest && fish.stats) {
        await tx.fishStats.update({
          where: { fishId },
          data: { exhibitionScore: breakdown.totalScore },
        });
      }

      const profile = await tx.playerProfile.findUnique({ where: { userId } });
      if (profile && breakdown.totalScore > profile.exhibitionScore) {
        await tx.playerProfile.update({
          where: { userId },
          data: { exhibitionScore: breakdown.totalScore },
        });
      }

      await tx.$queryRaw`SELECT user_id FROM player_wallets WHERE user_id = ${userId}::uuid FOR UPDATE`;

      const exhDayKey = getVietnamDateKey();
      const exhCounter = await tx.inventory.findUnique({
        where: {
          userId_itemType_itemCode: {
            userId,
            itemType: 'EXHIBITION_DAY',
            itemCode: exhDayKey,
          },
        },
      });
      const usedToday = exhCounter?.quantity ?? 0;
      const rewardCapped = usedToday >= EXHIBITION_DAILY_REWARD_LIMIT;
      const nextUsed = rewardCapped ? usedToday : usedToday + 1;

      const rewardGold = rewardCapped ? 0 : Math.round(90 + breakdown.totalScore * 0.28);
      const rewardPrestige = rewardCapped ? 0 : Math.round(12 + breakdown.totalScore * 0.045);
      const rewardEco = rewardCapped ? 0 : 12;

      if (!rewardCapped) {
        await tx.inventory.upsert({
          where: {
            userId_itemType_itemCode: {
              userId,
              itemType: 'EXHIBITION_DAY',
              itemCode: exhDayKey,
            },
          },
          update: { quantity: { increment: 1 } },
          create: { userId, itemType: 'EXHIBITION_DAY', itemCode: exhDayKey, quantity: 1 },
        });
      }

      const wallet = await tx.playerWallet.update({
        where: { userId },
        data: {
          gold: { increment: BigInt(rewardGold) },
          prestigePoints: { increment: rewardPrestige },
          ecologyPoints: { increment: rewardEco },
          version: { increment: 1 },
        },
      });

      if (rewardPrestige > 0) {
        await tx.playerProfile.update({
          where: { userId },
          data: { prestigeScore: { increment: rewardPrestige } },
        });
      }

      await tx.fishInstance.update({
        where: { fishId },
        data: {
          bond: Math.min(1000, fish.bond + (rewardCapped ? 0 : 12)),
          mood: Math.min(100, fish.mood + 6),
        },
      });

      if (rewardGold > 0) {
        await tx.currencyTransaction.create({
          data: {
            userId,
            currencyType: 'GOLD',
            amountDelta: BigInt(rewardGold),
            balanceAfter: wallet.gold,
            reasonCode: 'EXHIBITION_REWARD',
            refId: fishId,
            idempotencyKey: `exh:${fishId.slice(0, 8)}:${Date.now()}`,
          },
        });
      }

      return {
        fishId: fish.fishId,
        fishNickname: fish.nickname,
        speciesId: fish.speciesId,
        speciesVnName: fish.species.vnName,
        variantCode: fish.genetics?.variantCode ?? '',
        rarity: fish.rarity as Rarity,
        breakdown,
        newPersonalBest,
        rewards: {
          gold: rewardGold,
          prestigePoints: rewardPrestige,
          ecologyPoints: rewardEco,
        },
        dailyRewardedCount: nextUsed,
        dailyRewardLimit: EXHIBITION_DAILY_REWARD_LIMIT,
        rewardCapped,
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

  async getLeaderboard(
    category: 'elo' | 'ecology' | 'collection' | 'exhibition',
  ): Promise<LeaderboardEntryDto[]> {
    if (category === 'exhibition') {
      const rows = await this.prisma.playerProfile.findMany({
        include: { user: true },
        orderBy: [{ exhibitionScore: 'desc' }, { prestigeScore: 'desc' }],
        take: 20,
      });
      return rows.map((p, idx) => ({
        rank: idx + 1,
        userId: p.userId,
        username: p.user.username,
        displayName: p.displayName,
        title: p.title,
        score: p.exhibitionScore,
        secondaryLabel: `Triển lãm Cá Việt • Danh vọng ${p.prestigeScore}`,
      }));
    }

    if (category === 'elo') {
      const rows = await this.prisma.playerProfile.findMany({
        include: { user: true },
        orderBy: [{ pvpElo: 'desc' }, { prestigeScore: 'desc' }],
        take: 20,
      });
      return rows.map((p, idx) => ({
        rank: idx + 1,
        userId: p.userId,
        username: p.user.username,
        displayName: p.displayName,
        title: p.title,
        score: p.pvpElo,
        secondaryLabel: `Danh vọng ${p.prestigeScore}`,
      }));
    }

    if (category === 'ecology') {
      const rows = await this.prisma.aquariumEnvironment.findMany({
        include: { aquarium: { include: { owner: { include: { profile: true } } } } },
        orderBy: { ecologyScore: 'desc' },
        take: 20,
      });
      return rows
        .filter((r) => r.aquarium.owner.profile)
        .map((r, idx) => ({
          rank: idx + 1,
          userId: r.aquarium.ownerId,
          username: r.aquarium.owner.username,
          displayName: r.aquarium.owner.profile!.displayName,
          title: r.aquarium.owner.profile!.title,
          score: Math.round(r.ecologyScore),
          secondaryLabel: `${r.aquarium.name} • Nước ${Math.round(r.waterQuality)}%`,
        }));
    }

    // Collection leaderboard (most distinct fish owned)
    const users = await this.prisma.user.findMany({
      where: { deletedAt: null },
      include: {
        profile: true,
        ownedFish: { where: { deletedAt: null }, select: { speciesId: true } },
      },
    });
    const ranked = users
      .filter((u) => u.profile)
      .map((u) => ({
        userId: u.id,
        username: u.username,
        displayName: u.profile!.displayName,
        title: u.profile!.title,
        fishTotal: u.ownedFish.length,
        speciesTotal: new Set(u.ownedFish.map((f) => f.speciesId)).size,
      }))
      .sort((a, b) => b.speciesTotal - a.speciesTotal || b.fishTotal - a.fishTotal)
      .slice(0, 20);

    return ranked.map((r, idx) => ({
      rank: idx + 1,
      userId: r.userId,
      username: r.username,
      displayName: r.displayName,
      title: r.title,
      score: r.fishTotal,
      secondaryLabel: `${r.speciesTotal}/${SPECIES_LIST.length} loài Việt`,
    }));
  }
}
