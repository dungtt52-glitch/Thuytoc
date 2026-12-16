import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import crypto from 'node:crypto';
import {
  BattleCombatantSnapshot,
  BattleDailyLimitsOverviewDto,
  BattleEventDto,
  BattleHistorySummaryDto,
  BattleMatchResultDto,
  BattleMode,
  BattleRewardDto,
  LockState,
  PersonalityId,
  Rarity,
} from '@thuytoc/shared-types';
import {
  BATTLE_DAILY_LOSS_REWARD_LIMIT,
  BATTLE_DAILY_MODE_LIMITS,
  BATTLE_DAILY_RESOURCE_CAPS,
  getAwakeningMultipliers,
  getRelicEffectiveBonuses,
  getSpeciesById,
  getVietnamDateKey,
  MAX_RELIC_LEVEL,
  PERSONALITY_MAP,
  xpRequiredForNextLevel,
} from '@thuytoc/game-data';
import {
  buildEnemySnapshotsFromStage,
  CAMPAIGN_CHAPTERS,
  CAMPAIGN_STAGE_MAP,
  computeEloDelta,
  PVE_STAGE_MAP,
  PVE_STAGES,
  simulateAutoBattle,
} from '@thuytoc/game-core';
import { PrismaService } from '../../common/prisma.service';
import { RedisLockService } from '../../common/redis-lock.service';
import { StartBattleDto } from './battle.dto';

