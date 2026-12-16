import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { IsBoolean, IsUUID } from 'class-validator';
import { AuthUserPayload, CurrentUser, JwtAuthGuard } from '../../common/auth.guard';
import { MultiplayerService } from './multiplayer.service';

class FriendRequestDto {
  @IsUUID('4')
  targetUserId: string;
}

class RespondFriendDto {
  @IsBoolean()
  accept: boolean;
}

class EnterExhibitionDto {
  @IsUUID('4')
  fishId: string;
}

@Controller('social')
@UseGuards(JwtAuthGuard)
export class MultiplayerController {
  constructor(private readonly multiplayerService: MultiplayerService) {}

  @Get('players')
  searchPlayers(@CurrentUser() user: AuthUserPayload, @Query('q') q?: string) {
    return this.multiplayerService.searchPlayers(user.sub, q);
  }

  @Get('friends')
  listFriends(@CurrentUser() user: AuthUserPayload) {
    return this.multiplayerService.listFriends(user.sub);
  }

  @Post('friends/request')
  @HttpCode(200)
  sendRequest(@CurrentUser() user: AuthUserPayload, @Body() dto: FriendRequestDto) {
    return this.multiplayerService.sendFriendRequest(user.sub, dto.targetUserId);
  }

  @Post('friends/:friendshipId/respond')
  @HttpCode(200)
  respond(
    @CurrentUser() user: AuthUserPayload,
    @Param('friendshipId') friendshipId: string,
    @Body() dto: RespondFriendDto,
  ) {
    return this.multiplayerService.respondFriendRequest(user.sub, friendshipId, dto.accept);
  }

  @Get('visit/:targetUserId')
  visit(@Param('targetUserId') targetUserId: string) {
    return this.multiplayerService.visitAquarium(targetUserId);
  }

  @Post('visit/:targetUserId/gift-food')
  @HttpCode(200)
  giftFood(@CurrentUser() user: AuthUserPayload, @Param('targetUserId') targetUserId: string) {
    return this.multiplayerService.giftFoodToTank(user.sub, targetUserId);
  }

  @Post('visit/:targetUserId/clean-tank')
  @HttpCode(200)
  cleanFriendTank(@CurrentUser() user: AuthUserPayload, @Param('targetUserId') targetUserId: string) {
    return this.multiplayerService.cleanFriendTank(user.sub, targetUserId);
  }

  @Get('leaderboard')
  leaderboard(@Query('category') category?: string) {
    const valid =
      category === 'ecology' || category === 'collection' || category === 'exhibition'
        ? category
        : 'elo';
    return this.multiplayerService.getLeaderboard(valid);
  }

  @Post('exhibition/enter')
  @HttpCode(200)
  enterExhibition(@CurrentUser() user: AuthUserPayload, @Body() dto: EnterExhibitionDto) {
    return this.multiplayerService.enterExhibition(user.sub, dto.fishId);
  }
}
