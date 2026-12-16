import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { PersonalityId, Rarity } from '@thuytoc/shared-types';
import { AuthUserPayload, CurrentUser, JwtAuthGuard } from '../../common/auth.guard';
import { AdminService } from './admin.service';

class AdminGrantCurrencyDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  identifier: string; // username or email

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000_000)
  gold?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000_000)
  jade?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10_000)
  gachaTickets?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  ecologyPoints?: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  reason?: string;
}

class AdminGrantFishDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  identifier: string;

  @IsString()
  @MinLength(2)
  @MaxLength(40)
  speciesId: string;

  @IsEnum(Rarity)
  rarity: Rarity;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  nickname?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  variantCode?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  level?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(5)
  awakeningStars?: number;

  @IsOptional()
  @IsBoolean()
  maxStats?: boolean;

  @IsOptional()
  @IsBoolean()
  isHuyenQuang?: boolean;

  @IsOptional()
  @IsEnum(PersonalityId)
  primaryPersonalityId?: PersonalityId;

  @IsOptional()
  @IsEnum(PersonalityId)
  secondaryPersonalityId?: PersonalityId;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  hiddenTraitId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  equipRelicCode?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10)
  relicLevel?: number;

  @IsOptional()
  @IsBoolean()
  isFavorite?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  reason?: string;
}

@Controller('admin')
@UseGuards(JwtAuthGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('economy-metrics')
  async getEconomyMetrics(@CurrentUser() user: AuthUserPayload) {
    await this.adminService.assertAdmin(user.sub);
    return this.adminService.getEconomyDashboard();
  }

  @Post('grant-currency')
  @HttpCode(200)
  async grantCurrency(@CurrentUser() user: AuthUserPayload, @Body() dto: AdminGrantCurrencyDto) {
    await this.adminService.assertAdmin(user.sub);
    return this.adminService.grantCurrency(user.sub, dto);
  }

  @Post('grant-fish')
  @HttpCode(200)
  async grantFish(@CurrentUser() user: AuthUserPayload, @Body() dto: AdminGrantFishDto) {
    await this.adminService.assertAdmin(user.sub);
    return this.adminService.grantFish(user.sub, dto);
  }
}
