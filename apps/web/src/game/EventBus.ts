import type {
  ActiveEggNestDto,
  AquariumDetailDto,
  AquariumMaintenanceTool,
  BattleEventDto,
  BattleMatchResultDto,
  TankTimeOfDay,
  TankWeatherMode,
} from '@thuytoc/shared-types';
import type { UiPreferences } from '../types/ui';

export interface AquariumEventMap {
  // React -> Phaser
  SYNC_AQUARIUM: { aquarium: AquariumDetailDto; selectedFishId: string | null };
  SELECT_FISH_FROM_UI: { fishId: string | null };
  SET_FEED_MODE: { foodId: string | null };
  SPAWN_FOOD_VISUAL: {
    foodId: string;
    particleHex: string;
    buoyancy: number;
    normX?: number;
  };
  TRIGGER_FISH_INTERACT: { fishId: string; bubbleText: string };
  TRIGGER_WATER_CLEANED: { waterQuality: number };
  UPDATE_PREFS: UiPreferences;
  START_TANK_BATTLE: { match: BattleMatchResultDto };
  PLAY_BATTLE_EVENT: { event: BattleEventDto; speed: 1 | 2 | 4 };
  END_TANK_BATTLE: { restore: true };
  SET_AMBIANCE: { timeOfDay: TankTimeOfDay; weather: TankWeatherMode };
  SET_DECOR_EDIT_MODE: { enabled: boolean };
  SYNC_EGG_NESTS: { nests: ActiveEggNestDto[] };
  TRIGGER_FISH_LEVEL_UP: { fishId: string; newLevel: number };
  CAPTURE_TANK_PHOTO: { tankName: string };
  SET_MAINTENANCE_TOOL: { tool: AquariumMaintenanceTool };
  SPAWN_HEART_BURST: { fishId: string };

  // Phaser -> React
  SCENE_READY: { ready: true };
  FISH_CLICKED: { fishId: string };
  DIRECT_PET_FISH: { fishId: string };
  GLASS_TAPPED: { x: number; y: number };
  WATER_CLICKED_FOR_FEED: { foodId: string; normX: number };
  FISH_HOVERED: { fishId: string | null; screenX: number; screenY: number };
  DECOR_DRAGGED: { decor: Array<{ code: string; x: number; y: number }> };
  EGG_NEST_CLICKED: { recordId: string };
  PHOTO_CAPTURED: { dataUrl: string; tankName: string };
  TANK_GRIME_STATS: { wasteCount: number; algaeCount: number; overgrowthCount: number };
  MANUAL_CLEAN_PROGRESS: { tool: 'SIPHON' | 'SCRAPER' | 'SHEARS'; unitsCleaned: number };
}

type Listener<T> = (payload: T) => void;

class TypedEventBus {
  private listeners = new Map<keyof AquariumEventMap, Set<Listener<unknown>>>();

  on<K extends keyof AquariumEventMap>(
    event: K,
    cb: Listener<AquariumEventMap[K]>,
  ): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(cb as Listener<unknown>);
    return () => {
      set?.delete(cb as Listener<unknown>);
    };
  }

  emit<K extends keyof AquariumEventMap>(event: K, payload: AquariumEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const cb of set) {
      (cb as Listener<AquariumEventMap[K]>)(payload);
    }
  }
}

export const aquariumBus = new TypedEventBus();
