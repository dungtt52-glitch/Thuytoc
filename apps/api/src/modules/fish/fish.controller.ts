import { Body, Controller, Get, HttpCode, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { AuthUserPayload, CurrentUser, JwtAuthGuard } from '../../common/auth.guard';
import { FishService } from './fish.service';

class RenameFishDto {
  @IsString()
  @MinLength(1, { message: 'Biệt danh không được để trống.' })
  @MaxLength(20, { message: 'Biệt danh tối đa 20 ký tự.' })
  nickname: string;
}

class EquipRelicDto {
  @IsOptional()
  @IsString()
  relicCode?: string | null;
}

class ReleaseBulkDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'Vui lòng chọn ít nhất 1 cá thể để phóng sinh.' })
  @ArrayMaxSize(500, { message: 'Mỗi lần phóng sinh hàng loạt tối đa 500 cá thể.' })
  @IsString({ each: true })
  fishIds: string[];
}

@Controller()
export class FishController {
  constructor(private readonly fishService: FishService) {}

  @Get('species')
  listSpecies() {
    return this.fishService.listSpecies();
  }

  @Get('fish')
  @UseGuards(JwtAuthGuard)
  listMyFish(@CurrentUser() user: AuthUserPayload) {
    return this.fishService.listOwnedFish(user.sub);
  }

  @Get('fish/codex')
  @UseGuards(JwtAuthGuard)
  getCodex(@CurrentUser() user: AuthUserPayload) {
    return this.fishService.getCodex(user.sub);
  }

  @Post('fish/codex/claim/:milestoneCode')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  claimCodexMilestone(
    @CurrentUser() user: AuthUserPayload,
    @Param('milestoneCode') milestoneCode: string,
  ) {
    return this.fishService.claimCodexMilestone(user.sub, milestoneCode);
  }

  @Get('relics')
  @UseGuards(JwtAuthGuard)
  listRelics(@CurrentUser() user: AuthUserPayload) {
    return this.fishService.listRelics(user.sub);
  }

  @Post('relics/:relicCode/upgrade')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  upgradeRelic(@CurrentUser() user: AuthUserPayload, @Param('relicCode') relicCode: string) {
    return this.fishService.upgradeRelic(user.sub, relicCode);
  }

  @Post('fish/:fishId/awaken')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  awakenFish(@CurrentUser() user: AuthUserPayload, @Param('fishId') fishId: string) {
    return this.fishService.awakenFish(user.sub, fishId);
  }

  @Post('fish/:fishId/favorite')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  toggleFavorite(@CurrentUser() user: AuthUserPayload, @Param('fishId') fishId: string) {
    return this.fishService.toggleFavorite(user.sub, fishId);
  }

  @Get('fish/:fishId')
  @UseGuards(JwtAuthGuard)
  getFish(@CurrentUser() user: AuthUserPayload, @Param('fishId') fishId: string) {
    return this.fishService.getFishDetail(user.sub, fishId);
  }

  @Get('fish/:fishId/pedigree')
  @UseGuards(JwtAuthGuard)
  getPedigree(@CurrentUser() user: AuthUserPayload, @Param('fishId') fishId: string) {
    return this.fishService.getPedigree(user.sub, fishId);
  }

  @Patch('fish/:fishId/nickname')
  @UseGuards(JwtAuthGuard)
  renameFish(
    @CurrentUser() user: AuthUserPayload,
    @Param('fishId') fishId: string,
    @Body() dto: RenameFishDto,
  ) {
    return this.fishService.renameFish(user.sub, fishId, dto.nickname);
  }

  @Post('fish/:fishId/relic/buy-equip')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  buyAndEquipRelic(
    @CurrentUser() user: AuthUserPayload,
    @Param('fishId') fishId: string,
    @Body() dto: EquipRelicDto,
  ) {
    return this.fishService.buyAndEquipRelic(user.sub, fishId, dto.relicCode ?? null);
  }

  @Post('fish/:fishId/train')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  trainFish(@CurrentUser() user: AuthUserPayload, @Param('fishId') fishId: string) {
    return this.fishService.trainFish(user.sub, fishId);
  }

  @Post('fish/release-bulk')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  releaseFishBulk(@CurrentUser() user: AuthUserPayload, @Body() dto: ReleaseBulkDto) {
    return this.fishService.releaseFishBulk(user.sub, dto.fishIds);
  }

  @Post('fish/:fishId/release')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  releaseFish(@CurrentUser() user: AuthUserPayload, @Param('fishId') fishId: string) {
    return this.fishService.releaseFish(user.sub, fishId);
  }
}
