import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  NotFoundException,
  Post,
  UseGuards,
} from '@nestjs/common';
import { IsInt, IsString, Max, Min } from 'class-validator';
import crypto from 'node:crypto';
import { AuthUserPayload, CurrentUser, JwtAuthGuard } from '../../common/auth.guard';
import { PrismaService } from '../../common/prisma.service';
import { RedisLockService } from '../../common/redis-lock.service';

class BuyFoodDto {
  @IsString()
  foodId: string;

  @IsInt()
  @Min(1)
  @Max(50)
  quantity: number;
}

@Controller()
export class FoodController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lockService: RedisLockService,
  ) {}

  @Get('foods')
  listFoods() {
    return this.prisma.foodItem.findMany({ orderBy: { priceGold: 'asc' } });
  }

  @Get('inventory')
  @UseGuards(JwtAuthGuard)
  listInventory(@CurrentUser() user: AuthUserPayload) {
    return this.prisma.inventory.findMany({
      where: { userId: user.sub, itemType: { in: ['FOOD', 'DECOR', 'RELIC'] } },
      orderBy: { itemCode: 'asc' },
    });
  }

  @Post('shop/food/buy')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  async buyFood(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: BuyFoodDto,
    @Headers('idempotency-key') idemHeader?: string,
  ) {
    const idemKey = idemHeader?.trim() || `buyfood:${user.sub}:${crypto.randomUUID()}`;
    const cached = await this.lockService.getIdempotent<unknown>(idemKey);
    if (cached) return cached;

    return this.lockService.withLock(`lock:wallet:${user.sub}`, 5000, async () => {
      const food = await this.prisma.foodItem.findUnique({ where: { foodId: dto.foodId } });
      if (!food) {
        throw new NotFoundException({ code: 'FOOD_NOT_FOUND', message: 'Không tìm thấy loại thức ăn.' });
      }
      const totalCost = BigInt(food.priceGold * dto.quantity);

      const result = await this.prisma.$transaction(async (tx) => {
        // Atomic row lock on player wallet to prevent race conditions / negative gold
        const wallets = await tx.$queryRaw<Array<{ user_id: string; gold: bigint; version: number }>>`
          SELECT user_id, gold, version FROM player_wallets WHERE user_id = ${user.sub}::uuid FOR UPDATE
        `;
        const w = wallets[0];
        if (!w || w.gold < totalCost) {
          throw new BadRequestException({
            code: 'INSUFFICIENT_GOLD',
            message: 'Không đủ Vàng để mua lượng thức ăn này.',
          });
        }

        const updatedWallet = await tx.playerWallet.update({
          where: { userId: user.sub },
          data: { gold: { decrement: totalCost }, version: { increment: 1 } },
        });

        await tx.currencyTransaction.create({
          data: {
            userId: user.sub,
            currencyType: 'GOLD',
            amountDelta: -totalCost,
            balanceAfter: updatedWallet.gold,
            reasonCode: 'SHOP_BUY_FOOD',
            refId: food.foodId,
            idempotencyKey: idemKey,
          },
        });

        const updatedInv = await tx.inventory.upsert({
          where: {
            userId_itemType_itemCode: {
              userId: user.sub,
              itemType: 'FOOD',
              itemCode: food.foodId,
            },
          },
          update: { quantity: { increment: dto.quantity } },
          create: {
            userId: user.sub,
            itemType: 'FOOD',
            itemCode: food.foodId,
            quantity: dto.quantity,
          },
        });

        return {
          purchased: { foodId: food.foodId, quantity: dto.quantity, totalCostGold: Number(totalCost) },
          inventoryItem: updatedInv,
          wallet: {
            gold: Number(updatedWallet.gold),
            jade: Number(updatedWallet.jade),
            gachaTickets: updatedWallet.gachaTickets,
            prestigePoints: updatedWallet.prestigePoints,
            ecologyPoints: updatedWallet.ecologyPoints,
          },
        };
      });

      await this.lockService.setIdempotent(idemKey, result);
      return result;
    });
  }
}
