import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { AuthUserPayload, CurrentUser, JwtAuthGuard } from '../../common/auth.guard';
import { SaveFormationDto, StartBattleDto } from './battle.dto';
import { BattleService } from './battle.service';

@Controller('battles')
@UseGuards(JwtAuthGuard)
export class BattleController {
  constructor(private readonly battleService: BattleService) {}

  @Get('arena')
  getArena(@CurrentUser() user: AuthUserPayload) {
    return this.battleService.listArenaOverview(user.sub);
  }

  @Get('formations')
  getFormations(@CurrentUser() user: AuthUserPayload) {
    return this.battleService.getPlayerFormations(user.sub);
  }

  @Put('formations')
  @HttpCode(200)
  saveFormation(@CurrentUser() user: AuthUserPayload, @Body() dto: SaveFormationDto) {
    return this.battleService.savePlayerFormation(user.sub, dto);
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
