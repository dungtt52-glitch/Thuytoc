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

  @IsOptional()
  @IsString()
  @IsIn(['1v1', '3v3', '5v5'], { message: 'Thể thức đấu phải là 1v1, 3v3 hoặc 5v5.' })
  format?: '1v1' | '3v3' | '5v5';

  @IsOptional()
  @IsString()
  formationCode?: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Cần chọn ít nhất 1 cá vào đội hình.' })
  @ArrayMaxSize(5, { message: 'Mỗi đội hình tối đa 5 cá.' })
  @IsUUID('4', { each: true })
  squadFishIds: string[];

  @IsOptional()
  @IsString()
  stageCode?: string;

  @IsOptional()
  @IsUUID('4')
  opponentUserId?: string;
}

export class SaveFormationDto {
  @IsString()
  @IsIn(['ATTACK', 'DEFENSE'], { message: 'Vai trò đội hình phải là ATTACK hoặc DEFENSE.' })
  role: 'ATTACK' | 'DEFENSE';

  @IsString()
  @IsIn(['1v1', '3v3', '5v5'], { message: 'Thể thức đấu phải là 1v1, 3v3 hoặc 5v5.' })
  format: '1v1' | '3v3' | '5v5';

  @IsString()
  formationCode: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  slots: Array<string | null>;
}
