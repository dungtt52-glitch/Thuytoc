import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Camera,
  CloudRain,
  Coins,
  Compass,
  Dna,
  Droplets,
  Eraser,
  Eye,
  EyeOff,
  Fish as FishIcon,
  Gem,
  Gift,
  LayoutGrid,
  Leaf,
  Menu,
  Moon,
  Move,
  Pipette,
  RefreshCw,
  Scissors,
  ScrollText,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Store,
  Sun,
  Swords,
  Thermometer,
  Ticket,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import type {
  ActiveEggNestDto,
  AquariumDetailDto,
  AquariumLedMode,
  AquariumMaintenanceTool,
  BattleMatchResultDto,
  InventoryItemDto,
  OfflineCatchupSummary,
  PlayerMeDto,
  TankTimeOfDay,
  TankWeatherMode,
  WalletDto,
} from '@thuytoc/shared-types';
import { UserRole } from '@thuytoc/shared-types';
import { FOOD_MAP, getSpeciesById } from '@thuytoc/game-data';
import { api, ApiClientError } from '../services/api';
import { soundEngine } from '../services/audio';
import { realtimeClient } from '../services/realtime';
import { aquariumBus } from '../game/EventBus';
import { PhaserAquariumCanvas } from '../game/PhaserAquariumCanvas';
import { QuickFishDrawer } from '../components/QuickFishDrawer';
import { FeedingCareDrawer } from '../components/FeedingCareDrawer';
import { FullFishDetailModal } from '../components/FullFishDetailModal';
import { GachaModal } from '../components/GachaModal';
import { CollectionModal } from '../components/CollectionModal';
import { BreedingModal } from '../components/BreedingModal';
import { CodexModal, type CodexTab } from '../components/CodexModal';
import { BattleModal } from '../components/BattleModal';
import { TankBattleOverlay } from '../components/TankBattleOverlay';
import { MarketplaceModal } from '../components/MarketplaceModal';
import { SocialModal } from '../components/SocialModal';
import { QuestsModal } from '../components/QuestsModal';
import { ExpeditionModal } from '../components/ExpeditionModal';
import { AdminDashboardModal } from '../components/AdminDashboardModal';
import { SettingsModal } from '../components/SettingsModal';
import { CustomConfirmModal } from '../components/CustomConfirmModal';
import { StatusBadge } from '../components/StatusBadge';
import { ToastContainer } from '../components/ToastContainer';
import type { ActiveDrawer, CareTab, ToastItem, ToastTone, UiPreferences } from '../types/ui';

interface AquariumHomeScreenProps {
  prefs: UiPreferences;
  onUpdatePrefs: (next: UiPreferences) => void;
  onLoggedOut: () => void;
}

