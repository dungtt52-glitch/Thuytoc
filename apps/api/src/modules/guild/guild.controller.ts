import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { AuthUserPayload, CurrentUser, JwtAuthGuard } from '../../common/auth.guard';
import { GuildService } from './guild.service';

class CreateGuildDto {
  @IsString()
  @MinLength(3)
  @MaxLength(48)
  name: string;

  @IsString()
  @MinLength(2)
  @MaxLength(6)
  tag: string;
}

@Controller('guilds')
@UseGuards(JwtAuthGuard)
export class GuildController {
  constructor(private readonly guildService: GuildService) {}

  @Get()
  list(@CurrentUser() user: AuthUserPayload) {
    return this.guildService.listGuilds(user.sub);
  }

  @Get('mine')
  mine(@CurrentUser() user: AuthUserPayload) {
    return this.guildService.getMyGuild(user.sub);
  }

  @Post()
  create(@CurrentUser() user: AuthUserPayload, @Body() dto: CreateGuildDto) {
    return this.guildService.createGuild(user.sub, dto.name, dto.tag);
  }

  @Post(':guildId/join')
  @HttpCode(200)
  join(@CurrentUser() user: AuthUserPayload, @Param('guildId') guildId: string) {
    return this.guildService.joinGuild(user.sub, guildId);
  }

  @Post('leave')
  @HttpCode(200)
  leave(@CurrentUser() user: AuthUserPayload) {
    return this.guildService.leaveGuild(user.sub);
  }
}
