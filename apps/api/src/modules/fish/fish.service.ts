import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  FishCodexResponseDto,
  LockState,
  PedigreeNodeDto,
  PersonalityId,
  Rarity,
  ReleaseFishResponseDto,
} from '@thuytoc/shared-types';
import {
  awakeningCost,
  CODEX_MILESTONES,
  getRelicEffectiveBonuses,
  MAX_AWAKENING_STARS,
  MAX_RELIC_LEVEL,
  PERSONALITY_MAP,
  RELIC_MAP,
  RELICS_CATALOG,
  relicUpgradeCost,
  SPECIES_LIST,
  xpRequiredForNextLevel,
} from '@thuytoc/game-data';
import { PrismaService } from '../../common/prisma.service';
import { mapFishToDto } from './fish.mapper';

@Injectable()
export class FishService {
  constructor(private readonly prisma: PrismaService) {}

  async listSpecies() {
    return this.prisma.fishSpecies.findMany({
      orderBy: [{ isActive: 'desc' }, { speciesId: 'asc' }],
    });
  }

  private async getUserRelicLevelMap(userId: string): Promise<Record<string, number>> {
    const rows = await this.prisma.inventory.findMany({
      where: { userId, itemType: 'RELIC_LEVEL' },
    });
    return Object.fromEntries(rows.map((r) => [r.itemCode, Math.min(MAX_RELIC_LEVEL, r.quantity)]));
  }

