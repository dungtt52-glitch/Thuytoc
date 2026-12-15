import { IsBoolean, IsOptional, IsUUID } from 'class-validator';

export class BreedingPairDto {
  @IsUUID('4', { message: 'Mã cá bố không hợp lệ.' })
  fatherId: string;

  @IsUUID('4', { message: 'Mã cá mẹ không hợp lệ.' })
  motherId: string;

  @IsOptional()
  @IsBoolean()
  incubateInTank?: boolean;
}
