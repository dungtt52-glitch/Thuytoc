import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthUserPayload, CurrentUser, JwtAuthGuard } from '../../common/auth.guard';
import {
  CreateBuyOrderDto,
  CreateDirectTradeDto,
  CreateListingDto,
  FulfillBuyOrderDto,
  PlaceBidDto,
  UpdateDirectTradeOfferDto,
} from './marketplace.dto';
import { MarketplaceService } from './marketplace.service';

@Controller('marketplace')
@UseGuards(JwtAuthGuard)
export class MarketplaceController {
  constructor(private readonly marketplaceService: MarketplaceService) {}

  @Get('listings')
  list(
    @Query('speciesId') speciesId?: string,
    @Query('rarity') rarity?: string,
    @Query('listingType') listingType?: string,
    @Query('sort') sort?: string,
  ) {
    return this.marketplaceService.listActive({ speciesId, rarity, listingType, sort });
  }

  @Post('listings')
  createListing(@CurrentUser() user: AuthUserPayload, @Body() dto: CreateListingDto) {
    return this.marketplaceService.createFishListing(user.sub, dto);
  }

  @Post('listings/:listingId/buy')
  @HttpCode(200)
  buyNow(
    @CurrentUser() user: AuthUserPayload,
    @Param('listingId') listingId: string,
    @Headers('idempotency-key') idemKey?: string,
  ) {
    return this.marketplaceService.buyNow(user.sub, listingId, idemKey);
  }

  @Post('listings/:listingId/bid')
  @HttpCode(200)
  placeBid(
    @CurrentUser() user: AuthUserPayload,
    @Param('listingId') listingId: string,
    @Body() dto: PlaceBidDto,
    @Headers('idempotency-key') idemKey?: string,
  ) {
    return this.marketplaceService.placeBid(user.sub, listingId, dto, idemKey);
  }

  @Post('listings/:listingId/settle')
  @HttpCode(200)
  settle(@CurrentUser() user: AuthUserPayload, @Param('listingId') listingId: string) {
    return this.marketplaceService.settleAuction(user.sub, listingId);
  }

  @Delete('listings/:listingId')
  cancel(@CurrentUser() user: AuthUserPayload, @Param('listingId') listingId: string) {
    return this.marketplaceService.cancelListing(user.sub, listingId);
  }

  @Get('trades')
  trades(@CurrentUser() user: AuthUserPayload) {
    return this.marketplaceService.listMyTrades(user.sub);
  }

  @Get('buy-orders')
  listBuyOrders() {
    return this.marketplaceService.listBuyOrders();
  }

  @Post('buy-orders')
  createBuyOrder(@CurrentUser() user: AuthUserPayload, @Body() dto: CreateBuyOrderDto) {
    return this.marketplaceService.createBuyOrder(user.sub, dto);
  }

  @Post('buy-orders/:orderId/fulfill')
  @HttpCode(200)
  fulfillBuyOrder(
    @CurrentUser() user: AuthUserPayload,
    @Param('orderId') orderId: string,
    @Body() dto: FulfillBuyOrderDto,
  ) {
    return this.marketplaceService.fulfillBuyOrder(user.sub, orderId, dto.fishId);
  }

  @Delete('buy-orders/:orderId')
  cancelBuyOrder(@CurrentUser() user: AuthUserPayload, @Param('orderId') orderId: string) {
    return this.marketplaceService.cancelBuyOrder(user.sub, orderId);
  }

  @Get('direct-trades')
  listDirectTrades(@CurrentUser() user: AuthUserPayload) {
    return this.marketplaceService.listDirectTrades(user.sub);
  }

  @Post('direct-trades')
  createDirectTrade(@CurrentUser() user: AuthUserPayload, @Body() dto: CreateDirectTradeDto) {
    return this.marketplaceService.createDirectTrade(user.sub, dto);
  }

  @Patch('direct-trades/:sessionId/offer')
  updateDirectTradeOffer(
    @CurrentUser() user: AuthUserPayload,
    @Param('sessionId') sessionId: string,
    @Body() dto: UpdateDirectTradeOfferDto,
  ) {
    return this.marketplaceService.updateDirectTradeOffer(user.sub, sessionId, dto);
  }

  @Post('direct-trades/:sessionId/confirm')
  @HttpCode(200)
  confirmDirectTrade(@CurrentUser() user: AuthUserPayload, @Param('sessionId') sessionId: string) {
    return this.marketplaceService.confirmDirectTrade(user.sub, sessionId);
  }

  @Delete('direct-trades/:sessionId')
  cancelDirectTrade(@CurrentUser() user: AuthUserPayload, @Param('sessionId') sessionId: string) {
    return this.marketplaceService.cancelDirectTrade(user.sub, sessionId);
  }
}
