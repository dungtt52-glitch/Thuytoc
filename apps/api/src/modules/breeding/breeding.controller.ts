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
import { BreedingPairDto } from './breeding.dto';
import { BreedingService } from './breeding.service';

@Controller('breeding')
@UseGuards(JwtAuthGuard)
export class BreedingController {
  constructor(private readonly breedingService: BreedingService) {}

  @Post('preview')
  @HttpCode(200)
  preview(@CurrentUser() user: AuthUserPayload, @Body() dto: BreedingPairDto) {
    return this.breedingService.preview(user.sub, dto);
  }

  @Post('start')
  @HttpCode(200)
  start(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: BreedingPairDto,
    @Headers('idempotency-key') idemKey?: string,
  ) {
    return this.breedingService.startBreeding(user.sub, dto, idemKey);
  }

  @Get('records')
  listRecords(@CurrentUser() user: AuthUserPayload) {
    return this.breedingService.listRecords(user.sub);
  }

  @Get('nests')
  listNests(@CurrentUser() user: AuthUserPayload) {
    return this.breedingService.listActiveEggNests(user.sub);
  }

  @Post(':recordId/hatch')
  @HttpCode(200)
  hatch(@CurrentUser() user: AuthUserPayload, @Param('recordId') recordId: string) {
    return this.breedingService.hatchEggNest(user.sub, recordId);
  }
}