  async listOwnedFish(ownerId: string) {
    const [records, relicLevels] = await Promise.all([
      this.prisma.fishInstance.findMany({
        where: { ownerId, deletedAt: null },
        include: {
          species: true,
          stats: true,
          genetics: true,
          personality: true,
          aquariumPlacement: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.getUserRelicLevelMap(ownerId),
    ]);
    return records.map((r) => mapFishToDto(r, relicLevels));
  }

  async getFishDetail(ownerId: string, fishId: string) {
    const [record, relicLevels] = await Promise.all([
      this.prisma.fishInstance.findUnique({
        where: { fishId },
        include: {
          species: true,
          stats: true,
          genetics: true,
          personality: true,
          aquariumPlacement: true,
          growthLogs: { orderBy: { occurredAt: 'desc' }, take: 20 },
          personalityHistory: { orderBy: { changedAt: 'desc' }, take: 15 },
        },
      }),
      this.getUserRelicLevelMap(ownerId),
    ]);
    if (!record || record.deletedAt) {
      throw new NotFoundException({ code: 'FISH_NOT_FOUND', message: 'Không tìm thấy cá thể.' });
    }
    if (record.ownerId !== ownerId) {
      throw new ForbiddenException({ code: 'FISH_NOT_OWNED', message: 'Bạn không sở hữu cá thể này.' });
    }
    return {
      ...mapFishToDto(record, relicLevels),
      growthLogs: record.growthLogs.map((l) => ({
        id: l.id,
        eventType: l.eventType,
        message: l.message,
        occurredAt: l.occurredAt.toISOString(),
      })),
      personalityHistory: record.personalityHistory.map((h) => ({
        id: h.id,
        oldLabel: h.oldLabel,
        newLabel: h.newLabel,
        vitalityAxis: h.vitalityAxis,
        socialAxis: h.socialAxis,
        causeCode: h.causeCode,
        changedAt: h.changedAt.toISOString(),
      })),
    };
  }

  async renameFish(ownerId: string, fishId: string, nickname: string) {
    const fish = await this.prisma.fishInstance.findUnique({ where: { fishId } });
    if (!fish || fish.deletedAt) {
      throw new NotFoundException({ code: 'FISH_NOT_FOUND', message: 'Không tìm thấy cá thể.' });
    }
    if (fish.ownerId !== ownerId) {
      throw new ForbiddenException({ code: 'FISH_NOT_OWNED', message: 'Bạn không sở hữu cá thể này.' });
    }
    const clean = nickname.trim();
    const updated = await this.prisma.fishInstance.update({
      where: { fishId },
      data: { nickname: clean, version: { increment: 1 } },
    });
    return { fishId: updated.fishId, nickname: updated.nickname };
  }

  async getPedigree(ownerId: string, fishId: string): Promise<PedigreeNodeDto> {
    const root = await this.prisma.fishInstance.findUnique({ where: { fishId } });
    if (!root || root.deletedAt) {
      throw new NotFoundException({ code: 'FISH_NOT_FOUND', message: 'Không tìm thấy cá thể.' });
    }
    if (root.ownerId !== ownerId) {
      throw new ForbiddenException({ code: 'FISH_NOT_OWNED', message: 'Bạn không sở hữu cá thể này.' });
    }
    const node = await this.buildPedigreeNode(fishId, 0, 3);
    if (!node) {
      throw new NotFoundException({ code: 'FISH_NOT_FOUND', message: 'Không tìm thấy phả hệ.' });
    }
    return node;
  }

  private async buildPedigreeNode(
    fishId: string | null,
    depth: number,
    maxDepth: number,
  ): Promise<PedigreeNodeDto | null> {
    if (!fishId || depth > maxDepth) return null;
    const rec = await this.prisma.fishInstance.findUnique({
      where: { fishId },
      include: { species: true, genetics: true, personality: true },
    });
    if (!rec) return null;

    const pId = (rec.personality?.primaryPersonalityId ?? PersonalityId.CALM) as PersonalityId;
    const [father, mother] =
      depth < maxDepth
        ? await Promise.all([
            this.buildPedigreeNode(rec.fatherId, depth + 1, maxDepth),
            this.buildPedigreeNode(rec.motherId, depth + 1, maxDepth),
          ])
        : [null, null];

    return {
      fishId: rec.fishId,
      nickname: rec.nickname,
      speciesId: rec.speciesId,
      speciesVnName: rec.species.vnName,
      rarity: rec.rarity as Rarity,
      generation: rec.generation,
      variantCode: rec.genetics?.variantCode ?? 'default',
      primaryPersonalityVn: PERSONALITY_MAP[pId]?.vnName ?? pId,
      father,
      mother,
    };
  }

  // ============================================================================
  // PHASE 5: FISH CODEX (15 SPECIES / 45 VARIANTS), RELICS & TRAINING LEVEL-UP
  // ============================================================================

  async getCodex(userId: string): Promise<FishCodexResponseDto> {
    const [ownedFish, claimedTx] = await Promise.all([
      this.prisma.fishInstance.findMany({
        where: { OR: [{ ownerId: userId }, { breederId: userId }] },
        include: { genetics: true },
      }),
      this.prisma.currencyTransaction.findMany({
        where: { userId, reasonCode: 'CODEX_MILESTONE' },
        select: { refId: true },
      }),
    ]);

    const countBySpecies = new Map<string, number>();
    const discoveredVariants = new Set<string>();
    for (const f of ownedFish) {
      countBySpecies.set(f.speciesId, (countBySpecies.get(f.speciesId) ?? 0) + 1);
      if (f.genetics?.variantCode) {
        discoveredVariants.add(`${f.speciesId}:${f.genetics.variantCode}`);
      }
    }
    const claimedSet = new Set(claimedTx.map((t) => t.refId));

    const species = SPECIES_LIST.map((sp) => {
      const ownedCount = countBySpecies.get(sp.speciesId) ?? 0;
      return {
        speciesId: sp.speciesId,
        vnName: sp.vnName,
        scientificName: sp.scientificName,
        bioInspiration: sp.bioInspiration,
        combatRole: sp.combatRole,
        activeSkillName: sp.activeSkill.vnName,
        passiveSkillName: sp.passiveSkill.vnName,
        discovered: ownedCount > 0,
        ownedCount,
        variants: sp.variants.map((v) => ({
          code: v.code,
          vnName: v.vnName,
          primaryHex: v.primaryHex,
          discovered: discoveredVariants.has(`${sp.speciesId}:${v.code}`),
        })),
      };
    });

    const discoveredSpeciesCount = species.filter((s) => s.discovered).length;
    const totalVariantsCount = SPECIES_LIST.reduce((acc, s) => acc + s.variants.length, 0);
    const discoveredVariantsCount = species.reduce(
      (acc, s) => acc + s.variants.filter((v) => v.discovered).length,
      0,
    );

    const milestones = CODEX_MILESTONES.map((m) => ({
      code: m.code,
      title: m.title,
      requiredSpecies: m.requiredSpecies,
      unlocked: discoveredSpeciesCount >= m.requiredSpecies,
      claimed: claimedSet.has(m.code),
      rewards: { ...m.rewards },
    }));

    return {
      discoveredSpeciesCount,
      totalSpeciesCount: SPECIES_LIST.length,
      discoveredVariantsCount,
      totalVariantsCount,
      completionPct: Math.round((discoveredVariantsCount / Math.max(1, totalVariantsCount)) * 100),
      species,
      milestones,
    };
  }

  async claimCodexMilestone(userId: string, milestoneCode: string) {
    const m = CODEX_MILESTONES.find((x) => x.code === milestoneCode);
    if (!m) {
      throw new NotFoundException({ code: 'MILESTONE_NOT_FOUND', message: 'Mốc Bách Khoa không tồn tại.' });
    }
    const codex = await this.getCodex(userId);
    if (codex.discoveredSpeciesCount < m.requiredSpecies) {
      throw new BadRequestException({
        code: 'MILESTONE_LOCKED',
        message: `Cần sưu tầm ít nhất ${m.requiredSpecies} loài cá Việt để nhận mốc này.`,
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const already = await tx.currencyTransaction.findFirst({
        where: { userId, reasonCode: 'CODEX_MILESTONE', refId: milestoneCode },
      });
      if (already) {
        throw new BadRequestException({ code: 'MILESTONE_CLAIMED', message: 'Bạn đã nhận thưởng mốc này rồi.' });
      }

      const wallet = await tx.playerWallet.update({
        where: { userId },
        data: {
          gold: { increment: BigInt(m.rewards.gold) },
          jade: { increment: BigInt(m.rewards.jade) },
          gachaTickets: { increment: m.rewards.gachaTickets },
          version: { increment: 1 },
        },
      });

      await tx.currencyTransaction.create({
        data: {
          userId,
          currencyType: 'GOLD',
          amountDelta: BigInt(m.rewards.gold),
          balanceAfter: wallet.gold,
          reasonCode: 'CODEX_MILESTONE',
          refId: milestoneCode,
          idempotencyKey: `codex:${milestoneCode}:${userId.slice(0, 8)}`,
        },
      });

      return {
        claimed: true,
        milestoneCode,
        rewards: m.rewards,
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

  async listRelics(userId: string) {
    const [owned, levels] = await Promise.all([
      this.prisma.inventory.findMany({
        where: { userId, itemType: 'RELIC' },
      }),
      this.prisma.inventory.findMany({
        where: { userId, itemType: 'RELIC_LEVEL' },
      }),
    ]);
    return {
      catalog: RELICS_CATALOG,
      ownedCounts: Object.fromEntries(owned.map((o) => [o.itemCode, o.quantity])),
      relicLevels: Object.fromEntries(levels.map((l) => [l.itemCode, Math.min(MAX_RELIC_LEVEL, l.quantity)])),
    };
  }

  /**
   * Cường Hóa Thủy Bảo (+0 -> +10): tốn Vàng + Điểm Sinh Thái, mở dòng phụ ở +3 / +6 / +10!
   */
  async upgradeRelic(userId: string, relicCode: string) {
    const cfg = RELIC_MAP[relicCode];
    if (!cfg) {
      throw new BadRequestException({ code: 'INVALID_RELIC', message: 'Thủy Bảo không tồn tại.' });
    }

    return this.prisma.$transaction(async (tx) => {
      const owned = await tx.inventory.findUnique({
        where: { userId_itemType_itemCode: { userId, itemType: 'RELIC', itemCode: relicCode } },
      });
      if (!owned || owned.quantity <= 0) {
        throw new BadRequestException({
          code: 'RELIC_NOT_OWNED',
          message: `Bạn chưa sở hữu ${cfg.vnName}. Hãy rèn Thủy Bảo này trước khi cường hóa.`,
        });
      }

      const lvRow = await tx.inventory.findUnique({
        where: { userId_itemType_itemCode: { userId, itemType: 'RELIC_LEVEL', itemCode: relicCode } },
      });
      const currentLevel = lvRow?.quantity ?? 0;
      if (currentLevel >= MAX_RELIC_LEVEL) {
        throw new BadRequestException({
          code: 'RELIC_MAX_LEVEL',
          message: `${cfg.vnName} đã đạt cấp tối đa (+${MAX_RELIC_LEVEL})!`,
        });
      }

      const cost = relicUpgradeCost(currentLevel);
      const [wRow] = await tx.$queryRaw<
        Array<{ gold: bigint; jade: bigint; gacha_tickets: number; prestige_points: number; ecology_points: number }>
      >`SELECT gold, jade, gacha_tickets, prestige_points, ecology_points FROM player_wallets WHERE user_id = ${userId}::uuid FOR UPDATE`;

      if (!wRow || Number(wRow.gold) < cost.gold) {
        throw new BadRequestException({
          code: 'INSUFFICIENT_GOLD',
          message: `Cần ${cost.gold} Vàng để cường hóa ${cfg.vnName} lên +${currentLevel + 1}.`,
        });
      }
      if (wRow.ecology_points < cost.ecologyPoints) {
        throw new BadRequestException({
          code: 'INSUFFICIENT_ECOLOGY',
          message: `Cần ${cost.ecologyPoints} Điểm Sinh Thái để cường hóa ${cfg.vnName} lên +${currentLevel + 1}.`,
        });
      }

      const nextGold = Number(wRow.gold) - cost.gold;
      const nextEco = wRow.ecology_points - cost.ecologyPoints;
      const newLevel = currentLevel + 1;

      await tx.playerWallet.update({
        where: { userId },
        data: {
          gold: BigInt(nextGold),
          ecologyPoints: nextEco,
          version: { increment: 1 },
        },
      });

      await tx.inventory.upsert({
        where: { userId_itemType_itemCode: { userId, itemType: 'RELIC_LEVEL', itemCode: relicCode } },
        update: { quantity: newLevel },
        create: { userId, itemType: 'RELIC_LEVEL', itemCode: relicCode, quantity: newLevel },
      });

      await tx.currencyTransaction.create({
        data: {
          userId,
          currencyType: 'GOLD',
          amountDelta: BigInt(-cost.gold),
          balanceAfter: BigInt(nextGold),
          reasonCode: 'UPGRADE_RELIC',
          refId: `${relicCode}:+${newLevel}`,
          idempotencyKey: `upgrade_relic:${relicCode}:${newLevel}:${Date.now()}`,
        },
      });

      return {
        relicCode,
        vnName: cfg.vnName,
        newLevel,
        bonuses: getRelicEffectiveBonuses(relicCode, newLevel),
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

  /**
   * Thức Tỉnh Cá (★0 -> ★5): tiêu Vàng + Mảnh cá cùng loài, tăng vĩnh viễn +8% chỉ số & +12% ST kỹ năng mỗi sao!
   */
  async awakenFish(userId: string, fishId: string) {
    const txResult = await this.prisma.$transaction(async (tx) => {
      const fish = await tx.fishInstance.findUnique({
        where: { fishId },
        include: { species: true, stats: true, genetics: true },
      });
      if (!fish || fish.deletedAt || !fish.stats || !fish.genetics) {
        throw new NotFoundException({ code: 'FISH_NOT_FOUND', message: 'Không tìm thấy cá thể.' });
      }
      if (fish.ownerId !== userId) {
        throw new ForbiddenException({ code: 'FISH_NOT_OWNED', message: 'Bạn không sở hữu cá thể này.' });
      }

      const prevSkillGene = (fish.genetics.skillGene as Record<string, unknown>) || {};
      const currentStars = Number(prevSkillGene.awakeningStars ?? 0);
      if (currentStars >= MAX_AWAKENING_STARS) {
        throw new BadRequestException({
          code: 'MAX_AWAKENING',
          message: `${fish.nickname} đã đạt Thức Tỉnh tối đa (★${MAX_AWAKENING_STARS})!`,
        });
      }

      const cost = awakeningCost(currentStars);
      const [wRow] = await tx.$queryRaw<
        Array<{ gold: bigint; jade: bigint; gacha_tickets: number; prestige_points: number; ecology_points: number }>
      >`SELECT gold, jade, gacha_tickets, prestige_points, ecology_points FROM player_wallets WHERE user_id = ${userId}::uuid FOR UPDATE`;

      if (!wRow || Number(wRow.gold) < cost.gold) {
        throw new BadRequestException({
          code: 'INSUFFICIENT_GOLD',
          message: `Cần ${cost.gold} Vàng để Thức Tỉnh lên ★${currentStars + 1}.`,
        });
      }

      // Collect all shard buckets for this species across rarities (consume lowest rarity first)
      const shardRows = await tx.fishShard.findMany({
        where: { userId, speciesId: fish.speciesId, amount: { gt: 0 } },
      });
      const rOrder: Record<string, number> = { N: 1, R: 2, SR: 3, SSR: 4, UR: 5 };
      shardRows.sort((a, b) => (rOrder[a.rarity] ?? 9) - (rOrder[b.rarity] ?? 9));
      const totalShards = shardRows.reduce((s, r) => s + r.amount, 0);
      if (totalShards < cost.shards) {
        throw new BadRequestException({
          code: 'INSUFFICIENT_SHARDS',
          message: `Cần ${cost.shards} Mảnh ${fish.species.vnName} (hiện có ${totalShards}) để Thức Tỉnh ★${currentStars + 1}. Hãy Gacha hoặc Phóng sinh cá cùng loài để tích mảnh!`,
        });
      }

      let toDeduct = cost.shards;
      for (const row of shardRows) {
        if (toDeduct <= 0) break;
        const take = Math.min(row.amount, toDeduct);
        toDeduct -= take;
        await tx.fishShard.update({
          where: { id: row.id },
          data: { amount: { decrement: take } },
        });
      }

      const nextGold = Number(wRow.gold) - cost.gold;
      await tx.playerWallet.update({
        where: { userId },
        data: { gold: BigInt(nextGold), version: { increment: 1 } },
      });

      const newStars = currentStars + 1;
      await tx.fishGenetics.update({
        where: { fishId },
        data: { skillGene: { ...prevSkillGene, awakeningStars: newStars } as object },
      });

      const nextHp = Math.round(fish.stats.hp * 1.08);
      const nextAtk = Math.round(fish.stats.atk * 1.08);
      const nextDef = Math.round(fish.stats.def * 1.08);
      const nextSpd = Math.round(fish.stats.spd * 1.04);
      await tx.fishStats.update({
        where: { fishId },
        data: {
          hp: nextHp,
          atk: nextAtk,
          def: nextDef,
          spd: nextSpd,
          skillLevel: Math.max(fish.stats.skillLevel, newStars + 1),
        },
      });

      await tx.fishGrowthLog.create({
        data: {
          fishId,
          eventType: 'AWAKEN',
          message: `★ ${fish.nickname} Thức Tỉnh lên ★${newStars}! Toàn bộ chỉ số +8% & Sát thương Kỹ năng +12%!`,
        },
      });

      await tx.currencyTransaction.create({
        data: {
          userId,
          currencyType: 'GOLD',
          amountDelta: BigInt(-cost.gold),
          balanceAfter: BigInt(nextGold),
          reasonCode: 'FISH_AWAKEN',
          refId: fishId,
          idempotencyKey: `awaken:${fishId}:${newStars}:${Date.now()}`,
        },
      });

      return {
        newStars,
        shardsRemaining: totalShards - cost.shards,
        wallet: {
          gold: nextGold,
          jade: Number(wRow.jade),
          gachaTickets: wRow.gacha_tickets,
          prestigePoints: wRow.prestige_points,
          ecologyPoints: wRow.ecology_points,
        },
      };
    });

    const fish = await this.getFishDetail(userId, fishId);
    return { fish, ...txResult };
  }

  /**
   * Khóa Sao Yêu Thích (⭐ Favorite): bảo vệ cá khỏi Phóng sinh đơn / hàng loạt & Đăng bán Chợ cá!
   */
  async toggleFavorite(userId: string, fishId: string) {
    const fish = await this.prisma.fishInstance.findUnique({
      where: { fishId },
      include: { genetics: true },
    });
    if (!fish || fish.deletedAt || !fish.genetics) {
      throw new NotFoundException({ code: 'FISH_NOT_FOUND', message: 'Không tìm thấy cá thể.' });
    }
    if (fish.ownerId !== userId) {
      throw new ForbiddenException({ code: 'FISH_NOT_OWNED', message: 'Bạn không sở hữu cá thể này.' });
    }
    const prev = (fish.genetics.skillGene as Record<string, unknown>) || {};
    const nextFav = !Boolean(prev.isFavorite);
    await this.prisma.fishGenetics.update({
      where: { fishId },
      data: { skillGene: { ...prev, isFavorite: nextFav } as object },
    });
    return { fishId, isFavorite: nextFav };
  }

  async buyAndEquipRelic(userId: string, fishId: string, relicCode: string | null) {
    if (relicCode !== null && !RELIC_MAP[relicCode]) {
      throw new BadRequestException({ code: 'INVALID_RELIC', message: 'Thủy Bảo không tồn tại.' });
    }

    const wallet = await this.prisma.$transaction(async (tx) => {
      const fish = await tx.fishInstance.findUnique({
        where: { fishId },
        include: { genetics: true },
      });
      if (!fish || fish.deletedAt || !fish.genetics) {
        throw new NotFoundException({ code: 'FISH_NOT_FOUND', message: 'Không tìm thấy cá thể.' });
      }
      if (fish.ownerId !== userId) {
        throw new ForbiddenException({ code: 'FISH_NOT_OWNED', message: 'Bạn không sở hữu cá thể này.' });
      }

      const [wRow] = await tx.$queryRaw<
        Array<{ gold: bigint; jade: bigint; gacha_tickets: number; prestige_points: number; ecology_points: number }>
      >`SELECT gold, jade, gacha_tickets, prestige_points, ecology_points FROM player_wallets WHERE user_id = ${userId}::uuid FOR UPDATE`;

      let nextGold = Number(wRow.gold);

      if (relicCode) {
        const inv = await tx.inventory.findUnique({
          where: { userId_itemType_itemCode: { userId, itemType: 'RELIC', itemCode: relicCode } },
        });
        if (!inv || inv.quantity <= 0) {
          const cfg = RELIC_MAP[relicCode];
          if (nextGold < cfg.priceGold) {
            throw new BadRequestException({
              code: 'INSUFFICIENT_GOLD',
              message: `Cần ${cfg.priceGold} Vàng để rèn Thủy Bảo ${cfg.vnName}.`,
            });
          }
          nextGold -= cfg.priceGold;
          await tx.playerWallet.update({
            where: { userId },
            data: { gold: BigInt(nextGold), version: { increment: 1 } },
          });
          await tx.inventory.upsert({
            where: { userId_itemType_itemCode: { userId, itemType: 'RELIC', itemCode: relicCode } },
            update: { quantity: { increment: 1 } },
            create: { userId, itemType: 'RELIC', itemCode: relicCode, quantity: 1 },
          });
          await tx.currencyTransaction.create({
            data: {
              userId,
              currencyType: 'GOLD',
              amountDelta: BigInt(-cfg.priceGold),
              balanceAfter: BigInt(nextGold),
              reasonCode: 'BUY_RELIC',
              refId: relicCode,
              idempotencyKey: `relic:${relicCode}:${Date.now()}`,
            },
          });
        }
      }

      const prevSkillGene = (fish.genetics.skillGene as Record<string, unknown>) || {};
      const nextSkillGene = { ...prevSkillGene, equippedRelicCode: relicCode };
      await tx.fishGenetics.update({
        where: { fishId },
        data: { skillGene: nextSkillGene as object },
      });

      if (relicCode) {
        await tx.fishGrowthLog.create({
          data: {
            fishId,
            eventType: 'EQUIP_RELIC',
            message: `Trang bị Thủy Bảo ${RELIC_MAP[relicCode].vnName}!`,
          },
        });
      }

      return {
        gold: nextGold,
        jade: Number(wRow.jade),
        gachaTickets: wRow.gacha_tickets,
        prestigePoints: wRow.prestige_points,
        ecologyPoints: wRow.ecology_points,
      };
    });

    const detail = await this.getFishDetail(userId, fishId);
    return { fish: detail, wallet };
  }

  async trainFish(userId: string, fishId: string) {
    const TRAIN_COST = 80;
    const XP_GAIN = 75;

    const res = await this.prisma.$transaction(async (tx) => {
      const fish = await tx.fishInstance.findUnique({
        where: { fishId },
        include: { stats: true },
      });
      if (!fish || fish.deletedAt || !fish.stats) {
        throw new NotFoundException({ code: 'FISH_NOT_FOUND', message: 'Không tìm thấy cá thể.' });
      }
      if (fish.ownerId !== userId) {
        throw new ForbiddenException({ code: 'FISH_NOT_OWNED', message: 'Bạn không sở hữu cá thể này.' });
      }

      const [wRow] = await tx.$queryRaw<
        Array<{ gold: bigint; jade: bigint; gacha_tickets: number; prestige_points: number; ecology_points: number }>
      >`SELECT gold, jade, gacha_tickets, prestige_points, ecology_points FROM player_wallets WHERE user_id = ${userId}::uuid FOR UPDATE`;

      if (!wRow || Number(wRow.gold) < TRAIN_COST) {
        throw new BadRequestException({ code: 'INSUFFICIENT_GOLD', message: `Cần ${TRAIN_COST} Vàng để huấn luyện cá.` });
      }

      const nextGold = Number(wRow.gold) - TRAIN_COST;
      await tx.playerWallet.update({
        where: { userId },
        data: { gold: BigInt(nextGold), version: { increment: 1 } },
      });

      let level = fish.level;
      let xp = fish.xp + XP_GAIN;
      let leveledUp = false;
      let hp = fish.stats.hp;
      let atk = fish.stats.atk;
      let def = fish.stats.def;
      let spd = fish.stats.spd;

      while (level < 50 && xp >= xpRequiredForNextLevel(level)) {
        xp -= xpRequiredForNextLevel(level);
        level += 1;
        leveledUp = true;
        hp = Math.round(hp * 1.045);
        atk = Math.round(atk * 1.035);
        def = Math.round(def * 1.035);
        spd = Math.min(180, spd + 1);
      }

      await tx.fishInstance.update({
        where: { fishId },
        data: { level, xp, bond: Math.min(1000, fish.bond + 10) },
      });

      if (leveledUp) {
        await tx.fishStats.update({
          where: { fishId },
          data: { hp, atk, def, spd },
        });
        await tx.fishGrowthLog.create({
          data: {
            fishId,
            eventType: 'LEVEL_UP',
            message: `${fish.nickname} đột phá lên Cấp ${level} (+HP/ATK/DEF)!`,
          },
        });
      }

      await tx.currencyTransaction.create({
        data: {
          userId,
          currencyType: 'GOLD',
          amountDelta: BigInt(-TRAIN_COST),
          balanceAfter: BigInt(nextGold),
          reasonCode: 'FISH_TRAIN',
          refId: fishId,
          idempotencyKey: `train:${fishId.slice(0, 8)}:${Date.now()}`,
        },
      });

      return {
        leveledUp,
        newLevel: level,
        xpGained: XP_GAIN,
        wallet: {
          gold: nextGold,
          jade: Number(wRow.jade),
          gachaTickets: wRow.gacha_tickets,
          prestigePoints: wRow.prestige_points,
          ecologyPoints: wRow.ecology_points,
        },
      };
    });

    const fish = await this.getFishDetail(userId, fishId);
    return { ...res, fish };
  }

  /**
   * Phóng sinh / Thả cá thừa về dòng sông Việt (atomic, chặn thả cá đang trong hồ / đang khóa / con cuối cùng).
   * Thưởng Vàng + Điểm Sinh Thái + Mảnh cá; Thủy Bảo đang đeo vẫn nằm an toàn trong kho đồ!
   */
  async releaseFish(userId: string, fishId: string): Promise<ReleaseFishResponseDto> {
    const REWARD_TABLE: Record<Rarity, { gold: number; ecologyPoints: number; shardsAmount: number }> = {
      [Rarity.N]: { gold: 45, ecologyPoints: 15, shardsAmount: 4 },
      [Rarity.R]: { gold: 90, ecologyPoints: 25, shardsAmount: 8 },
      [Rarity.SR]: { gold: 180, ecologyPoints: 40, shardsAmount: 15 },
      [Rarity.SSR]: { gold: 420, ecologyPoints: 70, shardsAmount: 30 },
      [Rarity.UR]: { gold: 950, ecologyPoints: 120, shardsAmount: 55 },
    };

    return this.prisma.$transaction(async (tx) => {
      const fish = await tx.fishInstance.findUnique({
        where: { fishId },
        include: {
          species: true,
          genetics: true,
          aquariumPlacement: true,
        },
      });
      if (!fish || fish.deletedAt) {
        throw new NotFoundException({ code: 'FISH_NOT_FOUND', message: 'Không tìm thấy cá thể cần phóng sinh.' });
      }
      if (fish.ownerId !== userId) {
        throw new ForbiddenException({ code: 'FISH_NOT_OWNED', message: 'Bạn không sở hữu cá thể này.' });
      }
      if (fish.lockState !== LockState.FREE) {
        throw new BadRequestException({
          code: 'FISH_LOCKED',
          message: `Cá đang ở trạng thái khóa (${fish.lockState}), không thể phóng sinh.`,
        });
      }
      if (fish.aquariumPlacement) {
        throw new BadRequestException({
          code: 'FISH_IN_AQUARIUM',
          message: 'Hãy cất cá vào Kho trước khi phóng sinh để tránh thả nhầm cá đang nuôi trong hồ.',
        });
      }
      if (Boolean((fish.genetics?.skillGene as { isFavorite?: boolean } | null)?.isFavorite)) {
        throw new BadRequestException({
          code: 'FISH_FAVORITED',
          message: `${fish.nickname} đang được khóa Sao Yêu thích (⭐). Hãy gỡ sao trước khi phóng sinh!`,
        });
      }

      const remainingCount = await tx.fishInstance.count({
        where: { ownerId: userId, deletedAt: null },
      });
      if (remainingCount <= 1) {
        throw new BadRequestException({
          code: 'LAST_FISH_PROTECTED',
          message: 'Không thể phóng sinh con cá cuối cùng của bạn!',
        });
      }

      const rarity = fish.rarity as Rarity;
      const baseReward = REWARD_TABLE[rarity] ?? REWARD_TABLE[Rarity.N];
      const isHuyenQuang = Boolean(
        (fish.genetics?.patternGene as { isHuyenQuang?: boolean; mutation?: string | null } | null)?.isHuyenQuang ||
          String((fish.genetics?.patternGene as { mutation?: string | null } | null)?.mutation ?? '').includes(
            'Huyền Quang',
          ),
      );
      const rewards = {
        gold: baseReward.gold,
        ecologyPoints: baseReward.ecologyPoints + (isHuyenQuang ? 15 : 0),
        shardsAmount: baseReward.shardsAmount,
      };

      // Soft-delete fish atomically (only if still alive & FREE — guards against concurrent double-release!)
      const updated = await tx.fishInstance.updateMany({
        where: { fishId, ownerId: userId, deletedAt: null, lockState: LockState.FREE },
        data: { deletedAt: new Date(), lockState: LockState.RELEASED },
      });
      if (updated.count === 0) {
        throw new BadRequestException({
          code: 'FISH_ALREADY_RELEASED',
          message: 'Cá thể này đã được phóng sinh trước đó.',
        });
      }

      await tx.fishAuditLog.create({
        data: {
          fishId,
          action: 'FISH_RELEASED',
          fromOwnerId: userId,
          toOwnerId: null,
          metaJson: {
            speciesId: fish.speciesId,
            rarity,
            rewards,
          },
        },
      });

      await tx.fishShard.upsert({
        where: {
          userId_speciesId_rarity: {
            userId,
            speciesId: fish.speciesId,
            rarity,
          },
        },
        update: { amount: { increment: rewards.shardsAmount } },
        create: {
          userId,
          speciesId: fish.speciesId,
          rarity,
          amount: rewards.shardsAmount,
        },
      });

      const wallet = await tx.playerWallet.update({
        where: { userId },
        data: {
          gold: { increment: BigInt(rewards.gold) },
          ecologyPoints: { increment: rewards.ecologyPoints },
          version: { increment: 1 },
        },
      });

      await tx.currencyTransaction.create({
        data: {
          userId,
          currencyType: 'GOLD',
          amountDelta: BigInt(rewards.gold),
          balanceAfter: wallet.gold,
          reasonCode: 'FISH_RELEASE',
          refId: fishId,
          idempotencyKey: `release:${fishId}`,
        },
      });

      return {
        releasedFishId: fishId,
        nickname: fish.nickname,
        speciesId: fish.speciesId,
        speciesVnName: fish.species.vnName,
        rarity,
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
  }

  /**
   * Phóng sinh hàng loạt (Bulk Release Fish — Atomic Server Transaction).
   * Validates ownership, FREE lock state, storage-only (not in aquarium), and preserves >= 1 living fish.
   */
  async releaseFishBulk(userId: string, rawFishIds: string[]) {
    const fishIds = Array.from(new Set(rawFishIds.map((id) => id.trim()).filter(Boolean)));
    if (fishIds.length === 0) {
      throw new BadRequestException({
        code: 'EMPTY_SELECTION',
        message: 'Vui lòng chọn ít nhất 1 cá thể để phóng sinh.',
      });
    }

    const REWARD_TABLE: Record<Rarity, { gold: number; ecologyPoints: number; shardsAmount: number }> = {
      [Rarity.N]: { gold: 45, ecologyPoints: 15, shardsAmount: 4 },
      [Rarity.R]: { gold: 90, ecologyPoints: 25, shardsAmount: 8 },
      [Rarity.SR]: { gold: 180, ecologyPoints: 40, shardsAmount: 15 },
      [Rarity.SSR]: { gold: 420, ecologyPoints: 70, shardsAmount: 30 },
      [Rarity.UR]: { gold: 950, ecologyPoints: 120, shardsAmount: 55 },
    };

    return this.prisma.$transaction(async (tx) => {
      const fishes = await tx.fishInstance.findMany({
        where: {
          fishId: { in: fishIds },
          ownerId: userId,
          deletedAt: null,
        },
        include: {
          species: true,
          genetics: true,
          aquariumPlacement: true,
        },
      });

      if (fishes.length !== fishIds.length) {
        throw new NotFoundException({
          code: 'FISH_NOT_FOUND',
          message: 'Một số cá thể đã chọn không tồn tại hoặc không thuộc quyền sở hữu của bạn.',
        });
      }

      const inTankFish = fishes.find((f) => Boolean(f.aquariumPlacement));
      if (inTankFish) {
        throw new BadRequestException({
          code: 'FISH_IN_AQUARIUM',
          message: `Cá ${inTankFish.nickname} đang bơi trong hồ. Hãy cất vào Kho trước khi phóng sinh hàng loạt.`,
        });
      }

      const lockedFish = fishes.find((f) => f.lockState !== LockState.FREE);
      if (lockedFish) {
        throw new BadRequestException({
          code: 'FISH_LOCKED',
          message: `Cá ${lockedFish.nickname} đang ở trạng thái khóa (${lockedFish.lockState}), không thể phóng sinh.`,
        });
      }

      const favFish = fishes.find((f) =>
        Boolean((f.genetics?.skillGene as { isFavorite?: boolean } | null)?.isFavorite),
      );
      if (favFish) {
        throw new BadRequestException({
          code: 'FISH_FAVORITED',
          message: `Cá ${favFish.nickname} đang được khóa Sao Yêu thích (⭐). Hãy gỡ sao trước khi phóng sinh hàng loạt!`,
        });
      }

      const totalLiving = await tx.fishInstance.count({
        where: { ownerId: userId, deletedAt: null },
      });
      if (totalLiving - fishes.length < 1) {
        throw new BadRequestException({
          code: 'LAST_FISH_PROTECTED',
          message: 'Không thể phóng sinh hết toàn bộ đàn cá! Phải giữ lại ít nhất 1 con cá.',
        });
      }

      // Atomic batch soft-delete (prevents concurrent double-release)
      const updated = await tx.fishInstance.updateMany({
        where: {
          fishId: { in: fishIds },
          ownerId: userId,
          deletedAt: null,
          lockState: LockState.FREE,
        },
        data: { deletedAt: new Date(), lockState: LockState.RELEASED },
      });
      if (updated.count !== fishIds.length) {
        throw new BadRequestException({
          code: 'FISH_ALREADY_RELEASED',
          message: 'Một số cá thể đã được phóng sinh hoặc thay đổi trạng thái. Vui lòng tải lại Kho cá.',
        });
      }

      let totalGold = 0;
      let totalEcology = 0;
      let totalShards = 0;
      let huyenQuangCount = 0;
      const shardGroups = new Map<
        string,
        { speciesId: string; speciesVnName: string; rarity: Rarity; amount: number }
      >();

      const auditRows = fishes.map((fish) => {
        const rarity = fish.rarity as Rarity;
        const base = REWARD_TABLE[rarity] ?? REWARD_TABLE[Rarity.N];
        const isHuyenQuang = Boolean(
          (fish.genetics?.patternGene as { isHuyenQuang?: boolean; mutation?: string | null } | null)?.isHuyenQuang ||
            String((fish.genetics?.patternGene as { mutation?: string | null } | null)?.mutation ?? '').includes(
              'Huyền Quang',
            ),
        );
        const eco = base.ecologyPoints + (isHuyenQuang ? 15 : 0);
        if (isHuyenQuang) huyenQuangCount += 1;
        totalGold += base.gold;
        totalEcology += eco;
        totalShards += base.shardsAmount;

        const key = `${fish.speciesId}:${rarity}`;
        const existing = shardGroups.get(key);
        if (existing) {
          existing.amount += base.shardsAmount;
        } else {
          shardGroups.set(key, {
            speciesId: fish.speciesId,
            speciesVnName: fish.species.vnName,
            rarity,
            amount: base.shardsAmount,
          });
        }

        return {
          fishId: fish.fishId,
          action: 'FISH_RELEASED',
          fromOwnerId: userId,
          toOwnerId: null,
          metaJson: {
            bulk: true,
            speciesId: fish.speciesId,
            rarity,
            isHuyenQuang,
            rewards: { gold: base.gold, ecologyPoints: eco, shardsAmount: base.shardsAmount },
          },
        };
      });

      await tx.fishAuditLog.createMany({ data: auditRows });

      const shardsGained = Array.from(shardGroups.values());
      for (const grp of shardsGained) {
        await tx.fishShard.upsert({
          where: {
            userId_speciesId_rarity: {
              userId,
              speciesId: grp.speciesId,
              rarity: grp.rarity,
            },
          },
          update: { amount: { increment: grp.amount } },
          create: {
            userId,
            speciesId: grp.speciesId,
            rarity: grp.rarity,
            amount: grp.amount,
          },
        });
      }

      const wallet = await tx.playerWallet.update({
        where: { userId },
        data: {
          gold: { increment: BigInt(totalGold) },
          ecologyPoints: { increment: totalEcology },
          version: { increment: 1 },
        },
      });

      await tx.currencyTransaction.create({
        data: {
          userId,
          currencyType: 'GOLD',
          amountDelta: BigInt(totalGold),
          balanceAfter: wallet.gold,
          reasonCode: 'FISH_RELEASE_BULK',
          refId: `${fishes.length}_fish`,
          idempotencyKey: `release_bulk:${userId.slice(0, 8)}:${Date.now()}:${fishes.length}`,
        },
      });

      return {
        releasedCount: fishes.length,
        releasedFishIds: fishes.map((f) => f.fishId),
        rewards: {
          gold: totalGold,
          ecologyPoints: totalEcology,
          totalShards,
          huyenQuangCount,
        },
        shardsGained,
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
