import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { GuildDetailDto, GuildSummaryDto } from '@thuytoc/shared-types';
import { PrismaService } from '../../common/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';

const CREATE_GUILD_COST_GOLD = 300;

@Injectable()
export class GuildService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  async listGuilds(viewerId: string): Promise<GuildSummaryDto[]> {
    const [profile, guilds] = await Promise.all([
      this.prisma.playerProfile.findUnique({ where: { userId: viewerId } }),
      this.prisma.guild.findMany({
        include: {
          leader: { include: { profile: true } },
          members: { select: { userId: true, prestigeScore: true } },
        },
        orderBy: [{ level: 'desc' }, { createdAt: 'asc' }],
        take: 30,
      }),
    ]);

    return guilds
      .map((g) => ({
        id: g.id,
        name: g.name,
        tag: g.tag,
        level: g.level,
        leaderId: g.leaderId,
        leaderName: g.leader.profile?.displayName ?? g.leader.username,
        memberCount: g.members.length,
        totalPrestige: g.members.reduce((sum, m) => sum + m.prestigeScore, 0),
        isMyGuild: profile?.guildId === g.id,
      }))
      .sort((a, b) => b.totalPrestige - a.totalPrestige || b.memberCount - a.memberCount);
  }

  async getMyGuild(userId: string): Promise<GuildDetailDto | null> {
    const profile = await this.prisma.playerProfile.findUnique({ where: { userId } });
    if (!profile?.guildId) return null;

    const guild = await this.prisma.guild.findUnique({
      where: { id: profile.guildId },
      include: {
        leader: { include: { profile: true } },
        members: {
          include: { user: true },
          orderBy: { prestigeScore: 'desc' },
        },
      },
    });
    if (!guild) return null;

    return {
      id: guild.id,
      name: guild.name,
      tag: guild.tag,
      level: guild.level,
      leaderId: guild.leaderId,
      leaderName: guild.leader.profile?.displayName ?? guild.leader.username,
      memberCount: guild.members.length,
      totalPrestige: guild.members.reduce((sum, m) => sum + m.prestigeScore, 0),
      isMyGuild: true,
      members: guild.members.map((m) => ({
        userId: m.userId,
        username: m.user.username,
        displayName: m.displayName,
        title: m.title,
        pvpElo: m.pvpElo,
        prestigeScore: m.prestigeScore,
        isLeader: m.userId === guild.leaderId,
      })),
    };
  }

  async createGuild(userId: string, name: string, tag: string) {
    const cleanName = name.trim();
    const cleanTag = tag.trim().toUpperCase();
    if (cleanName.length < 3 || cleanName.length > 48) {
      throw new BadRequestException({ code: 'INVALID_GUILD_NAME', message: 'Tên Bang hội cần từ 3–48 ký tự.' });
    }
    if (cleanTag.length < 2 || cleanTag.length > 6) {
      throw new BadRequestException({ code: 'INVALID_GUILD_TAG', message: 'Ký hiệu Bang hội cần từ 2–6 ký tự.' });
    }

    const res = await this.prisma.$transaction(async (tx) => {
      const profile = await tx.playerProfile.findUnique({ where: { userId } });
      if (!profile) {
        throw new NotFoundException({ code: 'PROFILE_NOT_FOUND', message: 'Không tìm thấy hồ sơ.' });
      }
      if (profile.guildId) {
        throw new BadRequestException({
          code: 'ALREADY_IN_GUILD',
          message: 'Bạn đang ở trong một Bang hội khác. Hãy rời bang trước khi lập bang mới.',
        });
      }

      const dup = await tx.guild.findFirst({
        where: { OR: [{ name: { equals: cleanName, mode: 'insensitive' } }, { tag: cleanTag }] },
      });
      if (dup) {
        throw new ConflictException({ code: 'GUILD_EXISTS', message: 'Tên hoặc ký hiệu Bang hội đã tồn tại.' });
      }

      const [wRow] = await tx.$queryRaw<
        Array<{ gold: bigint; jade: bigint; gacha_tickets: number; prestige_points: number; ecology_points: number }>
      >`SELECT gold, jade, gacha_tickets, prestige_points, ecology_points FROM player_wallets WHERE user_id = ${userId}::uuid FOR UPDATE`;

      if (!wRow || Number(wRow.gold) < CREATE_GUILD_COST_GOLD) {
        throw new BadRequestException({
          code: 'INSUFFICIENT_GOLD',
          message: `Cần ${CREATE_GUILD_COST_GOLD} Vàng để lập Bang hội Thủy Tộc.`,
        });
      }

      const nextGold = Number(wRow.gold) - CREATE_GUILD_COST_GOLD;
      await tx.playerWallet.update({
        where: { userId },
        data: { gold: BigInt(nextGold), version: { increment: 1 } },
      });

      const guild = await tx.guild.create({
        data: {
          name: cleanName,
          tag: cleanTag,
          leaderId: userId,
          level: 1,
        },
      });

      await tx.playerProfile.update({
        where: { userId },
        data: { guildId: guild.id },
      });

      await tx.currencyTransaction.create({
        data: {
          userId,
          currencyType: 'GOLD',
          amountDelta: BigInt(-CREATE_GUILD_COST_GOLD),
          balanceAfter: BigInt(nextGold),
          reasonCode: 'CREATE_GUILD',
          refId: guild.id,
          idempotencyKey: `guild:create:${guild.id}`,
        },
      });

      return {
        guildId: guild.id,
        wallet: {
          gold: nextGold,
          jade: Number(wRow.jade),
          gachaTickets: wRow.gacha_tickets,
          prestigePoints: wRow.prestige_points,
          ecologyPoints: wRow.ecology_points,
        },
      };
    });

    const guild = await this.getMyGuild(userId);
    return { guild, wallet: res.wallet };
  }

  async joinGuild(userId: string, guildId: string) {
    const [profile, guild] = await Promise.all([
      this.prisma.playerProfile.findUnique({ where: { userId } }),
      this.prisma.guild.findUnique({ where: { id: guildId }, include: { _count: { select: { members: true } } } }),
    ]);
    if (!profile) throw new NotFoundException({ code: 'PROFILE_NOT_FOUND', message: 'Không tìm thấy hồ sơ.' });
    if (!guild) throw new NotFoundException({ code: 'GUILD_NOT_FOUND', message: 'Không tìm thấy Bang hội.' });
    if (profile.guildId) {
      throw new BadRequestException({ code: 'ALREADY_IN_GUILD', message: 'Bạn đang ở trong một Bang hội khác.' });
    }
    if (guild._count.members >= 30) {
      throw new BadRequestException({ code: 'GUILD_FULL', message: 'Bang hội đã đủ 30 thành viên.' });
    }

    await this.prisma.playerProfile.update({
      where: { userId },
      data: { guildId },
    });

    // Level up guild organically as member count grows
    const nextLevel = Math.min(10, 1 + Math.floor((guild._count.members + 1) / 3));
    if (nextLevel > guild.level) {
      await this.prisma.guild.update({ where: { id: guildId }, data: { level: nextLevel } });
    }

    if (guild.leaderId !== userId) {
      this.realtime.pushToUser(guild.leaderId, {
        type: 'GUILD_UPDATE',
        title: `Thành viên mới gia nhập [${guild.tag}]`,
        message: `${profile.displayName} vừa gia nhập Bang hội ${guild.name}!`,
      });
    }

    return this.getMyGuild(userId);
  }

  async leaveGuild(userId: string) {
    const profile = await this.prisma.playerProfile.findUnique({ where: { userId } });
    if (!profile?.guildId) {
      return { left: true };
    }
    const guildId = profile.guildId;
    await this.prisma.$transaction(async (tx) => {
      await tx.playerProfile.update({
        where: { userId },
        data: { guildId: null },
      });
      const remaining = await tx.playerProfile.findMany({
        where: { guildId },
        orderBy: { prestigeScore: 'desc' },
        take: 1,
      });
      if (remaining.length === 0) {
        await tx.guild.delete({ where: { id: guildId } });
      } else {
        const guild = await tx.guild.findUnique({ where: { id: guildId } });
        if (guild && guild.leaderId === userId) {
          await tx.guild.update({ where: { id: guildId }, data: { leaderId: remaining[0].userId } });
        }
      }
    });
    return { left: true };
  }
}