export function AquariumHomeScreen({
  prefs,
  onUpdatePrefs,
  onLoggedOut,
}: AquariumHomeScreenProps) {
  const [player, setPlayer] = useState<PlayerMeDto | null>(null);
  const [allAquariums, setAllAquariums] = useState<AquariumDetailDto[]>([]);
  const [aquarium, setAquarium] = useState<AquariumDetailDto | null>(null);
  const [visitingTank, setVisitingTank] = useState<{
    owner: {
      userId: string;
      username: string;
      displayName: string;
      title: string;
      pvpElo: number;
      level: number;
    };
    aquarium: AquariumDetailDto;
  } | null>(null);
  const [inventory, setInventory] = useState<InventoryItemDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedFishId, setSelectedFishId] = useState<string | null>(null);
  const [activeDrawer, setActiveDrawer] = useState<ActiveDrawer>('none');
  const [careTab, setCareTab] = useState<CareTab>('food');
  const [fullDetailFishId, setFullDetailFishId] = useState<string | null>(null);
  const [gachaOpen, setGachaOpen] = useState(false);
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [collectionRefreshTick, setCollectionRefreshTick] = useState(0);
  const [codexOpen, setCodexOpen] = useState(false);
  const [codexInitialTab, setCodexInitialTab] = useState<CodexTab>('species');
  const [breedingOpen, setBreedingOpen] = useState(false);
  const [battleOpen, setBattleOpen] = useState(false);
  const [activeTankBattle, setActiveTankBattle] = useState<BattleMatchResultDto | null>(null);
  const [challengeOpponentId, setChallengeOpponentId] = useState<string | null>(null);
  const [marketplaceOpen, setMarketplaceOpen] = useState(false);
  const [socialOpen, setSocialOpen] = useState(false);
  const [questsOpen, setQuestsOpen] = useState(false);
  const [expeditionOpen, setExpeditionOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [ecoPopoverOpen, setEcoPopoverOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [feedModeFoodId, setFeedModeFoodId] = useState<string | null>(null);
  const [timeOfDay, setTimeOfDay] = useState<TankTimeOfDay>('AUTO');
  const [weather, setWeather] = useState<TankWeatherMode>('CLEAR');
  const [decorEditMode, setDecorEditMode] = useState(false);
  const [activeTool, setActiveTool] = useState<AquariumMaintenanceTool>('NONE');
  const [grimeStats, setGrimeStats] = useState<{
    wasteCount: number;
    algaeCount: number;
    overgrowthCount: number;
  }>({
    wasteCount: 0,
    algaeCount: 0,
    overgrowthCount: 0,
  });
  const [activeNests, setActiveNests] = useState<ActiveEggNestDto[]>([]);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [offlineBanner, setOfflineBanner] = useState<OfflineCatchupSummary | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((tone: ToastTone, title: string, message?: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, title, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [me, aqList, inv, nests] = await Promise.all([
        api.getMe(),
        api.listAquariums(),
        api.getInventory(),
        api.listActiveEggNests().catch(() => [] as ActiveEggNestDto[]),
      ]);
      setPlayer(me);
      setInventory(inv);
      setAllAquariums(aqList);
      setActiveNests(nests);

      if (aqList.length > 0) {
        const detail = await api.getAquarium(aqList[0].id);
        setAquarium(detail);
        if (detail.offlineDeltaSummary && detail.offlineDeltaSummary.simulatedMinutes > 0) {
          setOfflineBanner(detail.offlineDeltaSummary);
        }
      } else {
        setAquarium(null);
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError && err.status === 401) {
        onLoggedOut();
        return;
      }
      setLoadError(err instanceof ApiClientError ? err.message : 'Không thể tải dữ liệu hồ cá.');
    } finally {
      setLoading(false);
    }
  }, [onLoggedOut]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  // Sync Web Audio Engine preferences whenever Settings change
  useEffect(() => {
    soundEngine.syncPreferences(prefs.audioEnabled, prefs.audioVolume);
  }, [prefs.audioEnabled, prefs.audioVolume]);

  // Phase 5: Sync Time-of-Day, Weather, Drag-Decor Mode & Live Egg Nests to Phaser 3 Scene
  useEffect(() => {
    aquariumBus.emit('SET_AMBIANCE', { timeOfDay, weather });
  }, [timeOfDay, weather]);

  useEffect(() => {
    aquariumBus.emit('SET_DECOR_EDIT_MODE', { enabled: decorEditMode });
  }, [decorEditMode]);

  useEffect(() => {
    aquariumBus.emit('SET_MAINTENANCE_TOOL', { tool: visitingTank ? 'NONE' : activeTool });
  }, [activeTool, visitingTank]);

  useEffect(() => {
    aquariumBus.emit('SYNC_EGG_NESTS', { nests: visitingTank ? [] : activeNests });
  }, [activeNests, visitingTank]);

  // Replay Phase 5 & 6 ambiance, tools & egg nests once Phaser emits SCENE_READY
  useEffect(() => {
    return aquariumBus.on('SCENE_READY', () => {
      aquariumBus.emit('SET_AMBIANCE', { timeOfDay, weather });
      aquariumBus.emit('SET_DECOR_EDIT_MODE', { enabled: decorEditMode });
      aquariumBus.emit('SET_MAINTENANCE_TOOL', { tool: visitingTank ? 'NONE' : activeTool });
      aquariumBus.emit('SYNC_EGG_NESTS', { nests: visitingTank ? [] : activeNests });
    });
  }, [activeNests, activeTool, decorEditMode, timeOfDay, visitingTank, weather]);

  // Tick local egg nest countdown every second while incubating
  useEffect(() => {
    if (!activeNests.some((n) => !n.readyToHatch && n.secondsRemaining > 0)) return;
    const timer = window.setInterval(() => {
      setActiveNests((prev) =>
        prev.map((n) => {
          const nextSec = Math.max(0, n.secondsRemaining - 1);
          return { ...n, secondsRemaining: nextSec, readyToHatch: nextSec <= 0 };
        }),
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeNests]);

  // Subscribe to real WebSocket push events (/ws?token=...) for live Trade, Outbid, Friend & Guild alerts
  useEffect(() => {
    if (!player?.id) return;
    return realtimeClient.subscribe((ev) => {
      if (ev.type === 'CONNECTED') return;
      soundEngine.playNotificationBell();
      pushToast('info', ev.title, ev.message);
      if (ev.type === 'MARKET_SOLD' || ev.type === 'AUCTION_OUTBID' || ev.type === 'TRADE_UPDATE') {
        api.getMe().then(setPlayer).catch(() => undefined);
      }
    });
  }, [player?.id, pushToast]);

  // Periodic background server sync every 90s to keep live water/hunger/ecology authoritative
  useEffect(() => {
    if (!aquarium?.id) return;
    const aqId = aquarium.id;
    const timer = window.setInterval(async () => {
      try {
        const synced = await api.syncAquarium(aqId);
        setAquarium(synced);
      } catch {
        // Silent background sync retry next cycle
      }
    }, 90000);
    return () => window.clearInterval(timer);
  }, [aquarium?.id]);

  // Desktop keyboard shortcuts (Z, F, C, S, Esc)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape') {
        if (feedModeFoodId) {
          setFeedModeFoodId(null);
        } else if (activeTool !== 'NONE') {
          setActiveTool('NONE');
        } else if (decorEditMode) {
          setDecorEditMode(false);
        } else if (codexOpen) {
          setCodexOpen(false);
        } else if (fullDetailFishId) {
          setFullDetailFishId(null);
        } else if (gachaOpen) {
          setGachaOpen(false);
        } else if (collectionOpen) {
          setCollectionOpen(false);
        } else if (breedingOpen) {
          setBreedingOpen(false);
        } else if (battleOpen) {
          setBattleOpen(false);
        } else if (marketplaceOpen) {
          setMarketplaceOpen(false);
        } else if (socialOpen) {
          setSocialOpen(false);
        } else if (questsOpen) {
          setQuestsOpen(false);
        } else if (expeditionOpen) {
          setExpeditionOpen(false);
        } else if (adminOpen) {
          setAdminOpen(false);
        } else if (mobileMoreOpen) {
          setMobileMoreOpen(false);
        } else if (settingsOpen) {
          setSettingsOpen(false);
        } else if (ecoPopoverOpen) {
          setEcoPopoverOpen(false);
        } else if (activeDrawer !== 'none') {
          setActiveDrawer('none');
          setSelectedFishId(null);
        } else if (zenMode) {
          setZenMode(false);
        }
        return;
      }

      if (
        activeTankBattle ||
        fullDetailFishId ||
        gachaOpen ||
        collectionOpen ||
        codexOpen ||
        breedingOpen ||
        battleOpen ||
        marketplaceOpen ||
        socialOpen ||
        questsOpen ||
        expeditionOpen ||
        adminOpen ||
        settingsOpen ||
        logoutConfirmOpen
      )
        return;

      const lower = e.key.toLowerCase();
      if (lower === 'z') {
        setZenMode((prev) => !prev);
        setActiveDrawer('none');
        setEcoPopoverOpen(false);
        setFeedModeFoodId(null);
        setDecorEditMode(false);
        setActiveTool('NONE');
      } else if (lower === 'h') {
        setZenMode(false);
        setDecorEditMode(false);
        setFeedModeFoodId(null);
        setActiveDrawer('none');
        setActiveTool((prev) => (prev === 'SIPHON' ? 'NONE' : 'SIPHON'));
      } else if (lower === 'r') {
        setZenMode(false);
        setDecorEditMode(false);
        setFeedModeFoodId(null);
        setActiveDrawer('none');
        setActiveTool((prev) => (prev === 'SCRAPER' ? 'NONE' : 'SCRAPER'));
      } else if (lower === 't') {
        setZenMode(false);
        setDecorEditMode(false);
        setFeedModeFoodId(null);
        setActiveDrawer('none');
        setActiveTool((prev) => (prev === 'SHEARS' ? 'NONE' : 'SHEARS'));
      } else if (lower === 'e') {
        setZenMode(false);
        setExpeditionOpen(true);
      } else if (lower === 'g') {
        setZenMode(false);
        setGachaOpen(true);
      } else if (lower === 'b') {
        setZenMode(false);
        setCollectionOpen(true);
      } else if (lower === 'k') {
        setZenMode(false);
        setCodexOpen(true);
      } else if (lower === 'l') {
        setZenMode(false);
        setBreedingOpen(true);
      } else if (lower === 'a') {
        setZenMode(false);
        setBattleOpen(true);
      } else if (lower === 'm') {
        setZenMode(false);
        setMarketplaceOpen(true);
      } else if (lower === 'q') {
        setZenMode(false);
        setQuestsOpen(true);
      } else if (lower === 'f') {
        setZenMode(false);
        setCareTab('food');
        setActiveDrawer((prev) => (prev === 'care' && careTab === 'food' ? 'none' : 'care'));
      } else if (lower === 'c') {
        setZenMode(false);
        setCareTab('environment');
        setActiveDrawer((prev) => (prev === 'care' && careTab === 'environment' ? 'none' : 'care'));
      } else if (lower === 's') {
        setZenMode(false);
        setSettingsOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDrawer, activeTankBattle, activeTool, adminOpen, battleOpen, breedingOpen, careTab, codexOpen, collectionOpen, decorEditMode, ecoPopoverOpen, expeditionOpen, feedModeFoodId, fullDetailFishId, gachaOpen, logoutConfirmOpen, marketplaceOpen, mobileMoreOpen, questsOpen, settingsOpen, socialOpen, zenMode]);

  const selectedFish = useMemo(() => {
    const pool = visitingTank ? visitingTank.aquarium.fish : aquarium?.fish ?? [];
    return pool.find((f) => f.fishId === selectedFishId) ?? null;
  }, [aquarium, selectedFishId, visitingTank]);

  const handleSelectFish = useCallback((fishId: string) => {
    setSelectedFishId(fishId);
    setActiveDrawer('fish');
    setZenMode(false);
    setEcoPopoverOpen(false);
  }, []);

  const handleFeed = useCallback(
    async (foodId: string, normX?: number) => {
      if (!aquarium || busyAction) return;
      const foodCfg = FOOD_MAP[foodId];
      setBusyAction(`feed:${foodId}`);
      try {
        const res = await api.feedAquarium(aquarium.id, {
          foodId,
          quantity: 1,
          targetFishId: selectedFishId ?? undefined,
        });
        setAquarium(res.aquarium);
        setInventory(res.inventory);
        if (foodCfg) {
          aquariumBus.emit('SPAWN_FOOD_VISUAL', {
            foodId,
            particleHex: foodCfg.particleHex,
            buoyancy: foodCfg.buoyancy,
            normX,
          });
        }
        soundEngine.playWaterPlop();
        pushToast(
          'ok',
          `Đã thả ${foodCfg?.vnName ?? 'thức ăn'}`,
          'Đàn cá đang bơi tới thưởng thức bữa ăn theo tính cách riêng.',
        );
      } catch (err: unknown) {
        pushToast(
          'error',
          'Không thể cho ăn',
          err instanceof ApiClientError ? err.message : 'Vui lòng thử lại.',
        );
      } finally {
        setBusyAction(null);
      }
    },
    [aquarium, busyAction, pushToast, selectedFishId],
  );

  const handleBuyFood = useCallback(
    async (foodId: string, qty: number) => {
      if (busyAction) return;
      const foodCfg = FOOD_MAP[foodId];
      setBusyAction(`buy:${foodId}`);
      try {
        const res = await api.buyFood(foodId, qty);
        setInventory((prev) => {
          const exists = prev.some((i) => i.itemCode === res.inventoryItem.itemCode && i.itemType === 'FOOD');
          if (exists) {
            return prev.map((i) =>
              i.itemCode === res.inventoryItem.itemCode && i.itemType === 'FOOD' ? res.inventoryItem : i,
            );
          }
          return [...prev, res.inventoryItem];
        });
        setPlayer((prev) => (prev ? { ...prev, wallet: res.wallet } : prev));
        pushToast(
          'ok',
          `Mua +${qty} ${foodCfg?.vnName ?? 'thức ăn'}`,
          `Đã khấu trừ ${res.purchased.totalCostGold} Vàng từ ví máy chủ.`,
        );
      } catch (err: unknown) {
        pushToast(
          'error',
          'Giao dịch không thành công',
          err instanceof ApiClientError ? err.message : 'Vui lòng thử lại.',
        );
      } finally {
        setBusyAction(null);
      }
    },
    [busyAction, pushToast],
  );

  const handleCleanWater = useCallback(async () => {
    if (!aquarium || busyAction) return;
    setBusyAction('clean');
    try {
      const res = await api.cleanAquarium(aquarium.id);
      setAquarium(res.aquarium);
      if (res.wallet) {
        setPlayer((prev) => (prev ? { ...prev, wallet: res.wallet! } : prev));
      }
      aquariumBus.emit('TRIGGER_WATER_CLEANED', {
        waterQuality: res.aquarium.environment.waterQuality,
      });
      soundEngine.playBubbleShimmer();
      pushToast(
        'ok',
        'Hồ nước đã trong mát trở lại!',
        `Chất lượng nước ${res.aquarium.environment.waterQuality}% • Nhận +${res.ecologyPointsGained} Điểm Sinh Thái.`,
      );
    } catch (err: unknown) {
      pushToast(
        'error',
        'Không thể vệ sinh hồ',
        err instanceof ApiClientError ? err.message : 'Vui lòng thử lại.',
      );
    } finally {
      setBusyAction(null);
    }
  }, [aquarium, busyAction, pushToast]);

  const handleChangeTemperature = useCallback(
    async (newTemp: number) => {
      if (!aquarium || busyAction) return;
      setBusyAction('temp');
      try {
        const updated = await api.updateEnvironment(aquarium.id, { temperatureC: newTemp });
        setAquarium(updated);
        pushToast('info', `Nhiệt độ hồ đã chỉnh về ${newTemp.toFixed(1)}°C`);
      } catch (err: unknown) {
        pushToast(
          'error',
          'Không thể chỉnh nhiệt độ',
          err instanceof ApiClientError ? err.message : 'Vui lòng thử lại.',
        );
      } finally {
        setBusyAction(null);
      }
    },
    [aquarium, busyAction, pushToast],
  );

  const handlePetFish = useCallback(
    async (fishId: string) => {
      if (!aquarium || busyAction) return;
      setBusyAction(`pet:${fishId}`);
      try {
        const res = await api.interactFish(aquarium.id, fishId);
        setAquarium(res.aquarium);
        aquariumBus.emit('TRIGGER_FISH_INTERACT', {
          fishId,
          bubbleText: `❤ +${res.bondGained} Gắn kết`,
        });
        aquariumBus.emit('SPAWN_HEART_BURST', { fishId });
        soundEngine.playBubbleShimmer();
        if (res.unlockedTraitName) {
          pushToast(
            'ok',
            `✨ Khai mở Tính cách ẩn: ${res.unlockedTraitName}!`,
            res.reactionMessage,
          );
        } else {
          pushToast('ok', `Tương tác (+${res.bondGained} Gắn kết)`, res.reactionMessage);
        }
      } catch (err: unknown) {
        pushToast(
          'error',
          'Không thể tương tác',
          err instanceof ApiClientError ? err.message : 'Vui lòng thử lại.',
        );
      } finally {
        setBusyAction(null);
      }
    },
    [aquarium, busyAction, pushToast],
  );

  const handleSaveSchedules = useCallback(
    async (
      schedules: Array<{
        foodId: string;
        hourLocal: number;
        minuteLocal: number;
        quantity: number;
        isEnabled: boolean;
      }>,
    ) => {
      if (!aquarium || busyAction) return;
      setBusyAction('schedule');
      try {
        const updated = await api.updateFeedingSchedules(aquarium.id, schedules);
        setAquarium(updated);
        pushToast(
          'ok',
          'Đã lưu lịch cho ăn tự động',
          'Máy chủ sẽ tự động cho ăn theo lịch khi bạn ngoại tuyến.',
        );
      } catch (err: unknown) {
        pushToast(
          'error',
          'Không thể lưu lịch tự động',
          err instanceof ApiClientError ? err.message : 'Vui lòng thử lại.',
        );
      } finally {
        setBusyAction(null);
      }
    },
    [aquarium, busyAction, pushToast],
  );

  const handleFishRenamed = useCallback(
    (fishId: string, newNickname: string) => {
      setAquarium((prev) =>
        prev
          ? {
              ...prev,
              fish: prev.fish.map((f) => (f.fishId === fishId ? { ...f, nickname: newNickname } : f)),
            }
          : prev,
      );
      setCollectionRefreshTick((t) => t + 1);
      pushToast('ok', 'Đã đổi biệt danh cá', `Tên mới "${newNickname}" đã được lưu trên máy chủ.`);
    },
    [pushToast],
  );

  const openPersonalityCodex = useCallback(() => {
    setCodexInitialTab('personalities');
    setCodexOpen(true);
  }, []);

  const handleWalletUpdated = useCallback((wallet: WalletDto, newElo?: number) => {
    setPlayer((prev) =>
      prev
        ? { ...prev, wallet, ...(newElo !== undefined ? { pvpElo: newElo } : {}) }
        : prev,
    );
  }, []);

  const handleProfileUpdated = useCallback((displayName: string, bio: string) => {
    setPlayer((prev) => (prev ? { ...prev, displayName, bio } : prev));
  }, []);

  const closeAllOverlays = useCallback(() => {
    setGachaOpen(false);
    setCollectionOpen(false);
    setCodexOpen(false);
    setBreedingOpen(false);
    setBattleOpen(false);
    setMarketplaceOpen(false);
    setSocialOpen(false);
    setQuestsOpen(false);
    setExpeditionOpen(false);
    setAdminOpen(false);
    setMobileMoreOpen(false);
    setSettingsOpen(false);
  }, []);

  const handlePlaceFishIntoTank = useCallback(
    async (fishId: string) => {
      if (!aquarium) return;
      try {
        const updated = await api.placeFishInAquarium(aquarium.id, fishId);
        setAquarium(updated);
        pushToast('ok', 'Đã thả cá vào Hồ Gốm Chu Đậu!', 'Cá thể mới đang bơi trong hồ 2.5D của bạn.');
      } catch (err: unknown) {
        pushToast(
          'error',
          'Không thể thả cá vào hồ',
          err instanceof ApiClientError ? err.message : 'Vui lòng thử lại.',
        );
      }
    },
    [aquarium, pushToast],
  );

  const handleRemoveFishFromTank = useCallback(
    async (fishId: string) => {
      if (!aquarium) return;
      try {
        const updated = await api.removeFishFromAquarium(aquarium.id, fishId);
        setAquarium(updated);
        if (selectedFishId === fishId) {
          setSelectedFishId(null);
          setActiveDrawer('none');
        }
        pushToast('info', 'Đã cất cá vào Kho dưỡng sinh', 'Bạn có thể thả lại vào hồ bất kỳ lúc nào.');
      } catch (err: unknown) {
        pushToast(
          'error',
          'Không thể cất cá vào kho',
          err instanceof ApiClientError ? err.message : 'Vui lòng thử lại.',
        );
      }
    },
    [aquarium, pushToast, selectedFishId],
  );

  const handleSelectAquarium = useCallback(
    async (aquariumId: string) => {
      try {
        const detail = await api.getAquarium(aquariumId);
        setAquarium(detail);
        setSelectedFishId(null);
        setAllAquariums((prev) => prev.map((a) => (a.id === detail.id ? detail : a)));
        soundEngine.playBubbleShimmer();
      } catch (err: unknown) {
        pushToast('error', 'Không thể chuyển hồ', err instanceof ApiClientError ? err.message : undefined);
      }
    },
    [pushToast],
  );

  const handleUnlockAquarium = useCallback(
    async (themeCode: string) => {
      setBusyAction(`tank:${themeCode}`);
      try {
        const res = await api.unlockAquarium(themeCode);
        setAquarium(res.aquarium);
        setAllAquariums(res.aquariums);
        handleWalletUpdated(res.wallet);
        soundEngine.playGachaChime(true);
        pushToast('ok', `Đã mở khóa ${res.aquarium.name}!`, `Dung tích ${res.aquarium.capacityLiters}L sẵn sàng đón đàn cá mới.`);
      } catch (err: unknown) {
        pushToast('error', 'Chưa thể mở khóa hồ mới', err instanceof ApiClientError ? err.message : undefined);
      } finally {
        setBusyAction(null);
      }
    },
    [handleWalletUpdated, pushToast],
  );

  const handleBuyPlaceDecor = useCallback(
    async (code: string) => {
      if (!aquarium) return;
      setBusyAction(`decor:${code}`);
      try {
        const res = await api.buyAndPlaceDecor(aquarium.id, code);
        setAquarium(res.aquarium);
        setAllAquariums((prev) => prev.map((a) => (a.id === res.aquarium.id ? res.aquarium : a)));
        handleWalletUpdated(res.wallet);
        soundEngine.playBubbleShimmer();
        pushToast('ok', 'Đã bài trí tiểu cảnh vào bể 2.5D!', 'Điểm sinh thái và môi trường hồ đã tăng lên.');
      } catch (err: unknown) {
        pushToast('error', 'Không thể mua vật phẩm trang trí', err instanceof ApiClientError ? err.message : undefined);
      } finally {
        setBusyAction(null);
      }
    },
    [aquarium, handleWalletUpdated, pushToast],
  );

  const handleUpdateDecorLayout = useCallback(
    async (decor: Array<{ code: string; x: number; y: number }>) => {
      if (!aquarium) return;
      try {
        const updated = await api.updateDecorLayout(aquarium.id, decor);
        setAquarium(updated);
        setAllAquariums((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      } catch (err: unknown) {
        pushToast('error', 'Không thể cập nhật vị trí đồ trang trí', err instanceof ApiClientError ? err.message : undefined);
      }
    },
    [aquarium, pushToast],
  );

  const handleHatchEggNest = useCallback(
    async (recordId: string) => {
      if (busyAction) return;
      setBusyAction(`hatch:${recordId}`);
      try {
        const res = await api.hatchEggNest(recordId);
        soundEngine.playGachaChime(true);
        const remaining = await api.listActiveEggNests().catch(() => [] as ActiveEggNestDto[]);
        setActiveNests(remaining);
        if (aquarium) {
          try {
            const updatedAq = await api.placeFishInAquarium(aquarium.id, res.offspring.fishId);
            setAquarium(updatedAq);
            pushToast(
              'ok',
              `🐣 Cá bột ${res.offspring.nickname} (${res.offspring.rarity}) đã nở trong bể!`,
              `Thế hệ F${res.offspring.generation} đang tung tăng bơi dưới nước.`,
            );
          } catch {
            pushToast(
              'ok',
              `🐣 Cá bột ${res.offspring.nickname} (${res.offspring.rarity}) đã nở!`,
              'Hồ hiện đã đủ mật độ nên cá con được cất an toàn trong Kho cá.',
            );
          }
        }
      } catch (err: unknown) {
        pushToast(
          'warn',
          'Ổ trứng chưa sẵn sàng nở',
          err instanceof ApiClientError ? err.message : 'Vui lòng chờ hết thời gian ấp.',
        );
      } finally {
        setBusyAction(null);
      }
    },
    [aquarium, busyAction, pushToast],
  );

  // Listen to Phase 5 Phaser -> React events (Direct Decor Drag, Egg Nest Hatch, Photo Studio)
  useEffect(() => {
    const offDrag = aquariumBus.on('DECOR_DRAGGED', ({ decor }) => {
      void handleUpdateDecorLayout(decor);
      pushToast('ok', 'Đã lưu bố cục tiểu cảnh!', 'Vị trí mới trên bể 2.5D đã đồng bộ lên máy chủ.');
    });
    const offNest = aquariumBus.on('EGG_NEST_CLICKED', ({ recordId }) => {
      void handleHatchEggNest(recordId);
    });
    const offPhoto = aquariumBus.on('PHOTO_CAPTURED', ({ dataUrl, tankName }) => {
      soundEngine.playBubbleShimmer();
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `thuy-toc-${tankName.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      pushToast(
        'ok',
        '📸 Đã chụp & tải ảnh bể 2.5D!',
        'Ảnh lưu niệm có đóng dấu ấn triện đỏ THỦY TỘC.',
      );
    });
    const offGlassTap = aquariumBus.on('GLASS_TAPPED', () => {
      soundEngine.playGlassTap();
    });
    const offDirectPet = aquariumBus.on('DIRECT_PET_FISH', ({ fishId }) => {
      if (!visitingTank) void handlePetFish(fishId);
    });
    const offGrimeStats = aquariumBus.on('TANK_GRIME_STATS', (stats) => {
      setGrimeStats(stats);
    });
    const offManualClean = aquariumBus.on('MANUAL_CLEAN_PROGRESS', ({ tool, unitsCleaned }) => {
      if (!aquarium || visitingTank) return;
      if (tool === 'SIPHON') soundEngine.playSiphonTick();
      else if (tool === 'SHEARS') soundEngine.playShearSnip();
      else soundEngine.playScrubTick();
      api
        .manualCleanAquarium(aquarium.id, tool, unitsCleaned)
        .then((res) => {
          setAquarium(res.aquarium);
          handleWalletUpdated(res.wallet);
          pushToast(
            'ok',
            tool === 'SIPHON'
              ? `💧 Đã hút sạch ${res.unitsCleaned} cặn phân cá!`
              : tool === 'SHEARS'
                ? `✂️ Đã tỉa gọn ${res.unitsCleaned} nhánh thủy sinh!`
                : `🧽 Đã lau sạch ${res.unitsCleaned} mảng rêu kính!`,
            `+${res.goldGained} Vàng • +${res.ecologyPointsGained} Sinh Thái • Nước ${res.aquarium.environment.waterQuality}%`,
          );
        })
        .catch(() => undefined);
    });
    return () => {
      offDrag();
      offNest();
      offPhoto();
      offGlassTap();
      offDirectPet();
      offGrimeStats();
      offManualClean();
    };
  }, [aquarium, handleHatchEggNest, handlePetFish, handleUpdateDecorLayout, handleWalletUpdated, pushToast, visitingTank]);

  const handleCapturePhoto = useCallback(() => {
    const tankName = visitingTank?.aquarium.name ?? aquarium?.name ?? 'Hồ Gốm Chu Đậu';
    aquariumBus.emit('CAPTURE_TANK_PHOTO', { tankName });
  }, [aquarium?.name, visitingTank?.aquarium.name]);

  const handleUpdateAquariumEquipment = useCallback(
    async (payload: {
      action: 'UPGRADE_AIRSTONE' | 'UPGRADE_WATERFALL' | 'SET_LED';
      ledMode?: AquariumLedMode;
    }) => {
      if (!aquarium || busyAction) return;
      setBusyAction(`equip:${payload.action}`);
      try {
        const res = await api.updateAquariumEquipment(aquarium.id, payload);
        setAquarium(res.aquarium);
        setAllAquariums((prev) => prev.map((a) => (a.id === res.aquarium.id ? res.aquarium : a)));
        handleWalletUpdated(res.wallet);
        soundEngine.playBubbleShimmer();
        const label =
          payload.action === 'UPGRADE_AIRSTONE'
            ? `Đã nâng Máy sục khí Oxy lên Lv.${res.aquarium.environment.equipment?.airStoneLevel ?? 1}!`
            : payload.action === 'UPGRADE_WATERFALL'
              ? `Đã nâng Lọc thác gốm lên Lv.${res.aquarium.environment.equipment?.waterfallLevel ?? 1}!`
              : `Đã chuyển Đèn LED bể sang chế độ ${payload.ledMode}!`;
        pushToast('ok', `⚙️ ${label}`, 'Hiệu ứng thiết bị 2.5D đang vận hành trực tiếp trong bể.');
      } catch (err: unknown) {
        pushToast(
          'error',
          'Không thể nâng cấp thiết bị bể',
          err instanceof ApiClientError ? err.message : undefined,
        );
      } finally {
        setBusyAction(null);
      }
    },
    [aquarium, busyAction, handleWalletUpdated, pushToast],
  );

  const handleGiftVisitedFriend = useCallback(async () => {
    if (!visitingTank || busyAction) return;
    setBusyAction('visit-gift');
    try {
      const res = await api.giftFoodToFriendTank(visitingTank.owner.userId);
      handleWalletUpdated(res.wallet);
      soundEngine.playWaterPlop();
      aquariumBus.emit('SPAWN_FOOD_VISUAL', {
        foodId: 'food_basic_pellet',
        particleHex: '#d5a13e',
        buoyancy: 0.4,
        normX: 0.5,
      });
      pushToast(
        'ok',
        `Đã thả thức ăn tặng hồ ${visitingTank.owner.displayName}!`,
        `Nhận +${res.rewardEcology} Sinh thái & +${res.rewardPrestige} Danh vọng.`,
      );
    } catch (err: unknown) {
      pushToast('error', 'Không thể tặng thức ăn', err instanceof ApiClientError ? err.message : undefined);
    } finally {
      setBusyAction(null);
    }
  }, [busyAction, handleWalletUpdated, pushToast, visitingTank]);

  const handleCleanVisitedFriend = useCallback(async () => {
    if (!visitingTank || busyAction) return;
    setBusyAction('visit-clean');
    try {
      const res = await api.cleanFriendTank(visitingTank.owner.userId);
      handleWalletUpdated(res.wallet);
      setVisitingTank((prev) =>
        prev
          ? {
              ...prev,
              aquarium: {
                ...prev.aquarium,
                environment: {
                  ...prev.aquarium.environment,
                  cleanliness: res.aquariumEnvironment.cleanliness,
                  waterQuality: res.aquariumEnvironment.waterQuality,
                  ecologyScore: res.aquariumEnvironment.ecologyScore,
                },
              },
            }
          : null,
      );
      soundEngine.playBubbleShimmer();
      aquariumBus.emit('TRIGGER_WATER_CLEANED', { waterQuality: res.aquariumEnvironment.waterQuality });
      pushToast(
        'ok',
        `✨ Đã dọn sạch hồ giúp ${visitingTank.owner.displayName}!`,
        `Hồ bạn: Nước ${res.aquariumEnvironment.waterQuality}% • Sạch ${res.aquariumEnvironment.cleanliness}% | Bạn nhận +${res.rewardGold} Vàng & +${res.rewardEcology} Sinh Thái.`,
      );
    } catch (err: unknown) {
      pushToast('warn', 'Chưa thể dọn hồ giúp bạn', err instanceof ApiClientError ? err.message : undefined);
    } finally {
      setBusyAction(null);
    }
  }, [busyAction, handleWalletUpdated, pushToast, visitingTank]);

  const handleConfirmLogout = async () => {
    setBusyAction('logout');
    try {
      await api.logout();
      onLoggedOut();
    } finally {
      setBusyAction(null);
      setLogoutConfirmOpen(false);
    }
  };

  const env = aquarium?.environment;
  const wqClass = !env ? '' : env.waterQuality < 50 ? 'danger' : env.waterQuality < 72 ? 'warn' : '';
  const activeFeedFood = feedModeFoodId ? FOOD_MAP[feedModeFoodId] : null;

  const displayedAquarium = visitingTank ? visitingTank.aquarium : aquarium;

  return (
    <div
      className={`aquarium-shell ${zenMode ? 'zen-active' : ''} ${activeTankBattle || visitingTank ? 'tank-battle-active' : ''}`}
    >
      {/* LAYER 0: Full-bleed Phaser 3 2.5D Aquarium Canvas */}
      <PhaserAquariumCanvas
        aquarium={displayedAquarium}
        selectedFishId={selectedFishId}
        feedModeFoodId={visitingTank ? null : feedModeFoodId}
        prefs={prefs}
        onSelectFish={handleSelectFish}
        onWaterClickedForFeed={(foodId, normX) => {
          if (!visitingTank) void handleFeed(foodId, normX);
        }}
      />

      {/* PHASE 4/7: LIVE 2.5D FRIEND TANK VISITOR BANNER + FISH INSPECTOR CHIPS */}
      {visitingTank && !activeTankBattle && (
        <div
          className={`friend-visit-banner hud-glass-elevated ${activeDrawer === 'fish' && selectedFish ? 'with-inspector-open' : ''}`}
          style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}
          data-testid="friend-visit-25d-banner"
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 700, color: '#9df0e3' }}>
                🌊 Đang thăm bể 2.5D: {visitingTank.aquarium.name} — {visitingTank.owner.displayName}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-on-dark-secondary)' }}>
                @{visitingTank.owner.username} • {visitingTank.aquarium.fish.length} cá • Nước{' '}
                <strong>{visitingTank.aquarium.environment.waterQuality}%</strong> • Sạch{' '}
                <strong>{visitingTank.aquarium.environment.cleanliness}%</strong> • Sinh thái{' '}
                <strong>{visitingTank.aquarium.environment.ecologyScore}</strong>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busyAction !== null}
                onClick={() => void handleCleanVisitedFriend()}
                data-testid="visit-25d-clean-btn"
              >
                <Droplets size={14} />
                <span>{busyAction === 'visit-clean' ? 'Đang dọn...' : 'Dọn hồ giúp bạn (+35 Vàng)'}</span>
              </button>
              <button
                type="button"
                className="btn btn-ghost-dark btn-sm"
                disabled={busyAction !== null}
                onClick={() => void handleGiftVisitedFriend()}
                data-testid="visit-25d-gift-btn"
              >
                <Gift size={14} />
                <span>Tặng thức ăn</span>
              </button>
              <button
                type="button"
                className="btn btn-coral btn-sm"
                onClick={() => {
                  const oppId = visitingTank.owner.userId;
                  setVisitingTank(null);
                  setSelectedFishId(null);
                  setActiveDrawer('none');
                  setChallengeOpponentId(oppId);
                  setBattleOpen(true);
                }}
              >
                <Swords size={14} />
                <span>Thách đấu</span>
              </button>
              <button
                type="button"
                className="btn btn-ghost-dark btn-sm"
                onClick={() => {
                  setVisitingTank(null);
                  setSelectedFishId(null);
                  setActiveDrawer('none');
                }}
                data-testid="visit-25d-exit-btn"
              >
                <ArrowLeft size={14} />
                <span>Về hồ của tôi</span>
              </button>
            </div>
          </div>

          {visitingTank.aquarium.fish.length > 0 && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                flexWrap: 'wrap',
                paddingTop: 6,
                borderTop: '1px solid rgba(115, 206, 192, 0.2)',
              }}
              data-testid="visit-25d-fish-strip"
            >
              <span style={{ fontSize: 11, color: '#9ee7d8', fontWeight: 600 }}>
                Bấm xem cá của bạn:
              </span>
              {visitingTank.aquarium.fish.map((fish) => {
                const sp = getSpeciesById(fish.speciesId);
                const variant =
                  sp.variants.find((v) => v.code === fish.genetics.variantCode) ?? sp.variants[0];
                const isSelected = selectedFishId === fish.fishId;
                return (
                  <button
                    key={fish.fishId}
                    type="button"
                    className={`fish-chip-btn hud-glass ${isSelected ? 'selected' : ''}`}
                    style={{ minHeight: 28, fontSize: 11.5, padding: '2px 9px' }}
                    onClick={() => handleSelectFish(fish.fishId)}
                    data-testid={`visit-fish-chip-${fish.fishId}`}
                  >
                    <span className="fish-dot" style={{ background: variant.primaryHex }} />
                    <span>
                      {fish.nickname} ({fish.rarity}·Lv.{fish.level})
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Loading Skeleton Overlay */}
      {loading && (
        <div className="center-state-card" role="status" aria-label="Đang tải hồ cá">
          <div className="hud-glass-elevated" style={{ width: 340, padding: 22, borderRadius: 'var(--r-lg)' }}>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 20, marginBottom: 12 }}>
              Đang đồng bộ Hồ Gốm Chu Đậu...
            </div>
            <div className="skeleton-box" style={{ height: 14, width: '78%', marginBottom: 10 }} />
            <div className="skeleton-box" style={{ height: 14, width: '58%', marginBottom: 14 }} />
            <div className="skeleton-box" style={{ height: 42, width: '100%' }} />
          </div>
        </div>
      )}

      {/* Error Recovery Overlay */}
      {!loading && loadError && (
        <div className="center-state-card" role="alert">
          <div className="hud-glass-elevated" style={{ width: 380, padding: 24, borderRadius: 'var(--r-lg)' }}>
            <h2 style={{ margin: '0 0 8px', fontFamily: 'var(--font-display)', fontSize: 21 }}>
              Mất kết nối hồ thủy sinh
            </h2>
            <p style={{ margin: '0 0 16px', fontSize: 13.5, color: 'var(--text-on-dark-secondary)', lineHeight: 1.5 }}>
              {loadError}
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => void loadWorkspace()}>
                <RefreshCw size={15} />
                <span>Thử kết nối lại</span>
              </button>
              <button type="button" className="btn btn-ghost-dark btn-sm" onClick={onLoggedOut}>
                Về màn hình đăng nhập
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Empty Aquarium State (only if authenticated & 0 fish) */}
      {!loading && !loadError && aquarium && aquarium.fish.length === 0 && (
        <div className="center-state-card" style={{ background: 'rgba(7,22,29,0.45)', pointerEvents: 'none' }}>
          <div className="hud-glass-elevated" style={{ padding: 20, borderRadius: 'var(--r-lg)', maxWidth: 360 }}>
            <h3 style={{ margin: '0 0 6px', fontFamily: 'var(--font-display)' }}>Hồ đang tĩnh lặng</h3>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--text-on-dark-secondary)' }}>
              Chưa có cá thể nào trong hồ này. Hãy thả cá từ kho hoặc kiểm tra lại hồ cá.
            </p>
          </div>
        </div>
      )}

      {/* LAYER 1: Desktop Slim Left Rail (64px) — Complete M1 + M2 + M3 Navigation */}
      {aquarium && player && (
        <nav className="desktop-rail hud-glass" aria-label="Điều hướng chính THỦY TỘC">
          <div className="rail-logo" title="THỦY TỘC – Huyền Thoại Cá Việt">
            <FishIcon size={22} />
          </div>

          <button
            type="button"
            className={`rail-btn ${activeDrawer === 'none' && !gachaOpen && !collectionOpen && !codexOpen && !breedingOpen && !battleOpen && !expeditionOpen && !marketplaceOpen && !socialOpen && !questsOpen && !adminOpen && !settingsOpen ? 'active' : ''}`}
            onClick={() => {
              closeAllOverlays();
              setActiveDrawer('none');
              setSelectedFishId(null);
              setFeedModeFoodId(null);
            }}
            aria-label="Ngắm hồ cá"
          >
            <FishIcon size={20} />
            <span className="rail-tooltip">Hồ cá (Home)</span>
          </button>

          <button
            type="button"
            className={`rail-btn ${collectionOpen ? 'active' : ''}`}
            onClick={() => {
              closeAllOverlays();
              setCollectionOpen(true);
            }}
            aria-label="Kho cá thuần Việt"
            data-testid="rail-collection-btn"
          >
            <LayoutGrid size={20} />
            <span className="rail-tooltip">Kho cá (B)</span>
          </button>

          <button
            type="button"
            className={`rail-btn ${codexOpen ? 'active' : ''}`}
            style={{ color: codexOpen ? '#9df0e3' : '#73cec0' }}
            onClick={() => {
              closeAllOverlays();
              setCodexInitialTab('species');
              setCodexOpen(true);
            }}
            aria-label="Bách Khoa Thủy Tộc"
            data-testid="rail-codex-btn"
          >
            <BookOpen size={20} />
            <span className="rail-tooltip">Bách Khoa (K)</span>
          </button>

          <button
            type="button"
            className={`rail-btn ${gachaOpen ? 'active' : ''}`}
            style={{ color: gachaOpen ? '#f8d682' : '#e4bd67' }}
            onClick={() => {
              closeAllOverlays();
              setGachaOpen(true);
            }}
            aria-label="Triệu hồi Gacha cá Việt"
            data-testid="rail-gacha-btn"
          >
            <Sparkles size={20} />
            <span className="rail-tooltip">Gacha (G)</span>
          </button>

          <button
            type="button"
            className={`rail-btn ${breedingOpen ? 'active' : ''}`}
            onClick={() => {
              closeAllOverlays();
              setBreedingOpen(true);
            }}
            aria-label="Lai tạo di truyền"
            data-testid="rail-breeding-btn"
          >
            <Dna size={20} />
            <span className="rail-tooltip">Lai tạo (L)</span>
          </button>

          <button
            type="button"
            className={`rail-btn ${battleOpen ? 'active' : ''}`}
            style={{ color: battleOpen ? '#ffab97' : '#e0765f' }}
            onClick={() => {
              closeAllOverlays();
              setChallengeOpponentId(null);
              setBattleOpen(true);
            }}
            aria-label="Đấu trường Auto Battle"
            data-testid="rail-battle-btn"
          >
            <Swords size={20} />
            <span className="rail-tooltip">Đấu trường (A)</span>
          </button>

          <button
            type="button"
            className={`rail-btn ${expeditionOpen ? 'active' : ''}`}
            style={{ color: expeditionOpen ? '#9ef2e4' : '#57c8b6' }}
            onClick={() => {
              closeAllOverlays();
              setExpeditionOpen(true);
            }}
            aria-label="Sông Quê Du Ký — Vớt cá bản địa"
            data-testid="rail-expedition-btn"
          >
            <Compass size={20} />
            <span className="rail-tooltip">Du Ký Sông Quê (E)</span>
          </button>

          <button
            type="button"
            className={`rail-btn ${marketplaceOpen ? 'active' : ''}`}
            onClick={() => {
              closeAllOverlays();
              setMarketplaceOpen(true);
            }}
            aria-label="Chợ cá Thủy Tộc"
            data-testid="rail-market-btn"
          >
            <Store size={20} />
            <span className="rail-tooltip">Chợ cá (M)</span>
          </button>

          <button
            type="button"
            className={`rail-btn ${socialOpen ? 'active' : ''}`}
            onClick={() => {
              closeAllOverlays();
              setSocialOpen(true);
            }}
            aria-label="Bạn bè, Xếp hạng và Hồ sơ"
            data-testid="rail-social-btn"
          >
            <Users size={20} />
            <span className="rail-tooltip">Bạn bè & Xếp hạng</span>
          </button>

          <button
            type="button"
            className={`rail-btn ${questsOpen ? 'active' : ''}`}
            onClick={() => {
              closeAllOverlays();
              setQuestsOpen(true);
            }}
            aria-label="Nhiệm vụ"
            data-testid="rail-quests-btn"
          >
            <ScrollText size={20} />
            <span className="rail-tooltip">Nhiệm vụ (Q)</span>
          </button>

          {player.role === UserRole.ADMIN && (
            <button
              type="button"
              className={`rail-btn ${adminOpen ? 'active' : ''}`}
              style={{ color: '#9ee8da' }}
              onClick={() => {
                closeAllOverlays();
                setAdminOpen(true);
              }}
              aria-label="Dashboard Quản trị Kinh tế"
              data-testid="rail-admin-btn"
            >
              <BarChart3 size={20} />
              <span className="rail-tooltip">Quản trị Kinh tế</span>
            </button>
          )}

          <div className="rail-divider" />

          <button
            type="button"
            className={`rail-btn ${settingsOpen ? 'active' : ''}`}
            onClick={() => setSettingsOpen(true)}
            aria-label="Cài đặt"
            data-testid="rail-settings-btn"
          >
            <Settings size={20} />
            <span className="rail-tooltip">Cài đặt (S)</span>
          </button>
        </nav>
      )}

      {/* LAYER 2: Top Ambient Status Pill + Compact Wallet Pill */}
      {aquarium && env && player && (
        <header className="top-hud-bar">
          <div className="ambient-pill-wrap">
            <button
              type="button"
              className="ambient-pill hud-glass"
              onClick={() => setEcoPopoverOpen((p) => !p)}
              aria-expanded={ecoPopoverOpen}
              data-testid="ambient-ecology-pill"
            >
              <span className="tank-title-chip">{aquarium.name}</span>
              <span className="metric-chip">
                <Thermometer size={14} color="#e2a23b" />
                <strong className="tabular">{env.temperatureC.toFixed(1)}°C</strong>
              </span>
              <span className={`metric-chip ${wqClass}`}>
                <Droplets size={14} color={env.waterQuality < 72 ? '#e2a23b' : '#73cec0'} />
                <span>Nước</span>
                <strong className="tabular">{env.waterQuality}%</strong>
              </span>
              <span className="metric-chip">
                <Leaf size={14} color="#3eb47f" />
                <strong className="tabular">{env.ecologyScore}</strong>
              </span>
            </button>

            {ecoPopoverOpen && (
              <div className="ecology-popover hud-glass-elevated" data-testid="ecology-popover">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <strong style={{ fontFamily: 'var(--font-display)', fontSize: 16 }}>
                    {aquarium.name} ({aquarium.capacityLiters}L)
                  </strong>
                  <button
                    type="button"
                    className="btn btn-ghost-dark btn-icon btn-sm"
                    onClick={() => setEcoPopoverOpen(false)}
                    aria-label="Đóng thông tin sinh thái"
                  >
                    <X size={15} />
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-on-dark-secondary)' }}>Chất lượng nước</span>
                    <StatusBadge
                      tone={env.waterQuality >= 75 ? 'ok' : env.waterQuality >= 50 ? 'warn' : 'danger'}
                      label={`${env.waterQuality}%`}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-on-dark-secondary)' }}>Độ sạch đáy hồ</span>
                    <strong className="tabular">{env.cleanliness}%</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-on-dark-secondary)' }}>Độ bền bộ lọc (Cấp {env.filterTier})</span>
                    <strong className="tabular">{env.filterDurability}%</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-on-dark-secondary)' }}>Số cá đang nuôi</span>
                    <strong className="tabular">{aquarium.fish.length} cá thể bản địa</strong>
                  </div>
                </div>

                {/* Phase 5: Day/Sunset/Night Cycle + Monsoon Rain + Photo Studio */}
                <div
                  style={{
                    marginTop: 10,
                    paddingTop: 10,
                    borderTop: '1px solid var(--border-jade-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: '#9ee7d8', display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Sun size={13} />
                    <span>Ánh sáng bể (Ngày / Hoàng hôn / Đêm)</span>
                  </div>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    {(
                      [
                        { id: 'AUTO', label: 'Tự động' },
                        { id: 'MORNING', label: 'Sáng' },
                        { id: 'DAY', label: 'Trưa' },
                        { id: 'SUNSET', label: 'Hoàng hôn' },
                        { id: 'NIGHT', label: 'Đêm ✨' },
                      ] as Array<{ id: TankTimeOfDay; label: string }>
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        className={`btn btn-sm ${timeOfDay === t.id ? 'btn-primary' : 'btn-ghost-dark'}`}
                        style={{ minHeight: 28, padding: '0 8px', fontSize: 11.5 }}
                        onClick={() => setTimeOfDay(t.id)}
                        data-testid={`ambiance-time-${t.id}`}
                      >
                        {t.id === 'NIGHT' && <Moon size={11} />}
                        <span>{t.label}</span>
                      </button>
                    ))}
                  </div>

                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${weather === 'RAIN' ? 'btn-coral' : 'btn-ghost-dark'}`}
                      style={{ flex: 1, minHeight: 30, fontSize: 11.5 }}
                      onClick={() => setWeather((w) => (w === 'RAIN' ? 'CLEAR' : 'RAIN'))}
                      data-testid="ambiance-weather-rain"
                    >
                      <CloudRain size={13} />
                      <span>{weather === 'RAIN' ? 'Đang Mưa rào 🌧' : 'Bật Mưa rào'}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost-dark btn-sm"
                      style={{ flex: 1, minHeight: 30, fontSize: 11.5 }}
                      onClick={() => {
                        setEcoPopoverOpen(false);
                        handleCapturePhoto();
                      }}
                      data-testid="photo-studio-btn"
                    >
                      <Camera size={13} />
                      <span>Chụp ảnh bể</span>
                    </button>
                  </div>
                </div>

                <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => {
                      setEcoPopoverOpen(false);
                      setCareTab('environment');
                      setActiveDrawer('care');
                    }}
                  >
                    <SlidersHorizontal size={14} />
                    <span>Bảo trì hồ</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="wallet-pill hud-glass" aria-label="Tài nguyên nghệ nhân" data-testid="wallet-pill">
            <button
              type="button"
              onClick={() => setGachaOpen(true)}
              title="Vé Gacha — Nhấn để mở Triệu hồi"
              style={{ background: 'none', border: 'none', color: 'inherit', padding: 0, cursor: 'pointer' }}
              className="wallet-item"
              data-testid="wallet-tickets-btn"
            >
              <Ticket size={15} color="#73cec0" />
              <span className="tabular">{player.wallet.gachaTickets}</span>
            </button>
            <span style={{ width: 1, height: 15, background: 'var(--border-jade-subtle)' }} aria-hidden="true" />
            <button
              type="button"
              onClick={() => setGachaOpen(true)}
              title="Ngọc — Nhấn để mở Triệu hồi"
              style={{ background: 'none', border: 'none', color: 'inherit', padding: 0, cursor: 'pointer' }}
              className="wallet-item"
            >
              <Gem size={14} color="#7dc1f5" />
              <span className="tabular">{player.wallet.jade.toLocaleString('vi-VN')}</span>
            </button>
            <span style={{ width: 1, height: 15, background: 'var(--border-jade-subtle)' }} aria-hidden="true" />
            <span className="wallet-item" title="Vàng">
              <Coins size={15} color="#d5a13e" />
              <span className="tabular" data-testid="wallet-gold">
                {player.wallet.gold.toLocaleString('vi-VN')}
              </span>
            </span>
            <span style={{ width: 1, height: 15, background: 'var(--border-jade-subtle)' }} aria-hidden="true" />
            <span className="wallet-item" title="Điểm Sinh Thái">
              <Leaf size={15} color="#3eb47f" />
              <span className="tabular" data-testid="wallet-eco">
                {player.wallet.ecologyPoints.toLocaleString('vi-VN')}
              </span>
            </span>
          </div>
        </header>
      )}

      {/* Active Tap-Water Feed Mode Hint Banner */}
      {activeFeedFood && !zenMode && !activeTankBattle && (
        <div className="feed-mode-banner" role="status">
          <Utensils size={15} />
          <span>
            Chạm vào mặt nước để thả <strong>{activeFeedFood.vnName}</strong>
          </span>
          <button
            type="button"
            className="btn btn-ghost-dark btn-sm"
            style={{ minHeight: 28, padding: '0 8px' }}
            onClick={() => setFeedModeFoodId(null)}
          >
            Xong
          </button>
        </div>
      )}

      {/* Phase 5: Active Direct 2.5D Drag-and-Drop Decor Banner */}
      {decorEditMode && !zenMode && !activeTankBattle && !visitingTank && (
        <div className="feed-mode-banner" role="status" data-testid="decor-drag-banner">
          <Move size={15} />
          <span>Kéo thả các nhãn tiểu cảnh trực tiếp trong bể 2.5D để bố trí lại</span>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            style={{ minHeight: 28, padding: '0 10px' }}
            onClick={() => setDecorEditMode(false)}
            data-testid="exit-drag-decor-btn"
          >
            Xong
          </button>
        </div>
      )}

      {/* Phase 6 & 7: Active Interactive Maintenance Tool Banner (Siphon / Algae Scraper / Shears) */}
      {activeTool !== 'NONE' && !zenMode && !activeTankBattle && !visitingTank && (
        <div className="feed-mode-banner" role="status" data-testid="maintenance-tool-banner">
          {activeTool === 'SIPHON' ? (
            <Pipette size={15} />
          ) : activeTool === 'SHEARS' ? (
            <Scissors size={15} />
          ) : (
            <Eraser size={15} />
          )}
          <span>
            {activeTool === 'SIPHON'
              ? `Di chuyển Ống hút xuống đáy sỏi để hút phân cá (${grimeStats.wasteCount > 0 ? `Còn ${grimeStats.wasteCount} cặn` : 'Đáy hồ đã sạch bong!'})`
              : activeTool === 'SHEARS'
                ? `Bấm hoặc kéo Kéo tỉa qua các ngọn rong mọc dài phát sáng để cắt tỉa (${grimeStats.overgrowthCount > 0 ? `Còn ${grimeStats.overgrowthCount} nhánh dài` : 'Cây thủy sinh đã gọn gàng!'})`
                : `Chà Bọt biển lên mảng rêu xanh ở góc kính (${grimeStats.algaeCount > 0 ? `Còn ${grimeStats.algaeCount} mảng` : 'Mặt kính đã trong vắt!'})`}
          </span>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            style={{ minHeight: 28, padding: '0 10px' }}
            onClick={() => setActiveTool('NONE')}
            data-testid="exit-maintenance-tool-btn"
          >
            Xong
          </button>
        </div>
      )}

      {/* Phase 5: Live Floating Egg Nest Quick-Hatch Pill */}
      {activeNests.length > 0 && !zenMode && !activeTankBattle && !visitingTank && !decorEditMode && !activeFeedFood && activeTool === 'NONE' && (
        <div className="feed-mode-banner" role="status" data-testid="active-egg-nest-banner">
          <span>
            🥚 Ổ trứng <strong>{activeNests[0].speciesVnName}</strong>:{' '}
            {activeNests[0].readyToHatch
              ? 'Đã sẵn sàng nở cá con!'
              : `Đang ấp (${activeNests[0].secondsRemaining}s)`}
          </span>
          {activeNests[0].readyToHatch && (
            <button
              type="button"
              className="btn btn-coral btn-sm"
              style={{ minHeight: 28, padding: '0 10px' }}
              disabled={busyAction !== null}
              onClick={() => void handleHatchEggNest(activeNests[0].recordId)}
              data-testid="hatch-egg-nest-btn"
            >
              ✨ Nở cá con ngay
            </button>
          )}
        </div>
      )}

      {/* Offline Catch-Up Summary Banner */}
      {offlineBanner && !zenMode && !activeTankBattle && (
        <div className="offline-banner hud-glass-elevated" role="status">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: 13.5, color: '#92e8d9' }}>
              Mô phỏng ngoại tuyến ({offlineBanner.simulatedMinutes} phút)
            </strong>
            <button
              type="button"
              onClick={() => setOfflineBanner(null)}
              aria-label="Đóng tóm tắt ngoại tuyến"
              style={{ background: 'none', border: 'none', color: 'var(--text-on-dark-muted)', cursor: 'pointer' }}
            >
              <X size={15} />
            </button>
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--text-on-dark-secondary)' }}>
            Cho ăn tự động: <strong>{offlineBanner.autoFeedCount}</strong> lượt • Nhận{' '}
            <strong>+{offlineBanner.ecologyPointsEarned}</strong> Điểm Sinh Thái.
          </div>
        </div>
      )}

      {/* LAYER 3: Desktop Fish Quick-Picker Chips & Bottom Floating Action Cluster */}
      {aquarium && (
        <>
          {!activeFeedFood && !decorEditMode && activeTool === 'NONE' && activeNests.length === 0 && (
            <div className="fish-quick-strip" aria-label="Chọn nhanh cá thể trong hồ">
              {aquarium.fish.map((fish) => {
                const sp = getSpeciesById(fish.speciesId);
                const variant =
                  sp.variants.find((v) => v.code === fish.genetics.variantCode) ?? sp.variants[0];
                const isSelected = selectedFishId === fish.fishId;
                return (
                  <button
                    key={fish.fishId}
                    type="button"
                    className={`fish-chip-btn hud-glass ${isSelected ? 'selected' : ''}`}
                    onClick={() => handleSelectFish(fish.fishId)}
                    data-testid={`fish-chip-${fish.speciesId}`}
                  >
                    <span className="fish-dot" style={{ background: variant.primaryHex }} />
                    <span>{fish.nickname}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="bottom-action-cluster hud-glass" aria-label="Thao tác nhanh chăm sóc hồ">
            <button
              type="button"
              className="btn btn-coral btn-sm"
              onClick={() => setGachaOpen(true)}
              data-testid="quick-gacha-btn"
            >
              <Sparkles size={15} />
              <span>Gacha</span>
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setEcoPopoverOpen(false);
                setActiveTool('NONE');
                setCareTab('food');
                setActiveDrawer('care');
              }}
              data-testid="quick-feed-btn"
            >
              <Utensils size={15} />
              <span>Cho ăn</span>
            </button>
            <button
              type="button"
              className={`btn btn-sm ${activeTool === 'SIPHON' ? 'btn-coral' : 'btn-ghost-dark'}`}
              onClick={() => {
                setEcoPopoverOpen(false);
                setDecorEditMode(false);
                setFeedModeFoodId(null);
                setActiveDrawer('none');
                setActiveTool((prev) => (prev === 'SIPHON' ? 'NONE' : 'SIPHON'));
              }}
              title="Chọn Ống hút cặn phân cá dưới đáy (Phím H)"
              data-testid="tool-siphon-btn"
            >
              <Pipette size={15} />
              <span>Ống hút{grimeStats.wasteCount > 0 ? ` (${grimeStats.wasteCount})` : ''}</span>
            </button>
            <button
              type="button"
              className={`btn btn-sm ${activeTool === 'SCRAPER' ? 'btn-coral' : 'btn-ghost-dark'}`}
              onClick={() => {
                setEcoPopoverOpen(false);
                setDecorEditMode(false);
                setFeedModeFoodId(null);
                setActiveDrawer('none');
                setActiveTool((prev) => (prev === 'SCRAPER' ? 'NONE' : 'SCRAPER'));
              }}
              title="Chọn Bọt biển lau rêu bám kính hồ (Phím R)"
              data-testid="tool-scraper-btn"
            >
              <Eraser size={15} />
              <span>Lau rêu{grimeStats.algaeCount > 0 ? ` (${grimeStats.algaeCount})` : ''}</span>
            </button>
            <button
              type="button"
              className={`btn btn-sm ${activeTool === 'SHEARS' ? 'btn-coral' : 'btn-ghost-dark'}`}
              onClick={() => {
                setEcoPopoverOpen(false);
                setDecorEditMode(false);
                setFeedModeFoodId(null);
                setActiveDrawer('none');
                setActiveTool((prev) => (prev === 'SHEARS' ? 'NONE' : 'SHEARS'));
              }}
              title="Chọn Kéo tỉa nhánh cây thủy sinh mọc dài (Phím T)"
              data-testid="tool-shears-btn"
            >
              <Scissors size={15} />
              <span>Tỉa cây{grimeStats.overgrowthCount > 0 ? ` (${grimeStats.overgrowthCount})` : ''}</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost-dark btn-sm"
              disabled={busyAction !== null}
              onClick={() => {
                setActiveTool('NONE');
                void handleCleanWater();
              }}
              data-testid="quick-clean-btn"
            >
              <Droplets size={15} />
              <span>{busyAction === 'clean' ? 'Đang vệ sinh...' : 'Thay nước'}</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost-dark btn-sm"
              onClick={() => {
                setZenMode(true);
                setActiveDrawer('none');
                setEcoPopoverOpen(false);
                setFeedModeFoodId(null);
                setActiveTool('NONE');
              }}
              data-testid="quick-zen-btn"
            >
              <Eye size={15} />
              <span>Zen</span>
            </button>
          </div>
        </>
      )}

      {/* Mobile Floating Settings + Zen FABs */}
      {aquarium && !zenMode && !activeTankBattle && activeDrawer === 'none' && (
        <>
          <button
            type="button"
            className="mobile-settings-fab hud-glass"
            onClick={() => setSettingsOpen(true)}
            aria-label="Cài đặt hệ thống"
            data-testid="mobile-settings-btn"
          >
            <Settings size={18} />
          </button>
          <button
            type="button"
            className="mobile-zen-fab hud-glass"
            onClick={() => {
              setZenMode(true);
              setEcoPopoverOpen(false);
              setFeedModeFoodId(null);
            }}
            aria-label="Chế độ ngắm toàn màn hình Zen"
            data-testid="mobile-zen-btn"
          >
            <Eye size={18} />
          </button>
        </>
      )}

      {/* Mobile Thumb-Zone Bottom Dock (5 clean thumb targets >= 48px) */}
      {aquarium && player && (
        <nav className="mobile-dock hud-glass-elevated" aria-label="Điều hướng di động">
          <button
            type="button"
            className={`dock-btn ${activeDrawer === 'none' && !gachaOpen && !battleOpen && !marketplaceOpen && !mobileMoreOpen ? 'active' : ''}`}
            onClick={() => {
              closeAllOverlays();
              setActiveDrawer('none');
              setSelectedFishId(null);
              setFeedModeFoodId(null);
            }}
          >
            <FishIcon size={19} />
            <span>Hồ cá</span>
          </button>

          <button
            type="button"
            className={`dock-btn ${gachaOpen ? 'active' : ''}`}
            style={{ color: '#f3cb73' }}
            onClick={() => {
              closeAllOverlays();
              setGachaOpen(true);
            }}
            data-testid="mobile-dock-gacha"
          >
            <Sparkles size={19} />
            <span>Gacha</span>
          </button>

          <button
            type="button"
            className={`dock-btn ${battleOpen ? 'active' : ''}`}
            style={{ color: '#f39887' }}
            onClick={() => {
              closeAllOverlays();
              setBattleOpen(true);
            }}
            data-testid="mobile-dock-battle"
          >
            <Swords size={19} />
            <span>Đấu 3v3</span>
          </button>

          <button
            type="button"
            className={`dock-btn ${marketplaceOpen ? 'active' : ''}`}
            onClick={() => {
              closeAllOverlays();
              setMarketplaceOpen(true);
            }}
            data-testid="mobile-dock-market"
          >
            <Store size={19} />
            <span>Chợ cá</span>
          </button>

          <button
            type="button"
            className={`dock-btn ${mobileMoreOpen ? 'active' : ''}`}
            onClick={() => setMobileMoreOpen((p) => !p)}
            data-testid="mobile-dock-more"
          >
            <Menu size={19} />
            <span>Mở rộng</span>
          </button>
        </nav>
      )}

      {/* Mobile More Hub Bottom Sheet (gives 1-tap access to Collection, Breeding, Care, Social, Quests, Admin) */}
      {mobileMoreOpen && player && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMoreOpen(false);
          }}
        >
          <div className="context-drawer hud-glass-elevated" style={{ maxHeight: '55vh' }}>
            <div className="drawer-header">
              <h3 className="drawer-title" style={{ fontSize: 18 }}>Danh Mục Thủy Tộc</h3>
              <button
                type="button"
                className="btn btn-ghost-dark btn-icon btn-sm"
                onClick={() => setMobileMoreOpen(false)}
                aria-label="Đóng"
              >
                <X size={16} />
              </button>
            </div>
            <div className="drawer-body">
              <div className="mobile-hub-grid">
                <button
                  type="button"
                  className="btn btn-ghost-dark"
                  onClick={() => {
                    closeAllOverlays();
                    setCollectionOpen(true);
                  }}
                >
                  <LayoutGrid size={16} /> Kho cá
                </button>
                <button
                  type="button"
                  className="btn btn-ghost-dark"
                  onClick={() => {
                    closeAllOverlays();
                    setCodexInitialTab('species');
                    setCodexOpen(true);
                  }}
                  data-testid="mobile-hub-codex"
                >
                  <BookOpen size={16} /> Bách Khoa
                </button>
                <button
                  type="button"
                  className="btn btn-ghost-dark"
                  onClick={() => {
                    closeAllOverlays();
                    setBreedingOpen(true);
                  }}
                >
                  <Dna size={16} /> Lai tạo
                </button>
                <button
                  type="button"
                  className="btn btn-ghost-dark"
                  onClick={() => {
                    closeAllOverlays();
                    setActiveDrawer('none');
                    setDecorEditMode(false);
                    setActiveTool('SIPHON');
                  }}
                  data-testid="mobile-hub-siphon"
                >
                  <Pipette size={16} /> Ống hút ({grimeStats.wasteCount})
                </button>
                <button
                  type="button"
                  className="btn btn-ghost-dark"
                  onClick={() => {
                    closeAllOverlays();
                    setActiveDrawer('none');
                    setDecorEditMode(false);
                    setActiveTool('SCRAPER');
                  }}
                  data-testid="mobile-hub-scraper"
                >
                  <Eraser size={16} /> Lau rêu ({grimeStats.algaeCount})
                </button>
                <button
                  type="button"
                  className="btn btn-ghost-dark"
                  onClick={() => {
                    closeAllOverlays();
                    setActiveDrawer('none');
                    setDecorEditMode(false);
                    setActiveTool('SHEARS');
                  }}
                  data-testid="mobile-hub-shears"
                >
                  <Scissors size={16} /> Tỉa cây ({grimeStats.overgrowthCount})
                </button>
                <button
                  type="button"
                  className="btn btn-ghost-dark"
                  style={{ color: '#9ef2e4' }}
                  onClick={() => {
                    closeAllOverlays();
                    setExpeditionOpen(true);
                  }}
                  data-testid="mobile-hub-expedition"
                >
                  <Compass size={16} /> Du Ký Sông Quê
                </button>
                <button
                  type="button"
                  className="btn btn-ghost-dark"
                  onClick={() => {
                    closeAllOverlays();
                    setCareTab('food');
                    setActiveDrawer('care');
                  }}
                >
                  <Utensils size={16} /> Cho ăn & Nước
                </button>
                <button
                  type="button"
                  className="btn btn-ghost-dark"
                  onClick={() => {
                    closeAllOverlays();
                    setSocialOpen(true);
                  }}
                >
                  <Users size={16} /> Bạn & Xếp hạng
                </button>
                <button
                  type="button"
                  className="btn btn-ghost-dark"
                  onClick={() => {
                    closeAllOverlays();
                    setQuestsOpen(true);
                  }}
                >
                  <ScrollText size={16} /> Nhiệm vụ
                </button>
                <button
                  type="button"
                  className="btn btn-ghost-dark"
                  onClick={() => {
                    closeAllOverlays();
                    setSettingsOpen(true);
                  }}
                >
                  <Settings size={16} /> Cài đặt
                </button>
                {player.role === UserRole.ADMIN && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ gridColumn: '1 / -1' }}
                    onClick={() => {
                      closeAllOverlays();
                      setAdminOpen(true);
                    }}
                  >
                    <BarChart3 size={16} /> Quản trị Kinh tế (ADMIN)
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Zen Mode Exit + Photo Studio Pill */}
      {zenMode && (
        <div
          className="zen-exit-pill hud-glass-elevated"
          style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 12px' }}
        >
          <button
            type="button"
            className="btn btn-ghost-dark btn-sm"
            onClick={handleCapturePhoto}
            data-testid="zen-photo-btn"
          >
            <Camera size={15} />
            <span>Chụp ảnh</span>
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setZenMode(false)}
            data-testid="zen-exit-btn"
          >
            <EyeOff size={15} />
            <span>Thoát Zen (Z)</span>
          </button>
        </div>
      )}

      {/* LAYER 4: Contextual Drawers & Modals */}
      {!zenMode && !activeTankBattle && activeDrawer === 'fish' && selectedFish && displayedAquarium && (
        <QuickFishDrawer
          fish={selectedFish}
          allFish={displayedAquarium.fish}
          relationships={displayedAquarium.relationships}
          interacting={busyAction === `pet:${selectedFish.fishId}`}
          inTank
          readOnlyVisitor={Boolean(visitingTank)}
          ownerDisplayName={visitingTank?.owner.displayName}
          onClose={() => {
            setActiveDrawer('none');
            setSelectedFishId(null);
          }}
          onPet={visitingTank ? undefined : (fishId) => void handlePetFish(fishId)}
          onQuickFeed={
            visitingTank
              ? undefined
              : () => {
                  setCareTab('food');
                  setActiveDrawer('care');
                }
          }
          onOpenFullDetail={(fishId) => {
            if (!visitingTank) setFullDetailFishId(fishId);
          }}
          onOpenPersonalityCodex={openPersonalityCodex}
        />
      )}

      {!zenMode && !activeTankBattle && !visitingTank && activeDrawer === 'care' && aquarium && player && (
        <FeedingCareDrawer
          aquarium={aquarium}
          allAquariums={allAquariums}
          inventory={inventory}
          goldBalance={player.wallet.gold}
          ecologyPoints={player.wallet.ecologyPoints}
          activeTab={careTab}
          feedModeFoodId={feedModeFoodId}
          decorEditMode={decorEditMode}
          activeTool={activeTool}
          wasteCount={grimeStats.wasteCount}
          algaeCount={grimeStats.algaeCount}
          overgrowthCount={grimeStats.overgrowthCount}
          busyAction={busyAction}
          onTabChange={setCareTab}
          onToggleDecorEditMode={() => {
            setActiveTool('NONE');
            setDecorEditMode((prev) => !prev);
            setActiveDrawer('none');
          }}
          onSelectTool={(tool) => {
            setDecorEditMode(false);
            setFeedModeFoodId(null);
            setActiveTool(tool);
            if (tool !== 'NONE') setActiveDrawer('none');
          }}
          onUpdateEquipment={(payload) => void handleUpdateAquariumEquipment(payload)}
          onSelectAquarium={(id) => void handleSelectAquarium(id)}
          onUnlockAquarium={(code) => void handleUnlockAquarium(code)}
          onBuyPlaceDecor={(code) => void handleBuyPlaceDecor(code)}
          onUpdateDecorLayout={(decor) => void handleUpdateDecorLayout(decor)}
          onClose={() => {
            setActiveDrawer('none');
            setFeedModeFoodId(null);
          }}
          onFeedDirect={(foodId) => void handleFeed(foodId)}
          onToggleFeedMode={(foodId) =>
            setFeedModeFoodId((prev) => (prev === foodId ? null : foodId))
          }
          onBuyFood={(foodId, qty) => void handleBuyFood(foodId, qty)}
          onCleanWater={() => void handleCleanWater()}
          onChangeTemperature={(temp) => void handleChangeTemperature(temp)}
          onSaveSchedules={(schedules) => void handleSaveSchedules(schedules)}
        />
      )}

      <FullFishDetailModal
        fishId={fullDetailFishId}
        onClose={() => setFullDetailFishId(null)}
        onRenamed={handleFishRenamed}
        onWalletUpdated={handleWalletUpdated}
        onFishUpdated={(updatedFish) => {
          setCollectionRefreshTick((t) => t + 1);
          setAquarium((prev) =>
            prev
              ? {
                  ...prev,
                  fish: prev.fish.map((f) =>
                    f.fishId === updatedFish.fishId
                      ? {
                          ...f,
                          level: updatedFish.level,
                          xp: updatedFish.xp,
                          equippedRelicCode: updatedFish.equippedRelicCode,
                          relicLevel: updatedFish.relicLevel,
                          awakeningStars: updatedFish.awakeningStars,
                          isFavorite: updatedFish.isFavorite,
                          combatStats: updatedFish.combatStats,
                        }
                      : f,
                  ),
                }
              : prev,
          );
        }}
        onOpenPersonalityCodex={openPersonalityCodex}
        onToast={pushToast}
      />

      {player && (
        <CodexModal
          open={codexOpen}
          initialTab={codexInitialTab}
          onClose={() => setCodexOpen(false)}
          onWalletUpdated={handleWalletUpdated}
          onToast={pushToast}
        />
      )}

      {player && (
        <GachaModal
          open={gachaOpen}
          wallet={player.wallet}
          onClose={() => setGachaOpen(false)}
          onWalletUpdated={handleWalletUpdated}
          onPlaceFishIntoTank={handlePlaceFishIntoTank}
          onToast={pushToast}
        />
      )}

      {aquarium && (
        <CollectionModal
          open={collectionOpen}
          aquariumId={aquarium.id}
          aquariumFishCount={aquarium.fish.length}
          aquariumFish={aquarium.fish}
          aquariumRelationships={aquarium.relationships}
          interactingFishId={busyAction?.startsWith('pet:') ? busyAction.slice(4) : null}
          refreshTick={collectionRefreshTick}
          onClose={() => setCollectionOpen(false)}
          onPlaceFish={handlePlaceFishIntoTank}
          onRemoveFish={handleRemoveFishFromTank}
          onPetFish={(fishId) => void handlePetFish(fishId)}
          onWalletUpdated={handleWalletUpdated}
          onOpenFullDetail={(fishId) => {
            setFullDetailFishId(fishId);
          }}
          onOpenPersonalityCodex={openPersonalityCodex}
          onToast={pushToast}
        />
      )}

      {player && (
        <BreedingModal
          open={breedingOpen}
          wallet={player.wallet}
          onClose={() => setBreedingOpen(false)}
          onWalletUpdated={handleWalletUpdated}
          onPlaceFishIntoTank={handlePlaceFishIntoTank}
          onEggNestCreated={() => {
            setBreedingOpen(false);
            api
              .listActiveEggNests()
              .then(setActiveNests)
              .catch(() => undefined);
          }}
          onOpenFullDetail={(fishId) => {
            setBreedingOpen(false);
            setFullDetailFishId(fishId);
          }}
          onToast={pushToast}
        />
      )}

      {player && (
        <BattleModal
          open={battleOpen}
          initialChallengeOpponentId={challengeOpponentId}
          onClose={() => {
            setBattleOpen(false);
            setChallengeOpponentId(null);
          }}
          onOpenCollection={() => {
            setBattleOpen(false);
            setChallengeOpponentId(null);
            setCollectionOpen(true);
          }}
          onLaunchTankBattle={(match) => {
            closeAllOverlays();
            setChallengeOpponentId(null);
            setActiveDrawer('none');
            setSelectedFishId(null);
            setEcoPopoverOpen(false);
            setFeedModeFoodId(null);
            setZenMode(false);
            setActiveTankBattle(match);
          }}
          onWalletUpdated={handleWalletUpdated}
          onToast={pushToast}
        />
      )}

      {/* LIVE 2.5D IN-TANK AUTO BATTLE SPATIAL HUD OVERLAY */}
      {activeTankBattle && (
        <TankBattleOverlay
          match={activeTankBattle}
          onExitToTank={() => setActiveTankBattle(null)}
          onOpenBattleSetup={() => {
            setActiveTankBattle(null);
            setBattleOpen(true);
          }}
        />
      )}

      {player && (
        <MarketplaceModal
          open={marketplaceOpen}
          currentUserId={player.id}
          wallet={player.wallet}
          onClose={() => setMarketplaceOpen(false)}
          onWalletUpdated={handleWalletUpdated}
          onAquariumRefresh={() => void loadWorkspace()}
          onToast={pushToast}
        />
      )}

      {player && (
        <SocialModal
          open={socialOpen}
          player={player}
          onClose={() => setSocialOpen(false)}
          onWalletUpdated={handleWalletUpdated}
          onProfileUpdated={handleProfileUpdated}
          onChallengePlayer={(opponentId) => {
            setChallengeOpponentId(opponentId);
            setBattleOpen(true);
          }}
          onVisitFriend25D={(visit) => {
            closeAllOverlays();
            setActiveDrawer('none');
            setSelectedFishId(null);
            setZenMode(false);
            setVisitingTank(visit);
            soundEngine.playBubbleShimmer();
          }}
          onToast={pushToast}
        />
      )}

      {player && (
        <QuestsModal
          open={questsOpen}
          onClose={() => setQuestsOpen(false)}
          onWalletUpdated={handleWalletUpdated}
          onToast={pushToast}
        />
      )}

      {player && (
        <ExpeditionModal
          open={expeditionOpen}
          onClose={() => setExpeditionOpen(false)}
          onWalletUpdated={handleWalletUpdated}
          onPlaceFishIntoTank={handlePlaceFishIntoTank}
          onInventoryRefresh={() => {
            api.getInventory().then(setInventory).catch(() => undefined);
          }}
          onToast={pushToast}
        />
      )}

      {player && player.role === UserRole.ADMIN && (
        <AdminDashboardModal open={adminOpen} onClose={() => setAdminOpen(false)} />
      )}

      {player && (
        <SettingsModal
          open={settingsOpen}
          player={player}
          prefs={prefs}
          onUpdatePrefs={onUpdatePrefs}
          onRequestLogout={() => {
            setSettingsOpen(false);
            setLogoutConfirmOpen(true);
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      <CustomConfirmModal
        open={logoutConfirmOpen}
        title="Đăng xuất khỏi THỦY TỘC?"
        description="Hồ cá và lịch chăm sóc tự động của bạn vẫn tiếp tục được mô phỏng an toàn trên máy chủ PostgreSQL khi bạn vắng mặt."
        confirmLabel="Đăng xuất"
        cancelLabel="Ở lại hồ"
        danger
        busy={busyAction === 'logout'}
        onConfirm={() => void handleConfirmLogout()}
        onCancel={() => setLogoutConfirmOpen(false)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
