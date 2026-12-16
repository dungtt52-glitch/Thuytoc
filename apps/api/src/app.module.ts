import { Controller, Get, Module } from '@nestjs/common';
import { CommonModule } from './common/common.module';
import { PrismaService } from './common/prisma.service';
import { AuthModule } from './modules/auth/auth.module';
import { PlayerModule } from './modules/player/player.module';
import { FishModule } from './modules/fish/fish.module';
import { AquariumModule } from './modules/aquarium/aquarium.module';
import { FoodModule } from './modules/food/food.module';
import { PersonalityModule } from './modules/personality/personality.module';
import { EconomyModule } from './modules/economy/economy.module';
import { GachaModule } from './modules/gacha/gacha.module';
import { BreedingModule } from './modules/breeding/breeding.module';
import { BattleModule } from './modules/battle/battle.module';
import { MarketplaceModule } from './modules/marketplace/marketplace.module';
import { MultiplayerModule } from './modules/multiplayer/multiplayer.module';
import { QuestModule } from './modules/quest/quest.module';
import { AdminModule } from './modules/admin/admin.module';
import { RealtimeModule } from './modules/realtime/realtime.module';
import { GuildModule } from './modules/guild/guild.module';
import { EventModule } from './modules/event/event.module';
import { ExpeditionModule } from './modules/expedition/expedition.module';

@Controller('health')
class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async check() {
    await this.prisma.$queryRaw`SELECT 1`;
    return { status: 'ok', database: 'postgresql', milestone: 'Phase4' };
  }
}

@Module({
  imports: [
    CommonModule,
    RealtimeModule,
    AuthModule,
    PlayerModule,
    FishModule,
    AquariumModule,
    FoodModule,
    PersonalityModule,
    EconomyModule,
    GachaModule,
    BreedingModule,
    BattleModule,
    MarketplaceModule,
    MultiplayerModule,
    QuestModule,
    GuildModule,
    EventModule,
    ExpeditionModule,
    AdminModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
