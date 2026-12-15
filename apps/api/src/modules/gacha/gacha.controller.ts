import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthUserPayload, CurrentUser, JwtAuthGuard } from '../../common/auth.guard';
import { ExchangeShardsDto, PullGachaDto } from './gacha.dto';
import { GachaService } from './gacha.service';

@Controller('gacha')
@UseGuards(JwtAuthGuard)
export class GachaController {
  constructor(private readonly gachaService: GachaService) {}

  @Get('banners')
  listBanners(@CurrentUser() user: AuthUserPayload) {
    return this.gachaService.listBanners(user.sub);
  }

  @Get('history')
  history(@CurrentUser() user: AuthUserPayload) {
    return this.gachaService.getHistory(user.sub);
  }

  @Post('pull')
  @HttpCode(200)
  pull(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: PullGachaDto,
    @Headers('idempotency-key') idemKey?: string,
  ) {
    return this.gachaService.pull(user.sub, dto, idemKey);
  }

  @Post('exchange-shards')
  @HttpCode(200)
  exchangeShards(@CurrentUser() user: AuthUserPayload, @Body() dto: ExchangeShardsDto) {
    return this.gachaService.exchangeShards(user.sub, dto);
  }
}
