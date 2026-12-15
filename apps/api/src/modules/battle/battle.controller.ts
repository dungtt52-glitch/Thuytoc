import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthUserPayload, CurrentUser, JwtAuthGuard } from '../../common/auth.guard';
import { StartBattleDto } from './battle.dto';
import { BattleService } from './battle.service';

@Controller('battles')
@UseGuards(JwtAuthGuard)
export class BattleController {
  constructor(private readonly battleService: BattleService) {}

  @Get('arena')
  getArena(@CurrentUser() user: AuthUserPayload) {
    return this.battleService.listArenaOverview(user.sub);
  }

  @Post('start')
  @HttpCode(200)
  start(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: StartBattleDto,
    @Headers('idempotency-key') idemKey?: string,
  ) {
    return this.battleService.startBattle(user.sub, dto, idemKey);
  }

  @Get('history')
  history(@CurrentUser() user: AuthUserPayload) {
    return this.battleService.listHistory(user.sub);
  }

  @Get(':matchId/replay')
  replay(@Param('matchId') matchId: string) {
    return this.battleService.getReplay(matchId);
  }
}
