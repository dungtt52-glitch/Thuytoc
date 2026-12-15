import { IsIn, IsInt, IsString } from 'class-validator';

export class PullGachaDto {
  @IsString()
  bannerCode: string;

  @IsInt()
  @IsIn([1, 10], { message: 'Chỉ hỗ trợ quay 1 lần hoặc 10 lần.' })
  count: 1 | 10;

  @IsString()
  @IsIn(['TICKET', 'JADE', 'GOLD'], { message: 'Loại tiền tệ quay không hợp lệ.' })
  currency: 'TICKET' | 'JADE' | 'GOLD';
}

export class ExchangeShardsDto {
  @IsString()
  speciesId: string;

  @IsString()
  @IsIn(['N', 'R', 'SR', 'SSR', 'UR'])
  rarity: 'N' | 'R' | 'SR' | 'SSR' | 'UR';
}
