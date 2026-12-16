import Phaser from 'phaser';
import {
  ActiveEggNestDto,
  AquariumDetailDto,
  AquariumMaintenanceTool,
  BattleCombatantSnapshot,
  BattleEventDto,
  BattleMatchResultDto,
  FishDto,
  LifeStage,
  PersonalityBehaviorVector,
  PersonalityId,
  Rarity,
  RelationshipStatus,
  SwimLayer,
  TankTimeOfDay,
  TankWeatherMode,
} from '@thuytoc/shared-types';
import { AQUARIUM_TEMPLATE_MAP, getSpeciesById, RELIC_MAP } from '@thuytoc/game-data';
import { computeEffectiveBehavior } from '@thuytoc/game-core';
import { aquariumBus } from './EventBus';
import { ensurePhaserFishTextures, getSpeciesTailPivot } from './FishArtRenderer';
import { DEFAULT_UI_PREFS, UiPreferences } from '../types/ui';

type FishAnimState = 'SWIM' | 'EAT' | 'REST' | 'INTERACT';

interface FoodPelletEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  buoyancy: number;
  color: number;
  lifeMs: number;
  eaten: boolean;
  preyKind: 'PELLET' | 'SHRIMP' | 'WORM';
  swimPhase: number;
}

interface RippleEntity {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

interface BubbleEntity {
  x: number;
  y: number;
  radius: number;
  speed: number;
  wobblePhase: number;
}

interface DustMoteEntity {
  x: number;
  y: number;
  radius: number;
  alpha: number;
  driftPhase: number;
}

interface PlantStrand {
  normX: number;
  heightFrac: number;
  blades: number;
  color: number;
  highlight: number;
  phase: number;
  overgrown: boolean;
  growthBonusFrac: number;
}

interface FishVisualEntity {
  fish: FishDto;
  behavior: PersonalityBehaviorVector;
  swimLayer: SwimLayer;
  accentColor: number;
  container: Phaser.GameObjects.Container;
  rigContainer: Phaser.GameObjects.Container;
  haloGfx: Phaser.GameObjects.Graphics;
  tailSprite: Phaser.GameObjects.Image;
  dorsalSprite: Phaser.GameObjects.Image;
  bodySprite: Phaser.GameObjects.Image;
  whiskerGfx: Phaser.GameObjects.Graphics;
  bubbleBg: Phaser.GameObjects.Graphics;
  bubbleText: Phaser.GameObjects.Text;
  nameText: Phaser.GameObjects.Text;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  facing: number; // 1 = right, -1 = left
  facingScale: number; // smoothly interpolated -1..+1 for silky turn-around!
  phase: number;
  state: FishAnimState;
  stateTimerMs: number;
  retargetMs: number;
  emotionTimerMs: number;
  hovered: boolean;
  baseScale: number;
}

interface BattleUnitVisual {
  unit: BattleCombatantSnapshot;
  container: Phaser.GameObjects.Container;
  rigContainer: Phaser.GameObjects.Container;
  auraGfx: Phaser.GameObjects.Graphics;
  tailSprite: Phaser.GameObjects.Image;
  dorsalSprite: Phaser.GameObjects.Image;
  bodySprite: Phaser.GameObjects.Image;
  whiskerGfx: Phaser.GameObjects.Graphics;
  barGfx: Phaser.GameObjects.Graphics;
  nameText: Phaser.GameObjects.Text;
  bubbleBg: Phaser.GameObjects.Graphics;
  bubbleText: Phaser.GameObjects.Text;
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  facing: number; // +1 Team A (left -> right), -1 Team B (right -> left)
  baseScale: number;
  accentColor: number;
  phase: number;
  hp: number;
  maxHp: number;
  energy: number;
  ko: boolean;
  dashFromX: number;
  dashFromY: number;
  dashToX: number;
  dashToY: number;
  dashElapsedMs: number;
  dashDurationMs: number;
  recoilX: number;
  hitFlashMs: number;
  flareMs: number;
  shieldAlpha: number;
  emotionTimerMs: number;
}

interface BattleVfxItem {
  kind:
    | 'SLASH'
    | 'WAVE'
    | 'DRAGON_WAVE'
    | 'LOTUS_BLOOM'
    | 'LIGHTNING_ARC'
    | 'SAND_VORTEX'
    | 'RAINBOW_WAVE'
    | 'HEAL_ORB'
    | 'SHIELD_RING';
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: number;
  accentColor: number;
  elapsedMs: number;
  durationMs: number;
  isCrit: boolean;
}

interface RainDropEntity {
  x: number;
  y: number;
  vy: number;
  len: number;
}

interface FireflyEntity {
  x: number;
  y: number;
  phase: number;
  radius: number;
}

interface WastePelletEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  rot: number;
  settled: boolean;
  sucked: boolean;
  suckProgress: number;
}

interface AlgaeBlob {
  ox: number;
  oy: number;
  r: number;
  color: number;
}

interface AlgaePatchEntity {
  id: number;
  normX: number;
  normY: number;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  blobs: AlgaeBlob[];
}

interface HeartSparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  size: number;
  kind: 'HEART' | 'FOAM' | 'STAR';
  color: number;
}

interface FloatingCombatText {
  text: Phaser.GameObjects.Text;
  vy: number;
  elapsedMs: number;
  durationMs: number;
}

