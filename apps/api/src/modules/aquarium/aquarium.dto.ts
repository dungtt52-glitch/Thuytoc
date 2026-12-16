import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class FeedAquariumDto {
  @IsString()
  foodId: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  quantity?: number;

  @IsOptional()
  @IsUUID()
  targetFishId?: string;
}

export class InteractFishDto {
  @IsUUID()
  fishId: string;

  @IsOptional()
  @IsString()
  interactionType?: string;
}

export class UpdateEnvironmentDto {
  @IsOptional()
  @IsNumber()
  @Min(18)
  @Max(32)
  temperatureC?: number;
}

export class ScheduleEntryDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsString()
  foodId: string;

  @IsInt()
  @Min(0)
  @Max(23)
  hourLocal: number;

  @IsInt()
  @Min(0)
  @Max(59)
  minuteLocal: number;

  @IsInt()
  @Min(1)
  @Max(3)
  quantity: number;

  @IsBoolean()
  isEnabled: boolean;
}

export class UpdateFeedingSchedulesDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ScheduleEntryDto)
  schedules: ScheduleEntryDto[];
}

export class PlaceRemoveFishDto {
  @IsUUID('4', { message: 'Mã cá thể không hợp lệ.' })
  fishId: string;
}

export class UnlockAquariumDto {
  @IsString()
  themeCode: string;

  @IsOptional()
  @IsString()
  customName?: string;
}

export class BuyPlaceDecorDto {
  @IsString()
  code: string;

  @IsOptional()
  @IsNumber()
  @Min(0.08)
  @Max(0.92)
  x?: number;

  @IsOptional()
  @IsNumber()
  @Min(0.08)
  @Max(0.92)
  y?: number;
}

export class DecorPlacementDto {
  @IsString()
  code: string;

  @IsNumber()
  @Min(0.08)
  @Max(0.92)
  x: number;

  @IsNumber()
  @Min(0.08)
  @Max(0.92)
  y: number;
}

export class UpdateDecorLayoutDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DecorPlacementDto)
  decor: DecorPlacementDto[];
}

export class ManualCleanDto {
  @IsIn(['SIPHON', 'SCRAPER', 'SHEARS'])
  tool: 'SIPHON' | 'SCRAPER' | 'SHEARS';

  @IsInt()
  @Min(1)
  @Max(12)
  unitsCleaned: number;
}

export class UpdateEquipmentDto {
  @IsIn(['UPGRADE_AIRSTONE', 'UPGRADE_WATERFALL', 'SET_LED'])
  action: 'UPGRADE_AIRSTONE' | 'UPGRADE_WATERFALL' | 'SET_LED';

  @IsOptional()
  @IsIn(['OFF', 'NATURAL', 'LOTUS_PINK', 'MOON_CYAN'])
  ledMode?: 'OFF' | 'NATURAL' | 'LOTUS_PINK' | 'MOON_CYAN';
}
