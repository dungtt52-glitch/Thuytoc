import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export class StartBattleDto {
  @IsString()
  @IsIn(['PVE', 'PVP', 'RANKED', 'TOURNAMENT', 'BOSS'], {
    message: 'Chế độ chiến đấu không hợp lệ.',
  })
  mode: 'PVE' | 'PVP' | 'RANKED' | 'TOURNAMENT' | 'BOSS';

  @IsArray()
  @ArrayMinSize(1, { message: 'Cần chọn ít nhất 1 cá vào đội hình.' })
  @ArrayMaxSize(3, { message: 'Mỗi đội hình tối đa 3 cá.' })
  @IsUUID('4', { each: true })
  squadFishIds: string[];

  @IsOptional()
  @IsString()
  stageCode?: string;

  @IsOptional()
  @IsUUID('4')
  opponentUserId?: string;
}
