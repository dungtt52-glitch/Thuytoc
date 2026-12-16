import { Body, Controller, Get, NotFoundException, Patch, UseGuards } from '@nestjs/common';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { AuthUserPayload, CurrentUser, JwtAuthGuard } from '../../common/auth.guard';
import { PrismaService } from '../../common/prisma.service';

class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(40)
  displayName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  bio?: string;
}

@Controller('players')
@UseGuards(JwtAuthGuard)
export class PlayerController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('me')
  async getMe(@CurrentUser() user: AuthUserPayload) {
    const record = await this.prisma.user.findUnique({
      where: { id: user.sub },
      include: { profile: true, wallet: true },
    });
    if (!record || !record.profile || !record.wallet) {
      throw new NotFoundException({ code: 'PLAYER_NOT_FOUND', message: 'Không tìm thấy hồ sơ nghệ nhân.' });
    }
    const rawDef = record.profile.defenseSquadJson as
      | string[]
      | { defense?: { '3v3'?: { slots?: Array<string | null> } } }
      | null;
    const defenseSquadIds = Array.isArray(rawDef)
      ? rawDef
      : (rawDef?.defense?.['3v3']?.slots?.filter((x): x is string => Boolean(x)) ?? []);

    return {
      id: record.id,
      email: record.email,
      username: record.username,
      role: record.role,
      displayName: record.profile.displayName,
      title: record.profile.title,
      bio: record.profile.bio,
      level: record.profile.level,
      xp: record.profile.xp,
      pvpElo: record.profile.pvpElo,
      prestigeScore: record.profile.prestigeScore,
      defenseSquadIds,
      wallet: {
        gold: Number(record.wallet.gold),
        jade: Number(record.wallet.jade),
        gachaTickets: record.wallet.gachaTickets,
        prestigePoints: record.wallet.prestigePoints,
        ecologyPoints: record.wallet.ecologyPoints,
      },
    };
  }

  @Patch('me')
  async updateMe(@CurrentUser() user: AuthUserPayload, @Body() dto: UpdateProfileDto) {
    const updated = await this.prisma.playerProfile.update({
      where: { userId: user.sub },
      data: {
        ...(dto.displayName ? { displayName: dto.displayName.trim() } : {}),
        ...(dto.bio !== undefined ? { bio: dto.bio.trim() } : {}),
      },
    });
    return { displayName: updated.displayName, bio: updated.bio };
  }
}
