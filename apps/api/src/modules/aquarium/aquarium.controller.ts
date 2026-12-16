import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { AuthUserPayload, CurrentUser, JwtAuthGuard } from '../../common/auth.guard';
import {
  BuyPlaceDecorDto,
  FeedAquariumDto,
  InteractFishDto,
  ManualCleanDto,
  PlaceRemoveFishDto,
  UnlockAquariumDto,
  UpdateDecorLayoutDto,
  UpdateEnvironmentDto,
  UpdateEquipmentDto,
  UpdateFeedingSchedulesDto,
} from './aquarium.dto';
import { AquariumService } from './aquarium.service';

@Controller('aquariums')
@UseGuards(JwtAuthGuard)
export class AquariumController {
  constructor(private readonly aquariumService: AquariumService) {}

  @Get()
  list(@CurrentUser() user: AuthUserPayload) {
    return this.aquariumService.listAquariums(user.sub);
  }

  @Get('catalog')
  getCatalog(@CurrentUser() user: AuthUserPayload) {
    return this.aquariumService.getDecorAndTankCatalog(user.sub);
  }

  @Post()
  unlockAquarium(@CurrentUser() user: AuthUserPayload, @Body() dto: UnlockAquariumDto) {
    return this.aquariumService.unlockAquarium(user.sub, dto);
  }

  @Get(':aquariumId')
  getOne(@CurrentUser() user: AuthUserPayload, @Param('aquariumId') aquariumId: string) {
    return this.aquariumService.getAquariumWithCatchUp(user.sub, aquariumId);
  }

  @Post(':aquariumId/sync')
  @HttpCode(200)
  sync(@CurrentUser() user: AuthUserPayload, @Param('aquariumId') aquariumId: string) {
    return this.aquariumService.getAquariumWithCatchUp(user.sub, aquariumId);
  }

  @Post(':aquariumId/feed')
  @HttpCode(200)
  feed(
    @CurrentUser() user: AuthUserPayload,
    @Param('aquariumId') aquariumId: string,
    @Body() dto: FeedAquariumDto,
  ) {
    return this.aquariumService.feedAquarium(user.sub, aquariumId, dto);
  }

  @Post(':aquariumId/clean')
  @HttpCode(200)
  clean(@CurrentUser() user: AuthUserPayload, @Param('aquariumId') aquariumId: string) {
    return this.aquariumService.cleanAquarium(user.sub, aquariumId);
  }

  @Post(':aquariumId/manual-clean')
  @HttpCode(200)
  manualClean(
    @CurrentUser() user: AuthUserPayload,
    @Param('aquariumId') aquariumId: string,
    @Body() dto: ManualCleanDto,
  ) {
    return this.aquariumService.manualCleanAquarium(user.sub, aquariumId, dto);
  }

  @Post(':aquariumId/equipment')
  @HttpCode(200)
  updateEquipment(
    @CurrentUser() user: AuthUserPayload,
    @Param('aquariumId') aquariumId: string,
    @Body() dto: UpdateEquipmentDto,
  ) {
    return this.aquariumService.updateAquariumEquipment(user.sub, aquariumId, dto);
  }

  @Patch(':aquariumId/environment')
  updateEnv(
    @CurrentUser() user: AuthUserPayload,
    @Param('aquariumId') aquariumId: string,
    @Body() dto: UpdateEnvironmentDto,
  ) {
    return this.aquariumService.updateEnvironment(user.sub, aquariumId, dto);
  }

  @Post(':aquariumId/interact')
  @HttpCode(200)
  interact(
    @CurrentUser() user: AuthUserPayload,
    @Param('aquariumId') aquariumId: string,
    @Body() dto: InteractFishDto,
  ) {
    return this.aquariumService.interactWithFish(user.sub, aquariumId, dto);
  }

  @Put(':aquariumId/feeding-schedules')
  updateSchedules(
    @CurrentUser() user: AuthUserPayload,
    @Param('aquariumId') aquariumId: string,
    @Body() dto: UpdateFeedingSchedulesDto,
  ) {
    return this.aquariumService.updateFeedingSchedules(user.sub, aquariumId, dto);
  }

  @Post(':aquariumId/fish/place')
  @HttpCode(200)
  placeFish(
    @CurrentUser() user: AuthUserPayload,
    @Param('aquariumId') aquariumId: string,
    @Body() dto: PlaceRemoveFishDto,
  ) {
    return this.aquariumService.placeFishInAquarium(user.sub, aquariumId, dto.fishId);
  }

  @Post(':aquariumId/fish/remove')
  @HttpCode(200)
  removeFish(
    @CurrentUser() user: AuthUserPayload,
    @Param('aquariumId') aquariumId: string,
    @Body() dto: PlaceRemoveFishDto,
  ) {
    return this.aquariumService.removeFishFromAquarium(user.sub, aquariumId, dto.fishId);
  }

  @Post(':aquariumId/decor/buy-place')
  @HttpCode(200)
  buyAndPlaceDecor(
    @CurrentUser() user: AuthUserPayload,
    @Param('aquariumId') aquariumId: string,
    @Body() dto: BuyPlaceDecorDto,
  ) {
    return this.aquariumService.buyAndPlaceDecor(user.sub, aquariumId, dto);
  }

  @Patch(':aquariumId/decor')
  updateDecor(
    @CurrentUser() user: AuthUserPayload,
    @Param('aquariumId') aquariumId: string,
    @Body() dto: UpdateDecorLayoutDto,
  ) {
    return this.aquariumService.updateDecorLayout(user.sub, aquariumId, dto);
  }
}