function hexToInt(hex: string, fallback: number): number {
  const clean = hex.replace('#', '');
  const parsed = Number.parseInt(clean, 16);
  return Number.isNaN(parsed) ? fallback : parsed;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function getLifeStageScaleMult(stage: LifeStage): number {
  switch (stage) {
    case LifeStage.FRY:
      return 0.58;
    case LifeStage.JUVENILE:
      return 0.78;
    case LifeStage.ELDER:
      return 1.06;
    default:
      return 1.0;
  }
}

function getSpeciesVisualScale(speciesId: string): number {
  // Exact 2x Retina WebGL sweet-spot (~0.48-0.62x display on 520x360 textures = zero blur!)
  switch (speciesId) {
    case 'vn_bay_mau':
      return 0.39;
    case 'vn_lia_thia':
    case 'vn_thien_duong':
      return 0.48;
    case 'vn_ca_vang':
    case 'vn_ro_dong':
    case 'vn_ca_sac':
    case 'vn_ca_bong':
      return 0.50;
    case 'vn_ca_tre':
      return 0.53;
    case 'vn_ca_dieu_hong':
      return 0.52;
    case 'vn_tai_tuong':
    case 'vn_ca_that_lat':
      return 0.57;
    case 'vn_ca_chep':
    case 'vn_ca_loc':
    case 'vn_chach_lau':
      return 0.58;
    case 'vn_ca_rong':
      return 0.62;
    default:
      return 0.49;
  }
}

/**
 * Phaser 3 2.5D Aquarium Scene — THỦY TỘC (Thủy Mặc Gốm Việt Hiện Đại V2)
 * - 5 Parallax Depth Layers + floating golden light dust motes
 * - Articulated 2x Retina Painterly Multi-Part Rigs for ALL 10 Vietnamese Species (30 Variants)
 * - 4 distinct animations per fish: SWIM, EAT, REST, INTERACT
 * - Real personality-driven AI movement via @thuytoc/game-core computeEffectiveBehavior()
 */
export class AquariumScene extends Phaser.Scene {
  private bgGfx!: Phaser.GameObjects.Graphics;
  private sunbeamGfx!: Phaser.GameObjects.Graphics;
  private floraGfx!: Phaser.GameObjects.Graphics;
  private decorGfx!: Phaser.GameObjects.Graphics;
  private substrateGfx!: Phaser.GameObjects.Graphics;
  private battleFxGfx!: Phaser.GameObjects.Graphics;
  private fxGfx!: Phaser.GameObjects.Graphics;
  private grimeToolGfx!: Phaser.GameObjects.Graphics;

  private fishEntities = new Map<string, FishVisualEntity>();
  private battleMode = false;
  private activeBattleMatch: BattleMatchResultDto | null = null;
  private battleUnits = new Map<string, BattleUnitVisual>();
  private battleVfx: BattleVfxItem[] = [];
  private floatingTexts: FloatingCombatText[] = [];
  private pellets: FoodPelletEntity[] = [];
  private ripples: RippleEntity[] = [];
  private bubbles: BubbleEntity[] = [];
  private dustMotes: DustMoteEntity[] = [];
  private raindrops: RainDropEntity[] = [];
  private fireflies: FireflyEntity[] = [];
  private plants: PlantStrand[] = [];
  private wastePellets: WastePelletEntity[] = [];
  private algaePatches: AlgaePatchEntity[] = [];
  private heartParticles: HeartSparkleParticle[] = [];

  private aquarium: AquariumDetailDto | null = null;
  private lastAquariumIdForGrime: string | null = null;
  private selectedFishId: string | null = null;
  private feedModeFoodId: string | null = null;
  private activeTool: AquariumMaintenanceTool = 'NONE';
  private isPointerDown = false;
  private lastFishClickId: string | null = null;
  private lastFishClickTime = 0;
  private pendingSiphonCount = 0;
  private pendingScraperCount = 0;
  private pendingShearsCount = 0;
  private cleanFlushTimerMs = 0;
  private wasteAutoTimerMs = 15000;
  private algaeAutoTimerMs = 42000;
  private plantGrowTimerMs = 36000;
  private nextGrimeId = 1;
  private prefs: UiPreferences = { ...DEFAULT_UI_PREFS };
  private timeOfDay: TankTimeOfDay = 'AUTO';
  private weather: TankWeatherMode = 'CLEAR';
  private decorEditMode = false;
  private decorDragHandles: Phaser.GameObjects.Container[] = [];
  private activeNests: ActiveEggNestDto[] = [];
  private eggNestContainers: Phaser.GameObjects.Container[] = [];
  private pointerX = -999;
  private pointerY = -999;
  private pointerActiveMs = 0;

  private waterQualityVisual = 90;
  private cleanFlashAlpha = 0;
  private elapsedSec = 0;
  private nextPelletId = 1;
  private unsubscribers: Array<() => void> = [];

  constructor() {
    super({ key: 'AquariumScene' });
  }

  create(): void {
    this.bgGfx = this.add.graphics().setDepth(0);
    this.sunbeamGfx = this.add.graphics().setDepth(1);
    this.floraGfx = this.add.graphics().setDepth(2);
    this.decorGfx = this.add.graphics().setDepth(3);
    this.substrateGfx = this.add.graphics().setDepth(4);
    this.battleFxGfx = this.add.graphics().setDepth(28);
    this.fxGfx = this.add.graphics().setDepth(30);
    this.grimeToolGfx = this.add.graphics().setDepth(33);

    this.initAmbientEntities();
    this.bindInput();
    this.bindEventBus();

    this.scale.on('resize', this.handleResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);
    this.events.once(Phaser.Scenes.Events.DESTROY, this.cleanup, this);

    this.drawStaticLayers();
    aquariumBus.emit('SCENE_READY', { ready: true });
  }

  private initAmbientEntities(): void {
    this.plants = [
      { normX: 0.08, heightFrac: 0.44, blades: 5, color: 0x1b5c50, highlight: 0x33937c, phase: 0.3, overgrown: true, growthBonusFrac: 0.09 },
      { normX: 0.15, heightFrac: 0.34, blades: 4, color: 0x216b58, highlight: 0x42ab8d, phase: 1.4, overgrown: false, growthBonusFrac: 0 },
      { normX: 0.25, heightFrac: 0.27, blades: 4, color: 0x185148, highlight: 0x2f8772, phase: 2.2, overgrown: true, growthBonusFrac: 0.08 },
      { normX: 0.72, heightFrac: 0.31, blades: 5, color: 0x1d5f51, highlight: 0x399c82, phase: 0.9, overgrown: false, growthBonusFrac: 0 },
      { normX: 0.83, heightFrac: 0.45, blades: 6, color: 0x185249, highlight: 0x32927b, phase: 2.8, overgrown: true, growthBonusFrac: 0.10 },
      { normX: 0.91, heightFrac: 0.35, blades: 4, color: 0x216855, highlight: 0x42ad8d, phase: 4.1, overgrown: true, growthBonusFrac: 0.08 },
    ];

    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;
    this.bubbles = [];
    for (let i = 0; i < 20; i++) {
      this.bubbles.push({
        x: Math.random() * w,
        y: h * (0.18 + Math.random() * 0.72),
        radius: 1.6 + Math.random() * 3.4,
        speed: 18 + Math.random() * 24,
        wobblePhase: Math.random() * Math.PI * 2,
      });
    }

    // Subtle sunlit gold dust motes matching Thủy Mặc Gốm Việt aesthetic
    this.dustMotes = [];
    for (let i = 0; i < 24; i++) {
      this.dustMotes.push({
        x: Math.random() * w,
        y: h * (0.14 + Math.random() * 0.68),
        radius: 1.0 + Math.random() * 1.8,
        alpha: 0.16 + Math.random() * 0.28,
        driftPhase: Math.random() * Math.PI * 2,
      });
    }

    this.raindrops = [];
    for (let i = 0; i < 42; i++) {
      this.raindrops.push({
        x: Math.random() * w,
        y: Math.random() * h * 0.14,
        vy: 360 + Math.random() * 190,
        len: 10 + Math.random() * 10,
      });
    }

    this.fireflies = [];
    for (let i = 0; i < 14; i++) {
      this.fireflies.push({
        x: Math.random() * w,
        y: h * (0.02 + Math.random() * 0.14),
        phase: Math.random() * Math.PI * 2,
        radius: 1.8 + Math.random() * 1.8,
      });
    }
  }

  private resolveEffectiveTime(): 'MORNING' | 'DAY' | 'SUNSET' | 'NIGHT' {
    if (this.timeOfDay !== 'AUTO') return this.timeOfDay;
    const hr = new Date().getHours();
    if (hr >= 5 && hr < 9) return 'MORNING';
    if (hr >= 9 && hr < 17) return 'DAY';
    if (hr >= 17 && hr < 20) return 'SUNSET';
    return 'NIGHT';
  }

  private bindInput(): void {
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      this.pointerX = pointer.x;
      this.pointerY = pointer.y;
      this.pointerActiveMs = 3500;
    });

    this.input.on('pointerup', () => {
      this.isPointerDown = false;
    });

    this.input.on(
      'pointerdown',
      (pointer: Phaser.Input.Pointer, currentlyOver: Phaser.GameObjects.GameObject[]) => {
        this.pointerX = pointer.x;
        this.pointerY = pointer.y;
        this.pointerActiveMs = 3500;
        this.isPointerDown = true;

        if (this.battleMode) return;

        // Interactive Maintenance Tools take priority when active!
        if (this.activeTool === 'SIPHON') {
          this.applySiphonAt(pointer.x, pointer.y, true);
          return;
        }
        if (this.activeTool === 'SCRAPER') {
          this.applyScraperAt(pointer.x, pointer.y, true);
          return;
        }
        if (this.activeTool === 'SHEARS') {
          this.applyShearsAt(pointer.x, pointer.y, true);
          return;
        }

        if (this.feedModeFoodId) {
          const normX = Phaser.Math.Clamp(pointer.x / Math.max(1, this.scale.width), 0.12, 0.88);
          aquariumBus.emit('WATER_CLICKED_FOR_FEED', {
            foodId: this.feedModeFoodId,
            normX,
          });
          return;
        }

        if (currentlyOver.length === 0 && !this.decorEditMode) {
          this.handleGlassTap(pointer.x, Math.max(pointer.y, this.scale.height * 0.11));
        }
      },
    );
  }

  private bindEventBus(): void {
    this.unsubscribers.push(
      aquariumBus.on('SYNC_AQUARIUM', ({ aquarium, selectedFishId }) => {
        const tankChanged = this.lastAquariumIdForGrime !== aquarium.id;
        this.aquarium = aquarium;
        this.selectedFishId = selectedFishId;
        this.waterQualityVisual = aquarium.environment.waterQuality;
        this.syncFishEntities(aquarium.fish);
        if (tankChanged) {
          this.lastAquariumIdForGrime = aquarium.id;
          this.seedGrimeForAquarium(aquarium);
        }
        this.drawStaticLayers();
        if (this.decorEditMode) this.rebuildDecorDragHandles();
      }),
      aquariumBus.on('SELECT_FISH_FROM_UI', ({ fishId }) => {
        this.selectedFishId = fishId;
        if (fishId) {
          const ent = this.fishEntities.get(fishId);
          if (ent) {
            this.showEmotionBubble(ent, `${ent.fish.personality.primaryVnName}`, 2100);
          }
        }
      }),
      aquariumBus.on('SET_FEED_MODE', ({ foodId }) => {
        this.feedModeFoodId = foodId;
        this.input.setDefaultCursor(foodId ? 'crosshair' : 'default');
      }),
      aquariumBus.on('SPAWN_FOOD_VISUAL', ({ foodId, particleHex, buoyancy, normX }) => {
        this.spawnFoodCluster(particleHex, buoyancy, normX, foodId);
      }),
      aquariumBus.on('TRIGGER_FISH_INTERACT', ({ fishId, bubbleText }) => {
        const ent = this.fishEntities.get(fishId);
        if (!ent) return;
        ent.state = 'INTERACT';
        ent.stateTimerMs = 2400;
        this.showEmotionBubble(ent, bubbleText, 2800);
        this.ripples.push({
          x: ent.x,
          y: ent.y,
          radius: 10,
          maxRadius: 68,
          alpha: 0.72,
        });
      }),
      aquariumBus.on('TRIGGER_WATER_CLEANED', ({ waterQuality }) => {
        this.waterQualityVisual = waterQuality;
        this.cleanFlashAlpha = 0.42;
        this.wastePellets = [];
        this.algaePatches = [];
        this.emitGrimeStats();
        this.drawStaticLayers();
        for (const ent of this.fishEntities.values()) {
          this.showEmotionBubble(ent, '✨ Nước trong mát!', 2400);
        }
      }),
      aquariumBus.on('UPDATE_PREFS', (prefs) => {
        this.prefs = prefs;
        this.drawStaticLayers();
      }),
      aquariumBus.on('START_TANK_BATTLE', ({ match }) => {
        this.startTankBattle(match);
      }),
      aquariumBus.on('PLAY_BATTLE_EVENT', ({ event, speed }) => {
        this.playBattleEvent(event, speed);
      }),
      aquariumBus.on('END_TANK_BATTLE', () => {
        this.endTankBattle();
      }),
      aquariumBus.on('SET_AMBIANCE', ({ timeOfDay, weather }) => {
        this.timeOfDay = timeOfDay;
        this.weather = weather;
        this.drawStaticLayers();
      }),
      aquariumBus.on('SET_DECOR_EDIT_MODE', ({ enabled }) => {
        this.decorEditMode = enabled;
        this.rebuildDecorDragHandles();
      }),
      aquariumBus.on('SYNC_EGG_NESTS', ({ nests }) => {
        this.activeNests = nests;
        this.rebuildEggNestVisuals();
      }),
      aquariumBus.on('TRIGGER_FISH_LEVEL_UP', ({ fishId, newLevel }) => {
        const ent = this.fishEntities.get(fishId);
        if (!ent) return;
        ent.state = 'INTERACT';
        ent.stateTimerMs = 2600;
        this.showEmotionBubble(ent, `⬆ Lên Cấp Lv.${newLevel}!`, 3200);
        this.ripples.push({ x: ent.x, y: ent.y, radius: 12, maxRadius: 84, alpha: 0.85 });
      }),
      aquariumBus.on('CAPTURE_TANK_PHOTO', ({ tankName }) => {
        this.captureTankPhoto(tankName);
      }),
      aquariumBus.on('SET_MAINTENANCE_TOOL', ({ tool }) => {
        this.activeTool = tool;
        this.emitGrimeStats();
        if (tool !== 'NONE') {
          this.feedModeFoodId = null;
          this.input.setDefaultCursor('none');
          // Ensure pointer starts comfortably inside tank so the 2.5D tool is visible immediately
          if (this.pointerX < 0 || this.pointerY < 0) {
            this.pointerX = (this.scale.width || 1280) * 0.5;
            this.pointerY = (this.scale.height || 720) * (tool === 'SIPHON' ? 0.72 : 0.45);
          }
        } else {
          this.input.setDefaultCursor(this.feedModeFoodId ? 'crosshair' : 'default');
          this.flushManualCleanQueue();
        }
      }),
      aquariumBus.on('SPAWN_HEART_BURST', ({ fishId }) => {
        const ent = this.fishEntities.get(fishId);
        if (ent) this.spawnHeartBurst(ent.x, ent.y);
      }),
    );
  }

  private cleanup(): void {
    this.endTankBattle();
    this.clearDecorDragHandles();
    this.clearEggNestVisuals();
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
    this.scale.off('resize', this.handleResize, this);
  }

  private handleResize(): void {
    this.drawStaticLayers();
    if (this.decorEditMode) this.rebuildDecorDragHandles();
    if (this.activeNests.length > 0) this.rebuildEggNestVisuals();
    this.repositionGrimeOnResize();
    const w = this.scale.width;
    const h = this.scale.height;
    for (const ent of this.fishEntities.values()) {
      const bounds = this.getSwimBounds(ent.swimLayer);
      ent.x = Phaser.Math.Clamp(ent.x, w * 0.14, w * 0.86);
      ent.y = Phaser.Math.Clamp(ent.y, bounds.minY, bounds.maxY);
      ent.targetX = Phaser.Math.Clamp(ent.targetX, w * 0.14, w * 0.86);
      ent.targetY = Phaser.Math.Clamp(ent.targetY, bounds.minY, bounds.maxY);
    }
    if (this.battleMode && this.activeBattleMatch) {
      this.repositionBattleFormation();
    }
  }

  private getSwimBounds(layer: SwimLayer): { minY: number; maxY: number } {
    const h = this.scale.height || 720;
    const isMobile = (this.scale.width || 1280) <= 820;
    const topPad = isMobile ? h * 0.17 : h * 0.18;
    const bottomPad = isMobile ? h * 0.76 : h * 0.83;
    const usable = bottomPad - topPad;

    switch (layer) {
      case SwimLayer.TOP:
        return { minY: topPad, maxY: topPad + usable * 0.3 };
      case SwimLayer.TOP_MID:
        return { minY: topPad + usable * 0.08, maxY: topPad + usable * 0.48 };
      case SwimLayer.MID:
        return { minY: topPad + usable * 0.28, maxY: topPad + usable * 0.68 };
      case SwimLayer.MID_BOTTOM:
        return { minY: topPad + usable * 0.5, maxY: topPad + usable * 0.84 };
      case SwimLayer.BOTTOM:
        return { minY: topPad + usable * 0.72, maxY: bottomPad };
      default:
        return { minY: topPad + usable * 0.2, maxY: topPad + usable * 0.75 };
    }
  }

  private syncFishEntities(fishList: FishDto[]): void {
    const activeIds = new Set(fishList.map((f) => f.fishId));

    for (const [id, ent] of this.fishEntities.entries()) {
      if (!activeIds.has(id)) {
        ent.container.destroy(true);
        this.fishEntities.delete(id);
      }
    }

    const w = this.scale.width || 1280;

    fishList.forEach((fish, idx) => {
      const species = getSpeciesById(fish.speciesId);
      const variant =
        species.variants.find((v) => v.code === fish.genetics.variantCode) ?? species.variants[0];
      const behavior = computeEffectiveBehavior(
        fish.personality.primaryPersonalityId,
        fish.personality.secondaryPersonalityId,
      );

      const existing = this.fishEntities.get(fish.fishId);
      if (existing) {
        existing.fish = fish;
        existing.behavior = behavior;
        existing.baseScale = getSpeciesVisualScale(fish.speciesId) * getLifeStageScaleMult(fish.lifeStage);
        existing.nameText.setText(fish.nickname);
        return;
      }

      const textures = ensurePhaserFishTextures(this, fish.speciesId, variant.code);
      const bounds = this.getSwimBounds(species.careConfig.swimLayer);
      const startX = w * (0.2 + ((idx * 0.17) % 0.56));
      const startY = lerp(bounds.minY, bounds.maxY, 0.28 + ((idx * 0.23) % 0.55));
      const baseScale = getSpeciesVisualScale(fish.speciesId) * getLifeStageScaleMult(fish.lifeStage);

      const container = this.add.container(startX, startY).setDepth(10 + idx);
      const haloGfx = this.add.graphics();
      const rigContainer = this.add.container(0, 0);

      // 3 articulated 2x Retina sprites layered back-to-front, with tailSprite pivoted on the EXACT caudal peduncle!
      const tailPivot = getSpeciesTailPivot(fish.speciesId);
      const tailOriginX = (130 + tailPivot.jointX) / 260;
      const tailPosX = tailPivot.jointX * 2;
      const tailSprite = this.add.image(tailPosX, 0, textures.tailKey).setOrigin(tailOriginX, 0.5);
      const dorsalSprite = this.add.image(0, 0, textures.dorsalKey).setOrigin(0.5, 0.5);
      const bodySprite = this.add.image(0, 0, textures.bodyKey).setOrigin(0.5, 0.5);
      const whiskerGfx = this.add.graphics();

      rigContainer.add([tailSprite, dorsalSprite, bodySprite, whiskerGfx]);
      rigContainer.setScale(baseScale, baseScale);

      const bubbleBg = this.add.graphics().setVisible(false);
      const bubbleText = this.add
        .text(0, -56, '', {
          fontFamily: '"Be Vietnam Pro", sans-serif',
          fontSize: '12px',
          fontStyle: '600',
          color: '#f2f7f6',
          padding: { left: 8, right: 8, top: 4, bottom: 4 },
        })
        .setOrigin(0.5)
        .setVisible(false);

      const nameText = this.add
        .text(0, 44, fish.nickname, {
          fontFamily: '"Be Vietnam Pro", sans-serif',
          fontSize: '12px',
          fontStyle: '600',
          color: '#eef8f6',
          stroke: '#06151c',
          strokeThickness: 3.2,
        })
        .setOrigin(0.5)
        .setAlpha(0.8);

      container.add([haloGfx, rigContainer, nameText, bubbleBg, bubbleText]);
      container.setSize(134, 82);
      container.setInteractive({ useHandCursor: true });

      const initFacing = idx % 2 === 0 ? 1 : -1;
      const entity: FishVisualEntity = {
        fish,
        behavior,
        swimLayer: species.careConfig.swimLayer,
        accentColor: hexToInt(variant.accentHex, 0xe7c979),
        container,
        rigContainer,
        haloGfx,
        tailSprite,
        dorsalSprite,
        bodySprite,
        whiskerGfx,
        bubbleBg,
        bubbleText,
        nameText,
        x: startX,
        y: startY,
        vx: initFacing * 32,
        vy: 0,
        targetX: w * (idx % 2 === 0 ? 0.68 : 0.25),
        targetY: startY,
        facing: initFacing,
        facingScale: initFacing,
        phase: idx * 1.9,
        state: 'SWIM',
        stateTimerMs: 0,
        retargetMs: 2200 + idx * 700,
        emotionTimerMs: 0,
        hovered: false,
        baseScale,
      };

      container.on('pointerover', () => {
        entity.hovered = true;
        aquariumBus.emit('FISH_HOVERED', {
          fishId: fish.fishId,
          screenX: entity.x,
          screenY: entity.y,
        });
      });
      container.on('pointerout', () => {
        entity.hovered = false;
        aquariumBus.emit('FISH_HOVERED', { fishId: null, screenX: 0, screenY: 0 });
      });
      container.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        if (this.battleMode) return;
        if (this.activeTool === 'SIPHON') {
          this.applySiphonAt(pointer.x, pointer.y, true);
          return;
        }
        if (this.activeTool === 'SCRAPER') {
          this.applyScraperAt(pointer.x, pointer.y, true);
          return;
        }
        if (this.activeTool === 'SHEARS') {
          this.applyShearsAt(pointer.x, pointer.y, true);
          return;
        }
        if (this.feedModeFoodId) {
          const normX = Phaser.Math.Clamp(pointer.x / Math.max(1, this.scale.width), 0.12, 0.88);
          aquariumBus.emit('WATER_CLICKED_FOR_FEED', {
            foodId: this.feedModeFoodId,
            normX,
          });
          return;
        }
        const now = Date.now();
        if (this.lastFishClickId === fish.fishId && now - this.lastFishClickTime < 460) {
          this.lastFishClickId = null;
          this.lastFishClickTime = 0;
          this.spawnHeartBurst(entity.x, entity.y);
          aquariumBus.emit('DIRECT_PET_FISH', { fishId: fish.fishId });
          return;
        }
        this.lastFishClickId = fish.fishId;
        this.lastFishClickTime = now;
        this.selectedFishId = fish.fishId;
        aquariumBus.emit('FISH_CLICKED', { fishId: fish.fishId });
      });

      this.fishEntities.set(fish.fishId, entity);
      if (this.battleMode) {
        container.setVisible(false);
      }
    });
  }

  private spawnFoodCluster(particleHex: string, buoyancy: number, normX?: number, foodId?: string): void {
    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;
    const dropX = w * (normX ?? 0.35 + Math.random() * 0.3);
    const surfaceY = h * 0.11;
    const color = hexToInt(particleHex, 0xd5a13e);
    const preyKind: 'PELLET' | 'SHRIMP' | 'WORM' =
      foodId === 'food_live_shrimp'
        ? 'SHRIMP'
        : foodId === 'food_protein_bloodworm'
          ? 'WORM'
          : 'PELLET';

    this.ripples.push({
      x: dropX,
      y: surfaceY + 4,
      radius: 6,
      maxRadius: 56,
      alpha: 0.72,
    });

    const count = this.prefs.lowVfx ? 4 : preyKind === 'PELLET' ? 7 : 6;
    for (let i = 0; i < count; i++) {
      const dir = Math.random() < 0.5 ? -1 : 1;
      this.pellets.push({
        id: this.nextPelletId++,
        x: dropX + (Math.random() - 0.5) * 56,
        y: surfaceY + 12 + Math.random() * 18,
        vx:
          preyKind === 'SHRIMP'
            ? dir * (48 + Math.random() * 38)
            : preyKind === 'WORM'
              ? dir * (18 + Math.random() * 16)
              : (Math.random() - 0.5) * 18,
        vy:
          preyKind === 'SHRIMP'
            ? 24 + Math.random() * 20
            : preyKind === 'WORM'
              ? 22 + Math.random() * 18
              : buoyancy <= 0
                ? 12 + Math.random() * 10
                : 28 + buoyancy * 65 + Math.random() * 16,
        buoyancy,
        color,
        lifeMs: preyKind === 'PELLET' ? 9000 : 14000,
        eaten: false,
        preyKind,
        swimPhase: Math.random() * Math.PI * 2,
      });
    }
  }

  private showEmotionBubble(ent: FishVisualEntity, text: string, durationMs: number): void {
    ent.emotionTimerMs = durationMs;
    ent.bubbleText.setText(text).setVisible(true);

    const bw = Math.max(66, ent.bubbleText.width + 14);
    const bh = ent.bubbleText.height + 6;
    ent.bubbleBg.clear();
    ent.bubbleBg.fillStyle(0x091c24, 0.88);
    ent.bubbleBg.lineStyle(1.2, 0x73cec0, 0.58);
    ent.bubbleBg.fillRoundedRect(-bw / 2, -56 - bh / 2, bw, bh, 12);
    ent.bubbleBg.strokeRoundedRect(-bw / 2, -56 - bh / 2, bw, bh, 12);
    ent.bubbleBg.setVisible(true);
  }

  private drawStaticLayers(): void {
    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;
    const isMobile = w <= 820;
    const sandTopY = isMobile ? h * 0.78 : h * 0.84;

    const tpl = this.aquarium?.themeCode ? AQUARIUM_TEMPLATE_MAP[this.aquarium.themeCode] : undefined;
    const effTime = this.resolveEffectiveTime();
    let topCol = tpl ? hexToInt(tpl.waterTopHex, 0x134e5c) : 0x134e5c;
    let botCol = tpl ? hexToInt(tpl.waterBottomHex, 0x05141c) : 0x05141c;
    let meniscusCol = 0x21717f;
    const sandCol = tpl ? hexToInt(tpl.sandHex, 0x3a2e22) : 0x3a2e22;

    if (effTime === 'MORNING') {
      topCol = 0x1c656c;
      botCol = 0x081e28;
      meniscusCol = 0x458e88;
    } else if (effTime === 'SUNSET') {
      topCol = 0x3a4859;
      botCol = 0x0e1824;
      meniscusCol = 0xb56d57;
    } else if (effTime === 'NIGHT') {
      topCol = 0x0a2438;
      botCol = 0x030b14;
      meniscusCol = 0x143850;
    }

    this.bgGfx.clear();
    this.bgGfx.fillGradientStyle(topCol, topCol, botCol, botCol, 1);
    this.bgGfx.fillRect(0, 0, w, h);

    const meniscusY = h * 0.095;
    this.bgGfx.fillGradientStyle(meniscusCol, meniscusCol, topCol, topCol, 0.8);
    this.bgGfx.fillRect(0, 0, w, meniscusY);

    // Diegetic water clarity tint when water quality drops
    if (this.waterQualityVisual < 70) {
      const murkAlpha = Phaser.Math.Clamp(((70 - this.waterQualityVisual) / 70) * 0.42, 0, 0.42);
      this.bgGfx.fillStyle(0x4b5c2c, murkAlpha);
      this.bgGfx.fillRect(0, meniscusY, w, h - meniscusY);
    }

    // Minimalist lotus pads floating at surface
    this.bgGfx.fillStyle(0x1e6454, 0.58);
    this.bgGfx.fillEllipse(w * 0.14, meniscusY + 4, 78, 12);
    this.bgGfx.fillEllipse(w * 0.84, meniscusY + 5, 90, 14);
    this.bgGfx.fillStyle(0x348c76, 0.36);
    this.bgGfx.fillEllipse(w * 0.19, meniscusY + 2, 46, 8);

    // Layer 2: Dynamic Authentic Vietnamese Decor placed in this aquarium!
    this.decorGfx.clear();
    const decorList = this.aquarium?.environment.decor ?? [];
    const scale = isMobile ? 0.78 : 1.0;
    if (decorList.length === 0) {
      this.drawDriftwood(w * 0.23, sandTopY + 12, scale);
      this.drawChuDauCeramicJar(w * 0.65, sandTopY + 8, scale);
    } else {
      for (const item of decorList) {
        const dx = w * Phaser.Math.Clamp(item.x, 0.08, 0.92);
        switch (item.code) {
          case 'decor_lua_tram':
            this.drawDriftwood(dx, sandTopY + 12, scale);
            break;
          case 'decor_chum_chu_dau':
            this.drawChuDauCeramicJar(dx, sandTopY + 8, scale);
            break;
          case 'decor_non_bo_ninh_binh':
            this.drawNonBoRockery(dx, sandTopY + 12, scale);
            break;
          case 'decor_sen_hong_mini':
            this.drawPinkLotusCluster(dx, meniscusY + 6, scale);
            break;
          case 'decor_tuong_chep_bat_trang':
            this.drawBatTrangCarpStatue(dx, sandTopY + 10, scale);
            break;
          case 'decor_loc_sinh_hoc_pro':
            this.drawBioFilterTower(dx, sandTopY + 6, scale);
            break;
          case 'decor_den_thuy_mac':
            this.drawWarmLightHalo(dx, meniscusY, w, h);
            break;
          case 'decor_rong_duoi_cho':
            this.drawHornwortBush(dx, sandTopY + 10, scale);
            break;
          default:
            this.drawChuDauCeramicJar(dx, sandTopY + 8, scale * 0.85);
            break;
        }
      }
    }

    // Layer 3: Natural River Sand Substrate & River Pebbles
    this.substrateGfx.clear();
    this.substrateGfx.fillStyle(sandCol, 1);
    this.substrateGfx.beginPath();
    this.substrateGfx.moveTo(0, sandTopY + 8);
    for (let x = 0; x <= w; x += Math.max(24, w / 28)) {
      const ridge = Math.sin(x * 0.008) * 10 + Math.cos(x * 0.021) * 4;
      this.substrateGfx.lineTo(x, sandTopY + ridge);
    }
    this.substrateGfx.lineTo(w, h);
    this.substrateGfx.lineTo(0, h);
    this.substrateGfx.closePath();
    this.substrateGfx.fillPath();

    this.substrateGfx.fillStyle(0x524231, 0.78);
    this.substrateGfx.beginPath();
    this.substrateGfx.moveTo(0, sandTopY + 18);
    for (let x = 0; x <= w; x += Math.max(24, w / 24)) {
      const ridge = Math.sin(x * 0.009 + 1.2) * 8 + 14;
      this.substrateGfx.lineTo(x, sandTopY + ridge);
    }
    this.substrateGfx.lineTo(w, h);
    this.substrateGfx.lineTo(0, h);
    this.substrateGfx.closePath();
    this.substrateGfx.fillPath();

    const stones = [
      { x: 0.14, y: 14, rx: 28, ry: 12, col: 0x3b4847 },
      { x: 0.34, y: 20, rx: 22, ry: 10, col: 0x4b5652 },
      { x: 0.56, y: 18, rx: 32, ry: 13, col: 0x364446 },
      { x: 0.68, y: 22, rx: 19, ry: 9, col: 0x4f5a55 },
      { x: 0.88, y: 16, rx: 26, ry: 11, col: 0x3d4c4c },
    ];
    for (const st of stones) {
      this.substrateGfx.fillStyle(st.col, 0.92);
      this.substrateGfx.fillEllipse(w * st.x, sandTopY + st.y, st.rx * 2, st.ry * 2);
      this.substrateGfx.fillStyle(0x6e857e, 0.28);
      this.substrateGfx.fillEllipse(
        w * st.x - st.rx * 0.25,
        sandTopY + st.y - st.ry * 0.3,
        st.rx * 0.9,
        st.ry * 0.5,
      );
    }
  }

  private drawDriftwood(cx: number, baseY: number, scale: number): void {
    const g = this.decorGfx;
    g.lineStyle(18 * scale, 0x3a281d, 0.95);
    g.beginPath();
    g.moveTo(cx - 75 * scale, baseY + 10 * scale);
    g.lineTo(cx - 10 * scale, baseY - 46 * scale);
    g.lineTo(cx + 68 * scale, baseY - 82 * scale);
    g.strokePath();

    g.lineStyle(11 * scale, 0x4b3527, 0.92);
    g.beginPath();
    g.moveTo(cx - 18 * scale, baseY - 38 * scale);
    g.lineTo(cx - 64 * scale, baseY - 102 * scale);
    g.strokePath();

    g.lineStyle(8 * scale, 0x563e2d, 0.85);
    g.beginPath();
    g.moveTo(cx + 12 * scale, baseY - 56 * scale);
    g.lineTo(cx + 36 * scale, baseY - 118 * scale);
    g.strokePath();

    g.fillStyle(0x2d785e, 0.72);
    g.fillEllipse(cx - 8 * scale, baseY - 48 * scale, 34 * scale, 14 * scale);
    g.fillEllipse(cx + 38 * scale, baseY - 72 * scale, 26 * scale, 11 * scale);
  }

  private drawChuDauCeramicJar(cx: number, baseY: number, scale: number): void {
    const g = this.decorGfx;
    g.fillStyle(0x051117, 0.45);
    g.fillEllipse(cx, baseY + 12 * scale, 112 * scale, 22 * scale);

    g.fillStyle(0xd9ceb8, 0.94);
    g.fillEllipse(cx, baseY - 22 * scale, 92 * scale, 64 * scale);

    g.fillStyle(0x8e8677, 0.42);
    g.fillEllipse(cx + 4 * scale, baseY - 10 * scale, 84 * scale, 40 * scale);

    g.lineStyle(3 * scale, 0x2c5678, 0.78);
    g.strokeEllipse(cx - 2 * scale, baseY - 23 * scale, 78 * scale, 24 * scale);
    g.fillStyle(0x2c5678, 0.65);
    g.fillCircle(cx - 18 * scale, baseY - 24 * scale, 5 * scale);
    g.fillCircle(cx + 2 * scale, baseY - 20 * scale, 6 * scale);
    g.fillCircle(cx + 22 * scale, baseY - 24 * scale, 5 * scale);

    g.fillStyle(0xc6baa3, 1);
    g.fillEllipse(cx - 42 * scale, baseY - 24 * scale, 24 * scale, 42 * scale);
    g.fillStyle(0x0b1f27, 0.95);
    g.fillEllipse(cx - 44 * scale, baseY - 24 * scale, 16 * scale, 32 * scale);
  }

  private drawNonBoRockery(cx: number, baseY: number, scale: number): void {
    const g = this.decorGfx;
    g.fillStyle(0x051117, 0.42);
    g.fillEllipse(cx, baseY + 10 * scale, 142 * scale, 22 * scale);

    // Sculpted Ninh Bình limestone peaks
    g.fillStyle(0x384b4d, 0.96);
    g.fillTriangle(
      cx - 56 * scale, baseY + 6 * scale,
      cx - 8 * scale, baseY - 126 * scale,
      cx + 42 * scale, baseY + 6 * scale,
    );
    g.fillStyle(0x4b6263, 0.92);
    g.fillTriangle(
      cx - 10 * scale, baseY + 8 * scale,
      cx + 38 * scale, baseY - 88 * scale,
      cx + 72 * scale, baseY + 8 * scale,
    );
    g.fillStyle(0x2d7d63, 0.78);
    g.fillEllipse(cx - 8 * scale, baseY - 118 * scale, 28 * scale, 11 * scale);
    g.fillEllipse(cx + 36 * scale, baseY - 84 * scale, 24 * scale, 10 * scale);
  }

  private drawPinkLotusCluster(cx: number, surfaceY: number, scale: number): void {
    const g = this.decorGfx;
    g.fillStyle(0x23755f, 0.82);
    g.fillEllipse(cx, surfaceY + 4, 82 * scale, 15 * scale);
    g.fillStyle(0x329478, 0.65);
    g.fillEllipse(cx + 28 * scale, surfaceY + 2, 48 * scale, 10 * scale);
    // Pink Vietnamese lotus petals
    g.fillStyle(0xe88394, 0.94);
    g.fillEllipse(cx - 8 * scale, surfaceY - 10 * scale, 16 * scale, 22 * scale);
    g.fillEllipse(cx + 8 * scale, surfaceY - 10 * scale, 16 * scale, 22 * scale);
    g.fillStyle(0xf8b6c2, 0.96);
    g.fillEllipse(cx, surfaceY - 14 * scale, 14 * scale, 24 * scale);
    g.fillStyle(0xf2cf66, 0.96);
    g.fillCircle(cx, surfaceY - 8 * scale, 4.5 * scale);
  }

  private drawBatTrangCarpStatue(cx: number, baseY: number, scale: number): void {
    const g = this.decorGfx;
    g.fillStyle(0x051117, 0.44);
    g.fillEllipse(cx, baseY + 10 * scale, 84 * scale, 18 * scale);
    // Jade celadon pedestal & leaping carp silhouette
    g.fillStyle(0x528f84, 0.95);
    g.fillRoundedRect(cx - 32 * scale, baseY - 14 * scale, 64 * scale, 20 * scale, 6);
    g.fillStyle(0x82c7ba, 0.92);
    g.fillEllipse(cx, baseY - 52 * scale, 34 * scale, 66 * scale);
    g.fillStyle(0xc5ede4, 0.72);
    g.fillTriangle(
      cx, baseY - 84 * scale,
      cx - 22 * scale, baseY - 104 * scale,
      cx + 16 * scale, baseY - 96 * scale,
    );
  }

  private drawBioFilterTower(cx: number, baseY: number, scale: number): void {
    const g = this.decorGfx;
    g.fillStyle(0x162b33, 0.92);
    g.fillRoundedRect(cx - 16 * scale, baseY - 146 * scale, 32 * scale, 146 * scale, 8);
    g.lineStyle(1.5, 0x73cec0, 0.65);
    g.strokeRoundedRect(cx - 16 * scale, baseY - 146 * scale, 32 * scale, 146 * scale, 8);
    for (let y = baseY - 128 * scale; y < baseY - 22 * scale; y += 16 * scale) {
      g.fillStyle(0x2b9b8a, 0.55);
      g.fillRect(cx - 10 * scale, y, 20 * scale, 6 * scale);
    }
  }

  private drawWarmLightHalo(cx: number, meniscusY: number, _w: number, h: number): void {
    const g = this.decorGfx;
    g.fillStyle(0xf8e2a6, 0.14);
    g.beginPath();
    g.moveTo(cx - 60, meniscusY);
    g.lineTo(cx + 60, meniscusY);
    g.lineTo(cx + 210, h * 0.86);
    g.lineTo(cx - 210, h * 0.86);
    g.closePath();
    g.fillPath();
  }

  private drawHornwortBush(cx: number, baseY: number, scale: number): void {
    const g = this.decorGfx;
    for (let i = -3; i <= 3; i++) {
      g.lineStyle(4 * scale, i % 2 === 0 ? 0x247a61 : 0x3da888, 0.88);
      g.beginPath();
      g.moveTo(cx + i * 7 * scale, baseY + 4);
      g.lineTo(cx + i * 11 * scale, baseY - (84 + Math.abs(i % 2) * 28) * scale);
      g.strokePath();
    }
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    const motionMult = this.prefs.reducedMotion ? 0.18 : 1;
    this.elapsedSec += dt * motionMult;

    this.renderSunbeamsAndSurface();
    this.renderSwayingFlora();
    if (this.battleMode) {
      this.updateTankBattle(dt, delta);
      this.grimeToolGfx.clear();
    } else {
      this.updatePellets(dt * 1000);
      this.updateFishAI(dt, delta);
      this.updateWasteAndAlgae(dt, delta);
      this.renderMaintenanceToolsAndGrime(dt);
    }
    this.renderFxAndShadows(dt);
  }

  private renderSunbeamsAndSurface(): void {
    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;
    const meniscusY = h * 0.095;
    this.sunbeamGfx.clear();

    this.sunbeamGfx.lineStyle(2, 0x7fd4cb, 0.44);
    this.sunbeamGfx.beginPath();
    for (let x = 0; x <= w; x += 28) {
      const wy = meniscusY + Math.sin(x * 0.014 + this.elapsedSec * 1.4) * 3.2;
      if (x === 0) this.sunbeamGfx.moveTo(x, wy);
      else this.sunbeamGfx.lineTo(x, wy);
    }
    this.sunbeamGfx.strokePath();

    if (this.prefs.graphicsQuality === 'LOW' || this.prefs.lowVfx) return;

    const effTime = this.resolveEffectiveTime();
    const beamColor =
      effTime === 'SUNSET'
        ? 0xffcba0
        : effTime === 'MORNING'
          ? 0xfef0bd
          : effTime === 'NIGHT'
            ? 0x7cb8e8
            : 0xc8f0dc;
    const beamCount = this.prefs.graphicsQuality === 'HIGH' ? 4 : 2;
    for (let i = 0; i < beamCount; i++) {
      const baseFrac = 0.18 + i * 0.22;
      const sway = Math.sin(this.elapsedSec * 0.55 + i * 1.6) * 24;
      const topX = w * baseFrac + sway;
      const baseAlpha = effTime === 'NIGHT' ? 0.032 : 0.055;
      const alpha =
        (baseAlpha + Math.sin(this.elapsedSec * 0.8 + i) * 0.016) * (this.waterQualityVisual / 100);
      this.sunbeamGfx.fillStyle(beamColor, Math.max(0.014, alpha));
      this.sunbeamGfx.beginPath();
      this.sunbeamGfx.moveTo(topX - 24, meniscusY);
      this.sunbeamGfx.lineTo(topX + 38, meniscusY);
      this.sunbeamGfx.lineTo(topX + 130, h * 0.86);
      this.sunbeamGfx.lineTo(topX + 12, h * 0.86);
      this.sunbeamGfx.closePath();
      this.sunbeamGfx.fillPath();
    }
  }

  private renderSwayingFlora(): void {
    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;
    const isMobile = w <= 820;
    const sandTopY = isMobile ? h * 0.79 : h * 0.85;
    this.floraGfx.clear();

    for (const p of this.plants) {
      const rootX = w * p.normX;
      const maxH = h * (p.heightFrac + (p.overgrown ? p.growthBonusFrac : 0));
      for (let b = 0; b < p.blades; b++) {
        const offset = (b - (p.blades - 1) / 2) * 11;
        const bladeH = maxH * (0.68 + ((b * 19) % 32) / 100);
        const sway = Math.sin(this.elapsedSec * 1.25 + p.phase + b * 0.5) * 14;
        const tipX = rootX + offset * 1.4 + sway;
        const tipY = sandTopY - bladeH;
        const midX = rootX + offset + sway * 0.45;
        const midY = sandTopY - bladeH * 0.52;

        this.floraGfx.lineStyle(b % 2 === 0 ? 5.5 : 4, b % 2 === 0 ? p.color : p.highlight, 0.86);
        this.floraGfx.beginPath();
        this.floraGfx.moveTo(rootX + offset, sandTopY + 6);
        this.floraGfx.lineTo(midX, midY);
        this.floraGfx.lineTo(tipX, tipY);
        this.floraGfx.strokePath();

        this.floraGfx.fillStyle(p.highlight, 0.65);
        this.floraGfx.fillEllipse(midX - 5, midY, 10, 4);
        this.floraGfx.fillEllipse(midX + 5, midY - 12, 10, 4);

        // Overgrown lush bright-emerald shoot tips ready to prune with Shears!
        if (p.overgrown && b % 2 === 0) {
          this.floraGfx.fillStyle(0x7ff5b2, this.activeTool === 'SHEARS' ? 0.92 : 0.65);
          this.floraGfx.fillEllipse(tipX, tipY - 4, 12, 5.5);
          if (this.activeTool === 'SHEARS') {
            const pulse = 0.4 + 0.4 * Math.sin(this.elapsedSec * 4.5 + p.phase);
            this.floraGfx.lineStyle(1.4, 0xb8ffd4, pulse);
            this.floraGfx.strokeCircle(tipX, tipY - 4, 15);
          }
        }
      }
    }
  }

  private updatePellets(deltaMs: number): void {
    const dt = deltaMs / 1000;
    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;
    const floorY = (this.scale.width <= 820 ? h * 0.78 : h * 0.84) + 6;
    const surfaceY = h * 0.11;

    for (const p of this.pellets) {
      if (p.eaten) continue;
      p.lifeMs -= deltaMs;
      p.swimPhase += dt * (p.preyKind === 'SHRIMP' ? 11 : 8);

      if (p.preyKind === 'SHRIMP') {
        // Live swimming Vietnamese river shrimp: darts, reverses near walls, dodges gently!
        if (Math.random() < dt * 1.4) {
          p.vx = (Math.random() < 0.5 ? -1 : 1) * (42 + Math.random() * 44);
          p.vy = (Math.random() - 0.46) * 38;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt + Math.sin(p.swimPhase) * 14 * dt;
        if (p.x < w * 0.1 || p.x > w * 0.9) p.vx *= -1;
        if (p.y < surfaceY + 18 || p.y > floorY - 26) p.vy *= -1;
        p.x = Phaser.Math.Clamp(p.x, w * 0.08, w * 0.92);
        p.y = Phaser.Math.Clamp(p.y, surfaceY + 14, floorY - 18);
      } else if (p.preyKind === 'WORM') {
        // Live wriggling crimson bloodworm undulating through the water column!
        p.x += p.vx * dt + Math.sin(p.swimPhase) * 24 * dt;
        p.y = Math.min(floorY - 6, p.y + p.vy * dt * 0.72 + Math.cos(p.swimPhase * 0.7) * 8 * dt);
        if (p.x < w * 0.1 || p.x > w * 0.9) p.vx *= -1;
      } else {
        p.x += p.vx * dt + Math.sin(this.elapsedSec * 3 + p.id) * 6 * dt;
        if (p.buoyancy <= 0) {
          p.y = Phaser.Math.Clamp(p.y + p.vy * dt * 0.25, surfaceY + 4, h * 0.28);
        } else {
          p.y = Math.min(floorY, p.y + p.vy * dt);
        }
      }
    }

    this.pellets = this.pellets.filter((p) => !p.eaten && p.lifeMs > 0);
  }

  private updateFishAI(dt: number, deltaMs: number): void {
    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;
    const activePellets = this.pellets.filter((p) => !p.eaten);

    for (const ent of this.fishEntities.values()) {
      const bounds = this.getSwimBounds(ent.swimLayer);

      if (ent.emotionTimerMs > 0) {
        ent.emotionTimerMs -= deltaMs;
        if (ent.emotionTimerMs <= 0) {
          ent.bubbleBg.setVisible(false);
          ent.bubbleText.setVisible(false);
        }
      }

      let chasedPellet: FoodPelletEntity | null = null;
      if (activePellets.length > 0 && ent.state !== 'INTERACT') {
        const senseRadius = Math.max(220, ent.behavior.curiosityRadius * 3.4);
        let bestDist = senseRadius;
        for (const pel of activePellets) {
          const d = Phaser.Math.Distance.Between(ent.x, ent.y, pel.x, pel.y);
          if (d < bestDist) {
            bestDist = d;
            chasedPellet = pel;
          }
        }
      }

      if (ent.stateTimerMs > 0) {
        ent.stateTimerMs -= deltaMs;
        if (ent.stateTimerMs <= 0 && ent.state !== 'SWIM') {
          ent.state = 'SWIM';
        }
      }

      if (chasedPellet) {
        ent.state = 'EAT';
        ent.targetX = chasedPellet.x;
        ent.targetY = chasedPellet.y;

        if (Phaser.Math.Distance.Between(ent.x, ent.y, chasedPellet.x, chasedPellet.y) < 30) {
          chasedPellet.eaten = true;
          ent.state = 'INTERACT';
          ent.stateTimerMs = 950;
          this.showEmotionBubble(
            ent,
            chasedPellet.preyKind === 'SHRIMP'
              ? '🦐 Đớp tép tươi!'
              : chasedPellet.preyKind === 'WORM'
                ? '🪱 Mồi sống cực đã!'
                : '🍽 Ngon quá!',
            1800,
          );
          // Natural digestion: eating food produces a realistic sinking organic waste pellet soon after!
          if (this.wastePellets.length < 14 && Math.random() < 0.65) {
            this.spawnWastePelletFrom(ent.x - ent.facing * 24, ent.y + 8);
          }
          this.ripples.push({
            x: chasedPellet.x,
            y: chasedPellet.y,
            radius: 4,
            maxRadius: 28,
            alpha: 0.52,
          });
        }
      } else if (ent.state !== 'INTERACT') {
        if (this.pointerActiveMs > 0) {
          this.pointerActiveMs = Math.max(0, this.pointerActiveMs - deltaMs * 0.2);
        }

        // Phase 5 Bio-AI: Curious / Friendly / Hungry fish subtly follow user's cursor!
        const cursorDist = Phaser.Math.Distance.Between(ent.x, ent.y, this.pointerX, this.pointerY);
        const isCursorCurious =
          this.pointerActiveMs > 0 &&
          !this.decorEditMode &&
          this.pointerY > h * 0.12 &&
          this.pointerY < h * 0.82 &&
          cursorDist < 210 &&
          cursorDist > 48 &&
          (ent.fish.hunger < 68 ||
            ent.fish.personality.primaryPersonalityId === PersonalityId.CURIOUS ||
            ent.fish.personality.primaryPersonalityId === PersonalityId.FRIENDLY ||
            ent.fish.personality.primaryPersonalityId === PersonalityId.GLUTTONOUS);

        if (isCursorCurious) {
          ent.state = 'SWIM';
          ent.targetX = lerp(ent.x, this.pointerX, 0.72);
          ent.targetY = Phaser.Math.Clamp(lerp(ent.y, this.pointerY, 0.55), bounds.minY, bounds.maxY);
        } else {
          ent.retargetMs -= deltaMs;
          const distToTarget = Phaser.Math.Distance.Between(ent.x, ent.y, ent.targetX, ent.targetY);
          if (ent.retargetMs <= 0 || distToTarget < 24) {
            // Check real tankmate relationships for live schooling (FRIENDLY) or territorial chase (INCOMPATIBLE)
            const rels = this.aquarium?.relationships ?? [];
            const myRel = rels.find(
              (r) =>
                (r.fishAId === ent.fish.fishId || r.fishBId === ent.fish.fishId) &&
                (r.status === RelationshipStatus.FRIENDLY || r.status === RelationshipStatus.INCOMPATIBLE),
            );
            const partnerId = myRel
              ? myRel.fishAId === ent.fish.fishId
                ? myRel.fishBId
                : myRel.fishAId
              : null;
            const partnerEnt = partnerId ? this.fishEntities.get(partnerId) : undefined;

            if (partnerEnt && Math.random() < 0.35) {
              if (myRel?.status === RelationshipStatus.FRIENDLY) {
                ent.state = 'SWIM';
                ent.retargetMs = 2600;
                ent.targetX = Phaser.Math.Clamp(partnerEnt.x + (Math.random() - 0.5) * 85, w * 0.14, w * 0.86);
                ent.targetY = Phaser.Math.Clamp(partnerEnt.y + (Math.random() - 0.5) * 40, bounds.minY, bounds.maxY);
              } else {
                ent.state = 'SWIM';
                ent.retargetMs = 1900;
                ent.targetX = partnerEnt.x > ent.x ? Math.max(w * 0.14, ent.x - 140) : Math.min(w * 0.86, ent.x + 140);
                ent.targetY = lerp(bounds.minY, bounds.maxY, Math.random());
                if (ent.emotionTimerMs <= 0) {
                  this.showEmotionBubble(ent, '💢 Giữ khoảng cách!', 1600);
                }
              }
            } else {
              const shouldRest =
                ent.state !== 'REST' &&
                (ent.fish.mood < 55 || Math.random() < ent.behavior.hidingTendency * 0.35);

              if (shouldRest) {
                ent.state = 'REST';
                ent.stateTimerMs = 3600 + Math.random() * 2400;
                ent.retargetMs = ent.stateTimerMs;
                ent.targetX =
                  ent.swimLayer === SwimLayer.BOTTOM ? w * 0.58 : w * (0.18 + Math.random() * 0.14);
                ent.targetY = lerp(bounds.minY, bounds.maxY, 0.72);
              } else {
                ent.state = 'SWIM';
                ent.retargetMs = 3000 + Math.random() * 3400;
                ent.targetX = w * (0.14 + Math.random() * 0.72);
                ent.targetY = lerp(bounds.minY, bounds.maxY, Math.random());
              }
            }
          }
        }
      }

      const dx = ent.targetX - ent.x;
      const dy = ent.targetY - ent.y;
      const dist = Math.hypot(dx, dy) || 1;

      const baseSpeed =
        (ent.state === 'EAT'
          ? 124
          : ent.state === 'REST'
            ? 24
            : ent.state === 'INTERACT'
              ? 44
              : 58) *
        ent.behavior.swimSpeedMult *
        (this.prefs.reducedMotion ? 0.45 : 1);

      const desiredVx = (dx / dist) * Math.min(baseSpeed, dist * 1.6);
      const desiredVy = (dy / dist) * Math.min(baseSpeed * 0.72, dist * 1.3);

      ent.vx = lerp(ent.vx, desiredVx, Math.min(1, dt * 3.0));
      ent.vy = lerp(ent.vy, desiredVy, Math.min(1, dt * 2.7));

      ent.x = Phaser.Math.Clamp(ent.x + ent.vx * dt, w * 0.08, w * 0.92);
      ent.y = Phaser.Math.Clamp(ent.y + ent.vy * dt, h * 0.14, h * 0.85);

      if (Math.abs(ent.vx) > 6) {
        ent.facing = ent.vx >= 0 ? 1 : -1;
      }

      // Smooth 2.5D horizontal turn flip instead of harsh instant flip!
      ent.facingScale = lerp(ent.facingScale, ent.facing, Math.min(1, dt * 7.5));
      const safeFlip = Math.abs(ent.facingScale) < 0.2 ? (ent.facing > 0 ? 0.2 : -0.2) : ent.facingScale;

      const finFreq =
        ent.state === 'EAT' ? 11.5 : ent.state === 'INTERACT' ? 9.2 : ent.state === 'REST' ? 2.4 : 5.2;
      ent.phase += dt * finFreq * (this.prefs.reducedMotion ? 0.3 : 1);

      const wag = Math.sin(ent.phase);
      const wag2 = Math.cos(ent.phase * 0.72);
      const speedMag = Math.hypot(ent.vx, ent.vy);
      const swimBoost = Phaser.Math.Clamp(speedMag / 110, 0.25, 1.35);
      const flare = ent.state === 'INTERACT' ? 1.2 : ent.state === 'EAT' ? 1.09 : 1.0;
      const breath = 1 + Math.sin(ent.phase * 0.55) * 0.015;

      // Articulated 3x Ultra-HD multi-part 2.5D silk motion!
      const bobY = Math.sin(ent.phase * 0.5) * (ent.state === 'REST' ? 1.4 : 3.4);
      const pitchRad = Phaser.Math.Clamp((ent.vy / 145) * 0.24, -0.24, 0.24) * ent.facing;

      ent.container.setPosition(ent.x, ent.y + bobY);
      ent.rigContainer.setScale(ent.baseScale * safeFlip, ent.baseScale * breath);
      ent.rigContainer.setRotation(pitchRad);

      // Authentic 2.5D side-view tail swim: anchored at exact peduncle joint!
      // Horizontal Z-sweep foreshortening (scaleX) + subtle fluid pitch follow-through (no vertical detachment!)
      const tailSweep = Math.sin(ent.phase);
      const tailZ = Math.abs(tailSweep) * (ent.state === 'REST' ? 0.04 : 0.14 * swimBoost);
      const tailFlexRad = tailSweep * (ent.state === 'REST' ? 0.015 : 0.038 * swimBoost);
      ent.tailSprite.setRotation(tailFlexRad);
      ent.tailSprite.setScale(1 - tailZ, flare + wag2 * 0.032);

      // Dorsal & anal silk veils billow organically anchored smoothly onto the spine!
      ent.dorsalSprite.setScale(1 + wag * 0.018, flare + wag2 * 0.042);
      ent.dorsalSprite.setRotation(wag2 * 0.022);

      // Subtle trailing pearl/gold water-glints behind vibrant, rare & Huyền Quang fish!
      if (
        !this.prefs.lowVfx &&
        this.heartParticles.length < 48 &&
        (ent.fish.isHuyenQuang ||
          ent.fish.rarity === Rarity.SSR ||
          ent.fish.rarity === Rarity.UR ||
          ent.fish.colorVibrancy >= 90) &&
        Math.random() < (ent.fish.isHuyenQuang ? 0.08 : 0.025)
      ) {
        this.heartParticles.push({
          x: ent.x - ent.facing * 32 + (Math.random() - 0.5) * 14,
          y: ent.y + (Math.random() - 0.5) * 16,
          vx: -ent.facing * (8 + Math.random() * 10),
          vy: -6 - Math.random() * 10,
          alpha: 0.72,
          size: ent.fish.isHuyenQuang ? 3.8 : 2.6,
          kind: 'STAR',
          color: ent.fish.isHuyenQuang ? 0xffe896 : ent.accentColor,
        });
      }

      // Live undulating 4-pair barbels (whiskers) for Cá Trê Vàng (2x Retina rig coords)
      ent.whiskerGfx.clear();
      if (ent.fish.speciesId === 'vn_ca_tre') {
        const wSpecs: Array<[number, number, number, number, number]> = [
          [124, -4, 174, -34 + wag * 14, 3.6],
          [126, 4, 186, 2 + wag * 16, 4.0],
          [122, 12, 168, 34 - wag * 12, 3.4],
          [112, 18, 150, 50 + wag * 10, 3.0],
        ];
        for (const [x1, y1, x2, y2, lw] of wSpecs) {
          ent.whiskerGfx.lineStyle(lw, ent.accentColor, 0.94);
          ent.whiskerGfx.beginPath();
          ent.whiskerGfx.moveTo(x1, y1);
          ent.whiskerGfx.lineTo((x1 + x2) * 0.52, (y1 + y2) * 0.5 + wag2 * 6);
          ent.whiskerGfx.lineTo(x2, y2);
          ent.whiskerGfx.strokePath();
        }
      }

      // Selection / hover jade halo + Huyền Quang & Thủy Bảo Relic Orbit Aura (zero hazy backdrop fog!)
      const isSelected = this.selectedFishId === ent.fish.fishId;
      ent.haloGfx.clear();

      // 1. Huyền Quang (Shiny Việt) shimmering golden-lotus halo & orbiting stars
      if (ent.fish.isHuyenQuang && !this.prefs.lowVfx) {
        const pulse = 0.55 + 0.45 * Math.sin(this.elapsedSec * 2.8 + ent.phase);
        ent.haloGfx.fillStyle(0xffe999, 0.11 * pulse);
        ent.haloGfx.fillEllipse(0, 0, 134, 76);
        ent.haloGfx.lineStyle(1.4, 0xf8d97c, 0.48 * pulse);
        ent.haloGfx.strokeEllipse(0, 0, 128, 70);
        for (let k = 0; k < 3; k++) {
          const ang = this.elapsedSec * 1.3 + (k * Math.PI * 2) / 3 + ent.phase;
          const sx = Math.cos(ang) * 58;
          const sy = Math.sin(ang) * 28;
          ent.haloGfx.fillStyle(0xfff4c2, 0.85 * pulse);
          ent.haloGfx.fillCircle(sx, sy, 2.6);
        }
      }

      // 2. Equipped Thủy Bảo Relic subtle rotating spirit ring
      if (ent.fish.equippedRelicCode && !this.prefs.lowVfx) {
        const relic = RELIC_MAP[ent.fish.equippedRelicCode];
        const ringColor =
          relic?.rarity === Rarity.UR || relic?.rarity === Rarity.SSR
            ? 0xf4c967
            : relic?.rarity === Rarity.SR
              ? 0x7bc8ff
              : 0x62dfc5;
        const rot = this.elapsedSec * 1.45 + ent.phase;
        ent.haloGfx.lineStyle(1.8, ringColor, 0.62);
        ent.haloGfx.beginPath();
        ent.haloGfx.arc(0, 0, 48, rot, rot + 1.15, false);
        ent.haloGfx.strokePath();
        ent.haloGfx.beginPath();
        ent.haloGfx.arc(0, 0, 48, rot + Math.PI, rot + Math.PI + 1.15, false);
        ent.haloGfx.strokePath();
        ent.haloGfx.fillStyle(ringColor, 0.88);
        ent.haloGfx.fillCircle(Math.cos(rot) * 48, Math.sin(rot) * 48, 2.8);
      }

      if (isSelected || ent.hovered) {
        ent.haloGfx.lineStyle(
          isSelected ? 2.2 : 1.4,
          isSelected ? 0x73cec0 : 0xd5a13e,
          isSelected ? 0.92 : 0.65,
        );
        ent.haloGfx.strokeEllipse(0, 0, 122, 68);
        if (isSelected) {
          ent.haloGfx.fillStyle(0x2b9b8a, 0.12);
          ent.haloGfx.fillEllipse(0, 0, 122, 68);
        }
      }

      ent.nameText.setAlpha(isSelected || ent.hovered ? 1 : 0.78);
    }
  }

  private renderFxAndShadows(dt: number): void {
    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;
    const sandTopY = (w <= 820 ? h * 0.78 : h * 0.84) + 16;

    this.fxGfx.clear();

    // 2.5D Floor Contact Shadows underneath every swimming fish
    if (this.battleMode) {
      for (const bu of this.battleUnits.values()) {
        if (bu.ko) continue;
        const heightRatio = Phaser.Math.Clamp((bu.y - h * 0.12) / (sandTopY - h * 0.12), 0.15, 1);
        const shadowAlpha = 0.1 + heightRatio * 0.25;
        const shadowW = 90 * bu.baseScale * (0.68 + heightRatio * 0.5);
        const shadowH = 12 * (0.65 + heightRatio * 0.45);
        this.fxGfx.fillStyle(0x040f15, shadowAlpha);
        this.fxGfx.fillEllipse(bu.x + bu.recoilX, sandTopY, shadowW, shadowH);
      }
    } else {
      for (const ent of this.fishEntities.values()) {
        const heightRatio = Phaser.Math.Clamp((ent.y - h * 0.12) / (sandTopY - h * 0.12), 0.15, 1);
        const shadowAlpha = 0.08 + heightRatio * 0.24;
        const shadowW = 84 * ent.baseScale * (0.65 + heightRatio * 0.55);
        const shadowH = 11 * (0.65 + heightRatio * 0.45);
        this.fxGfx.fillStyle(0x040f15, shadowAlpha);
        this.fxGfx.fillEllipse(ent.x, sandTopY, shadowW, shadowH);
      }
    }

    // Floating sunlit gold dust motes + rising oxygen bubbles
    if (!this.prefs.lowVfx && this.prefs.graphicsQuality !== 'LOW') {
      const moteCount = this.prefs.graphicsQuality === 'HIGH' ? this.dustMotes.length : 10;
      for (let i = 0; i < moteCount; i++) {
        const m = this.dustMotes[i];
        m.x = (m.x + Math.sin(this.elapsedSec * 0.6 + m.driftPhase) * 6 * dt + w) % w;
        m.y += Math.cos(this.elapsedSec * 0.5 + m.driftPhase) * 4 * dt;
        const pulse = m.alpha * (0.6 + 0.4 * Math.sin(this.elapsedSec * 1.4 + m.driftPhase));
        this.fxGfx.fillStyle(0xf2d388, pulse);
        this.fxGfx.fillCircle(m.x, m.y, m.radius);
      }

      const activeCount = this.prefs.graphicsQuality === 'HIGH' ? this.bubbles.length : 10;
      for (let i = 0; i < activeCount; i++) {
        const b = this.bubbles[i];
        b.y -= b.speed * dt * (this.prefs.reducedMotion ? 0.2 : 1);
        b.x += Math.sin(this.elapsedSec * 2 + b.wobblePhase) * 9 * dt;
        if (b.y < h * 0.1) {
          b.y = sandTopY;
          b.x = Math.random() * w;
        }
        this.fxGfx.lineStyle(1, 0xbef5ee, 0.34);
        this.fxGfx.strokeCircle(b.x, b.y, b.radius);
        this.fxGfx.fillStyle(0xffffff, 0.24);
        this.fxGfx.fillCircle(b.x - b.radius * 0.3, b.y - b.radius * 0.3, b.radius * 0.35);
      }
    }

    // Food pellets & Live Swimming Prey (Tép riu sống & Trùn chỉ uốn lượn!)
    for (const p of this.pellets) {
      if (p.preyKind === 'SHRIMP') {
        const dir = p.vx >= 0 ? 1 : -1;
        const wiggle = Math.sin(p.swimPhase) * 2.2;
        // Translucent curved pink shrimp body + tail fan + long delicate antennae
        this.fxGfx.fillStyle(0xf6a38c, 0.92);
        this.fxGfx.fillEllipse(p.x, p.y, 13, 5.5);
        this.fxGfx.fillStyle(0xffd7c7, 0.85);
        this.fxGfx.fillEllipse(p.x + dir * 2, p.y - 1, 7, 2.4);
        // Shrimp tail flick
        this.fxGfx.fillStyle(0xe87b64, 0.9);
        this.fxGfx.fillTriangle(
          p.x - dir * 6,
          p.y,
          p.x - dir * 11,
          p.y - 3 + wiggle,
          p.x - dir * 11,
          p.y + 3 + wiggle,
        );
        // Tiny black eye & antennae
        this.fxGfx.fillStyle(0x161616, 1);
        this.fxGfx.fillCircle(p.x + dir * 5, p.y - 1.2, 1.2);
        this.fxGfx.lineStyle(1, 0xffd7c7, 0.72);
        this.fxGfx.beginPath();
        this.fxGfx.moveTo(p.x + dir * 6, p.y - 1);
        this.fxGfx.lineTo(p.x + dir * 13, p.y - 4 + wiggle * 0.6);
        this.fxGfx.strokePath();
      } else if (p.preyKind === 'WORM') {
        // Wriggling crimson bloodworm (S-curve segments)
        this.fxGfx.lineStyle(3.2, 0xe05248, 0.95);
        this.fxGfx.beginPath();
        for (let seg = -2; seg <= 2; seg++) {
          const sx = p.x + seg * 3.4;
          const sy = p.y + Math.sin(p.swimPhase + seg * 1.1) * 3.2;
          if (seg === -2) this.fxGfx.moveTo(sx, sy);
          else this.fxGfx.lineTo(sx, sy);
        }
        this.fxGfx.strokePath();
      } else {
        this.fxGfx.fillStyle(p.color, 0.96);
        this.fxGfx.fillCircle(p.x, p.y, 4.2);
        this.fxGfx.lineStyle(1, 0xfff8e6, 0.55);
        this.fxGfx.strokeCircle(p.x, p.y, 4.2);
      }
    }

    // Phase 7 (Pack 2): Live 2.5D Tank Hardware (LED Light Bar, Air Stone Bubble Column, Ceramic Waterfall Filter!)
    const equip = this.aquarium?.environment.equipment;
    if (equip && !this.battleMode) {
      // 1. Slim Top Aquatic LED Bar + Tinted Spectrum Cone
      if (equip.ledMode !== 'OFF') {
        const ledColor =
          equip.ledMode === 'LOTUS_PINK'
            ? 0xff9ec4
            : equip.ledMode === 'MOON_CYAN'
              ? 0x6ce8ff
              : 0xfff3d4;
        const barW = Math.min(w * 0.52, 520);
        const barX = (w - barW) * 0.5;
        this.fxGfx.fillStyle(0x13282e, 0.88);
        this.fxGfx.fillRoundedRect(barX, 4, barW, 8, 4);
        this.fxGfx.fillStyle(ledColor, 0.92);
        this.fxGfx.fillRoundedRect(barX + 12, 9, barW - 24, 3, 2);
        if (!this.prefs.lowVfx && equip.ledMode !== 'NATURAL') {
          this.fxGfx.fillStyle(ledColor, 0.055);
          this.fxGfx.beginPath();
          this.fxGfx.moveTo(barX + 20, 12);
          this.fxGfx.lineTo(barX + barW - 20, 12);
          this.fxGfx.lineTo(barX + barW + 90, h * 0.85);
          this.fxGfx.lineTo(barX - 90, h * 0.85);
          this.fxGfx.closePath();
          this.fxGfx.fillPath();
        }
      }

      // 2. Ceramic Air Stone Diffuser + Live Micro-Oxygen Bubble Column
      if (equip.airStoneLevel > 0) {
        const ax = w * 0.89;
        const ay = sandTopY - 4;
        this.fxGfx.fillStyle(0x5b7c80, 0.95);
        this.fxGfx.fillRoundedRect(ax - 16, ay - 6, 32, 12, 5);
        this.fxGfx.lineStyle(1.4, 0xbef5ee, 0.78);
        this.fxGfx.strokeRoundedRect(ax - 16, ay - 6, 32, 12, 5);
        const streamCount = 6 + equip.airStoneLevel * 5;
        for (let i = 0; i < streamCount; i++) {
          const frac = (this.elapsedSec * (0.42 + equip.airStoneLevel * 0.08) + i / streamCount) % 1;
          const by = lerp(ay - 8, h * 0.105, frac);
          const bx = ax + Math.sin(this.elapsedSec * 5 + i * 1.7) * (5 + frac * 14);
          const br = 1.6 + ((i * 7) % 3) * 0.85;
          this.fxGfx.lineStyle(1.1, 0xcffcf6, 0.62 * (1 - frac * 0.35));
          this.fxGfx.strokeCircle(bx, by, br);
        }
      }

      // 3. Chu Đậu Ceramic Waterfall Outflow Filter (Top-Left cascading stream + surface bubbles)
      if (equip.waterfallLevel > 0) {
        const fx = w * 0.12;
        const topY = h * 0.088;
        this.fxGfx.fillStyle(0x28565d, 0.94);
        this.fxGfx.fillRoundedRect(fx - 26, topY - 14, 52, 16, 5);
        this.fxGfx.lineStyle(1.5, 0x9ef0e2, 0.75);
        this.fxGfx.strokeRoundedRect(fx - 26, topY - 14, 52, 16, 5);
        const streamW = 14 + equip.waterfallLevel * 5;
        const shimmer = 0.32 + 0.14 * Math.sin(this.elapsedSec * 9);
        this.fxGfx.fillStyle(0xaef5ec, shimmer);
        this.fxGfx.fillRoundedRect(fx - streamW * 0.5, topY + 1, streamW, 24 + equip.waterfallLevel * 4, 4);
        for (let k = 0; k < 3 + equip.waterfallLevel; k++) {
          const f = (this.elapsedSec * 2.2 + k * 0.3) % 1;
          const rx = fx + Math.sin(k * 2.1 + this.elapsedSec * 4) * (streamW * 0.85);
          const ry = topY + 24 + f * 32;
          this.fxGfx.lineStyle(1.1, 0xd8fff9, (1 - f) * 0.65);
          this.fxGfx.strokeCircle(rx, ry, 2.2 + f * 2);
        }
      }
    }

    // Water surface ripples
    for (const r of this.ripples) {
      r.radius += 62 * dt;
      r.alpha = Math.max(0, r.alpha - 0.85 * dt);
      this.fxGfx.lineStyle(1.6, 0x9ceae0, r.alpha);
      this.fxGfx.strokeEllipse(r.x, r.y, r.radius * 2, r.radius * 0.65);
    }
    this.ripples = this.ripples.filter((r) => r.alpha > 0.02 && r.radius < r.maxRadius);

    // Clean water refreshing flash shimmer
    if (this.cleanFlashAlpha > 0.01) {
      this.fxGfx.fillStyle(0x7be0d2, this.cleanFlashAlpha * 0.35);
      this.fxGfx.fillRect(0, h * 0.095, w, h);
      this.cleanFlashAlpha = Math.max(0, this.cleanFlashAlpha - dt * 0.65);
    }

    // Phase 5: Monsoon Raindrops & Night Fireflies above the water meniscus!
    const meniscusY = h * 0.095;
    if (this.weather === 'RAIN' && !this.prefs.lowVfx) {
      this.fxGfx.lineStyle(1.3, 0xc9ecf5, 0.45);
      for (const rd of this.raindrops) {
        rd.y += rd.vy * dt;
        rd.x -= rd.vy * 0.18 * dt;
        if (rd.y >= meniscusY + 4) {
          if (Math.random() < 0.22 && this.ripples.length < 18) {
            this.ripples.push({ x: rd.x, y: meniscusY + 3, radius: 3, maxRadius: 22, alpha: 0.42 });
          }
          rd.y = -12 - Math.random() * 24;
          rd.x = Math.random() * (w + 120);
        }
        this.fxGfx.beginPath();
        this.fxGfx.moveTo(rd.x, rd.y);
        this.fxGfx.lineTo(rd.x - rd.len * 0.18, rd.y + rd.len);
        this.fxGfx.strokePath();
      }
    }

    if (this.resolveEffectiveTime() === 'NIGHT' && !this.prefs.lowVfx) {
      for (const ff of this.fireflies) {
        ff.x = (ff.x + Math.sin(this.elapsedSec * 0.9 + ff.phase) * 14 * dt + w) % w;
        const fy = ff.y + Math.cos(this.elapsedSec * 1.4 + ff.phase) * 4;
        const glow = 0.25 + 0.65 * Math.abs(Math.sin(this.elapsedSec * 2.1 + ff.phase));
        this.fxGfx.fillStyle(0xffe787, glow);
        this.fxGfx.fillCircle(ff.x, fy, ff.radius);
        this.fxGfx.fillStyle(0xfff8cf, glow * 0.45);
        this.fxGfx.fillCircle(ff.x, fy, ff.radius * 2.4);
      }
    }
  }

  // ============================================================================
  // PHASE 5: DIRECT DRAG-AND-DROP DECOR, FLOATING EGG NESTS & PHOTO STUDIO
  // ============================================================================

  private clearDecorDragHandles(): void {
    for (const h of this.decorDragHandles) h.destroy(true);
    this.decorDragHandles = [];
  }

  private rebuildDecorDragHandles(): void {
    this.clearDecorDragHandles();
    if (!this.decorEditMode || !this.aquarium || this.battleMode) return;

    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;
    const sandTopY = w <= 820 ? h * 0.78 : h * 0.84;
    const decorList =
      this.aquarium.environment.decor.length > 0
        ? this.aquarium.environment.decor.map((d) => ({ ...d }))
        : [
            { code: 'decor_lua_tram', vnName: 'Lũa Tràm Cổ Thụ', x: 0.23, y: 0.84 },
            { code: 'decor_chum_chu_dau', vnName: 'Chum Gốm Chu Đậu', x: 0.65, y: 0.84 },
          ];

    decorList.forEach((item, idx) => {
      const startX = w * Phaser.Math.Clamp(item.x, 0.08, 0.92);
      const startY = item.code === 'decor_sen_hong_mini' || item.code === 'decor_den_thuy_mac'
        ? h * 0.14
        : sandTopY - 34;

      const handle = this.add.container(startX, startY).setDepth(34);
      const bg = this.add.graphics();
      const label = this.add
        .text(0, 0, `↔ ${item.vnName}`, {
          fontFamily: '"Be Vietnam Pro", sans-serif',
          fontSize: '11.5px',
          fontStyle: '700',
          color: '#e8fcf8',
          padding: { left: 8, right: 8, top: 4, bottom: 4 },
        })
        .setOrigin(0.5);

      const bw = Math.max(94, label.width + 10);
      const bh = 28;
      bg.fillStyle(0x09242e, 0.92);
      bg.lineStyle(1.6, 0x73cec0, 0.92);
      bg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 12);
      bg.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, 12);
      handle.add([bg, label]);
      handle.setSize(bw, bh);
      handle.setInteractive({ draggable: true, useHandCursor: true });
      this.input.setDraggable(handle);

      handle.on('drag', (_pointer: Phaser.Input.Pointer, dragX: number) => {
        const clampedX = Phaser.Math.Clamp(dragX, w * 0.08, w * 0.92);
        handle.x = clampedX;
        decorList[idx] = { ...decorList[idx], x: Number((clampedX / w).toFixed(3)) };
        if (this.aquarium) {
          this.aquarium = {
            ...this.aquarium,
            environment: { ...this.aquarium.environment, decor: decorList.map((d) => ({ ...d })) },
          };
          this.drawStaticLayers();
        }
      });

      handle.on('dragend', () => {
        aquariumBus.emit('DECOR_DRAGGED', {
          decor: decorList.map((d) => ({ code: d.code, x: d.x, y: d.y })),
        });
      });

      this.decorDragHandles.push(handle);
    });
  }

  private clearEggNestVisuals(): void {
    for (const c of this.eggNestContainers) c.destroy(true);
    this.eggNestContainers = [];
  }

  private rebuildEggNestVisuals(): void {
    this.clearEggNestVisuals();
    if (this.battleMode || this.activeNests.length === 0) return;

    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;
    const meniscusY = h * 0.095;

    this.activeNests.forEach((nest, idx) => {
      const nx = w * (0.28 + idx * 0.16);
      const ny = meniscusY + 28;
      const c = this.add.container(nx, ny).setDepth(26);
      const g = this.add.graphics();
      // Shimmering Vietnamese bubble nest with pearl eggs!
      g.fillStyle(0xbef5ee, 0.34);
      g.fillEllipse(0, 0, 74, 24);
      g.lineStyle(1.4, nest.readyToHatch ? 0xf5cb78 : 0x73cec0, 0.9);
      g.strokeEllipse(0, 0, 74, 24);
      for (let e = -2; e <= 2; e++) {
        g.fillStyle(nest.readyToHatch ? 0xffe49c : 0xeefbf8, 0.92);
        g.fillCircle(e * 9, (e % 2) * 3, 4.2);
      }

      const txt = this.add
        .text(0, 22, nest.readyToHatch ? `✨ Nở ${nest.speciesVnName}!` : `🥚 Ấp ${nest.secondsRemaining}s`, {
          fontFamily: '"Be Vietnam Pro", sans-serif',
          fontSize: '11px',
          fontStyle: '700',
          color: nest.readyToHatch ? '#ffe28c' : '#d5f7f1',
          stroke: '#06151c',
          strokeThickness: 3,
        })
        .setOrigin(0.5);

      c.add([g, txt]);
      c.setSize(86, 48);
      c.setInteractive({ useHandCursor: true });
      c.on('pointerdown', () => {
        aquariumBus.emit('EGG_NEST_CLICKED', { recordId: nest.recordId });
      });
      this.eggNestContainers.push(c);
    });
  }

  private captureTankPhoto(tankName: string): void {
    this.game.renderer.snapshot((img) => {
      if (!(img instanceof HTMLImageElement)) return;
      const canvas = document.createElement('canvas');
      canvas.width = img.width || 1280;
      canvas.height = img.height || 720;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      // Authentic crimson Vietnamese ink seal + subtle golden title strip
      const pad = 22;
      ctx.fillStyle = 'rgba(7, 22, 29, 0.72)';
      ctx.fillRect(pad, canvas.height - 64, 340, 44);
      ctx.strokeStyle = 'rgba(213, 161, 62, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(pad, canvas.height - 64, 340, 44);

      // Crimson calligraphy seal square
      ctx.fillStyle = '#b9382c';
      ctx.fillRect(pad + 8, canvas.height - 56, 28, 28);
      ctx.fillStyle = '#fff5e4';
      ctx.font = 'bold 11px serif';
      ctx.textAlign = 'center';
      ctx.fillText('TỘC', pad + 22, canvas.height - 38);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#f8e6bd';
      ctx.font = 'bold 16px Georgia, serif';
      ctx.fillText(`THỦY TỘC · ${tankName}`, pad + 46, canvas.height - 37);

      aquariumBus.emit('PHOTO_CAPTURED', {
        dataUrl: canvas.toDataURL('image/png'),
        tankName,
      });
    });
  }

  // ============================================================================
  // PHASE 6: GLASS TAP, DIRECT PETTING, FISH WASTE + SIPHON, ALGAE + SCRAPER
  // ============================================================================

  private handleGlassTap(x: number, y: number): void {
    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;

    // Concentric twin glass-tap ripples
    this.ripples.push({ x, y, radius: 4, maxRadius: 46, alpha: 0.65 });
    this.ripples.push({ x, y, radius: 10, maxRadius: 68, alpha: 0.4 });
    aquariumBus.emit('GLASS_TAPPED', { x, y });

    // Personality-driven observable fish reactions within 320px!
    for (const ent of this.fishEntities.values()) {
      const dist = Phaser.Math.Distance.Between(ent.x, ent.y, x, y);
      if (dist > 320) continue;
      const bounds = this.getSwimBounds(ent.swimLayer);
      const pid = ent.fish.personality.primaryPersonalityId;

      if (pid === PersonalityId.SHY || pid === PersonalityId.ALERT) {
        ent.state = 'SWIM';
        ent.retargetMs = 2400;
        ent.targetX = ent.x < x ? Math.max(w * 0.1, ent.x - 165) : Math.min(w * 0.9, ent.x + 165);
        ent.targetY = Phaser.Math.Clamp(bounds.maxY - 12, bounds.minY, bounds.maxY);
        this.showEmotionBubble(ent, '😳 Giật mình!', 1700);
      } else if (
        pid === PersonalityId.CURIOUS ||
        pid === PersonalityId.FRIENDLY ||
        pid === PersonalityId.INTELLIGENT
      ) {
        ent.state = 'INTERACT';
        ent.stateTimerMs = 1500;
        ent.targetX = Phaser.Math.Clamp(x + (Math.random() - 0.5) * 44, w * 0.14, w * 0.86);
        ent.targetY = Phaser.Math.Clamp(y, bounds.minY, bounds.maxY);
        this.showEmotionBubble(ent, pid === PersonalityId.FRIENDLY ? '✨ Chào chủ!' : '👀 Tò mò!', 1800);
      } else if (
        pid === PersonalityId.AGGRESSIVE ||
        pid === PersonalityId.TERRITORIAL ||
        pid === PersonalityId.PROUD
      ) {
        ent.state = 'INTERACT';
        ent.stateTimerMs = 1700;
        ent.targetX = Phaser.Math.Clamp(lerp(ent.x, x, 0.55), w * 0.14, w * 0.86);
        ent.targetY = Phaser.Math.Clamp(lerp(ent.y, y, 0.45), bounds.minY, bounds.maxY);
        this.showEmotionBubble(ent, pid === PersonalityId.PROUD ? '👑 Khoe vây!' : '🔥 Phồng mang!', 1850);
      } else if (pid === PersonalityId.GLUTTONOUS) {
        ent.state = 'SWIM';
        ent.retargetMs = 2100;
        ent.targetX = Phaser.Math.Clamp(x, w * 0.14, w * 0.86);
        ent.targetY = Math.max(bounds.minY, h * 0.22);
        this.showEmotionBubble(ent, '🍽 Cho ăn đi!', 1800);
      }
    }
  }

  private spawnHeartBurst(x: number, y: number): void {
    const count = this.prefs.lowVfx ? 4 : 9;
    for (let i = 0; i < count; i++) {
      this.heartParticles.push({
        x: x + (Math.random() - 0.5) * 38,
        y: y - 10 + (Math.random() - 0.5) * 18,
        vx: (Math.random() - 0.5) * 28,
        vy: -32 - Math.random() * 26,
        alpha: 0.96,
        size: 5 + Math.random() * 3.5,
        kind: i % 3 === 0 ? 'STAR' : 'HEART',
        color: i % 3 === 0 ? 0xf8d97c : 0xf27d6b,
      });
    }
  }

  private emitGrimeStats(): void {
    aquariumBus.emit('TANK_GRIME_STATS', {
      wasteCount: this.wastePellets.filter((w) => !w.sucked).length,
      algaeCount: this.algaePatches.filter((a) => a.hp > 0).length,
      overgrowthCount: this.plants.filter((p) => p.overgrown).length,
    });
  }

  private seedGrimeForAquarium(aq: AquariumDetailDto): void {
    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;
    const sandTopY = w <= 820 ? h * 0.78 : h * 0.84;

    // 1. Seed subtle organic fish waste resting naturally on the gravel bed
    const wasteCount = Math.max(4, Math.min(10, Math.round((100 - aq.environment.cleanliness) / 8) + 4));
    this.wastePellets = [];
    for (let i = 0; i < wasteCount; i++) {
      const wx = w * (0.14 + ((i * 0.137 + Math.random() * 0.08) % 0.72));
      const wy = sandTopY + 6 + Math.random() * 18;
      this.wastePellets.push({
        id: this.nextGrimeId++,
        x: wx,
        y: wy,
        vx: 0,
        vy: 0,
        len: 7 + Math.random() * 4.5,
        rot: (Math.random() - 0.5) * 0.8,
        settled: true,
        sucked: false,
        suckProgress: 0,
      });
    }

    // 2. Seed natural watercolor glass algae patches around edges & lower corners (keeping center clear!)
    const algaeAnchors: Array<[number, number]> = [
      [0.12, 0.28],
      [0.88, 0.30],
      [0.14, 0.64],
      [0.86, 0.62],
      [0.26, 0.75],
      [0.74, 0.74],
      [0.20, 0.46],
      [0.82, 0.47],
    ];
    const algaeCount = Math.max(4, Math.min(8, Math.round((100 - aq.environment.waterQuality) / 10) + 4));
    this.algaePatches = [];
    for (let i = 0; i < algaeCount; i++) {
      const [nx, ny] = algaeAnchors[i % algaeAnchors.length];
      this.algaePatches.push(this.createAlgaePatch(nx, ny, w, h));
    }

    this.emitGrimeStats();
  }

  private createAlgaePatch(normX: number, normY: number, w: number, h: number): AlgaePatchEntity {
    const radius = 34 + Math.random() * 16;
    const blobs: AlgaeBlob[] = [];
    const greens = [0x3c7d52, 0x4b9460, 0x2f6944, 0x5ca669];
    for (let b = 0; b < 7; b++) {
      const ang = (b / 7) * Math.PI * 2 + Math.random() * 0.5;
      const dist = (0.18 + Math.random() * 0.58) * radius;
      blobs.push({
        ox: Math.cos(ang) * dist,
        oy: Math.sin(ang) * dist * 0.82,
        r: 11 + Math.random() * 14,
        color: greens[b % greens.length],
      });
    }
    return {
      id: this.nextGrimeId++,
      normX,
      normY,
      x: w * normX,
      y: h * normY,
      radius,
      hp: 100,
      maxHp: 100,
      blobs,
    };
  }

  private repositionGrimeOnResize(): void {
    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;
    const sandTopY = w <= 820 ? h * 0.78 : h * 0.84;
    for (const wp of this.wastePellets) {
      wp.x = Phaser.Math.Clamp(wp.x, w * 0.1, w * 0.9);
      if (wp.settled) wp.y = sandTopY + 8 + (wp.id % 14);
    }
    for (const al of this.algaePatches) {
      al.x = w * al.normX;
      al.y = h * al.normY;
    }
  }

  private spawnWastePelletFrom(x: number, y: number): void {
    this.wastePellets.push({
      id: this.nextGrimeId++,
      x,
      y,
      vx: (Math.random() - 0.5) * 12,
      vy: 24 + Math.random() * 14,
      len: 7 + Math.random() * 4,
      rot: (Math.random() - 0.5) * 0.9,
      settled: false,
      sucked: false,
      suckProgress: 0,
    });
    this.emitGrimeStats();
  }

  private applySiphonAt(x: number, y: number, clicked: boolean): void {
    const pullRadius = clicked ? 88 : 66;
    let newlySucked = 0;
    for (const wp of this.wastePellets) {
      if (wp.sucked) continue;
      const d = Phaser.Math.Distance.Between(wp.x, wp.y, x, y);
      if (d <= pullRadius) {
        wp.sucked = true;
        wp.settled = false;
        wp.suckProgress = 0.01;
        newlySucked++;
        // Upward suction micro-bubbles!
        for (let b = 0; b < 3; b++) {
          this.heartParticles.push({
            x: wp.x + (Math.random() - 0.5) * 14,
            y: wp.y,
            vx: (x - wp.x) * 1.4,
            vy: -95 - Math.random() * 55,
            alpha: 0.85,
            size: 2.8 + Math.random() * 2.2,
            kind: 'FOAM',
            color: 0xaef5ea,
          });
        }
      }
    }
    if (newlySucked > 0) {
      this.pendingSiphonCount += newlySucked;
      this.cleanFlushTimerMs = 520;
      this.emitGrimeStats();
      if (this.wastePellets.every((w) => w.sucked)) {
        this.flushManualCleanQueue();
      }
    }
  }

  private applyScraperAt(x: number, y: number, clicked: boolean): void {
    const scrubRadius = clicked ? 82 : 68;
    const damage = clicked ? 70 : 12;
    let clearedNow = 0;

    for (const al of this.algaePatches) {
      if (al.hp <= 0) continue;
      const d = Phaser.Math.Distance.Between(al.x, al.y, x, y);
      if (d <= scrubRadius + al.radius * 0.45) {
        al.hp = Math.max(0, al.hp - damage);
        // Spawn crisp soapy clean bubbles under sponge
        if (Math.random() < (clicked ? 0.95 : 0.45)) {
          this.heartParticles.push({
            x: x + (Math.random() - 0.5) * 26,
            y: y + (Math.random() - 0.5) * 20,
            vx: (Math.random() - 0.5) * 32,
            vy: -24 - Math.random() * 24,
            alpha: 0.9,
            size: 3.4 + Math.random() * 3,
            kind: 'FOAM',
            color: 0xd9fff5,
          });
        }
        if (al.hp <= 0) {
          clearedNow++;
          // Bright glass-clean sparkle burst!
          for (let s = 0; s < 5; s++) {
            this.heartParticles.push({
              x: al.x + (Math.random() - 0.5) * 28,
              y: al.y + (Math.random() - 0.5) * 22,
              vx: (Math.random() - 0.5) * 44,
              vy: -30 - Math.random() * 35,
              alpha: 0.95,
              size: 5.2,
              kind: 'STAR',
              color: 0xb7fff0,
            });
          }
          this.ripples.push({ x: al.x, y: al.y, radius: 6, maxRadius: 42, alpha: 0.58 });
        }
      }
    }

    if (clearedNow > 0) {
      this.algaePatches = this.algaePatches.filter((a) => a.hp > 0);
      this.pendingScraperCount += clearedNow;
      this.cleanFlushTimerMs = 520;
      this.emitGrimeStats();
      if (this.algaePatches.length === 0) {
        this.flushManualCleanQueue();
      }
    }
  }

  private applyShearsAt(x: number, y: number, clicked: boolean): void {
    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;
    const sandTopY = w <= 820 ? h * 0.79 : h * 0.85;
    const snipRadius = clicked ? 84 : 58;
    let snippedNow = 0;

    for (const p of this.plants) {
      if (!p.overgrown) continue;
      const tipX = w * p.normX;
      const tipY = sandTopY - h * (p.heightFrac + p.growthBonusFrac);
      const d = Phaser.Math.Distance.Between(tipX, tipY, x, y);
      if (d <= snipRadius) {
        p.overgrown = false;
        p.growthBonusFrac = 0;
        snippedNow += 1;
        // Fluttering clipped emerald leaf sparkles!
        for (let k = 0; k < 6; k++) {
          this.heartParticles.push({
            x: tipX + (Math.random() - 0.5) * 32,
            y: tipY + (Math.random() - 0.5) * 18,
            vx: (Math.random() - 0.5) * 48,
            vy: -36 - Math.random() * 28,
            alpha: 0.95,
            size: 4.5 + Math.random() * 2.5,
            kind: 'STAR',
            color: 0x7ef5b5,
          });
        }
        this.ripples.push({ x: tipX, y: tipY, radius: 6, maxRadius: 38, alpha: 0.55 });
      }
    }

    if (snippedNow > 0) {
      this.pendingShearsCount += snippedNow;
      this.cleanFlushTimerMs = 520;
      this.emitGrimeStats();
      if (this.plants.every((p) => !p.overgrown)) {
        this.flushManualCleanQueue();
      }
    }
  }

  private flushManualCleanQueue(): void {
    if (this.pendingSiphonCount > 0) {
      const units = this.pendingSiphonCount;
      this.pendingSiphonCount = 0;
      aquariumBus.emit('MANUAL_CLEAN_PROGRESS', { tool: 'SIPHON', unitsCleaned: units });
    }
    if (this.pendingScraperCount > 0) {
      const units = this.pendingScraperCount;
      this.pendingScraperCount = 0;
      aquariumBus.emit('MANUAL_CLEAN_PROGRESS', { tool: 'SCRAPER', unitsCleaned: units });
    }
    if (this.pendingShearsCount > 0) {
      const units = this.pendingShearsCount;
      this.pendingShearsCount = 0;
      aquariumBus.emit('MANUAL_CLEAN_PROGRESS', { tool: 'SHEARS', unitsCleaned: units });
    }
    this.cleanFlushTimerMs = 0;
  }

  private updateWasteAndAlgae(dt: number, deltaMs: number): void {
    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;
    const sandTopY = w <= 820 ? h * 0.78 : h * 0.84;

    // Periodic natural biological waste & slow algae growth while watching live tank
    if (this.fishEntities.size > 0) {
      this.wasteAutoTimerMs -= deltaMs;
      if (this.wasteAutoTimerMs <= 0) {
        this.wasteAutoTimerMs = 17000 + Math.random() * 9000;
        if (this.wastePellets.length < 10) {
          const list = Array.from(this.fishEntities.values());
          const pick = list[Math.floor(Math.random() * list.length)];
          if (pick) this.spawnWastePelletFrom(pick.x - pick.facing * 22, pick.y + 8);
        }
      }

      this.algaeAutoTimerMs -= deltaMs;
      if (this.algaeAutoTimerMs <= 0) {
        this.algaeAutoTimerMs = 45000;
        if (this.algaePatches.length < 6) {
          const edgeX = Math.random() < 0.5 ? 0.1 + Math.random() * 0.14 : 0.76 + Math.random() * 0.14;
          const edgeY = 0.25 + Math.random() * 0.52;
          this.algaePatches.push(this.createAlgaePatch(edgeX, edgeY, w, h));
          this.emitGrimeStats();
        }
      }

      this.plantGrowTimerMs -= deltaMs;
      if (this.plantGrowTimerMs <= 0) {
        this.plantGrowTimerMs = 38000;
        const unGrown = this.plants.filter((p) => !p.overgrown);
        if (unGrown.length > 0) {
          const pick = unGrown[Math.floor(Math.random() * unGrown.length)];
          pick.overgrown = true;
          pick.growthBonusFrac = 0.08 + Math.random() * 0.04;
          this.emitGrimeStats();
        }
      }
    }

    // Active continuous tool sweep (works smoothly on hover/drag AND touch-drag!)
    if (this.activeTool === 'SIPHON' && this.pointerActiveMs > 0) {
      this.applySiphonAt(this.pointerX, this.pointerY, false);
    } else if (this.activeTool === 'SCRAPER' && (this.isPointerDown || this.pointerActiveMs > 0)) {
      this.applyScraperAt(this.pointerX, this.pointerY, false);
    } else if (this.activeTool === 'SHEARS' && this.isPointerDown) {
      this.applyShearsAt(this.pointerX, this.pointerY, false);
    }

    if (this.cleanFlushTimerMs > 0) {
      this.cleanFlushTimerMs -= deltaMs;
      if (this.cleanFlushTimerMs <= 0) {
        this.flushManualCleanQueue();
      }
    }

    // Physics for fish waste pellets (gentle sinking -> resting on gravel -> sucked up siphon tube!)
    for (const wp of this.wastePellets) {
      if (wp.sucked) {
        wp.suckProgress += dt * 2.5;
        const nozzleX = this.pointerX > 0 ? this.pointerX : w * 0.5;
        const targetY = Math.max(h * 0.06, (this.pointerY > 0 ? this.pointerY : h * 0.7) - 180);
        wp.x = lerp(wp.x, nozzleX, Math.min(1, dt * 11));
        wp.y = lerp(wp.y, targetY, Math.min(1, dt * 6));
      } else if (!wp.settled) {
        wp.x += wp.vx * dt + Math.sin(this.elapsedSec * 2 + wp.id) * 4 * dt;
        wp.y += wp.vy * dt;
        const settleY = sandTopY + 7 + (wp.id % 15);
        if (wp.y >= settleY) {
          wp.y = settleY;
          wp.settled = true;
        }
      }
    }
    this.wastePellets = this.wastePellets.filter((wp) => !wp.sucked || wp.suckProgress < 1);

    // Heart, foam & sparkle particle updates
    for (const pt of this.heartParticles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.alpha = Math.max(0, pt.alpha - dt * 1.15);
    }
    this.heartParticles = this.heartParticles.filter((pt) => pt.alpha > 0.03);
  }

  private renderMaintenanceToolsAndGrime(_dt: number): void {
    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;
    const g = this.grimeToolGfx;
    g.clear();

    // 1. Render organic fish waste pellets on the gravel bottom
    for (const wp of this.wastePellets) {
      const alpha = wp.sucked ? Math.max(0.15, 1 - wp.suckProgress) : 0.88;
      const cos = Math.cos(wp.rot);
      const sin = Math.sin(wp.rot);
      const half = wp.len * 0.5;
      g.lineStyle(4.2, 0x4b3b27, alpha);
      g.beginPath();
      g.moveTo(wp.x - cos * half, wp.y - sin * half);
      g.lineTo(wp.x + cos * half, wp.y + sin * half);
      g.strokePath();
      g.lineStyle(1.8, 0x6f5a3e, alpha * 0.85);
      g.beginPath();
      g.moveTo(wp.x - cos * (half * 0.7), wp.y - sin * (half * 0.7) - 0.8);
      g.lineTo(wp.x + cos * (half * 0.7), wp.y + sin * (half * 0.7) - 0.8);
      g.strokePath();
      // Subtle amber glow cue when Siphon tool is active so pellets are easy to spot!
      if (this.activeTool === 'SIPHON' && !wp.sucked) {
        const pulse = 0.35 + 0.35 * Math.sin(this.elapsedSec * 4 + wp.id);
        g.lineStyle(1.2, 0x8ef2e2, pulse);
        g.strokeCircle(wp.x, wp.y, 10);
      }
    }

    // 2. Render natural watercolor green algae patches clinging to glass corners/edges
    for (const al of this.algaePatches) {
      const ratio = Phaser.Math.Clamp(al.hp / al.maxHp, 0, 1);
      if (ratio <= 0.02) continue;
      for (const blob of al.blobs) {
        g.fillStyle(blob.color, 0.34 * ratio);
        g.fillCircle(al.x + blob.ox, al.y + blob.oy, blob.r * (0.75 + 0.25 * ratio));
      }
      if (this.activeTool === 'SCRAPER') {
        const pulse = 0.32 + 0.3 * Math.sin(this.elapsedSec * 3.8 + al.id);
        g.lineStyle(1.3, 0xa8f5bc, pulse * ratio);
        g.strokeCircle(al.x, al.y, al.radius * 0.95);
      }
    }

    // 3. Render floating Hearts, Cleaning Foam & Glass-Shine Sparkles
    for (const pt of this.heartParticles) {
      if (pt.kind === 'FOAM') {
        g.lineStyle(1.3, pt.color, pt.alpha);
        g.strokeCircle(pt.x, pt.y, pt.size);
        g.fillStyle(0xffffff, pt.alpha * 0.35);
        g.fillCircle(pt.x - pt.size * 0.25, pt.y - pt.size * 0.25, pt.size * 0.4);
      } else if (pt.kind === 'STAR') {
        g.lineStyle(1.8, pt.color, pt.alpha);
        g.beginPath();
        g.moveTo(pt.x - pt.size, pt.y);
        g.lineTo(pt.x + pt.size, pt.y);
        g.moveTo(pt.x, pt.y - pt.size);
        g.lineTo(pt.x, pt.y + pt.size);
        g.strokePath();
      } else {
        // Stylized coral heart
        const s = pt.size * 0.65;
        g.fillStyle(pt.color, pt.alpha);
        g.fillCircle(pt.x - s * 0.55, pt.y - s * 0.3, s * 0.68);
        g.fillCircle(pt.x + s * 0.55, pt.y - s * 0.3, s * 0.68);
        g.fillTriangle(pt.x - s * 1.2, pt.y - s * 0.05, pt.x + s * 1.2, pt.y - s * 0.05, pt.x, pt.y + s * 1.25);
      }
    }

    // 4. Render 2.5D Interactive SIPHON TUBE ("Ống hút cặn") when selected!
    if (this.activeTool === 'SIPHON') {
      const tx = Phaser.Math.Clamp(this.pointerX > 0 ? this.pointerX : w * 0.5, 42, w - 42);
      const ty = Phaser.Math.Clamp(this.pointerY > 0 ? this.pointerY : h * 0.72, h * 0.16, h * 0.92);
      const tubeTopY = Math.max(h * 0.06, ty - 148);

      // Flexible siphon hose curving smoothly up to the top-right tank edge
      g.lineStyle(10, 0x164a56, 0.72);
      g.beginPath();
      g.moveTo(tx, tubeTopY);
      g.lineTo(tx + 36, Math.max(0, tubeTopY - 70));
      g.lineTo(Math.min(w, tx + 135), 0);
      g.strokePath();
      g.lineStyle(4, 0x8aeae0, 0.42);
      g.beginPath();
      g.moveTo(tx, tubeTopY);
      g.lineTo(tx + 36, Math.max(0, tubeTopY - 70));
      g.lineTo(Math.min(w, tx + 135), 0);
      g.strokePath();

      // Translucent glass-jade cylinder bell
      g.fillStyle(0x73cec0, 0.22);
      g.fillRoundedRect(tx - 16, tubeTopY, 32, ty - tubeTopY, 6);
      g.lineStyle(2.2, 0x9ef5e8, 0.88);
      g.strokeRoundedRect(tx - 16, tubeTopY, 32, ty - tubeTopY, 6);
      // Glass specular highlight stripe
      g.lineStyle(2, 0xffffff, 0.42);
      g.beginPath();
      g.moveTo(tx - 9, tubeTopY + 8);
      g.lineTo(tx - 9, ty - 8);
      g.strokePath();

      // Ceramic jade collar & nozzle rim
      g.fillStyle(0x2b9b8a, 0.95);
      g.fillRoundedRect(tx - 19, tubeTopY - 4, 38, 12, 4);
      g.lineStyle(2.4, 0xd5a13e, 0.9);
      g.strokeEllipse(tx, ty, 36, 11);

      // Live suction vortex waves underneath nozzle
      const vortexR = 16 + ((this.elapsedSec * 42) % 28);
      g.lineStyle(1.8, 0x9ef5e8, Math.max(0.15, 0.85 - vortexR / 50));
      g.strokeEllipse(tx, ty + 4, vortexR * 2, vortexR * 0.55);

      // Rising suction bubbles inside the clear glass siphon cylinder!
      for (let i = 0; i < 4; i++) {
        const frac = (this.elapsedSec * 1.6 + i * 0.25) % 1;
        const by = lerp(ty - 10, tubeTopY + 12, frac);
        const bx = tx + Math.sin(this.elapsedSec * 7 + i * 2) * 6;
        g.lineStyle(1.2, 0xd4fff7, 0.72);
        g.strokeCircle(bx, by, 2.4 + (i % 2));
      }
    }

    // 5. Render 2.5D Interactive ALGAE SCRAPER / SPONGE ("Bọt biển lau rêu") when selected!
    if (this.activeTool === 'SCRAPER') {
      const sx = Phaser.Math.Clamp(this.pointerX > 0 ? this.pointerX : w * 0.5, 42, w - 42);
      const sy = Phaser.Math.Clamp(this.pointerY > 0 ? this.pointerY : h * 0.48, h * 0.14, h * 0.88);
      const wobble = this.isPointerDown ? Math.sin(this.elapsedSec * 24) * 0.12 : 0;

      // Soft contact glow ring showing scrubbing zone
      g.lineStyle(1.5, 0xb7fff0, 0.48);
      g.strokeCircle(sx, sy, 48);

      // Warm trầm-wood ergonomic handle
      g.fillStyle(0x6e472b, 0.96);
      g.fillRoundedRect(sx - 28, sy - 20 + wobble * 12, 56, 16, 7);
      g.lineStyle(1.4, 0xd5a13e, 0.8);
      g.strokeRoundedRect(sx - 28, sy - 20 + wobble * 12, 56, 16, 7);

      // Cream ceramic mid-plate
      g.fillStyle(0xf2e7d3, 0.96);
      g.fillRoundedRect(sx - 30, sy - 6 + wobble * 12, 60, 8, 3);

      // Textured emerald-jade cleaning sponge pad
      g.fillStyle(0x3eb47f, 0.94);
      g.fillRoundedRect(sx - 31, sy + 2 + wobble * 12, 62, 18, 6);
      g.lineStyle(1.6, 0x9ef5d8, 0.85);
      g.strokeRoundedRect(sx - 31, sy + 2 + wobble * 12, 62, 18, 6);
      // Sponge texture dots
      g.fillStyle(0x1f6e4b, 0.55);
      for (let dx = -20; dx <= 20; dx += 10) {
        g.fillCircle(sx + dx, sy + 11 + wobble * 12, 1.8);
      }
    }

    // 6. Render 2.5D Interactive AQUATIC PRUNING SHEARS ("Kéo tỉa cây thủy sinh") when selected!
    if (this.activeTool === 'SHEARS') {
      const kx = Phaser.Math.Clamp(this.pointerX > 0 ? this.pointerX : w * 0.5, 42, w - 42);
      const ky = Phaser.Math.Clamp(this.pointerY > 0 ? this.pointerY : h * 0.56, h * 0.14, h * 0.88);
      const openAmt = this.isPointerDown ? 0.14 : 0.42 + Math.sin(this.elapsedSec * 5) * 0.08;

      g.lineStyle(1.4, 0x8ef5ba, 0.48);
      g.strokeCircle(kx, ky, 46);

      // Stainless aquatic shears blades crossing cleanly at pivot
      g.lineStyle(4.2, 0xd8ebe8, 0.96);
      g.beginPath();
      g.moveTo(kx - 28, ky - 24 * openAmt);
      g.lineTo(kx + 24, ky + 14 * openAmt);
      g.moveTo(kx - 28, ky + 24 * openAmt);
      g.lineTo(kx + 24, ky - 14 * openAmt);
      g.strokePath();

      // Golden brass pivot bolt & jade handle loops
      g.fillStyle(0xe5b857, 1);
      g.fillCircle(kx + 2, ky, 4.2);
      g.lineStyle(2.6, 0x3eb47f, 0.95);
      g.strokeCircle(kx + 28, ky - 10, 7);
      g.strokeCircle(kx + 28, ky + 10, 7);
    }
  }

  // ============================================================================
  // LIVE 2.5D IN-TANK 3v3 AUTO BATTLE ENGINE
  // ============================================================================

  private getBattleAnchor(
    side: 'A' | 'B',
    index: number,
    teamSize: number,
    unit?: BattleCombatantSnapshot,
  ): { x: number; y: number; scaleMult: number } {
    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;
    const isMobile = w <= 820;

    const scaleMult =
      teamSize >= 4
        ? isMobile
          ? 0.58
          : 0.84
        : teamSize === 1
          ? isMobile
            ? 0.9
            : 1.22
          : isMobile
            ? 0.72
            : 1.04;

    if (unit && typeof unit.slotX === 'number' && typeof unit.slotY === 'number') {
      const clampedX = Phaser.Math.Clamp(unit.slotX, 0.12, 0.88);
      const clampedY = Phaser.Math.Clamp(unit.slotY, 0.14, 0.86);
      const xFrac = side === 'A' ? 0.08 + clampedX * 0.36 : 0.92 - clampedX * 0.36;
      const yFrac = isMobile ? 0.20 + clampedY * 0.54 : 0.17 + clampedY * 0.61;
      return { x: w * xFrac, y: h * yFrac, scaleMult };
    }

    // Legacy fallback mapping for replays without slot coordinates
    if (teamSize >= 4) {
      const coords5: Array<[number, number]> = [
        [0.37, 0.48],
        [0.26, 0.30],
        [0.26, 0.66],
        [0.15, 0.32],
        [0.15, 0.64],
      ];
      const [ax, ay] = coords5[index % 5];
      return {
        x: w * (side === 'A' ? ax : 1 - ax),
        y: h * ay,
        scaleMult,
      };
    }

    const laneIndices = teamSize === 1 ? [1] : teamSize === 2 ? [0, 2] : [0, 1, 2];
    const lane = laneIndices[index] ?? 1;
    const laneYFracs = isMobile ? [0.31, 0.49, 0.66] : [0.30, 0.49, 0.68];
    const sideAXFracs = isMobile ? [0.31, 0.24, 0.18] : [0.33, 0.25, 0.18];
    const sideBXFracs = isMobile ? [0.69, 0.74, 0.80] : [0.67, 0.73, 0.80];

    const xFrac = side === 'A' ? sideAXFracs[lane] : sideBXFracs[lane];
    const yFrac = laneYFracs[lane];
    return { x: w * xFrac, y: h * yFrac, scaleMult };
  }

  private clearBattleEntities(): void {
    for (const bu of this.battleUnits.values()) {
      bu.container.destroy(true);
    }
    this.battleUnits.clear();

    for (const ft of this.floatingTexts) {
      ft.text.destroy();
    }
    this.floatingTexts = [];
    this.battleVfx = [];
    this.battleFxGfx?.clear();
  }

  private startTankBattle(match: BattleMatchResultDto): void {
    this.clearBattleEntities();
    this.clearDecorDragHandles();
    this.clearEggNestVisuals();
    this.battleMode = true;
    this.activeBattleMatch = match;
    this.feedModeFoodId = null;
    this.activeTool = 'NONE';
    this.grimeToolGfx?.clear();
    this.input.setDefaultCursor('default');
    this.pellets = [];

    // Temporarily hide peaceful ambient fish so the 3v3 combatants take center stage
    for (const ent of this.fishEntities.values()) {
      ent.container.setVisible(false);
    }

    const spawnTeam = (team: BattleCombatantSnapshot[], side: 'A' | 'B') => {
      const facing = side === 'A' ? 1 : -1;
      team.forEach((unit, idx) => {
        const species = getSpeciesById(unit.speciesId);
        const variant =
          species.variants.find((v) => v.code === unit.variantCode) ?? species.variants[0];
        const textures = ensurePhaserFishTextures(this, unit.speciesId, variant.code);
        const anchor = this.getBattleAnchor(side, idx, team.length, unit);
        const bossScaleMult = unit.visualScale ?? 1;
        const baseScale = getSpeciesVisualScale(unit.speciesId) * anchor.scaleMult * bossScaleMult;

        // Smooth glide-in from the side edge of the tank
        const startX = anchor.x - facing * 130;
        const container = this.add
          .container(startX, anchor.y)
          .setDepth(14 + idx * 2 + (side === 'B' ? 1 : 0) + (unit.isBossLeader ? 6 : 0));
        const auraGfx = this.add.graphics();
        const rigContainer = this.add.container(0, 0);

        const tailPivot = getSpeciesTailPivot(unit.speciesId);
        const tailOriginX = (130 + tailPivot.jointX) / 260;
        const tailPosX = tailPivot.jointX * 2;
        const tailSprite = this.add.image(tailPosX, 0, textures.tailKey).setOrigin(tailOriginX, 0.5);
        const dorsalSprite = this.add.image(0, 0, textures.dorsalKey).setOrigin(0.5, 0.5);
        const bodySprite = this.add.image(0, 0, textures.bodyKey).setOrigin(0.5, 0.5);
        const whiskerGfx = this.add.graphics();
        rigContainer.add([tailSprite, dorsalSprite, bodySprite, whiskerGfx]);
        rigContainer.setScale(baseScale * facing, baseScale);

        const barGfx = this.add.graphics();
        const starTag = unit.awakeningStars && unit.awakeningStars > 0 ? ` ★${unit.awakeningStars}` : '';
        const nameText = this.add
          .text(0, 44 * anchor.scaleMult * Math.max(1, bossScaleMult * 0.88), `${unit.nickname}${starTag}`, {
            fontFamily: '"Be Vietnam Pro", sans-serif',
            fontSize: unit.isBossLeader ? '14px' : anchor.scaleMult < 0.85 ? '10.5px' : '12px',
            fontStyle: '700',
            color: unit.isBossLeader ? '#ffe27a' : side === 'A' ? '#bef6eb' : '#ffd0c4',
            stroke: '#06151c',
            strokeThickness: unit.isBossLeader ? 4.2 : 3.4,
          })
          .setOrigin(0.5);

        const bubbleBg = this.add.graphics().setVisible(false);
        const bubbleText = this.add
          .text(0, -68 * anchor.scaleMult, '', {
            fontFamily: '"Be Vietnam Pro", sans-serif',
            fontSize: '11.5px',
            fontStyle: '700',
            color: '#fff9e6',
            padding: { left: 8, right: 8, top: 3, bottom: 3 },
          })
          .setOrigin(0.5)
          .setVisible(false);

        container.add([auraGfx, rigContainer, barGfx, nameText, bubbleBg, bubbleText]);

        const bu: BattleUnitVisual = {
          unit,
          container,
          rigContainer,
          auraGfx,
          tailSprite,
          dorsalSprite,
          bodySprite,
          whiskerGfx,
          barGfx,
          nameText,
          bubbleBg,
          bubbleText,
          homeX: anchor.x,
          homeY: anchor.y,
          x: startX,
          y: anchor.y,
          facing,
          baseScale,
          accentColor: hexToInt(variant.accentHex, side === 'A' ? 0x73cec0 : 0xe0765f),
          phase: idx * 1.7 + (side === 'B' ? 1.1 : 0),
          hp: unit.maxHp,
          maxHp: unit.maxHp,
          energy: 20,
          ko: false,
          dashFromX: startX,
          dashFromY: anchor.y,
          dashToX: anchor.x,
          dashToY: anchor.y,
          dashElapsedMs: 0,
          dashDurationMs: 0,
          recoilX: 0,
          hitFlashMs: 0,
          flareMs: 0,
          shieldAlpha: 0,
          emotionTimerMs: 0,
        };

        this.drawBattleUnitBars(bu);
        this.battleUnits.set(unit.unitId, bu);
      });
    };

    spawnTeam(match.teamA, 'A');
    spawnTeam(match.teamB, 'B');

    // Ceremonial opening current ripple in center of tank
    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;
    this.ripples.push({
      x: w * 0.5,
      y: h * 0.5,
      radius: 16,
      maxRadius: 120,
      alpha: 0.72,
    });
  }

  private repositionBattleFormation(): void {
    if (!this.activeBattleMatch) return;
    const repositionSide = (team: BattleCombatantSnapshot[], side: 'A' | 'B') => {
      team.forEach((u, idx) => {
        const bu = this.battleUnits.get(u.unitId);
        if (!bu) return;
        const anchor = this.getBattleAnchor(side, idx, team.length, u);
        bu.homeX = anchor.x;
        bu.homeY = anchor.y;
        const bossScaleMult = u.visualScale ?? 1;
        bu.baseScale = getSpeciesVisualScale(u.speciesId) * anchor.scaleMult * bossScaleMult;
        bu.nameText.setY(44 * anchor.scaleMult * Math.max(1, bossScaleMult * 0.88));
        this.drawBattleUnitBars(bu);
      });
    };
    repositionSide(this.activeBattleMatch.teamA, 'A');
    repositionSide(this.activeBattleMatch.teamB, 'B');
  }

  private endTankBattle(): void {
    this.clearBattleEntities();
    this.battleMode = false;
    this.activeBattleMatch = null;
    for (const ent of this.fishEntities.values()) {
      ent.container.setVisible(true);
    }
    this.rebuildEggNestVisuals();
    if (this.decorEditMode) {
      this.rebuildDecorDragHandles();
    }
  }

  private showBattleBubble(bu: BattleUnitVisual, text: string, durationMs: number, borderHex = 0xe2b453): void {
    bu.emotionTimerMs = durationMs;
    bu.bubbleText.setText(text).setVisible(true);
    const yOff = -68 * (this.scale.width <= 820 ? 0.78 : 1.0);
    bu.bubbleText.setY(yOff);

    const bw = Math.max(72, bu.bubbleText.width + 14);
    const bh = bu.bubbleText.height + 6;
    bu.bubbleBg.clear();
    bu.bubbleBg.fillStyle(0x071a22, 0.9);
    bu.bubbleBg.lineStyle(1.4, borderHex, 0.82);
    bu.bubbleBg.fillRoundedRect(-bw / 2, yOff - bh / 2, bw, bh, 11);
    bu.bubbleBg.strokeRoundedRect(-bw / 2, yOff - bh / 2, bw, bh, 11);
    bu.bubbleBg.setVisible(true);
  }

  private spawnFloatingCombatText(
    x: number,
    y: number,
    label: string,
    color: string,
    isBig = false,
  ): void {
    const txt = this.add
      .text(x, y, label, {
        fontFamily: '"Be Vietnam Pro", sans-serif',
        fontSize: isBig ? '19px' : '15px',
        fontStyle: '800',
        color,
        stroke: '#05131a',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(35);

    this.floatingTexts.push({
      text: txt,
      vy: isBig ? -54 : -42,
      elapsedMs: 0,
      durationMs: isBig ? 1050 : 850,
    });
  }

  private drawBattleUnitBars(bu: BattleUnitVisual): void {
    bu.barGfx.clear();
    if (bu.ko) return;

    const isMobile = (this.scale.width || 1280) <= 820;
    const isBoss = Boolean(bu.unit.isBossLeader);
    const bossScale = bu.unit.visualScale ?? 1;
    const barW = (isMobile ? 64 : 82) * (isBoss ? 1.48 : 1);
    const barY = (isMobile ? -40 : -50) * Math.max(1, bossScale * 0.88);
    const hpRatio = Phaser.Math.Clamp(bu.hp / Math.max(1, bu.maxHp), 0, 1);
    const energyRatio = Phaser.Math.Clamp(bu.energy / 100, 0, 1);

    // Subtle dark jade / imperial crimson-gold boss frame
    bu.barGfx.fillStyle(0x05151d, 0.88);
    bu.barGfx.fillRoundedRect(-barW / 2 - 2, barY - 2, barW + 4, isBoss ? 18 : 15, 5);
    bu.barGfx.lineStyle(isBoss ? 1.8 : 1, isBoss ? 0xf5c04a : bu.unit.side === 'A' ? 0x73cec0 : 0xe0765f, isBoss ? 0.95 : 0.55);
    bu.barGfx.strokeRoundedRect(-barW / 2 - 2, barY - 2, barW + 4, isBoss ? 18 : 15, 5);

    // HP fill (Boss crimson-gold -> emerald jade -> amber -> coral)
    const hpColor = isBoss ? 0xe5534b : hpRatio > 0.5 ? 0x3eb47f : hpRatio > 0.25 ? 0xe2a23b : 0xd94f57;
    if (hpRatio > 0) {
      bu.barGfx.fillStyle(hpColor, 0.96);
      bu.barGfx.fillRoundedRect(-barW / 2, barY, Math.max(3, barW * hpRatio), isBoss ? 9 : 6.5, 3);
    }

    // Energy / Nộ fill (warm gold)
    if (energyRatio > 0) {
      bu.barGfx.fillStyle(0xebb956, 0.95);
      bu.barGfx.fillRoundedRect(-barW / 2, barY + (isBoss ? 10.5 : 8), Math.max(2, barW * energyRatio), 3.5, 2);
    }
  }

  private playBattleEvent(event: BattleEventDto, speed: 1 | 2 | 4): void {
    if (!this.battleMode) return;
    const animMult = speed === 4 ? 1.85 : speed === 2 ? 1.25 : 0.92;
    const isMobile = (this.scale.width || 1280) <= 820;

    // 1. Update every combatant's authoritative HP & Energy from server event snapshot
    for (const [uid, bu] of this.battleUnits.entries()) {
      if (event.hpAfter[uid] !== undefined) {
        bu.hp = event.hpAfter[uid];
      }
      if (event.energyAfter[uid] !== undefined) {
        bu.energy = event.energyAfter[uid];
      }
      if (bu.hp <= 0 && !bu.ko) {
        bu.ko = true;
        this.showBattleBubble(bu, '🌊 Rút về hồ', 2200, 0x73cec0);
      }
      this.drawBattleUnitBars(bu);
    }

    const actor = this.battleUnits.get(event.actorUnitId);
    const targets = event.targetUnitIds
      .map((id) => this.battleUnits.get(id))
      .filter((t): t is BattleUnitVisual => Boolean(t));

    // 2. Match End Celebration
    if (event.actionType === 'END' && this.activeBattleMatch) {
      const winSide = this.activeBattleMatch.winnerSide;
      for (const bu of this.battleUnits.values()) {
        if (bu.unit.side === winSide && !bu.ko) {
          bu.flareMs = 1800;
          this.showBattleBubble(bu, '🏆 Chiến thắng!', 2600, 0xf2c96c);
          this.ripples.push({
            x: bu.homeX,
            y: bu.homeY,
            radius: 10,
            maxRadius: 72,
            alpha: 0.72,
          });
        }
      }
      return;
    }

    if (!actor) return;

    // 3. ATTACK / SKILL — Live Lunge, Fin Flare, Signature Species VFX, Camera Shake & Floating Damage!
    if (event.actionType === 'ATTACK' || event.actionType === 'SKILL') {
      const isSkill = event.actionType === 'SKILL';
      actor.flareMs = (isSkill ? 860 : 520) / animMult;

      if (!this.prefs.reducedMotion && (isSkill || event.isCrit)) {
        this.cameras.main.shake(event.isCrit ? 190 : 120, event.isCrit ? 0.0065 : 0.0032);
      }

      if (isSkill && event.skillName) {
        this.showBattleBubble(actor, `✨ ${event.skillName}`, 1300 / animMult, 0xf2c96c);
      }

      const primaryTarget = targets[0];
      if (primaryTarget) {
        const stopGap = isMobile ? 56 : 92;
        actor.dashFromX = actor.x;
        actor.dashFromY = actor.y;
        actor.dashToX = primaryTarget.homeX - actor.facing * stopGap;
        actor.dashToY = primaryTarget.homeY;
        actor.dashElapsedMs = 0;
        actor.dashDurationMs = (isSkill ? 460 : 340) / animMult;
      }

      const waveColor = isSkill
        ? actor.unit.side === 'A'
          ? 0xf4c967
          : 0xf17b5e
        : actor.unit.side === 'A'
          ? 0x73cec0
          : 0xe6846d;

      const skillVfxKind: BattleVfxItem['kind'] = !isSkill
        ? 'SLASH'
        : actor.unit.speciesId === 'vn_ca_rong' || actor.unit.speciesId === 'vn_ca_chep'
          ? 'DRAGON_WAVE'
          : actor.unit.speciesId === 'vn_chach_lau'
            ? 'LIGHTNING_ARC'
            : actor.unit.speciesId === 'vn_ca_tre' || actor.unit.speciesId === 'vn_ca_bong'
              ? 'SAND_VORTEX'
              : 'WAVE';

      for (const target of targets) {
        this.battleVfx.push({
          kind: skillVfxKind,
          fromX: actor.homeX + actor.facing * 26,
          fromY: actor.homeY,
          toX: target.homeX,
          toY: target.homeY,
          color: waveColor,
          accentColor: actor.accentColor,
          elapsedMs: 0,
          durationMs: (isSkill ? 540 : 320) / animMult,
          isCrit: Boolean(event.isCrit),
        });

        // Recoil knockback + coral hit tint + impact ripples + floating damage
        target.recoilX = actor.facing * (event.isCrit ? 34 : isSkill ? 28 : 20);
        target.hitFlashMs = (event.isCrit ? 340 : 240) / animMult;
        this.ripples.push({
          x: target.homeX,
          y: target.homeY,
          radius: 8,
          maxRadius: event.isCrit || isSkill ? 68 : 42,
          alpha: 0.78,
        });

        if (event.amount > 0) {
          const dmgText = event.isCrit ? `-${event.amount} CHÍ MẠNG!` : `-${event.amount}`;
          this.spawnFloatingCombatText(
            target.homeX + (Math.random() - 0.5) * 20,
            target.homeY - 34,
            dmgText,
            event.isCrit ? '#ffd977' : '#ff8c8c',
            Boolean(event.isCrit || isSkill),
          );
        }
      }
      return;
    }

    // 4. HEAL — Jade Lotus Orbs + Emerald Floating Heal Numbers
    if (event.actionType === 'HEAL') {
      actor.flareMs = 700 / animMult;
      if (event.skillName) {
        this.showBattleBubble(actor, `💚 ${event.skillName}`, 1250 / animMult, 0x3eb47f);
      }
      const healTargets = targets.length > 0 ? targets : [actor];
      const healVfxKind: BattleVfxItem['kind'] =
        actor.unit.speciesId === 'vn_bay_mau'
          ? 'RAINBOW_WAVE'
          : actor.unit.speciesId === 'vn_ca_dieu_hong' || actor.unit.speciesId === 'vn_ca_vang'
            ? 'LOTUS_BLOOM'
            : 'HEAL_ORB';
      for (const t of healTargets) {
        this.battleVfx.push({
          kind: healVfxKind,
          fromX: actor.homeX,
          fromY: actor.homeY,
          toX: t.homeX,
          toY: t.homeY,
          color: actor.unit.speciesId === 'vn_ca_dieu_hong' ? 0xf28d9e : 0x4fd198,
          accentColor: 0xfff0c7,
          elapsedMs: 0,
          durationMs: 620 / animMult,
          isCrit: false,
        });
        if (event.amount > 0) {
          this.spawnFloatingCombatText(t.homeX, t.homeY - 36, `+${event.amount} HP`, '#7cf2b8', true);
        }
      }
      return;
    }

    // 5. SHIELD / PASSIVE — Translucent Water-Dome Protective Ring
    if (event.actionType === 'SHIELD' || event.actionType === 'PASSIVE') {
      actor.flareMs = 640 / animMult;
      const shieldTargets = targets.length > 0 ? targets : [actor];
      if (event.skillName) {
        this.showBattleBubble(actor, `🛡 ${event.skillName}`, 1200 / animMult, 0x73cec0);
      }
      for (const t of shieldTargets) {
        t.shieldAlpha = 1;
        this.battleVfx.push({
          kind: 'SHIELD_RING',
          fromX: t.homeX,
          fromY: t.homeY,
          toX: t.homeX,
          toY: t.homeY,
          color: 0x73cec0,
          accentColor: 0xdffaf5,
          elapsedMs: 0,
          durationMs: 640 / animMult,
          isCrit: false,
        });
        if (event.amount > 0) {
          this.spawnFloatingCombatText(t.homeX, t.homeY - 36, `🛡 +${event.amount}`, '#9df0e5', false);
        }
      }
    }
  }

  private updateTankBattle(dt: number, deltaMs: number): void {
    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;

    // 1. Subtle Ceremonial Underwater Arena Backdrop & Center Current Line
    this.battleFxGfx.clear();
    this.battleFxGfx.lineStyle(1.4, 0x73cec0, 0.16);
    this.battleFxGfx.beginPath();
    for (let y = h * 0.16; y <= h * 0.80; y += 16) {
      const waveX = w * 0.5 + Math.sin(y * 0.03 + this.elapsedSec * 2.2) * 8;
      if (y === h * 0.16) this.battleFxGfx.moveTo(waveX, y);
      else this.battleFxGfx.lineTo(waveX, y);
    }
    this.battleFxGfx.strokePath();

    // 2. Update every Combatant's Position, Dash-Lunge, Recoil & Articulated 2.5D Fin Motion
    for (const bu of this.battleUnits.values()) {
      if (bu.emotionTimerMs > 0) {
        bu.emotionTimerMs -= deltaMs;
        if (bu.emotionTimerMs <= 0) {
          bu.bubbleBg.setVisible(false);
          bu.bubbleText.setVisible(false);
        }
      }

      if (bu.hitFlashMs > 0) {
        bu.hitFlashMs = Math.max(0, bu.hitFlashMs - deltaMs);
      }
      if (bu.flareMs > 0) {
        bu.flareMs = Math.max(0, bu.flareMs - deltaMs);
      }
      if (bu.shieldAlpha > 0) {
        bu.shieldAlpha = Math.max(0, bu.shieldAlpha - dt * 0.55);
      }

      // Smooth dash-lunge out and spring glide back to formation anchor
      if (bu.dashDurationMs > 0 && bu.dashElapsedMs < bu.dashDurationMs) {
        bu.dashElapsedMs += deltaMs;
        const p = Phaser.Math.Clamp(bu.dashElapsedMs / bu.dashDurationMs, 0, 1);
        // Parabolic strike curve: rapid lunge to peak at p=0.45 then smooth glide back
        const lungeCurve = p < 0.45 ? Math.sin((p / 0.45) * (Math.PI / 2)) : Math.cos(((p - 0.45) / 0.55) * (Math.PI / 2));
        bu.x = lerp(bu.homeX, bu.dashToX, lungeCurve);
        bu.y = lerp(bu.homeY, bu.dashToY, lungeCurve);
      } else {
        bu.dashDurationMs = 0;
        const targetX = bu.ko ? bu.homeX - bu.facing * 42 : bu.homeX;
        const targetY = bu.ko ? Math.max(h * 0.17, bu.homeY - 36) : bu.homeY;
        bu.x = lerp(bu.x, targetX, Math.min(1, dt * 6.5));
        bu.y = lerp(bu.y, targetY, Math.min(1, dt * 6.5));
      }

      // Smooth recoil knockback decay
      bu.recoilX = lerp(bu.recoilX, 0, Math.min(1, dt * 10));

      // Articulated fin animation — energetic in battle, calm when retreated
      const isFlaring = bu.flareMs > 0;
      const finFreq = bu.ko ? 2.4 : isFlaring ? 14.5 : 8.4;
      bu.phase += dt * finFreq * (this.prefs.reducedMotion ? 0.35 : 1);
      const wag = Math.sin(bu.phase);
      const wag2 = Math.cos(bu.phase * 0.72);
      const flare = isFlaring ? 1.24 : 1.04;
      const bobY = Math.sin(bu.phase * 0.45) * (bu.ko ? 1.5 : 4.2);

      bu.container.setPosition(bu.x + bu.recoilX, bu.y + bobY);
      bu.container.setAlpha(bu.ko ? 0.36 : 1);

      // Brief coral flash tint when struck
      if (bu.hitFlashMs > 0) {
        bu.bodySprite.setTint(0xff9b9b);
        bu.tailSprite.setTint(0xff9b9b);
      } else {
        bu.bodySprite.clearTint();
        bu.tailSprite.clearTint();
      }

      const pitch = bu.dashDurationMs > 0 ? bu.facing * 0.08 : Math.sin(bu.phase * 0.35) * 0.04;
      bu.rigContainer.setScale(bu.baseScale * bu.facing, bu.baseScale);
      bu.rigContainer.setRotation(pitch);
      const battleTailZ = Math.abs(wag) * (bu.ko ? 0.03 : 0.14);
      bu.tailSprite.setRotation(wag * (bu.ko ? 0.01 : 0.04));
      bu.tailSprite.setScale(1 - battleTailZ, flare + wag2 * 0.035);
      bu.dorsalSprite.setScale(1 + wag * 0.02, flare + wag2 * 0.045);
      bu.dorsalSprite.setRotation(wag2 * 0.024);

      // Live undulating whiskers for Cá Trê Vàng in battle! (2x Retina rig coords)
      bu.whiskerGfx.clear();
      if (bu.unit.speciesId === 'vn_ca_tre') {
        const wSpecs: Array<[number, number, number, number, number]> = [
          [124, -4, 174, -34 + wag * 16, 3.6],
          [126, 4, 186, 2 + wag * 18, 4.0],
          [122, 12, 168, 34 - wag * 14, 3.4],
          [112, 18, 150, 50 + wag * 12, 3.0],
        ];
        for (const [x1, y1, x2, y2, lw] of wSpecs) {
          bu.whiskerGfx.lineStyle(lw, bu.accentColor, 0.95);
          bu.whiskerGfx.beginPath();
          bu.whiskerGfx.moveTo(x1, y1);
          bu.whiskerGfx.lineTo((x1 + x2) * 0.52, (y1 + y2) * 0.5 + wag2 * 7);
          bu.whiskerGfx.lineTo(x2, y2);
          bu.whiskerGfx.strokePath();
        }
      }

      // Aura ring when Boss Leader, casting skill, shielded, Huyền Quang (Shiny), or carrying Thủy Bảo Relic!
      bu.auraGfx.clear();
      const auraScale = bu.baseScale / 0.5;
      if (!bu.ko && bu.unit.isBossLeader && !this.prefs.lowVfx) {
        const pulse = 0.62 + 0.38 * Math.sin(this.elapsedSec * 3.4 + bu.phase);
        const isChapterBoss = bu.unit.bossTier === 'CHAPTER_BOSS';
        bu.auraGfx.fillStyle(isChapterBoss ? 0xd94136 : 0xe59c38, 0.14 * pulse);
        bu.auraGfx.fillEllipse(0, 0, 140 * auraScale, 78 * auraScale);
        bu.auraGfx.lineStyle(2.4, isChapterBoss ? 0xffd25a : 0xff9b54, 0.85 * pulse);
        bu.auraGfx.strokeEllipse(0, 0, 134 * auraScale, 74 * auraScale);
        // Rotating crimson-gold sovereign boss sparks
        for (let k = 0; k < 4; k++) {
          const ang = this.elapsedSec * 1.5 + (k * Math.PI) / 2;
          bu.auraGfx.fillStyle(0xffe787, 0.92);
          bu.auraGfx.fillCircle(Math.cos(ang) * 66 * auraScale, Math.sin(ang) * 35 * auraScale, 3.2);
        }
      }
      if (!bu.ko && bu.unit.isHuyenQuang && !this.prefs.lowVfx) {
        const pulse = 0.55 + 0.45 * Math.sin(this.elapsedSec * 3.0 + bu.phase);
        bu.auraGfx.lineStyle(1.6, 0xf8d97c, 0.55 * pulse);
        bu.auraGfx.strokeEllipse(0, 0, 122 * auraScale, 66 * auraScale);
      }
      if (!bu.ko && bu.unit.equippedRelicCode && !this.prefs.lowVfx) {
        const relic = RELIC_MAP[bu.unit.equippedRelicCode];
        const rc =
          relic?.rarity === Rarity.UR || relic?.rarity === Rarity.SSR
            ? 0xf4c967
            : relic?.rarity === Rarity.SR
              ? 0x7bc8ff
              : 0x62dfc5;
        const rot = this.elapsedSec * 1.6 + bu.phase;
        const rr = 46 * auraScale;
        bu.auraGfx.lineStyle(2, rc, 0.72);
        bu.auraGfx.beginPath();
        bu.auraGfx.arc(0, 0, rr, rot, rot + 1.2, false);
        bu.auraGfx.strokePath();
        bu.auraGfx.beginPath();
        bu.auraGfx.arc(0, 0, rr, rot + Math.PI, rot + Math.PI + 1.2, false);
        bu.auraGfx.strokePath();
      }
      if (!bu.ko && isFlaring) {
        const auraColor = bu.unit.side === 'A' ? 0x73cec0 : 0xe0765f;
        bu.auraGfx.lineStyle(2.4, auraColor, 0.78);
        bu.auraGfx.strokeEllipse(0, 0, 128 * auraScale, 72 * auraScale);
        bu.auraGfx.fillStyle(auraColor, 0.14);
        bu.auraGfx.fillEllipse(0, 0, 128 * auraScale, 72 * auraScale);
      }
      if (!bu.ko && bu.shieldAlpha > 0.02) {
        bu.auraGfx.lineStyle(2.6, 0x8be8d7, bu.shieldAlpha * 0.88);
        bu.auraGfx.strokeCircle(0, 0, 58 * auraScale);
        bu.auraGfx.fillStyle(0x73cec0, bu.shieldAlpha * 0.16);
        bu.auraGfx.fillCircle(0, 0, 58 * auraScale);
      }
    }

    // 3. Render Underwater Skill Waves, Water Slashes, Healing Orbs & Shield Rings
    for (const vfx of this.battleVfx) {
      vfx.elapsedMs += deltaMs;
      const p = Phaser.Math.Clamp(vfx.elapsedMs / vfx.durationMs, 0, 1);
      const fade = 1 - p;

      if (vfx.kind === 'SLASH') {
        const cx = lerp(vfx.fromX, vfx.toX, Math.min(1, p * 1.4));
        const cy = lerp(vfx.fromY, vfx.toY, Math.min(1, p * 1.4));
        const r = 18 + p * (vfx.isCrit ? 48 : 32);
        this.battleFxGfx.lineStyle(vfx.isCrit ? 4.5 : 3.2, vfx.color, fade * 0.92);
        this.battleFxGfx.beginPath();
        this.battleFxGfx.arc(cx, cy, r, -0.9, 0.9, false);
        this.battleFxGfx.strokePath();
        this.battleFxGfx.lineStyle(1.8, 0xffffff, fade * 0.7);
        this.battleFxGfx.strokeCircle(vfx.toX, vfx.toY, 8 + p * 26);
      } else if (vfx.kind === 'WAVE') {
        // Sweeping Thủy Mặc water/golden wave projectile + impact burst
        const headX = lerp(vfx.fromX, vfx.toX, Math.min(1, p * 1.35));
        const headY = lerp(vfx.fromY, vfx.toY, Math.min(1, p * 1.35));
        const tailX = lerp(vfx.fromX, vfx.toX, Math.max(0, p * 1.35 - 0.35));
        const tailY = lerp(vfx.fromY, vfx.toY, Math.max(0, p * 1.35 - 0.35));

        this.battleFxGfx.lineStyle(vfx.isCrit ? 9 : 6.5, vfx.color, fade * 0.85);
        this.battleFxGfx.beginPath();
        this.battleFxGfx.moveTo(tailX, tailY);
        this.battleFxGfx.lineTo(headX, headY);
        this.battleFxGfx.strokePath();

        this.battleFxGfx.fillStyle(0xfff6dc, fade * 0.9);
        this.battleFxGfx.fillCircle(headX, headY, vfx.isCrit ? 11 : 8);

        if (p > 0.55) {
          const burstP = (p - 0.55) / 0.45;
          this.battleFxGfx.lineStyle(3, vfx.color, (1 - burstP) * 0.9);
          this.battleFxGfx.strokeCircle(vfx.toX, vfx.toY, 16 + burstP * 54);
          this.battleFxGfx.lineStyle(1.8, 0xfff3cf, (1 - burstP) * 0.75);
          this.battleFxGfx.strokeCircle(vfx.toX, vfx.toY, 8 + burstP * 38);
        }
      } else if (vfx.kind === 'HEAL_ORB') {
        for (let k = 0; k < 4; k++) {
          const ang = (k / 4) * Math.PI * 2 + p * 3.2;
          const ox = vfx.toX + Math.cos(ang) * (24 * (1 - p * 0.35));
          const oy = vfx.toY + Math.sin(ang) * 14 - p * 42;
          this.battleFxGfx.fillStyle(vfx.color, fade * 0.9);
          this.battleFxGfx.fillCircle(ox, oy, 5.5 * fade + 1.5);
          this.battleFxGfx.fillStyle(vfx.accentColor, fade * 0.8);
          this.battleFxGfx.fillCircle(ox - 1, oy - 1, 2.5);
        }
      } else if (vfx.kind === 'DRAGON_WAVE') {
        // Golden spiraling dragon ribbon sweeping across the tank!
        this.battleFxGfx.lineStyle(8, 0xf4c967, fade * 0.92);
        this.battleFxGfx.beginPath();
        for (let s = 0; s <= 12; s++) {
          const frac = (s / 12) * Math.min(1, p * 1.3);
          const wx = lerp(vfx.fromX, vfx.toX, frac);
          const wy = lerp(vfx.fromY, vfx.toY, frac) + Math.sin(frac * 10 + p * 8) * 18;
          if (s === 0) this.battleFxGfx.moveTo(wx, wy);
          else this.battleFxGfx.lineTo(wx, wy);
        }
        this.battleFxGfx.strokePath();
        this.battleFxGfx.lineStyle(3, 0xfff5cf, fade * 0.85);
        this.battleFxGfx.strokeCircle(vfx.toX, vfx.toY, 14 + p * 56);
      } else if (vfx.kind === 'LIGHTNING_ARC') {
        // Jagged Mekong electric lightning bolt zipping between actor & target
        this.battleFxGfx.lineStyle(3.5, 0x9cf7ff, fade * 0.95);
        this.battleFxGfx.beginPath();
        this.battleFxGfx.moveTo(vfx.fromX, vfx.fromY);
        for (let seg = 1; seg <= 6; seg++) {
          const f = seg / 7;
          const jx = lerp(vfx.fromX, vfx.toX, f);
          const jy = lerp(vfx.fromY, vfx.toY, f) + (seg % 2 === 0 ? 16 : -16);
          this.battleFxGfx.lineTo(jx, jy);
        }
        this.battleFxGfx.lineTo(vfx.toX, vfx.toY);
        this.battleFxGfx.strokePath();
      } else if (vfx.kind === 'SAND_VORTEX') {
        // Churning river-bottom golden sand whirlpool around target
        for (let ring = 0; ring < 3; ring++) {
          const r = 14 + ring * 14 + p * 26;
          this.battleFxGfx.lineStyle(2.6, 0xd9b05b, fade * 0.88);
          this.battleFxGfx.strokeEllipse(vfx.toX, vfx.toY + 8, r * 2, r * 0.72);
        }
      } else if (vfx.kind === 'LOTUS_BLOOM') {
        // Rotating 6-petal Vietnamese Lotus blooming around healed ally!
        for (let k = 0; k < 6; k++) {
          const ang = (k / 6) * Math.PI * 2 + p * 2.2;
          const distR = 14 + p * 20;
          const px = vfx.toX + Math.cos(ang) * distR;
          const py = vfx.toY + Math.sin(ang) * distR * 0.75;
          this.battleFxGfx.fillStyle(vfx.color, fade * 0.85);
          this.battleFxGfx.fillCircle(px, py, 8 * (1 - p * 0.3));
        }
        this.battleFxGfx.fillStyle(0xffe58c, fade * 0.9);
        this.battleFxGfx.fillCircle(vfx.toX, vfx.toY, 6);
      } else if (vfx.kind === 'RAINBOW_WAVE') {
        const bands = [0xff8c8c, 0xffcc70, 0x9ef0a6, 0x73cec0, 0x9fa8ff];
        bands.forEach((col, bi) => {
          this.battleFxGfx.lineStyle(2.4, col, fade * 0.85);
          this.battleFxGfx.strokeCircle(vfx.toX, vfx.toY, 14 + bi * 7 + p * 34);
        });
      } else if (vfx.kind === 'SHIELD_RING') {
        const radius = 26 + p * 44;
        this.battleFxGfx.lineStyle(3, vfx.color, fade * 0.88);
        this.battleFxGfx.strokeCircle(vfx.toX, vfx.toY, radius);
      }
    }
    this.battleVfx = this.battleVfx.filter((v) => v.elapsedMs < v.durationMs);

    // 4. Animate Rising Floating Damage / Heal / Crit Numbers
    for (const ft of this.floatingTexts) {
      ft.elapsedMs += deltaMs;
      const p = Phaser.Math.Clamp(ft.elapsedMs / ft.durationMs, 0, 1);
      ft.text.y += ft.vy * dt;
      ft.text.setAlpha(p < 0.65 ? 1 : 1 - (p - 0.65) / 0.35);
      ft.text.setScale(p < 0.16 ? lerp(0.7, 1.15, p / 0.16) : 1.0);
    }
    this.floatingTexts = this.floatingTexts.filter((ft) => {
      if (ft.elapsedMs >= ft.durationMs) {
        ft.text.destroy();
        return false;
      }
      return true;
    });
  }
}
