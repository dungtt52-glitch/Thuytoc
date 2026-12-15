import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

export class CreateListingDto {
  @IsUUID('4', { message: 'Mã cá thể không hợp lệ.' })
  fishId: string;

  @IsString()
  @IsIn(['FIXED', 'AUCTION'], { message: 'Loại giao dịch phải là FIXED hoặc AUCTION.' })
  listingType: 'FIXED' | 'AUCTION';

  @IsInt()
  @Min(100, { message: 'Giá tối thiểu là 100 Vàng.' })
  @Max(5000000, { message: 'Giá tối đa là 5.000.000 Vàng.' })
  priceGold: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(72)
  durationHours?: number;
}

export class PlaceBidDto {
  @IsInt()
  @Min(100, { message: 'Giá đặt tối thiểu là 100 Vàng.' })
  @Max(5000000)
  bidAmount: number;
}

export class CreateBuyOrderDto {
  @IsString()
  speciesId: string;

  @IsString()
  @IsIn(['N', 'R', 'SR', 'SSR', 'UR'])
  minRarity: 'N' | 'R' | 'SR' | 'SSR' | 'UR';

  @IsInt()
  @Min(100, { message: 'Giá đặt mua tối thiểu 100 Vàng.' })
  @Max(5000000)
  offerGold: number;
}

export class FulfillBuyOrderDto {
  @IsUUID('4')
  fishId: string;
}

export class CreateDirectTradeDto {
  @IsUUID('4')
  partnerUserId: string;

  @IsOptional()
  @IsUUID('4')
  fishId?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(5000000)
  gold?: number;
}

export class UpdateDirectTradeOfferDto {
  @IsOptional()
  @IsUUID('4')
  fishId?: string | null;

  @IsInt()
  @Min(0)
  @Max(5000000)
  gold: number;
}
