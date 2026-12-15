import type {
  AquariumDetailDto,
  FishDto,
  GraphicsQuality,
  InventoryItemDto,
  WalletDto,
} from '@thuytoc/shared-types';

export interface GrowthLogItem {
  id: string;
  eventType: string;
  message: string;
  occurredAt: string;
}

export interface PersonalityHistoryItem {
  id: string;
  oldLabel: string;
  newLabel: string;
  vitalityAxis: number;
  socialAxis: number;
  causeCode: string;
  changedAt: string;
}

export interface FullFishDetailDto extends FishDto {
  growthLogs: GrowthLogItem[];
  personalityHistory: PersonalityHistoryItem[];
}

export interface UiPreferences {
  graphicsQuality: GraphicsQuality;
  reducedMotion: boolean;
  lowVfx: boolean;
  audioEnabled: boolean;
  audioVolume: number; // 0..100
}

export const DEFAULT_UI_PREFS: UiPreferences = {
  graphicsQuality: 'HIGH',
  reducedMotion: false,
  lowVfx: false,
  audioEnabled: true,
  audioVolume: 65,
};

export type ToastTone = 'ok' | 'warn' | 'error' | 'info';

export interface ToastItem {
  id: string;
  tone: ToastTone;
  title: string;
  message?: string;
}

export type ActiveDrawer = 'none' | 'fish' | 'care';
export type CareTab = 'food' | 'environment' | 'decor' | 'schedule';

export interface FeedResponseDto {
  aquarium: AquariumDetailDto;
  inventory: InventoryItemDto[];
}

export interface CleanResponseDto {
  aquarium: AquariumDetailDto;
  ecologyPointsGained: number;
  wallet?: WalletDto;
}

export interface InteractResponseDto {
  aquarium: AquariumDetailDto;
  bondGained: number;
  reactionMessage: string;
  unlockedTraitName: string | null;
}

export interface BuyFoodResponseDto {
  purchased: { foodId: string; quantity: number; totalCostGold: number };
  inventoryItem: InventoryItemDto;
  wallet: WalletDto;
}

export interface AuthSessionResponse {
  accessToken: string;
  refreshToken?: string;
  user: {
    id: string;
    email: string;
    username: string;
    displayName: string;
  };
}
