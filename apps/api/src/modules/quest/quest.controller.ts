import { Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { AuthUserPayload, CurrentUser, JwtAuthGuard } from '../../common/auth.guard';
import { QuestService } from './quest.service';

@Controller('quests')
@UseGuards(JwtAuthGuard)
export class QuestController {
  constructor(private readonly questService: QuestService) {}

  @Get()
  list(@CurrentUser() user: AuthUserPayload) {
    return this.questService.listPlayerQuests(user.sub);
  }

  @Post(':questId/claim')
  @HttpCode(200)
  claim(@CurrentUser() user: AuthUserPayload, @Param('questId') questId: string) {
    return this.questService.claimQuest(user.sub, questId);
  }
}
