import { Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { AuthUserPayload, CurrentUser, JwtAuthGuard } from '../../common/auth.guard';
import { EventService } from './event.service';

@Controller('events')
@UseGuards(JwtAuthGuard)
export class EventController {
  constructor(private readonly eventService: EventService) {}

  @Get()
  list(@CurrentUser() user: AuthUserPayload) {
    return this.eventService.listActiveEvents(user.sub);
  }

  @Post(':code/claim')
  @HttpCode(200)
  claim(@CurrentUser() user: AuthUserPayload, @Param('code') code: string) {
    return this.eventService.claimEventBonus(user.sub, code);
  }
}
