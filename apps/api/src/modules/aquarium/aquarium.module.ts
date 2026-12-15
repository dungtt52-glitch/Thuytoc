import { Module } from '@nestjs/common';
import { AquariumController } from './aquarium.controller';
import { AquariumService } from './aquarium.service';

@Module({
  controllers: [AquariumController],
  providers: [AquariumService],
  exports: [AquariumService],
})
export class AquariumModule {}
