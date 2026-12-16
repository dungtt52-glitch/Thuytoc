import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { IsIn, IsString } from 'class-validator';
import { AuthUserPayload, CurrentUser, JwtAuthGuard } from '../../common/auth.guard';
import { ExpeditionService } from './expedition.service';

class ClaimExpeditionDto {
  @IsString()
  regionCode: string;

  @IsIn(['PERFECT', 'GOOD', 'NORMAL'])
  catchQuality: 'PERFECT' | 'GOOD' | 'NORMAL';
}

@Controller('expedition')
@UseGuards(JwtAuthGuard)
export class ExpeditionController {
  constructor(private readonly expeditionService: ExpeditionService) {}

  @Get('status')
  getStatus(@CurrentUser() user: AuthUserPayload) {
    return this.expeditionService.getStatus(user.sub);
  }

  @Post('claim')
  @HttpCode(200)
  claim(@CurrentUser() user: AuthUserPayload, @Body() dto: ClaimExpeditionDto) {
    return this.expeditionService.claimCatch(user.sub, dto.regionCode, dto.catchQuality);
  }
}