@Injectable()
export class BattleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lockService: RedisLockService,
  ) {}

  private async loadDailyLimits(
    db: { inventory: PrismaService['inventory'] },
    userId: string,
    dayKey = getVietnamDateKey(),
  ): Promise<BattleDailyLimitsOverviewDto> {
    const rows = await db.inventory.findMany({
      where: {
        userId,
        itemType: 'BATTLE_DAY',
        itemCode: { startsWith: `${dayKey}:` },
      },
    });
    const map = new Map(rows.map((r) => [r.itemCode, r.quantity]));
    const modeQuota = (m: BattleMode) => {
      const limit = BATTLE_DAILY_MODE_LIMITS[m];
      const used = Math.min(limit, map.get(`${dayKey}:MODE:${m}`) ?? 0);
      return { used, limit, remaining: Math.max(0, limit - used) };
    };
    const lossUsed = Math.min(
      BATTLE_DAILY_LOSS_REWARD_LIMIT,
      map.get(`${dayKey}:LOSS`) ?? 0,
    );
    const pvpPrefix = `${dayKey}:PVP_OPP:`;
    const pvpRewardedOpponentIds = rows
      .filter((r) => r.itemCode.startsWith(pvpPrefix) && r.quantity > 0)
      .map((r) => r.itemCode.slice(pvpPrefix.length));

    return {
      dateKey: dayKey,
      resetLabel: 'Reset 00:00 hằng ngày (giờ VN)',
      modes: {
        PVE: modeQuota(BattleMode.PVE),
        BOSS: modeQuota(BattleMode.BOSS),
        PVP: modeQuota(BattleMode.PVP),
        RANKED: modeQuota(BattleMode.RANKED),
        TOURNAMENT: modeQuota(BattleMode.TOURNAMENT),
      },
      lossRewards: {
        used: lossUsed,
        limit: BATTLE_DAILY_LOSS_REWARD_LIMIT,
        remaining: Math.max(0, BATTLE_DAILY_LOSS_REWARD_LIMIT - lossUsed),
      },
      pvpRewardedOpponentIds,
      resourceCaps: {
        gold: {
          earned: map.get(`${dayKey}:CAP:GOLD`) ?? 0,
          cap: BATTLE_DAILY_RESOURCE_CAPS.gold,
        },
        jade: {
          earned: map.get(`${dayKey}:CAP:JADE`) ?? 0,
          cap: BATTLE_DAILY_RESOURCE_CAPS.jade,
        },
        gachaTickets: {
          earned: map.get(`${dayKey}:CAP:TICKETS`) ?? 0,
          cap: BATTLE_DAILY_RESOURCE_CAPS.gachaTickets,
        },
        ecologyPoints: {
          earned: map.get(`${dayKey}:CAP:ECO`) ?? 0,
          cap: BATTLE_DAILY_RESOURCE_CAPS.ecologyPoints,
        },
      },
    };
  }

  async listArenaOverview(userId: string) {
    // Load real registered players with fish as PvP/Ranked opponents (excluding current player)
    const [opponents, clearedRows, dailyLimits] = await Promise.all([
      this.prisma.user.findMany({
        where: {
          id: { not: userId },
          deletedAt: null,
          ownedFish: { some: { deletedAt: null } },
        },
        include: {
          profile: true,
          ownedFish: {
            where: { deletedAt: null },
            include: { species: true, stats: true, genetics: true, personality: true },
            take: 3,
            orderBy: { createdAt: 'asc' },
          },
        },
        take: 12,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.inventory.findMany({
        where: { userId, itemType: 'CAMPAIGN_CLEAR' },
        select: { itemCode: true },
      }),
      this.loadDailyLimits(this.prisma, userId),
    ]);

    return {
      stages: PVE_STAGES,
      campaignChapters: CAMPAIGN_CHAPTERS,
      clearedStageCodes: clearedRows.map((r) => r.itemCode),
      dailyLimits,
      pvpOpponents: opponents
        .filter((o) => o.profile && o.ownedFish.length > 0)
        .map((o) => ({
          userId: o.id,
          username: o.username,
          displayName: o.profile!.displayName,
          title: o.profile!.title,
          pvpElo: o.profile!.pvpElo,
          isBot: false,
          squadPreview: o.ownedFish.map((f) => ({
            speciesId: f.speciesId,
            speciesVnName: f.species.vnName,
            nickname: f.nickname,
            rarity: f.rarity,
            variantCode: f.genetics?.variantCode ?? 'default',
          })),
        })),
    };
  }

  async startBattle(
    userId: string,
    dto: StartBattleDto,
    idemHeader?: string,
  ): Promise<BattleMatchResultDto> {
    const idemKey = idemHeader?.trim() || `battle:${userId}:${crypto.randomUUID()}`;
    const cached = await this.lockService.getIdempotent<BattleMatchResultDto>(idemKey);
    if (cached) return cached;

    const uniqueIds = Array.from(new Set(dto.squadFishIds));
    if (uniqueIds.length !== dto.squadFishIds.length) {
      throw new BadRequestException({
        code: 'DUPLICATE_SQUAD_FISH',
        message: 'Không thể chọn trùng cùng một cá thể trong đội hình.',
      });
    }

    return this.lockService.withLock(`lock:battle:${userId}`, 8000, async () => {
      const myFishRecords = await this.prisma.fishInstance.findMany({
        where: { fishId: { in: uniqueIds }, ownerId: userId, deletedAt: null },
        include: { species: true, stats: true, genetics: true, personality: true, aquariumPlacement: true },
      });

      if (myFishRecords.length !== uniqueIds.length) {
        throw new ForbiddenException({
          code: 'SQUAD_OWNERSHIP_INVALID',
          message: 'Một hoặc nhiều cá thể không thuộc sở hữu của bạn.',
        });
      }

      for (const f of myFishRecords) {
        if (f.lockState !== LockState.FREE) {
          throw new BadRequestException({
            code: 'FISH_LOCKED',
            message: `${f.nickname} đang bị khóa (${f.lockState}), không thể tham chiến.`,
          });
        }
        if (!f.aquariumPlacement) {
          throw new BadRequestException({
            code: 'FISH_NOT_IN_AQUARIUM',
            message: `${f.nickname} đang nằm trong Kho cá. Chỉ cá đang nuôi trong Hồ mới được xuất trận!`,
          });
        }
      }

      // Load player's Relic Enhancement levels (+0..+10) for authentic combat scaling
      const relicLvRows = await this.prisma.inventory.findMany({
        where: { userId, itemType: 'RELIC_LEVEL' },
      });
      const myRelicLevels = Object.fromEntries(
        relicLvRows.map((r) => [r.itemCode, Math.min(MAX_RELIC_LEVEL, r.quantity)]),
      );

      // Preserve player's chosen slot ordering
      const orderedMyFish = uniqueIds.map((id) => myFishRecords.find((f) => f.fishId === id)!);
      const teamA = orderedMyFish.map((f, idx) => this.buildCombatantFromRecord(f, 'A', idx, myRelicLevels));

      // Build Team B depending on mode
      let teamB: BattleCombatantSnapshot[] = [];
      let opponentName = '';
      let opponentUserId: string | null = null;
      let opponentIsBot = true;
      let opponentElo = 1000;
      let baseRewardGold = 180;
      let baseRewardJade = 25;
      let baseRewardPrestige = 20;
      let baseRewardTickets = 0;

      if (dto.mode === 'PVE' || dto.mode === 'BOSS' || dto.mode === 'TOURNAMENT') {
        const defaultCode =
          dto.mode === 'BOSS'
            ? 'BOSS_THUY_QUAI'
            : dto.mode === 'TOURNAMENT'
              ? 'TOURNAMENT_CUP_VN'
              : 'PVE_AO_LANG';
        const stage = PVE_STAGE_MAP[dto.stageCode || defaultCode];
        if (!stage) {
          throw new NotFoundException({ code: 'STAGE_NOT_FOUND', message: 'Không tìm thấy ải đấu.' });
        }
        teamB = buildEnemySnapshotsFromStage(stage);
        opponentName = stage.vnTitle;
        opponentIsBot = true;
        baseRewardGold = stage.rewardGold;
        baseRewardJade = stage.rewardJade;
        baseRewardPrestige = stage.rewardPrestige;
        baseRewardTickets = stage.rewardTickets;
      } else {
        // PVP / RANKED: Look up specified real opponent or matchmake a real player in PostgreSQL
        const candidate = dto.opponentUserId
          ? await this.prisma.user.findUnique({
              where: { id: dto.opponentUserId },
              include: {
                profile: true,
                ownedFish: {
                  where: { deletedAt: null },
                  include: { species: true, stats: true, genetics: true, personality: true },
                  take: 3,
                  orderBy: { createdAt: 'asc' },
                },
              },
            })
          : await this.prisma.user.findFirst({
              where: {
                id: { not: userId },
                deletedAt: null,
                ownedFish: { some: { deletedAt: null } },
              },
              include: {
                profile: true,
                ownedFish: {
                  where: { deletedAt: null },
                  include: { species: true, stats: true, genetics: true, personality: true },
                  take: 3,
                  orderBy: { createdAt: 'asc' },
                },
              },
              orderBy: { updatedAt: 'desc' },
            });

        if (candidate && candidate.id !== userId && candidate.ownedFish.length > 0) {
          opponentUserId = candidate.id;
          opponentName = candidate.profile?.displayName ?? candidate.username;
          opponentIsBot = false;
          opponentElo = candidate.profile?.pvpElo ?? 1000;

          // Use opponent's saved defense squad if available
          const savedIds = (candidate.profile?.defenseSquadJson as string[]) || [];
          let oppFish = candidate.ownedFish;
          if (savedIds.length > 0) {
            const defFish = await this.prisma.fishInstance.findMany({
              where: { fishId: { in: savedIds }, ownerId: candidate.id, deletedAt: null },
              include: { species: true, stats: true, genetics: true, personality: true },
            });
            if (defFish.length > 0) oppFish = defFish.slice(0, 3);
          }

          teamB = oppFish.map((f, idx) => this.buildCombatantFromRecord(f, 'B', idx));
        } else {
          // Transparently labeled Arena Warden fallback if only 1 account exists
          const fallbackStage = PVE_STAGE_MAP['PVE_DAM_SEN'];
          teamB = buildEnemySnapshotsFromStage(fallbackStage);
          opponentName = '[Hộ Vệ Đấu Trường] Đầm Sen';
          opponentIsBot = true;
          opponentElo = 1000;
        }
        baseRewardGold = dto.mode === 'RANKED' ? 320 : 220;
        baseRewardJade = dto.mode === 'RANKED' ? 40 : 20;
        baseRewardPrestige = dto.mode === 'RANKED' ? 45 : 25;
      }

      const battleSeed = crypto.randomInt(100_000, 2_000_000_000);
      const sim = simulateAutoBattle({ teamA, teamB, seed: battleSeed });
      const playerWon = sim.winnerSide === 'A';

      // Non-lethal outcome rewards (fish NEVER die permanently!)
      const myProfile = await this.prisma.playerProfile.findUniqueOrThrow({ where: { userId } });
      const eloDelta =
        dto.mode === 'RANKED'
          ? computeEloDelta(myProfile.pvpElo, opponentElo, playerWon)
          : 0;

      const rewards: BattleRewardDto = playerWon
        ? {
            gold: baseRewardGold,
            jade: baseRewardJade,
            prestigePoints: baseRewardPrestige,
            ecologyPoints: 8,
            gachaTickets: baseRewardTickets,
            eloDelta,
          }
        : {
            gold: Math.round(baseRewardGold * 0.28),
            jade: 0,
            prestigePoints: 6,
            ecologyPoints: 2,
            gachaTickets: 0,
            eloDelta,
          };

      const persisted = await this.prisma.$transaction(async (tx) => {
        // Acquire row lock on player wallet so concurrent battle calls CANNOT race past daily reward caps!
        await tx.$queryRaw`SELECT user_id FROM player_wallets WHERE user_id = ${userId}::uuid FOR UPDATE`;

        const dayKey = getVietnamDateKey();
        const limitsBefore = await this.loadDailyLimits(tx, userId, dayKey);
        const modeKey = dto.mode as BattleMode;
        const modeQuota = limitsBefore.modes[modeKey];
        const oppDailyKey = opponentUserId ?? 'WARDEN_BOT';

        let isPracticeMatch = false;
        let rewardLimitNote: string | null = null;
        let shouldConsumeModeQuota = false;
        let shouldConsumeLossQuota = false;
        let shouldMarkPvpOpp = false;

        const bumpCounter = async (code: string, delta: number) => {
          if (delta <= 0) return;
          await tx.inventory.upsert({
            where: { userId_itemType_itemCode: { userId, itemType: 'BATTLE_DAY', itemCode: code } },
            update: { quantity: { increment: delta } },
            create: { userId, itemType: 'BATTLE_DAY', itemCode: code, quantity: delta },
          });
        };

        // 1. Evaluate per-mode quota, PvP 1-reward/opponent/day rule & anti-loss-farm limit
        if (!playerWon) {
          if (limitsBefore.lossRewards.remaining <= 0) {
            isPracticeMatch = true;
            rewards.gold = 0;
            rewards.jade = 0;
            rewards.prestigePoints = 0;
            rewards.ecologyPoints = 0;
            rewards.gachaTickets = 0;
            rewardLimitNote = `Đã hết ${BATTLE_DAILY_LOSS_REWARD_LIMIT}/${BATTLE_DAILY_LOSS_REWARD_LIMIT} lượt thưởng an ủi khi thua hôm nay — hãy nâng cấp cá rồi tái đấu!`;
          } else {
            shouldConsumeLossQuota = true;
          }
        } else if (
          dto.mode === 'PVP' &&
          limitsBefore.pvpRewardedOpponentIds.includes(oppDailyKey)
        ) {
          isPracticeMatch = true;
          rewards.gold = 0;
          rewards.jade = 0;
          rewards.prestigePoints = 0;
          rewards.ecologyPoints = 0;
          rewards.gachaTickets = 0;
          rewardLimitNote =
            'Đã nhận thưởng PvP với đối thủ này hôm nay (mỗi người tối đa 1 lần thưởng/ngày — chế độ Giao hữu Tập Luyện).';
        } else if (modeQuota.remaining <= 0) {
          isPracticeMatch = true;
          rewards.gold = 0;
          rewards.jade = 0;
          rewards.prestigePoints = 0;
          rewards.ecologyPoints = 0;
          rewards.gachaTickets = 0;
          rewardLimitNote =
            dto.mode === 'RANKED'
              ? `Đã hết ${modeQuota.limit}/${modeQuota.limit} lượt thưởng tài nguyên Xếp Hạng hôm nay — vẫn cộng/trừ điểm ELO leo hạng bình thường!`
              : dto.mode === 'PVE'
                ? `Đã hết ${modeQuota.limit}/${modeQuota.limit} lượt cày thưởng PvE hôm nay (Chế độ Tập Luyện — vượt ải mới lần đầu vẫn nhận đủ Thưởng Lần Đầu!).`
                : `Đã hết ${modeQuota.limit}/${modeQuota.limit} lượt nhận thưởng chế độ ${dto.mode} hôm nay (Chế độ Tập Luyện: 0 tài nguyên). Reset 00:00 giờ VN.`;
        } else {
          shouldConsumeModeQuota = true;
          if (dto.mode === 'PVP') shouldMarkPvpOpp = true;
        }

        // 2. Apply Global Daily Repeat-Battle Resource Ceiling (Gold / Jade / Tickets / Ecology)
        if (!isPracticeMatch) {
          const remGold = Math.max(0, limitsBefore.resourceCaps.gold.cap - limitsBefore.resourceCaps.gold.earned);
          const remJade = Math.max(0, limitsBefore.resourceCaps.jade.cap - limitsBefore.resourceCaps.jade.earned);
          const remTickets = Math.max(
            0,
            limitsBefore.resourceCaps.gachaTickets.cap - limitsBefore.resourceCaps.gachaTickets.earned,
          );
          const remEco = Math.max(
            0,
            limitsBefore.resourceCaps.ecologyPoints.cap - limitsBefore.resourceCaps.ecologyPoints.earned,
          );

          const clampedGold = Math.min(rewards.gold, remGold);
          const clampedJade = Math.min(rewards.jade, remJade);
          const clampedTickets = Math.min(rewards.gachaTickets, remTickets);
          const clampedEco = Math.min(rewards.ecologyPoints, remEco);

          const wasClamped =
            clampedGold < rewards.gold ||
            clampedJade < rewards.jade ||
            clampedTickets < rewards.gachaTickets ||
            clampedEco < rewards.ecologyPoints;

          rewards.gold = clampedGold;
          rewards.jade = clampedJade;
          rewards.gachaTickets = clampedTickets;
          rewards.ecologyPoints = clampedEco;

          if (wasClamped) {
            rewardLimitNote = `Một phần thưởng đã chạm trần chiến đấu ngày (${BATTLE_DAILY_RESOURCE_CAPS.gold.toLocaleString('vi-VN')} Vàng · ${BATTLE_DAILY_RESOURCE_CAPS.jade} Ngọc · ${BATTLE_DAILY_RESOURCE_CAPS.gachaTickets} Vé · ${BATTLE_DAILY_RESOURCE_CAPS.ecologyPoints} Sinh thái). Reset 00:00 giờ VN.`;
          }

          if (shouldConsumeModeQuota) await bumpCounter(`${dayKey}:MODE:${dto.mode}`, 1);
          if (shouldConsumeLossQuota) await bumpCounter(`${dayKey}:LOSS`, 1);
          if (shouldMarkPvpOpp) await bumpCounter(`${dayKey}:PVP_OPP:${oppDailyKey}`, 1);
          await bumpCounter(`${dayKey}:CAP:GOLD`, rewards.gold);
          await bumpCounter(`${dayKey}:CAP:JADE`, rewards.jade);
          await bumpCounter(`${dayKey}:CAP:TICKETS`, rewards.gachaTickets);
          await bumpCounter(`${dayKey}:CAP:ECO`, rewards.ecologyPoints);
        }

        // 3. Check & award Campaign 50-Stage 1-time First-Clear Bonus atomically (EXEMPT from repeat daily caps!)
        let firstClearBonus: { gold: number; jade: number; gachaTickets: number } | null = null;
        const campaignStage = dto.stageCode ? CAMPAIGN_STAGE_MAP[dto.stageCode] : undefined;
        if (playerWon && campaignStage) {
          const alreadyCleared = await tx.inventory.findUnique({
            where: {
              userId_itemType_itemCode: {
                userId,
                itemType: 'CAMPAIGN_CLEAR',
                itemCode: campaignStage.code,
              },
            },
          });
          if (!alreadyCleared) {
            await tx.inventory.create({
              data: {
                userId,
                itemType: 'CAMPAIGN_CLEAR',
                itemCode: campaignStage.code,
                quantity: 1,
              },
            });
            firstClearBonus = { ...campaignStage.firstClearBonus };
            rewards.gold += firstClearBonus.gold;
            rewards.jade += firstClearBonus.jade;
            rewards.gachaTickets += firstClearBonus.gachaTickets;
          }
        }

        const grantProgressXp = !isPracticeMatch || firstClearBonus !== null;

        const match = await tx.battleMatch.create({
          data: {
            mode: dto.mode,
            status: 'COMPLETED',
            winnerUserId: playerWon ? userId : opponentUserId,
            battleSeed: BigInt(battleSeed),
            durationTicks: sim.durationTicks,
            initialSnapshotJson: {
              stageCode: dto.stageCode ?? null,
              opponentName,
              opponentIsBot,
              winnerSide: sim.winnerSide,
              durationSec: sim.durationSec,
              teamA: sim.teamA,
              teamB: sim.teamB,
              activeSynergiesA: sim.activeSynergiesA,
            } as object,
            rewardsJson: rewards as object,
            eloDeltaJson: { playerEloDelta: eloDelta } as object,
          },
        });

        await tx.battleParticipant.createMany({
          data: [
            {
              matchId: match.id,
              side: 'A',
              userId,
              squadFishIds: uniqueIds,
              speciesIds: sim.teamA.map((u) => u.speciesId),
              personalityIds: sim.teamA.map((u) => u.primaryPersonalityId),
            },
            {
              matchId: match.id,
              side: 'B',
              userId: opponentUserId,
              squadFishIds: sim.teamB.map((u) => u.fishId).filter(Boolean) as string[],
              speciesIds: sim.teamB.map((u) => u.speciesId),
              personalityIds: sim.teamB.map((u) => u.primaryPersonalityId),
            },
          ],
        });

        await tx.battleLog.create({
          data: {
            matchId: match.id,
            chunkIndex: 0,
            eventsJson: sim.events as object,
          },
        });

        // Update player wallet atomically
        const wallet = await tx.playerWallet.update({
          where: { userId },
          data: {
            gold: { increment: BigInt(rewards.gold) },
            jade: { increment: BigInt(rewards.jade) },
            prestigePoints: { increment: rewards.prestigePoints },
            ecologyPoints: { increment: rewards.ecologyPoints },
            gachaTickets: { increment: rewards.gachaTickets },
            version: { increment: 1 },
          },
        });

        if (rewards.gold > 0) {
          await tx.currencyTransaction.create({
            data: {
              userId,
              currencyType: 'GOLD',
              amountDelta: BigInt(rewards.gold),
              balanceAfter: wallet.gold,
              reasonCode: `BATTLE_${dto.mode}`,
              refId: match.id,
              idempotencyKey: `${idemKey}:gold`,
            },
          });
        }
        if (rewards.jade > 0) {
          await tx.currencyTransaction.create({
            data: {
              userId,
              currencyType: 'JADE',
              amountDelta: BigInt(rewards.jade),
              balanceAfter: wallet.jade,
              reasonCode: `BATTLE_${dto.mode}`,
              refId: match.id,
              idempotencyKey: `${idemKey}:jade`,
            },
          });
        }

        // Update ELO, Prestige, XP, and remember latest squad as defense squad
        const newElo = Math.max(400, myProfile.pvpElo + eloDelta);
        await tx.playerProfile.update({
          where: { userId },
          data: {
            pvpElo: newElo,
            prestigeScore: { increment: rewards.prestigePoints },
            ...(grantProgressXp ? { xp: { increment: playerWon ? 45 : 15 } } : {}),
            defenseSquadJson: uniqueIds,
          },
        });

        // Non-lethal post-battle bond/XP growth + real Level-Up scaling (gated when practice mode!)
        if (grantProgressXp) {
          for (const f of orderedMyFish) {
            const xpGain = playerWon ? 45 : 20;
            let nextLevel = f.level;
            let nextXp = f.xp + xpGain;
            let leveledUp = false;
            let hp = f.stats?.hp ?? 350;
            let atk = f.stats?.atk ?? 70;
            let def = f.stats?.def ?? 55;
            let spd = f.stats?.spd ?? 95;

            while (nextLevel < 50 && nextXp >= xpRequiredForNextLevel(nextLevel)) {
              nextXp -= xpRequiredForNextLevel(nextLevel);
              nextLevel += 1;
              leveledUp = true;
              hp = Math.round(hp * 1.045);
              atk = Math.round(atk * 1.035);
              def = Math.round(def * 1.035);
              spd = Math.min(180, spd + 1);
            }

            await tx.fishInstance.update({
              where: { fishId: f.fishId },
              data: {
                level: nextLevel,
                xp: nextXp,
                bond: Math.min(1000, f.bond + (playerWon ? 12 : 4)),
                mood: Math.max(40, Math.min(100, f.mood + (playerWon ? 5 : -4))),
              },
            });

            if (leveledUp && f.stats) {
              await tx.fishStats.update({
                where: { fishId: f.fishId },
                data: { hp, atk, def, spd },
              });
              await tx.fishGrowthLog.create({
                data: {
                  fishId: f.fishId,
                  eventType: 'LEVEL_UP',
                  message: `⚔ ${f.nickname} tăng lên Cấp ${nextLevel} sau trận Auto Battle!`,
                },
              });
            }
          }
        }

        const dailyLimitsAfter = await this.loadDailyLimits(tx, userId, dayKey);
        return {
          match,
          wallet,
          newElo,
          firstClearBonus,
          isPracticeMatch,
          rewardLimitNote,
          dailyLimits: dailyLimitsAfter,
        };
      });

      const result: BattleMatchResultDto = {
        matchId: persisted.match.id,
        mode: dto.mode,
        stageCode: dto.stageCode,
        opponentName,
        opponentIsBot,
        winnerSide: sim.winnerSide,
        playerWon,
        durationSec: sim.durationSec,
        battleSeed: String(battleSeed),
        teamA: sim.teamA,
        teamB: sim.teamB,
        activeSynergiesA: sim.activeSynergiesA,
        firstClearBonus: persisted.firstClearBonus,
        isPracticeMatch: persisted.isPracticeMatch,
        rewardLimitNote: persisted.rewardLimitNote,
        dailyLimits: persisted.dailyLimits,
        events: sim.events,
        rewards,
        wallet: {
          gold: Number(persisted.wallet.gold),
          jade: Number(persisted.wallet.jade),
          gachaTickets: persisted.wallet.gachaTickets,
          prestigePoints: persisted.wallet.prestigePoints,
          ecologyPoints: persisted.wallet.ecologyPoints,
        },
        newElo: persisted.newElo,
        createdAt: persisted.match.createdAt.toISOString(),
      };

      await this.lockService.setIdempotent(idemKey, result);
      return result;
    });
  }

  async listHistory(userId: string): Promise<BattleHistorySummaryDto[]> {
    const parts = await this.prisma.battleParticipant.findMany({
      where: { userId, side: 'A' },
      include: { match: true },
      orderBy: { createdAt: 'desc' },
      take: 25,
    });

    return parts.map((p) => {
      const snap = (p.match.initialSnapshotJson as {
        opponentName?: string;
        winnerSide?: 'A' | 'B';
        durationSec?: number;
      }) || {};
      const rewards = (p.match.rewardsJson as unknown as BattleRewardDto) || {
        gold: 0,
        jade: 0,
        prestigePoints: 0,
        ecologyPoints: 0,
        gachaTickets: 0,
        eloDelta: 0,
      };
      return {
        matchId: p.match.id,
        mode: p.match.mode,
        opponentName: snap.opponentName ?? 'Đối thủ',
        playerWon: snap.winnerSide === 'A',
        durationSec: snap.durationSec ?? p.match.durationTicks * 2,
        rewards,
        createdAt: p.match.createdAt.toISOString(),
      };
    });
  }

  async getReplay(matchId: string): Promise<BattleMatchResultDto> {
    const match = await this.prisma.battleMatch.findUnique({
      where: { id: matchId },
      include: { logs: { orderBy: { chunkIndex: 'asc' } } },
    });
    if (!match) {
      throw new NotFoundException({ code: 'MATCH_NOT_FOUND', message: 'Không tìm thấy trận đấu.' });
    }
    const snap = match.initialSnapshotJson as unknown as {
      stageCode?: string;
      opponentName: string;
      opponentIsBot: boolean;
      winnerSide: 'A' | 'B';
      durationSec: number;
      teamA: BattleCombatantSnapshot[];
      teamB: BattleCombatantSnapshot[];
    };
    const events = match.logs.flatMap((l) => (l.eventsJson as unknown as BattleEventDto[]) || []);
    const rewards = match.rewardsJson as unknown as BattleRewardDto;

    return {
      matchId: match.id,
      mode: match.mode,
      stageCode: snap.stageCode ?? undefined,
      opponentName: snap.opponentName,
      opponentIsBot: snap.opponentIsBot,
      winnerSide: snap.winnerSide,
      playerWon: snap.winnerSide === 'A',
      durationSec: snap.durationSec,
      battleSeed: match.battleSeed.toString(),
      teamA: snap.teamA,
      teamB: snap.teamB,
      events,
      rewards,
      createdAt: match.createdAt.toISOString(),
    };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private buildCombatantFromRecord(
    rec: any,
    side: 'A' | 'B',
    slot: number,
    relicLevelMap?: Record<string, number>,
  ): BattleCombatantSnapshot {
    const sp = getSpeciesById(rec.speciesId);
    const pId = (rec.personality?.primaryPersonalityId ?? PersonalityId.CALM) as PersonalityId;
    const pCfg = PERSONALITY_MAP[pId];
    const condFactor = 0.88 + (Math.min(100, rec.condition) / 100) * 0.16;
    const bondBonus = 1 + Math.min(0.12, (rec.bond / 1000) * 0.12);
    const skillMeta = (rec.genetics?.skillGene as {
      equippedRelicCode?: string | null;
      awakeningStars?: number;
    } | null) ?? null;
    const relicCode = skillMeta?.equippedRelicCode ?? null;
    const relicLv = relicCode ? (relicLevelMap?.[relicCode] ?? 0) : 0;
    const relic = relicCode ? getRelicEffectiveBonuses(relicCode, relicLv) : null;
    const awakeningStars = Number(skillMeta?.awakeningStars ?? 0);
    const awkMult = getAwakeningMultipliers(awakeningStars);

    return {
      unitId: `${side}_${slot}`,
      side,
      slot,
      fishId: rec.fishId,
      speciesId: sp.speciesId,
      speciesVnName: sp.vnName,
      nickname: rec.nickname,
      variantCode: rec.genetics?.variantCode ?? sp.variants[0].code,
      rarity: rec.rarity as Rarity,
      primaryPersonalityId: pId,
      primaryPersonalityVn: pCfg?.vnName ?? pId,
      combatRole: sp.combatRole,
      activeSkillName: sp.activeSkill.vnName,
      maxHp: Math.round((rec.stats?.hp ?? sp.baseStats.hp) * 2.15 * condFactor * bondBonus * (1 + (relic?.hpPct ?? 0) / 100)),
      atk: Math.round((rec.stats?.atk ?? sp.baseStats.atk) * condFactor * bondBonus * (1 + (relic?.atkPct ?? 0) / 100)),
      def: Math.round((rec.stats?.def ?? sp.baseStats.def) * condFactor * (1 + (relic?.defPct ?? 0) / 100)),
      spd: Math.round((rec.stats?.spd ?? sp.baseStats.spd) * (0.95 + (rec.mood / 100) * 0.08) * (1 + (relic?.spdPct ?? 0) / 100)),
      crit: Math.min(72, (rec.stats?.crit ?? sp.baseStats.crit) + (relic?.critAdd ?? 0)),
      res: Math.min(72, (rec.stats?.res ?? sp.baseStats.res) + (relic?.resAdd ?? 0)),
      equippedRelicCode: relicCode,
      relicLevel: relicLv,
      awakeningStars,
      lifestealPct: relic?.lifestealPct ?? 0,
      startShieldPct: relic?.startShieldPct ?? 0,
      skillDmgBonusPct: awkMult.skillDmgBonusPct + (relic?.skillDmgBonusPct ?? 0),
      isHuyenQuang: Boolean(
        (rec.genetics?.patternGene as { isHuyenQuang?: boolean; mutation?: string | null } | null)?.isHuyenQuang ||
          String((rec.genetics?.patternGene as { mutation?: string | null } | null)?.mutation ?? '').includes(
            'Huyền Quang',
          ),
      ),
    };
  }
}
