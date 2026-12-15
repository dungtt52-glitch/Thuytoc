import { Controller, Get, UseGuards } from '@nestjs/common';
import { AuthUserPayload, CurrentUser, JwtAuthGuard } from '../../common/auth.guard';
import { PrismaService } from '../../common/prisma.service';

@Controller('economy')
@UseGuards(JwtAuthGuard)
export class EconomyController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('transactions')
  async myTransactions(@CurrentUser() user: AuthUserPayload) {
    const rows = await this.prisma.currencyTransaction.findMany({
      where: { userId: user.sub },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
    return rows.map((r) => ({
      id: r.id,
      currencyType: r.currencyType,
      amountDelta: Number(r.amountDelta),
      balanceAfter: Number(r.balanceAfter),
      reasonCode: r.reasonCode,
      refId: r.refId,
      createdAt: r.createdAt.toISOString(),
    }));
  }
}
