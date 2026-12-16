import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import crypto from 'node:crypto';
import {
  DirectTradeOfferPayload,
  DirectTradeSessionDto,
  LockState,
  MarketplaceBuyOrderDto,
  MarketplaceListingDto,
  Rarity,
  TradeTransactionDto,
} from '@thuytoc/shared-types';
import { PrismaService } from '../../common/prisma.service';
import { RedisLockService } from '../../common/redis-lock.service';
import { mapFishToDto } from '../fish/fish.mapper';
import { RealtimeService } from '../realtime/realtime.service';
import {
  CreateBuyOrderDto,
  CreateDirectTradeDto,
  CreateListingDto,
  PlaceBidDto,
  UpdateDirectTradeOfferDto,
} from './marketplace.dto';

const MARKET_TAX_RATE = 0.05; // 5% Gold sink để kiểm soát lạm phát (PHẦN 10)
const RARITY_ORDER: Record<string, number> = { N: 1, R: 2, SR: 3, SSR: 4, UR: 5 };

@Injectable()
export class MarketplaceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lockService: RedisLockService,
    private readonly realtime: RealtimeService,
  ) {}

  async listActive(filters: {
    speciesId?: string;
    rarity?: string;
    listingType?: string;
    sort?: string;
  }): Promise<MarketplaceListingDto[]> {
    const orderBy =
      filters.sort === 'price_asc'
        ? ({ priceGold: 'asc' } as const)
        : filters.sort === 'price_desc'
          ? ({ priceGold: 'desc' } as const)
          : ({ createdAt: 'desc' } as const);

    const rows = await this.prisma.marketplaceListing.findMany({
      where: {
        status: 'ACTIVE',
        ...(filters.speciesId && filters.speciesId !== 'ALL' ? { speciesId: filters.speciesId } : {}),
        ...(filters.rarity && filters.rarity !== 'ALL' ? { rarity: filters.rarity } : {}),
        ...(filters.listingType && filters.listingType !== 'ALL'
          ? { listingType: filters.listingType }
          : {}),
      },
      include: {
        seller: { include: { profile: true } },
        highestBidder: { include: { profile: true } },
        fish: {
          include: {
            species: true,
            stats: true,
            genetics: true,
            personality: true,
            aquariumPlacement: true,
          },
        },
      },
      orderBy,
      take: 60,
    });

    return rows.map((r) => ({
      id: r.id,
      sellerId: r.sellerId,
      sellerName: r.seller.profile?.displayName ?? r.seller.username,
      assetType: r.assetType as 'FISH' | 'FOOD',
      listingType: r.listingType as 'FIXED' | 'AUCTION',
      priceGold: Number(r.priceGold),
      highestBidGold: r.highestBidGold !== null ? Number(r.highestBidGold) : null,
      highestBidderId: r.highestBidderId,
      highestBidderName: r.highestBidder
        ? (r.highestBidder.profile?.displayName ?? r.highestBidder.username)
        : null,
      status: r.status,
      expiresAt: r.expiresAt.toISOString(),
      createdAt: r.createdAt.toISOString(),
      fish: r.fish ? mapFishToDto(r.fish) : null,
      itemCode: r.itemCode,
      itemName: null,
    }));
  }

  async createFishListing(sellerId: string, dto: CreateListingDto) {
    return this.lockService.withLock(`lock:fish:${dto.fishId}`, 6000, async () => {
      const created = await this.prisma.$transaction(async (tx) => {
        // Lock fish row exclusively to prevent concurrent double-listing or trading
        const lockedRows = await tx.$queryRaw<
          Array<{ fish_id: string; owner_id: string; lock_state: string; species_id: string; rarity: string }>
        >`SELECT fish_id, owner_id, lock_state, species_id, rarity FROM fish_instances WHERE fish_id = ${dto.fishId}::uuid AND deleted_at IS NULL FOR UPDATE`;

        const fish = lockedRows[0];
        if (!fish) {
          throw new NotFoundException({ code: 'FISH_NOT_FOUND', message: 'Không tìm thấy cá thể.' });
        }
        if (fish.owner_id !== sellerId) {
          throw new ForbiddenException({ code: 'FISH_NOT_OWNED', message: 'Bạn không sở hữu cá thể này.' });
        }
        if (fish.lock_state !== LockState.FREE) {
          throw new ConflictException({
            code: 'FISH_ALREADY_LOCKED',
            message: `Cá thể đang ở trạng thái khóa (${fish.lock_state}).`,
          });
        }

        const gen = await tx.fishGenetics.findUnique({ where: { fishId: dto.fishId }, select: { skillGene: true } });
        if (Boolean((gen?.skillGene as { isFavorite?: boolean } | null)?.isFavorite)) {
          throw new BadRequestException({
            code: 'FISH_FAVORITED',
            message: 'Cá đang gắn sao Yêu thích (⭐). Hãy gỡ sao trước khi đăng bán trên Chợ cá!',
          });
        }

        // Keep at least 1 free fish so the player never ends up empty-handed
        const totalOwned = await tx.fishInstance.count({
          where: { ownerId: sellerId, deletedAt: null, lockState: LockState.FREE },
        });
        if (totalOwned <= 1) {
          throw new BadRequestException({
            code: 'KEEP_AT_LEAST_ONE_FISH',
            message: 'Bạn cần giữ lại ít nhất 1 cá thể tự do trong bộ sưu tập trước khi đăng bán.',
          });
        }

        const nextLock =
          dto.listingType === 'AUCTION' ? LockState.IN_AUCTION : LockState.LISTED_MARKET;

        // Remove from live aquarium while listed so state stays clean
        await tx.aquariumFish.deleteMany({ where: { fishId: dto.fishId } });
        await tx.fishRelationship.deleteMany({
          where: { OR: [{ fishAId: dto.fishId }, { fishBId: dto.fishId }] },
        });

        await tx.fishInstance.update({
          where: { fishId: dto.fishId },
          data: { lockState: nextLock, version: { increment: 1 } },
        });

        const hours = dto.durationHours ?? 24;
        const listing = await tx.marketplaceListing.create({
          data: {
            sellerId,
            assetType: 'FISH',
            fishId: dto.fishId,
            speciesId: fish.species_id,
            rarity: fish.rarity,
            listingType: dto.listingType,
            priceGold: BigInt(dto.priceGold),
            status: 'ACTIVE',
            expiresAt: new Date(Date.now() + hours * 3600 * 1000),
          },
          include: {
            seller: { include: { profile: true } },
            fish: { include: { species: true, stats: true, genetics: true, personality: true } },
          },
        });

        await tx.fishAuditLog.create({
          data: {
            fishId: dto.fishId,
            action: dto.listingType === 'AUCTION' ? 'AUCTION_LIST' : 'MARKET_LIST',
            fromOwnerId: sellerId,
            toOwnerId: sellerId,
            metaJson: { listingId: listing.id, priceGold: dto.priceGold },
          },
        });

        return listing;
      });

      return {
        id: created.id,
        sellerId: created.sellerId,
        sellerName: created.seller.profile?.displayName ?? created.seller.username,
        assetType: 'FISH',
        listingType: created.listingType,
        priceGold: Number(created.priceGold),
        highestBidGold: null,
        highestBidderId: null,
        highestBidderName: null,
        status: created.status,
        expiresAt: created.expiresAt.toISOString(),
        createdAt: created.createdAt.toISOString(),
        fish: created.fish ? mapFishToDto(created.fish) : null,
        itemCode: null,
        itemName: null,
      } as MarketplaceListingDto;
    });
  }

  /**
   * Atomic Buy-Now: Locks listing + buyer wallet + fish row in a single PostgreSQL transaction.
   * Zero fish duplication, zero gold duplication, zero double-buy!
   */
  async buyNow(buyerId: string, listingId: string, idemHeader?: string) {
    const idemKey = (idemHeader?.trim() || `buy:${listingId.slice(0, 8)}:${crypto.randomUUID()}`).slice(0, 96);
    const cached = await this.lockService.getIdempotent<unknown>(idemKey);
    if (cached) return cached;

    return this.lockService.withLock(`lock:listing:${listingId}`, 8000, async () => {
      const result = await this.prisma.$transaction(async (tx) => {
        const listings = await tx.$queryRaw<
          Array<{
            id: string;
            seller_id: string;
            fish_id: string | null;
            listing_type: string;
            price_gold: bigint;
            status: string;
          }>
        >`SELECT id, seller_id, fish_id, listing_type, price_gold, status FROM marketplace_listings WHERE id = ${listingId}::uuid FOR UPDATE`;

        const listing = listings[0];
        if (!listing) {
          throw new NotFoundException({ code: 'LISTING_NOT_FOUND', message: 'Không tìm thấy tin đăng bán.' });
        }
        if (listing.status !== 'ACTIVE') {
          throw new ConflictException({
            code: 'LISTING_NOT_ACTIVE',
            message: 'Tin đăng bán này đã được mua hoặc đã bị hủy.',
          });
        }
        if (listing.listing_type !== 'FIXED') {
          throw new BadRequestException({
            code: 'AUCTION_USE_BID',
            message: 'Đây là phiên Đấu giá, hãy đặt giá thay vì mua ngay.',
          });
        }
        if (listing.seller_id === buyerId) {
          throw new BadRequestException({
            code: 'SELF_TRADE_FORBIDDEN',
            message: 'Bạn không thể tự mua cá do chính mình đăng bán.',
          });
        }
        if (!listing.fish_id) {
          throw new BadRequestException({ code: 'INVALID_ASSET', message: 'Tài sản giao dịch không hợp lệ.' });
        }

        // Lock buyer & seller wallets in deterministic UUID order to eliminate deadlocks
        const [firstWalletId, secondWalletId] =
          buyerId < listing.seller_id ? [buyerId, listing.seller_id] : [listing.seller_id, buyerId];
        await tx.$queryRaw`SELECT user_id FROM player_wallets WHERE user_id IN (${firstWalletId}::uuid, ${secondWalletId}::uuid) ORDER BY user_id FOR UPDATE`;

        const buyerWallet = await tx.playerWallet.findUniqueOrThrow({ where: { userId: buyerId } });
        if (buyerWallet.gold < listing.price_gold) {
          throw new BadRequestException({
            code: 'INSUFFICIENT_GOLD',
            message: `Cần ${Number(listing.price_gold).toLocaleString('vi-VN')} Vàng để mua cá này.`,
          });
        }

        const grossGold = listing.price_gold;
        const taxGold = BigInt(Math.floor(Number(grossGold) * MARKET_TAX_RATE));
        const sellerNet = grossGold - taxGold;

        const updatedBuyer = await tx.playerWallet.update({
          where: { userId: buyerId },
          data: { gold: { decrement: grossGold }, version: { increment: 1 } },
        });
        const updatedSeller = await tx.playerWallet.update({
          where: { userId: listing.seller_id },
          data: { gold: { increment: sellerNet }, version: { increment: 1 } },
        });

        // Atomic single-owner transfer + unlock
        await tx.fishInstance.update({
          where: { fishId: listing.fish_id },
          data: {
            ownerId: buyerId,
            lockState: LockState.FREE,
            version: { increment: 1 },
          },
        });

        await tx.marketplaceListing.update({
          where: { id: listingId },
          data: { status: 'SOLD', version: { increment: 1 } },
        });

        const trade = await tx.tradeTransaction.create({
          data: {
            listingId,
            tradeType: 'MARKET_FIXED',
            buyerId,
            sellerId: listing.seller_id,
            fishId: listing.fish_id,
            grossGold,
            taxGold,
            idempotencyKey: idemKey,
          },
        });

        await tx.currencyTransaction.createMany({
          data: [
            {
              userId: buyerId,
              currencyType: 'GOLD',
              amountDelta: -grossGold,
              balanceAfter: updatedBuyer.gold,
              reasonCode: 'MARKET_BUY',
              refId: trade.id,
              idempotencyKey: `${idemKey}:buyer`,
            },
            {
              userId: listing.seller_id,
              currencyType: 'GOLD',
              amountDelta: sellerNet,
              balanceAfter: updatedSeller.gold,
              reasonCode: 'MARKET_SELL',
              refId: trade.id,
              idempotencyKey: `${idemKey}:seller`,
            },
          ],
        });

        await tx.fishAuditLog.create({
          data: {
            fishId: listing.fish_id,
            action: 'MARKET_TRADE',
            fromOwnerId: listing.seller_id,
            toOwnerId: buyerId,
            metaJson: { tradeId: trade.id, grossGold: Number(grossGold), taxGold: Number(taxGold) },
          },
        });

        this.realtime.pushToUser(listing.seller_id, {
          type: 'MARKET_SOLD',
          title: 'Bán cá thành công trên Chợ!',
          message: `Bạn vừa nhận +${Number(sellerNet).toLocaleString('vi-VN')} Vàng (sau thuế sàn 5%) từ Chợ Cá Thủy Tộc.`,
        });

        await tx.fishGrowthLog.create({
          data: {
            fishId: listing.fish_id,
            eventType: 'OWNERSHIP_TRANSFER',
            message: `Chuyển nhượng an toàn qua Chợ Thủy Tộc với giá ${Number(grossGold).toLocaleString('vi-VN')} Vàng.`,
          },
        });

        return {
          tradeId: trade.id,
          fishId: listing.fish_id,
          grossGold: Number(grossGold),
          taxGold: Number(taxGold),
          wallet: {
            gold: Number(updatedBuyer.gold),
            jade: Number(updatedBuyer.jade),
            gachaTickets: updatedBuyer.gachaTickets,
            prestigePoints: updatedBuyer.prestigePoints,
            ecologyPoints: updatedBuyer.ecologyPoints,
          },
        };
      });

      await this.lockService.setIdempotent(idemKey, result);
      return result;
    });
  }

  /**
   * Atomic Auction Bid with instant escrow deduction & automatic refund to outbid player.
   */
  async placeBid(bidderId: string, listingId: string, dto: PlaceBidDto, idemHeader?: string) {
    const idemKey = (idemHeader?.trim() || `bid:${listingId.slice(0, 8)}:${crypto.randomUUID()}`).slice(0, 80);
    return this.lockService.withLock(`lock:listing:${listingId}`, 8000, async () => {
      return this.prisma.$transaction(async (tx) => {
        const listings = await tx.$queryRaw<
          Array<{
            id: string;
            seller_id: string;
            listing_type: string;
            price_gold: bigint;
            highest_bid_gold: bigint | null;
            highest_bidder_id: string | null;
            status: string;
          }>
        >`SELECT id, seller_id, listing_type, price_gold, highest_bid_gold, highest_bidder_id, status FROM marketplace_listings WHERE id = ${listingId}::uuid FOR UPDATE`;

        const l = listings[0];
        if (!l || l.status !== 'ACTIVE' || l.listing_type !== 'AUCTION') {
          throw new BadRequestException({ code: 'AUCTION_NOT_ACTIVE', message: 'Phiên đấu giá không khả dụng.' });
        }
        if (l.seller_id === bidderId) {
          throw new BadRequestException({ code: 'SELF_BID_FORBIDDEN', message: 'Không thể tự đấu giá cá của mình.' });
        }

        const minNextBid =
          l.highest_bid_gold !== null ? Number(l.highest_bid_gold) + 50 : Number(l.price_gold);
        if (dto.bidAmount < minNextBid) {
          throw new BadRequestException({
            code: 'BID_TOO_LOW',
            message: `Giá đặt tối thiểu tiếp theo là ${minNextBid.toLocaleString('vi-VN')} Vàng.`,
          });
        }

        const bidBig = BigInt(dto.bidAmount);
        const bidderWallet = await tx.playerWallet.findUniqueOrThrow({ where: { userId: bidderId } });
        if (bidderWallet.gold < bidBig) {
          throw new BadRequestException({
            code: 'INSUFFICIENT_GOLD',
            message: 'Không đủ Vàng ký quỹ cho mức đấu giá này.',
          });
        }

        // Deduct escrow from new bidder
        const updatedBidder = await tx.playerWallet.update({
          where: { userId: bidderId },
          data: { gold: { decrement: bidBig }, version: { increment: 1 } },
        });
        await tx.currencyTransaction.create({
          data: {
            userId: bidderId,
            currencyType: 'GOLD',
            amountDelta: -bidBig,
            balanceAfter: updatedBidder.gold,
            reasonCode: 'AUCTION_BID_ESCROW',
            refId: listingId,
            idempotencyKey: `${idemKey}:escrow`,
          },
        });

        // Refund previous highest bidder atomically
        if (l.highest_bidder_id && l.highest_bid_gold !== null) {
          const refunded = await tx.playerWallet.update({
            where: { userId: l.highest_bidder_id },
            data: { gold: { increment: l.highest_bid_gold }, version: { increment: 1 } },
          });
          await tx.currencyTransaction.create({
            data: {
              userId: l.highest_bidder_id,
              currencyType: 'GOLD',
              amountDelta: l.highest_bid_gold,
              balanceAfter: refunded.gold,
              reasonCode: 'AUCTION_OUTBID_REFUND',
              refId: listingId,
              idempotencyKey: `${idemKey}:ref:${l.highest_bidder_id.slice(0, 8)}`,
            },
          });
          this.realtime.pushToUser(l.highest_bidder_id, {
            type: 'AUCTION_OUTBID',
            title: 'Bị vượt giá đấu giá!',
            message: `Phiên đấu giá đã có mức giá mới ${dto.bidAmount.toLocaleString('vi-VN')} Vàng. Số Vàng ký quỹ cũ đã được hoàn lại ví bạn.`,
          });
        }

        await tx.marketplaceBid.create({
          data: { listingId, bidderId, bidAmount: bidBig },
        });

        await tx.marketplaceListing.update({
          where: { id: listingId },
          data: {
            highestBidGold: bidBig,
            highestBidderId: bidderId,
            version: { increment: 1 },
          },
        });

        return {
          listingId,
          highestBidGold: dto.bidAmount,
          wallet: {
            gold: Number(updatedBidder.gold),
            jade: Number(updatedBidder.jade),
            gachaTickets: updatedBidder.gachaTickets,
            prestigePoints: updatedBidder.prestigePoints,
            ecologyPoints: updatedBidder.ecologyPoints,
          },
        };
      });
    });
  }

  /**
   * Settle an Auction (by seller accepting the highest bid, or by winner once expired).
   */
  async settleAuction(actorId: string, listingId: string) {
    return this.lockService.withLock(`lock:listing:${listingId}`, 8000, async () => {
      return this.prisma.$transaction(async (tx) => {
        const listings = await tx.$queryRaw<
          Array<{
            id: string;
            seller_id: string;
            fish_id: string | null;
            listing_type: string;
            highest_bid_gold: bigint | null;
            highest_bidder_id: string | null;
            status: string;
            expires_at: Date;
          }>
        >`SELECT id, seller_id, fish_id, listing_type, highest_bid_gold, highest_bidder_id, status, expires_at FROM marketplace_listings WHERE id = ${listingId}::uuid FOR UPDATE`;

        const l = listings[0];
        if (!l || l.status !== 'ACTIVE' || l.listing_type !== 'AUCTION' || !l.fish_id) {
          throw new BadRequestException({ code: 'AUCTION_INVALID', message: 'Phiên đấu giá không hợp lệ.' });
        }
        if (!l.highest_bidder_id || l.highest_bid_gold === null) {
          throw new BadRequestException({ code: 'NO_BIDS', message: 'Chưa có người trả giá cho phiên này.' });
        }
        const isExpired = l.expires_at <= new Date();
        if (actorId !== l.seller_id && !(actorId === l.highest_bidder_id && isExpired)) {
          throw new ForbiddenException({
            code: 'AUCTION_SETTLE_FORBIDDEN',
            message: 'Chỉ người bán mới có thể chốt sớm phiên đấu giá trước khi hết hạn.',
          });
        }

        const grossGold = l.highest_bid_gold;
        const taxGold = BigInt(Math.floor(Number(grossGold) * MARKET_TAX_RATE));
        const sellerNet = grossGold - taxGold;

        const updatedSeller = await tx.playerWallet.update({
          where: { userId: l.seller_id },
          data: { gold: { increment: sellerNet }, version: { increment: 1 } },
        });

        await tx.fishInstance.update({
          where: { fishId: l.fish_id },
          data: { ownerId: l.highest_bidder_id, lockState: LockState.FREE, version: { increment: 1 } },
        });

        await tx.marketplaceListing.update({
          where: { id: listingId },
          data: { status: 'SOLD', version: { increment: 1 } },
        });

        const idemKey = `settle:${listingId}`;
        const trade = await tx.tradeTransaction.create({
          data: {
            listingId,
            tradeType: 'MARKET_AUCTION',
            buyerId: l.highest_bidder_id,
            sellerId: l.seller_id,
            fishId: l.fish_id,
            grossGold,
            taxGold,
            idempotencyKey: idemKey,
          },
        });

        await tx.currencyTransaction.create({
          data: {
            userId: l.seller_id,
            currencyType: 'GOLD',
            amountDelta: sellerNet,
            balanceAfter: updatedSeller.gold,
            reasonCode: 'AUCTION_SETTLE_SELLER',
            refId: trade.id,
            idempotencyKey: `${idemKey}:seller`,
          },
        });

        await tx.fishAuditLog.create({
          data: {
            fishId: l.fish_id,
            action: 'AUCTION_TRADE',
            fromOwnerId: l.seller_id,
            toOwnerId: l.highest_bidder_id,
            metaJson: { tradeId: trade.id, grossGold: Number(grossGold), taxGold: Number(taxGold) },
          },
        });

        return {
          settled: true,
          tradeId: trade.id,
          winnerUserId: l.highest_bidder_id,
          grossGold: Number(grossGold),
          taxGold: Number(taxGold),
        };
      });
    });
  }

  async cancelListing(sellerId: string, listingId: string) {
    return this.lockService.withLock(`lock:listing:${listingId}`, 6000, async () => {
      return this.prisma.$transaction(async (tx) => {
        const listing = await tx.marketplaceListing.findUnique({ where: { id: listingId } });
        if (!listing) {
          throw new NotFoundException({ code: 'LISTING_NOT_FOUND', message: 'Không tìm thấy tin đăng.' });
        }
        if (listing.sellerId !== sellerId) {
          throw new ForbiddenException({ code: 'LISTING_NOT_OWNED', message: 'Bạn không phải người đăng bán.' });
        }
        if (listing.status !== 'ACTIVE') {
          throw new BadRequestException({ code: 'LISTING_NOT_ACTIVE', message: 'Tin đăng không còn hoạt động.' });
        }
        if (listing.highestBidderId) {
          throw new BadRequestException({
            code: 'AUCTION_HAS_BIDS',
            message: 'Phiên đấu giá đã có người trả giá, không thể hủy ngang.',
          });
        }

        await tx.marketplaceListing.update({
          where: { id: listingId },
          data: { status: 'CANCELLED', version: { increment: 1 } },
        });
        if (listing.fishId) {
          await tx.fishInstance.update({
            where: { fishId: listing.fishId },
            data: { lockState: LockState.FREE, version: { increment: 1 } },
          });
        }
        return { cancelled: true, listingId };
      });
    });
  }

  async listMyTrades(userId: string): Promise<TradeTransactionDto[]> {
    const rows = await this.prisma.tradeTransaction.findMany({
      where: { OR: [{ buyerId: userId }, { sellerId: userId }] },
      include: {
        buyer: { include: { profile: true } },
        seller: { include: { profile: true } },
        fish: { include: { species: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 40,
    });

    return rows.map((r) => ({
      id: r.id,
      tradeType: r.tradeType,
      buyerName: r.buyer.profile?.displayName ?? r.buyer.username,
      sellerName: r.seller.profile?.displayName ?? r.seller.username,
      fishNickname: r.fish?.nickname ?? null,
      speciesVnName: r.fish?.species?.vnName ?? null,
      grossGold: Number(r.grossGold),
      taxGold: Number(r.taxGold),
      createdAt: r.createdAt.toISOString(),
    }));
  }

  // ============================================================================
  // PHASE 4: MARKETPLACE BUY ORDERS (ĐẶT MUA TRƯỚC KÝ QUỸ VÀNG)
  // ============================================================================

  async listBuyOrders(): Promise<MarketplaceBuyOrderDto[]> {
    const rows = await this.prisma.marketplaceBuyOrder.findMany({
      where: { status: 'OPEN' },
      include: {
        buyer: { include: { profile: true } },
        species: true,
      },
      orderBy: [{ offerGold: 'desc' }, { createdAt: 'desc' }],
      take: 40,
    });

    return rows.map((r) => {
      const criteria = (r.criteriaJson as { minRarity?: Rarity }) || {};
      return {
        id: r.id,
        buyerId: r.buyerId,
        buyerName: r.buyer.profile?.displayName ?? r.buyer.username,
        speciesId: r.speciesId,
        speciesVnName: r.species.vnName,
        minRarity: criteria.minRarity ?? Rarity.N,
        offerGold: Number(r.offerGold),
        status: r.status,
        createdAt: r.createdAt.toISOString(),
      };
    });
  }

  async createBuyOrder(buyerId: string, dto: CreateBuyOrderDto) {
    return this.prisma.$transaction(async (tx) => {
      const sp = await tx.fishSpecies.findUnique({ where: { speciesId: dto.speciesId } });
      if (!sp) {
        throw new NotFoundException({ code: 'SPECIES_NOT_FOUND', message: 'Loài cá không tồn tại.' });
      }

      const [wallet] = await tx.$queryRaw<
        Array<{ gold: bigint; jade: bigint; gacha_tickets: number; prestige_points: number; ecology_points: number }>
      >`SELECT gold, jade, gacha_tickets, prestige_points, ecology_points FROM player_wallets WHERE user_id = ${buyerId}::uuid FOR UPDATE`;

      if (!wallet || Number(wallet.gold) < dto.offerGold) {
        throw new BadRequestException({
          code: 'INSUFFICIENT_GOLD',
          message: `Cần ${dto.offerGold.toLocaleString('vi-VN')} Vàng ký quỹ để tạo lệnh Đặt mua.`,
        });
      }

      const nextGold = Number(wallet.gold) - dto.offerGold;
      await tx.playerWallet.update({
        where: { userId: buyerId },
        data: { gold: BigInt(nextGold), version: { increment: 1 } },
      });

      const order = await tx.marketplaceBuyOrder.create({
        data: {
          buyerId,
          speciesId: dto.speciesId,
          criteriaJson: { minRarity: dto.minRarity },
          offerGold: BigInt(dto.offerGold),
          status: 'OPEN',
        },
        include: { species: true },
      });

      await tx.currencyTransaction.create({
        data: {
          userId: buyerId,
          currencyType: 'GOLD',
          amountDelta: BigInt(-dto.offerGold),
          balanceAfter: BigInt(nextGold),
          reasonCode: 'BUY_ORDER_ESCROW',
          refId: order.id,
          idempotencyKey: `bo:esc:${order.id}`,
        },
      });

      return {
        orderId: order.id,
        speciesVnName: order.species.vnName,
        offerGold: dto.offerGold,
        wallet: {
          gold: nextGold,
          jade: Number(wallet.jade),
          gachaTickets: wallet.gacha_tickets,
          prestigePoints: wallet.prestige_points,
          ecologyPoints: wallet.ecology_points,
        },
      };
    });
  }

  async fulfillBuyOrder(sellerId: string, orderId: string, fishId: string) {
    return this.lockService.withLock(`lock:buyorder:${orderId}`, 8000, async () => {
      const result = await this.prisma.$transaction(async (tx) => {
        const orders = await tx.$queryRaw<
          Array<{ id: string; buyer_id: string; species_id: string; criteria_json: unknown; offer_gold: bigint; status: string }>
        >`SELECT id, buyer_id, species_id, criteria_json, offer_gold, status FROM marketplace_buy_orders WHERE id = ${orderId}::uuid FOR UPDATE`;

        const order = orders[0];
        if (!order || order.status !== 'OPEN') {
          throw new ConflictException({ code: 'ORDER_CLOSED', message: 'Lệnh đặt mua không còn mở.' });
        }
        if (order.buyer_id === sellerId) {
          throw new BadRequestException({ code: 'SELF_FULFILL', message: 'Không thể tự khớp lệnh đặt mua của chính mình.' });
        }

        const fishRows = await tx.$queryRaw<
          Array<{ fish_id: string; owner_id: string; species_id: string; rarity: string; lock_state: string; nickname: string }>
        >`SELECT fish_id, owner_id, species_id, rarity, lock_state, nickname FROM fish_instances WHERE fish_id = ${fishId}::uuid AND deleted_at IS NULL FOR UPDATE`;

        const fish = fishRows[0];
        if (!fish || fish.owner_id !== sellerId) {
          throw new ForbiddenException({ code: 'FISH_NOT_OWNED', message: 'Bạn không sở hữu cá thể này.' });
        }
        if (fish.lock_state !== LockState.FREE) {
          throw new ConflictException({ code: 'FISH_LOCKED', message: 'Cá thể đang bị khóa giao dịch.' });
        }
        if (fish.species_id !== order.species_id) {
          throw new BadRequestException({ code: 'SPECIES_MISMATCH', message: 'Loài cá không khớp với lệnh đặt mua.' });
        }

        const minRarity = ((order.criteria_json as { minRarity?: string })?.minRarity ?? 'N');
        if ((RARITY_ORDER[fish.rarity] ?? 1) < (RARITY_ORDER[minRarity] ?? 1)) {
          throw new BadRequestException({
            code: 'RARITY_TOO_LOW',
            message: `Lệnh đặt mua yêu cầu độ hiếm tối thiểu ${minRarity}.`,
          });
        }

        const freeCount = await tx.fishInstance.count({
          where: { ownerId: sellerId, deletedAt: null, lockState: LockState.FREE },
        });
        if (freeCount <= 1) {
          throw new BadRequestException({
            code: 'KEEP_ONE_FISH',
            message: 'Bạn phải giữ lại ít nhất 1 cá thể tự do trong tài khoản.',
          });
        }

        await tx.aquariumFish.deleteMany({ where: { fishId } });
        await tx.fishInstance.update({
          where: { fishId },
          data: { ownerId: order.buyer_id, lockState: LockState.FREE, version: { increment: 1 } },
        });

        await tx.marketplaceBuyOrder.update({
          where: { id: orderId },
          data: { status: 'FILLED' },
        });

        const grossGold = order.offer_gold;
        const taxGold = BigInt(Math.floor(Number(grossGold) * MARKET_TAX_RATE));
        const sellerNet = grossGold - taxGold;

        const updatedSeller = await tx.playerWallet.update({
          where: { userId: sellerId },
          data: { gold: { increment: sellerNet }, version: { increment: 1 } },
        });

        const trade = await tx.tradeTransaction.create({
          data: {
            tradeType: 'BUY_ORDER',
            buyerId: order.buyer_id,
            sellerId,
            fishId,
            grossGold,
            taxGold,
            idempotencyKey: `bo:fill:${orderId}`,
          },
        });

        await tx.currencyTransaction.create({
          data: {
            userId: sellerId,
            currencyType: 'GOLD',
            amountDelta: sellerNet,
            balanceAfter: updatedSeller.gold,
            reasonCode: 'BUY_ORDER_SELLER',
            refId: trade.id,
            idempotencyKey: `bo:sell:${orderId}`,
          },
        });

        await tx.fishAuditLog.create({
          data: {
            fishId,
            action: 'BUY_ORDER_TRADE',
            fromOwnerId: sellerId,
            toOwnerId: order.buyer_id,
            metaJson: { orderId, grossGold: Number(grossGold), taxGold: Number(taxGold) },
          },
        });

        return {
          filled: true,
          buyerId: order.buyer_id,
          fishNickname: fish.nickname,
          sellerNetGold: Number(sellerNet),
          taxGold: Number(taxGold),
          wallet: {
            gold: Number(updatedSeller.gold),
            jade: Number(updatedSeller.jade),
            gachaTickets: updatedSeller.gachaTickets,
            prestigePoints: updatedSeller.prestigePoints,
            ecologyPoints: updatedSeller.ecologyPoints,
          },
        };
      });

      this.realtime.pushToUser(result.buyerId, {
        type: 'MARKET_SOLD',
        title: 'Lệnh Đặt mua đã khớp!',
        message: `Bạn vừa nhận được cá thể "${result.fishNickname}" vào Kho cá từ lệnh Đặt mua!`,
      });

      return result;
    });
  }

  async cancelBuyOrder(buyerId: string, orderId: string) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.marketplaceBuyOrder.findUnique({ where: { id: orderId } });
      if (!order || order.buyerId !== buyerId || order.status !== 'OPEN') {
        throw new NotFoundException({ code: 'ORDER_NOT_FOUND', message: 'Không tìm thấy lệnh đặt mua đang mở của bạn.' });
      }
      await tx.marketplaceBuyOrder.update({ where: { id: orderId }, data: { status: 'CANCELLED' } });
      const wallet = await tx.playerWallet.update({
        where: { userId: buyerId },
        data: { gold: { increment: order.offerGold }, version: { increment: 1 } },
      });
      await tx.currencyTransaction.create({
        data: {
          userId: buyerId,
          currencyType: 'GOLD',
          amountDelta: order.offerGold,
          balanceAfter: wallet.gold,
          reasonCode: 'BUY_ORDER_REFUND',
          refId: orderId,
          idempotencyKey: `bo:ref:${orderId}`,
        },
      });
      return {
        cancelled: true,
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

  // ============================================================================
  // PHASE 4: DIRECT 1-1 PLAYER TRADE (TRAO ĐỔI TRỰC TIẾP NGUYÊN TỬ 2 CHIỀU)
  // ============================================================================

  async listDirectTrades(userId: string): Promise<DirectTradeSessionDto[]> {
    const sessions = await this.prisma.directTradeSession.findMany({
      where: {
        OR: [{ initiatorId: userId }, { partnerId: userId }],
        status: { in: ['OPEN', 'COMPLETED'] },
      },
      include: {
        initiator: { include: { profile: true } },
        partner: { include: { profile: true } },
      },
      orderBy: { updatedAt: 'desc' },
      take: 20,
    });

    const fishIds = new Set<string>();
    for (const s of sessions) {
      const io = (s.initiatorOfferJson as unknown as DirectTradeOfferPayload) || { gold: 0 };
      const po = (s.partnerOfferJson as unknown as DirectTradeOfferPayload) || { gold: 0 };
      if (io.fishId) fishIds.add(io.fishId);
      if (po.fishId) fishIds.add(po.fishId);
    }

    const fishRows =
      fishIds.size > 0
        ? await this.prisma.fishInstance.findMany({
            where: { fishId: { in: [...fishIds] } },
            include: { species: true, genetics: true },
          })
        : [];
    const fishMap = new Map(fishRows.map((f) => [f.fishId, f]));

    const hydrateOffer = (raw: DirectTradeOfferPayload): DirectTradeOfferPayload => {
      const f = raw.fishId ? fishMap.get(raw.fishId) : null;
      return {
        fishId: raw.fishId ?? null,
        gold: raw.gold ?? 0,
        fishSummary: f
          ? {
              fishId: f.fishId,
              nickname: f.nickname,
              speciesId: f.speciesId,
              speciesVnName: f.species.vnName,
              rarity: f.rarity as Rarity,
              variantCode: f.genetics?.variantCode ?? '',
            }
          : null,
      };
    };

    return sessions.map((s) => ({
      id: s.id,
      initiatorId: s.initiatorId,
      initiatorName: s.initiator.profile?.displayName ?? s.initiator.username,
      partnerId: s.partnerId,
      partnerName: s.partner.profile?.displayName ?? s.partner.username,
      initiatorOffer: hydrateOffer((s.initiatorOfferJson as unknown as DirectTradeOfferPayload) || { gold: 0 }),
      partnerOffer: hydrateOffer((s.partnerOfferJson as unknown as DirectTradeOfferPayload) || { gold: 0 }),
      initiatorConfirmed: s.initiatorConfirmed,
      partnerConfirmed: s.partnerConfirmed,
      status: s.status,
      updatedAt: s.updatedAt.toISOString(),
    }));
  }

  async createDirectTrade(initiatorId: string, dto: CreateDirectTradeDto) {
    if (initiatorId === dto.partnerUserId) {
      throw new BadRequestException({ code: 'SELF_TRADE', message: 'Không thể tự trao đổi với chính mình.' });
    }
    const partner = await this.prisma.user.findUnique({ where: { id: dto.partnerUserId } });
    if (!partner || partner.deletedAt) {
      throw new NotFoundException({ code: 'PARTNER_NOT_FOUND', message: 'Không tìm thấy đối tác trao đổi.' });
    }

    const created = await this.prisma.$transaction(async (tx) => {
      if (dto.fishId) {
        const fish = await tx.fishInstance.findUnique({ where: { fishId: dto.fishId } });
        if (!fish || fish.ownerId !== initiatorId || fish.lockState !== LockState.FREE) {
          throw new BadRequestException({ code: 'FISH_UNAVAILABLE', message: 'Cá thể không sẵn sàng để trao đổi.' });
        }
        await tx.aquariumFish.deleteMany({ where: { fishId: dto.fishId } });
        await tx.fishInstance.update({
          where: { fishId: dto.fishId },
          data: { lockState: LockState.IN_TRADE, version: { increment: 1 } },
        });
      }

      return tx.directTradeSession.create({
        data: {
          initiatorId,
          partnerId: dto.partnerUserId,
          initiatorOfferJson: { fishId: dto.fishId ?? null, gold: dto.gold ?? 0 },
          partnerOfferJson: { fishId: null, gold: 0 },
          status: 'OPEN',
        },
      });
    });

    this.realtime.pushToUser(dto.partnerUserId, {
      type: 'TRADE_UPDATE',
      title: 'Lời mời Trao đổi 1-1 mới!',
      message: 'Có một nghệ nhân vừa gửi đề nghị trao đổi cá/vàng trực tiếp với bạn trong Chợ Cá.',
    });

    return { sessionId: created.id };
  }

  async updateDirectTradeOffer(userId: string, sessionId: string, dto: UpdateDirectTradeOfferDto) {
    return this.prisma.$transaction(async (tx) => {
      const session = await tx.directTradeSession.findUnique({ where: { id: sessionId } });
      if (!session || session.status !== 'OPEN') {
        throw new NotFoundException({ code: 'TRADE_NOT_OPEN', message: 'Phiên trao đổi không còn mở.' });
      }
      const isInitiator = session.initiatorId === userId;
      const isPartner = session.partnerId === userId;
      if (!isInitiator && !isPartner) {
        throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Bạn không thuộc phiên trao đổi này.' });
      }

      const prevOffer = ((isInitiator ? session.initiatorOfferJson : session.partnerOfferJson) as unknown as DirectTradeOfferPayload) || { gold: 0 };
      if (prevOffer.fishId && prevOffer.fishId !== dto.fishId) {
        await tx.fishInstance.updateMany({
          where: { fishId: prevOffer.fishId, ownerId: userId, lockState: LockState.IN_TRADE },
          data: { lockState: LockState.FREE },
        });
      }

      if (dto.fishId && dto.fishId !== prevOffer.fishId) {
        const fish = await tx.fishInstance.findUnique({ where: { fishId: dto.fishId } });
        if (!fish || fish.ownerId !== userId || fish.lockState !== LockState.FREE) {
          throw new BadRequestException({ code: 'FISH_UNAVAILABLE', message: 'Cá thể không sẵn sàng để đưa vào phiên trao đổi.' });
        }
        await tx.aquariumFish.deleteMany({ where: { fishId: dto.fishId } });
        await tx.fishInstance.update({
          where: { fishId: dto.fishId },
          data: { lockState: LockState.IN_TRADE, version: { increment: 1 } },
        });
      }

      const nextOffer = { fishId: dto.fishId ?? null, gold: dto.gold };
      await tx.directTradeSession.update({
        where: { id: sessionId },
        data: {
          ...(isInitiator ? { initiatorOfferJson: nextOffer } : { partnerOfferJson: nextOffer }),
          // Reset both confirmations whenever either side modifies offer (anti-bait-and-switch!)
          initiatorConfirmed: false,
          partnerConfirmed: false,
        },
      });

      const otherId = isInitiator ? session.partnerId : session.initiatorId;
      this.realtime.pushToUser(otherId, {
        type: 'TRADE_UPDATE',
        title: 'Đối tác cập nhật đề nghị trao đổi',
        message: 'Mở Chợ Cá → Trao đổi 1-1 để kiểm tra và xác nhận lại.',
      });

      return { updated: true };
    });
  }

  async confirmDirectTrade(userId: string, sessionId: string) {
    return this.lockService.withLock(`lock:dtrade:${sessionId}`, 8000, async () => {
      return this.prisma.$transaction(async (tx) => {
        const rows = await tx.$queryRaw<
          Array<{
            id: string;
            initiator_id: string;
            partner_id: string;
            initiator_offer_json: unknown;
            partner_offer_json: unknown;
            initiator_confirmed: boolean;
            partner_confirmed: boolean;
            status: string;
          }>
        >`SELECT id, initiator_id, partner_id, initiator_offer_json, partner_offer_json, initiator_confirmed, partner_confirmed, status FROM direct_trade_sessions WHERE id = ${sessionId}::uuid FOR UPDATE`;

        const s = rows[0];
        if (!s || s.status !== 'OPEN') {
          throw new ConflictException({ code: 'TRADE_CLOSED', message: 'Phiên trao đổi không còn mở.' });
        }
        const isInit = s.initiator_id === userId;
        const isPart = s.partner_id === userId;
        if (!isInit && !isPart) {
          throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Bạn không thuộc phiên này.' });
        }

        const initConf = isInit ? true : s.initiator_confirmed;
        const partConf = isPart ? true : s.partner_confirmed;

        if (!initConf || !partConf) {
          await tx.directTradeSession.update({
            where: { id: sessionId },
            data: { initiatorConfirmed: initConf, partnerConfirmed: partConf },
          });
          const otherId = isInit ? s.partner_id : s.initiator_id;
          this.realtime.pushToUser(otherId, {
            type: 'TRADE_UPDATE',
            title: 'Đối tác đã xác nhận Trao đổi 1-1',
            message: 'Hãy vào xác nhận để hoàn tất giao dịch nguyên tử!',
          });
          return { completed: false, waitingForPartner: true };
        }

        // BOTH CONFIRMED -> Execute atomic 2-way swap with deterministic wallet locks!
        const initOffer = (s.initiator_offer_json as DirectTradeOfferPayload) || { gold: 0 };
        const partOffer = (s.partner_offer_json as DirectTradeOfferPayload) || { gold: 0 };
        const initGold = Math.max(0, Math.floor(initOffer.gold || 0));
        const partGold = Math.max(0, Math.floor(partOffer.gold || 0));

        const [w1, w2] = s.initiator_id < s.partner_id ? [s.initiator_id, s.partner_id] : [s.partner_id, s.initiator_id];
        await tx.$queryRaw`SELECT user_id FROM player_wallets WHERE user_id IN (${w1}::uuid, ${w2}::uuid) ORDER BY user_id FOR UPDATE`;

        const initWallet = await tx.playerWallet.findUniqueOrThrow({ where: { userId: s.initiator_id } });
        const partWallet = await tx.playerWallet.findUniqueOrThrow({ where: { userId: s.partner_id } });
        if (Number(initWallet.gold) < initGold || Number(partWallet.gold) < partGold) {
          throw new BadRequestException({ code: 'INSUFFICIENT_GOLD', message: 'Một bên không đủ Vàng để hoàn tất trao đổi.' });
        }

        const taxInit = Math.floor(initGold * MARKET_TAX_RATE);
        const taxPart = Math.floor(partGold * MARKET_TAX_RATE);
        const nextInitGold = Number(initWallet.gold) - initGold + (partGold - taxPart);
        const nextPartGold = Number(partWallet.gold) - partGold + (initGold - taxInit);

        await tx.playerWallet.update({
          where: { userId: s.initiator_id },
          data: { gold: BigInt(nextInitGold), version: { increment: 1 } },
        });
        await tx.playerWallet.update({
          where: { userId: s.partner_id },
          data: { gold: BigInt(nextPartGold), version: { increment: 1 } },
        });

        if (initOffer.fishId) {
          await tx.fishInstance.update({
            where: { fishId: initOffer.fishId },
            data: { ownerId: s.partner_id, lockState: LockState.FREE, version: { increment: 1 } },
          });
          await tx.fishAuditLog.create({
            data: {
              fishId: initOffer.fishId,
              action: 'DIRECT_TRADE',
              fromOwnerId: s.initiator_id,
              toOwnerId: s.partner_id,
              metaJson: { sessionId },
            },
          });
        }
        if (partOffer.fishId) {
          await tx.fishInstance.update({
            where: { fishId: partOffer.fishId },
            data: { ownerId: s.initiator_id, lockState: LockState.FREE, version: { increment: 1 } },
          });
          await tx.fishAuditLog.create({
            data: {
              fishId: partOffer.fishId,
              action: 'DIRECT_TRADE',
              fromOwnerId: s.partner_id,
              toOwnerId: s.initiator_id,
              metaJson: { sessionId },
            },
          });
        }

        await tx.directTradeSession.update({
          where: { id: sessionId },
          data: { initiatorConfirmed: true, partnerConfirmed: true, status: 'COMPLETED' },
        });

        await tx.tradeTransaction.create({
          data: {
            tradeType: 'DIRECT_1V1',
            buyerId: s.partner_id,
            sellerId: s.initiator_id,
            fishId: initOffer.fishId ?? partOffer.fishId ?? null,
            grossGold: BigInt(initGold + partGold),
            taxGold: BigInt(taxInit + taxPart),
            idempotencyKey: `dt:${sessionId}`,
          },
        });

        for (const uid of [s.initiator_id, s.partner_id]) {
          this.realtime.pushToUser(uid, {
            type: 'TRADE_UPDATE',
            title: 'Trao đổi 1-1 thành công!',
            message: 'Cá thể & Vàng đã được chuyển giao an toàn giữa 2 tài khoản.',
          });
        }

        const myUpdatedGold = isInit ? nextInitGold : nextPartGold;
        const myW = isInit ? initWallet : partWallet;
        return {
          completed: true,
          wallet: {
            gold: myUpdatedGold,
            jade: Number(myW.jade),
            gachaTickets: myW.gachaTickets,
            prestigePoints: myW.prestigePoints,
            ecologyPoints: myW.ecologyPoints,
          },
        };
      });
    });
  }

  async cancelDirectTrade(userId: string, sessionId: string) {
    return this.prisma.$transaction(async (tx) => {
      const s = await tx.directTradeSession.findUnique({ where: { id: sessionId } });
      if (!s || s.status !== 'OPEN') {
        throw new NotFoundException({ code: 'TRADE_NOT_OPEN', message: 'Phiên trao đổi không còn mở.' });
      }
      if (s.initiatorId !== userId && s.partnerId !== userId) {
        throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Bạn không thuộc phiên này.' });
      }
      const io = (s.initiatorOfferJson as unknown as DirectTradeOfferPayload) || { gold: 0 };
      const po = (s.partnerOfferJson as unknown as DirectTradeOfferPayload) || { gold: 0 };
      if (io.fishId) {
        await tx.fishInstance.updateMany({
          where: { fishId: io.fishId, lockState: LockState.IN_TRADE },
          data: { lockState: LockState.FREE },
        });
      }
      if (po.fishId) {
        await tx.fishInstance.updateMany({
          where: { fishId: po.fishId, lockState: LockState.IN_TRADE },
          data: { lockState: LockState.FREE },
        });
      }
      await tx.directTradeSession.update({ where: { id: sessionId }, data: { status: 'CANCELLED' } });
      return { cancelled: true };
    });
  }
}
