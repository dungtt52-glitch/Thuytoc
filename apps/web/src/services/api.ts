import type {
  ActiveEggNestDto,
  AdminEconomyDashboardDto,
  ApiErrorResponse,
  ApiSuccessResponse,
  AquariumDetailDto,
  AquariumLedMode,
  AquariumTemplateConfig,
  BattleDailyLimitsOverviewDto,
  BattleFormat,
  BattleHistorySummaryDto,
  BattleMatchResultDto,
  BreedingPreviewDto,
  BreedingRecordDto,
  BulkReleaseFishResponseDto,
  CampaignChapterSummaryDto,
  DecorCatalogItemConfig,
  DirectTradeSessionDto,
  ExhibitionResultDto,
  ExpeditionClaimResultDto,
  ExpeditionStatusDto,
  FeedingScheduleDto,
  FishCodexResponseDto,
  FishDto,
  FishShardDto,
  FriendItemDto,
  GachaBannerDto,
  GachaHistoryItemDto,
  GachaPullResponseDto,
  GameEventDto,
  GuildDetailDto,
  GuildSummaryDto,
  InventoryItemDto,
  LeaderboardEntryDto,
  ManualCleanResponseDto,
  MarketplaceBuyOrderDto,
  MarketplaceListingDto,
  PedigreeNodeDto,
  PlayerFormationsDto,
  PlayerMeDto,
  PublicPlayerSummaryDto,
  QuestItemDto,
  Rarity,
  ReleaseFishResponseDto,
  RelicItemConfig,
  TradeTransactionDto,
  WalletDto,
} from '@thuytoc/shared-types';
import type {
  AuthSessionResponse,
  BuyFoodResponseDto,
  CleanResponseDto,
  FeedResponseDto,
  FullFishDetailDto,
  InteractResponseDto,
} from '../types/ui';

const API_BASE =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || '/api/v1';

export class ApiClientError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
    this.status = status;
  }
}

const REFRESH_TOKEN_KEY = 'thuytoc_session_rt_v1';
const REMEMBER_PREF_KEY = 'thuytoc_remember_me_v1';

let inMemoryAccessToken: string | null = null;
let refreshInFlight: Promise<string | null> | null = null;

function readStoredRefreshToken(): string | null {
  try {
    return (
      window.localStorage.getItem(REFRESH_TOKEN_KEY) ||
      window.sessionStorage.getItem(REFRESH_TOKEN_KEY) ||
      null
    );
  } catch {
    return null;
  }
}

function getRememberPreference(): boolean {
  try {
    const v = window.localStorage.getItem(REMEMBER_PREF_KEY);
    return v === null ? true : v === '1';
  } catch {
    return true;
  }
}

function persistRefreshToken(token: string | undefined | null, rememberMe?: boolean): void {
  try {
    const shouldRemember = rememberMe ?? getRememberPreference();
    if (rememberMe !== undefined) {
      window.localStorage.setItem(REMEMBER_PREF_KEY, shouldRemember ? '1' : '0');
    }
    window.localStorage.removeItem(REFRESH_TOKEN_KEY);
    window.sessionStorage.removeItem(REFRESH_TOKEN_KEY);
    if (!token) return;
    if (shouldRemember) {
      window.localStorage.setItem(REFRESH_TOKEN_KEY, token);
    } else {
      window.sessionStorage.setItem(REFRESH_TOKEN_KEY, token);
    }
  } catch {
    // Ignore storage restriction errors; HttpOnly cookie still works when supported
  }
}

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

function generateIdempotencyKey(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}:${rand}`;
}

async function rawFetch<T>(
  path: string,
  init: RequestInit = {},
  allowRetryRefresh = true,
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryAccessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryAccessToken}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers,
      credentials: 'include',
    });
  } catch {
    throw new ApiClientError(
      'NETWORK_UNREACHABLE',
      'Không thể kết nối máy chủ THỦY TỘC. Hãy kiểm tra API đang chạy.',
      0,
    );
  }

  if (response.status === 401 && allowRetryRefresh && !path.startsWith('/auth/')) {
    const renewed = await tryRefreshSession();
    if (renewed) {
      return rawFetch<T>(path, init, false);
    }
  }

  const text = await response.text();
  let parsed: ApiSuccessResponse<T> | ApiErrorResponse | null = null;
  try {
    parsed = text ? (JSON.parse(text) as ApiSuccessResponse<T> | ApiErrorResponse) : null;
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    if (parsed && 'error' in parsed && parsed.error) {
      throw new ApiClientError(parsed.error.code, parsed.error.message, response.status);
    }
    throw new ApiClientError(
      `HTTP_${response.status}`,
      'Máy chủ trả về lỗi không xác định. Vui lòng thử lại.',
      response.status,
    );
  }

  if (parsed && 'success' in parsed && parsed.success) {
    return parsed.data;
  }

  throw new ApiClientError('INVALID_PAYLOAD', 'Phản hồi từ máy chủ không hợp lệ.', response.status);
}

export async function tryRefreshSession(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    try {
      const storedToken = readStoredRefreshToken();
      const data = await rawFetch<AuthSessionResponse>(
        '/auth/refresh',
        {
          method: 'POST',
          ...(storedToken ? { body: JSON.stringify({ refreshToken: storedToken }) } : {}),
        },
        false,
      );
      setAccessToken(data.accessToken);
      if (data.refreshToken) {
        persistRefreshToken(data.refreshToken);
      }
      return data.accessToken;
    } catch {
      setAccessToken(null);
      persistRefreshToken(null);
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

export const api = {
  async register(input: {
    email: string;
    username: string;
    password: string;
    rememberMe?: boolean;
  }): Promise<AuthSessionResponse> {
    const { rememberMe = true, ...payload } = input;
    const res = await rawFetch<AuthSessionResponse>(
      '/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      false,
    );
    setAccessToken(res.accessToken);
    persistRefreshToken(res.refreshToken ?? null, rememberMe);
    return res;
  },

  async login(input: {
    identifier: string;
    password: string;
    rememberMe?: boolean;
  }): Promise<AuthSessionResponse> {
    const { rememberMe = true, ...payload } = input;
    const res = await rawFetch<AuthSessionResponse>(
      '/auth/login',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      false,
    );
    setAccessToken(res.accessToken);
    persistRefreshToken(res.refreshToken ?? null, rememberMe);
    return res;
  },

  async logout(): Promise<void> {
    const storedToken = readStoredRefreshToken();
    try {
      await rawFetch<{ loggedOut: boolean }>(
        '/auth/logout',
        {
          method: 'POST',
          ...(storedToken ? { body: JSON.stringify({ refreshToken: storedToken }) } : {}),
        },
        false,
      );
    } finally {
      setAccessToken(null);
      persistRefreshToken(null);
    }
  },

  getMe(): Promise<PlayerMeDto> {
    return rawFetch<PlayerMeDto>('/players/me');
  },

  listAquariums(): Promise<AquariumDetailDto[]> {
    return rawFetch<AquariumDetailDto[]>('/aquariums');
  },

  getAquarium(aquariumId: string): Promise<AquariumDetailDto> {
    return rawFetch<AquariumDetailDto>(`/aquariums/${aquariumId}`);
  },

  syncAquarium(aquariumId: string): Promise<AquariumDetailDto> {
    return rawFetch<AquariumDetailDto>(`/aquariums/${aquariumId}/sync`, { method: 'POST' });
  },

  feedAquarium(
    aquariumId: string,
    payload: { foodId: string; quantity?: number; targetFishId?: string },
  ): Promise<FeedResponseDto> {
    return rawFetch<FeedResponseDto>(`/aquariums/${aquariumId}/feed`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  cleanAquarium(aquariumId: string): Promise<CleanResponseDto> {
    return rawFetch<CleanResponseDto>(`/aquariums/${aquariumId}/clean`, {
      method: 'POST',
    });
  },

  manualCleanAquarium(
    aquariumId: string,
    tool: 'SIPHON' | 'SCRAPER' | 'SHEARS',
    unitsCleaned: number,
  ): Promise<ManualCleanResponseDto> {
    return rawFetch<ManualCleanResponseDto>(`/aquariums/${aquariumId}/manual-clean`, {
      method: 'POST',
      body: JSON.stringify({ tool, unitsCleaned }),
    });
  },

  updateAquariumEquipment(
    aquariumId: string,
    payload: {
      action: 'UPGRADE_AIRSTONE' | 'UPGRADE_WATERFALL' | 'SET_LED';
      ledMode?: AquariumLedMode;
    },
  ): Promise<{ aquarium: AquariumDetailDto; wallet: WalletDto }> {
    return rawFetch(`/aquariums/${aquariumId}/equipment`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateEnvironment(
    aquariumId: string,
    payload: { temperatureC: number },
  ): Promise<AquariumDetailDto> {
    return rawFetch<AquariumDetailDto>(`/aquariums/${aquariumId}/environment`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  interactFish(aquariumId: string, fishId: string): Promise<InteractResponseDto> {
    return rawFetch<InteractResponseDto>(`/aquariums/${aquariumId}/interact`, {
      method: 'POST',
      body: JSON.stringify({ fishId, interactionType: 'PET' }),
    });
  },

  updateFeedingSchedules(
    aquariumId: string,
    schedules: Array<Omit<FeedingScheduleDto, 'id' | 'aquariumId'>>,
  ): Promise<AquariumDetailDto> {
    return rawFetch<AquariumDetailDto>(`/aquariums/${aquariumId}/feeding-schedules`, {
      method: 'PUT',
      body: JSON.stringify({ schedules }),
    });
  },

  getInventory(): Promise<InventoryItemDto[]> {
    return rawFetch<InventoryItemDto[]>('/inventory');
  },

  buyFood(foodId: string, quantity: number): Promise<BuyFoodResponseDto> {
    return rawFetch<BuyFoodResponseDto>('/shop/food/buy', {
      method: 'POST',
      headers: {
        'Idempotency-Key': generateIdempotencyKey(`buy-${foodId}`),
      },
      body: JSON.stringify({ foodId, quantity }),
    });
  },

  getFishDetail(fishId: string): Promise<FullFishDetailDto> {
    return rawFetch<FullFishDetailDto>(`/fish/${fishId}`);
  },

  renameFish(fishId: string, nickname: string): Promise<{ fishId: string; nickname: string }> {
    return rawFetch<{ fishId: string; nickname: string }>(`/fish/${fishId}/nickname`, {
      method: 'PATCH',
      body: JSON.stringify({ nickname }),
    });
  },

  listMyFish(): Promise<FishDto[]> {
    return rawFetch<FishDto[]>('/fish');
  },

  getFishPedigree(fishId: string): Promise<PedigreeNodeDto> {
    return rawFetch<PedigreeNodeDto>(`/fish/${fishId}/pedigree`);
  },

  placeFishInAquarium(aquariumId: string, fishId: string): Promise<AquariumDetailDto> {
    return rawFetch<AquariumDetailDto>(`/aquariums/${aquariumId}/fish/place`, {
      method: 'POST',
      body: JSON.stringify({ fishId }),
    });
  },

  removeFishFromAquarium(aquariumId: string, fishId: string): Promise<AquariumDetailDto> {
    return rawFetch<AquariumDetailDto>(`/aquariums/${aquariumId}/fish/remove`, {
      method: 'POST',
      body: JSON.stringify({ fishId }),
    });
  },

  getGachaBanners(): Promise<{ banners: GachaBannerDto[]; shards: FishShardDto[] }> {
    return rawFetch<{ banners: GachaBannerDto[]; shards: FishShardDto[] }>('/gacha/banners');
  },

  pullGacha(payload: {
    bannerCode: string;
    count: 1 | 10;
    currency: 'TICKET' | 'JADE' | 'GOLD';
  }): Promise<GachaPullResponseDto> {
    return rawFetch<GachaPullResponseDto>('/gacha/pull', {
      method: 'POST',
      headers: {
        'Idempotency-Key': generateIdempotencyKey(`gacha-${payload.bannerCode}`),
      },
      body: JSON.stringify(payload),
    });
  },

  getGachaHistory(): Promise<GachaHistoryItemDto[]> {
    return rawFetch<GachaHistoryItemDto[]>('/gacha/history');
  },

  exchangeShards(payload: {
    speciesId: string;
    rarity: Rarity;
  }): Promise<{ fish: FishDto; shards: FishShardDto[] }> {
    return rawFetch<{ fish: FishDto; shards: FishShardDto[] }>('/gacha/exchange-shards', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  previewBreeding(fatherId: string, motherId: string): Promise<BreedingPreviewDto> {
    return rawFetch<BreedingPreviewDto>('/breeding/preview', {
      method: 'POST',
      body: JSON.stringify({ fatherId, motherId }),
    });
  },

  startBreeding(
    fatherId: string,
    motherId: string,
    incubateInTank = false,
  ): Promise<{ record: BreedingRecordDto; wallet: WalletDto }> {
    return rawFetch<{ record: BreedingRecordDto; wallet: WalletDto }>('/breeding/start', {
      method: 'POST',
      headers: {
        'Idempotency-Key': generateIdempotencyKey(`breed-${fatherId.slice(0, 6)}`),
      },
      body: JSON.stringify({ fatherId, motherId, incubateInTank }),
    });
  },

  listBreedingRecords(): Promise<BreedingRecordDto[]> {
    return rawFetch<BreedingRecordDto[]>('/breeding/records');
  },

  listActiveEggNests(): Promise<ActiveEggNestDto[]> {
    return rawFetch<ActiveEggNestDto[]>('/breeding/nests');
  },

  hatchEggNest(recordId: string): Promise<{ hatched: boolean; offspring: FishDto }> {
    return rawFetch(`/breeding/${recordId}/hatch`, { method: 'POST' });
  },

  // --- MILESTONE 3: BATTLE, MARKETPLACE, MULTIPLAYER, QUESTS & ADMIN ---
  getBattleArena(): Promise<{
    stages: Array<{
      code: string;
      mode: string;
      vnTitle: string;
      subtitle: string;
      recommendedPower: number;
      rewardGold: number;
      rewardJade: number;
      rewardPrestige: number;
      rewardTickets: number;
    }>;
    campaignChapters: CampaignChapterSummaryDto[];
    clearedStageCodes: string[];
    dailyLimits: BattleDailyLimitsOverviewDto;
    formations: PlayerFormationsDto;
    pvpOpponents: Array<{
      userId: string;
      username: string;
      displayName: string;
      title: string;
      pvpElo: number;
      isBot: boolean;
      defensePower?: number;
      defenseFormationCode?: string;
      squadPreview: Array<{
        speciesId: string;
        speciesVnName: string;
        nickname: string;
        rarity: Rarity;
        variantCode: string;
      }>;
    }>;
  }> {
    return rawFetch('/battles/arena');
  },

  getBattleFormations(): Promise<PlayerFormationsDto> {
    return rawFetch<PlayerFormationsDto>('/battles/formations');
  },

  saveBattleFormation(payload: {
    role: 'ATTACK' | 'DEFENSE';
    format: BattleFormat;
    formationCode: string;
    slots: Array<string | null>;
  }): Promise<PlayerFormationsDto> {
    return rawFetch<PlayerFormationsDto>('/battles/formations', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  startBattle(payload: {
    mode: 'PVE' | 'PVP' | 'RANKED' | 'TOURNAMENT' | 'BOSS';
    format?: BattleFormat;
    formationCode?: string;
    squadFishIds: string[];
    stageCode?: string;
    opponentUserId?: string;
  }): Promise<BattleMatchResultDto> {
    return rawFetch<BattleMatchResultDto>('/battles/start', {
      method: 'POST',
      headers: { 'Idempotency-Key': generateIdempotencyKey(`battle-${payload.mode}`) },
      body: JSON.stringify(payload),
    });
  },

  getBattleHistory(): Promise<BattleHistorySummaryDto[]> {
    return rawFetch<BattleHistorySummaryDto[]>('/battles/history');
  },

  getBattleReplay(matchId: string): Promise<BattleMatchResultDto> {
    return rawFetch<BattleMatchResultDto>(`/battles/${matchId}/replay`);
  },

  getMarketplaceListings(params?: {
    speciesId?: string;
    rarity?: string;
    listingType?: string;
    sort?: string;
  }): Promise<MarketplaceListingDto[]> {
    const qs = new URLSearchParams();
    if (params?.speciesId && params.speciesId !== 'ALL') qs.set('speciesId', params.speciesId);
    if (params?.rarity && params.rarity !== 'ALL') qs.set('rarity', params.rarity);
    if (params?.listingType && params.listingType !== 'ALL') qs.set('listingType', params.listingType);
    if (params?.sort) qs.set('sort', params.sort);
    const tail = qs.toString() ? `?${qs.toString()}` : '';
    return rawFetch<MarketplaceListingDto[]>(`/marketplace/listings${tail}`);
  },

  createMarketplaceListing(payload: {
    fishId: string;
    listingType: 'FIXED' | 'AUCTION';
    priceGold: number;
    durationHours?: number;
  }): Promise<MarketplaceListingDto> {
    return rawFetch<MarketplaceListingDto>('/marketplace/listings', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  buyMarketplaceListing(listingId: string): Promise<{
    tradeId: string;
    fishId: string;
    grossGold: number;
    taxGold: number;
    wallet: WalletDto;
  }> {
    return rawFetch(`/marketplace/listings/${listingId}/buy`, {
      method: 'POST',
      headers: { 'Idempotency-Key': generateIdempotencyKey(`mkt-buy-${listingId.slice(0, 8)}`) },
    });
  },

  bidMarketplaceListing(
    listingId: string,
    bidAmount: number,
  ): Promise<{ listingId: string; highestBidGold: number; wallet: WalletDto }> {
    return rawFetch(`/marketplace/listings/${listingId}/bid`, {
      method: 'POST',
      headers: { 'Idempotency-Key': generateIdempotencyKey(`mkt-bid-${listingId.slice(0, 8)}`) },
      body: JSON.stringify({ bidAmount }),
    });
  },

  settleAuction(listingId: string): Promise<{ settled: boolean; grossGold: number }> {
    return rawFetch(`/marketplace/listings/${listingId}/settle`, { method: 'POST' });
  },

  cancelMarketplaceListing(listingId: string): Promise<{ cancelled: boolean }> {
    return rawFetch(`/marketplace/listings/${listingId}`, { method: 'DELETE' });
  },

  getMyTrades(): Promise<TradeTransactionDto[]> {
    return rawFetch<TradeTransactionDto[]>('/marketplace/trades');
  },

  searchPlayers(q?: string): Promise<PublicPlayerSummaryDto[]> {
    const tail = q ? `?q=${encodeURIComponent(q)}` : '';
    return rawFetch<PublicPlayerSummaryDto[]>(`/social/players${tail}`);
  },

  listFriends(): Promise<FriendItemDto[]> {
    return rawFetch<FriendItemDto[]>('/social/friends');
  },

  sendFriendRequest(targetUserId: string): Promise<{ friendshipId: string; status: string }> {
    return rawFetch('/social/friends/request', {
      method: 'POST',
      body: JSON.stringify({ targetUserId }),
    });
  },

  respondFriendRequest(friendshipId: string, accept: boolean): Promise<{ status: string }> {
    return rawFetch(`/social/friends/${friendshipId}/respond`, {
      method: 'POST',
      body: JSON.stringify({ accept }),
    });
  },

  visitPlayerAquarium(targetUserId: string): Promise<{
    owner: {
      userId: string;
      username: string;
      displayName: string;
      title: string;
      pvpElo: number;
      level: number;
    };
    aquarium: {
      id: string;
      name: string;
      capacityLiters: number;
      temperatureC: number;
      waterQuality: number;
      ecologyScore: number;
      fish: FishDto[];
    };
    aquariumDetail: AquariumDetailDto;
  }> {
    return rawFetch(`/social/visit/${targetUserId}`);
  },

  giftFoodToFriendTank(targetUserId: string): Promise<{
    gifted: boolean;
    rewardEcology: number;
    rewardPrestige: number;
    wallet: WalletDto;
  }> {
    return rawFetch(`/social/visit/${targetUserId}/gift-food`, { method: 'POST' });
  },

  cleanFriendTank(targetUserId: string): Promise<{
    cleaned: boolean;
    rewardGold: number;
    rewardEcology: number;
    rewardPrestige: number;
    aquariumEnvironment: {
      cleanliness: number;
      waterQuality: number;
      ecologyScore: number;
    };
    wallet: WalletDto;
  }> {
    return rawFetch(`/social/visit/${targetUserId}/clean-tank`, { method: 'POST' });
  },

  getLeaderboard(category: 'elo' | 'ecology' | 'collection' | 'exhibition'): Promise<LeaderboardEntryDto[]> {
    return rawFetch<LeaderboardEntryDto[]>(`/social/leaderboard?category=${category}`);
  },

  enterExhibition(fishId: string): Promise<ExhibitionResultDto> {
    return rawFetch<ExhibitionResultDto>('/social/exhibition/enter', {
      method: 'POST',
      body: JSON.stringify({ fishId }),
    });
  },

  updateMyProfile(payload: { displayName?: string; bio?: string }): Promise<{ displayName: string; bio: string }> {
    return rawFetch('/players/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  listQuests(): Promise<QuestItemDto[]> {
    return rawFetch<QuestItemDto[]>('/quests');
  },

  claimQuest(questId: string): Promise<{
    claimed: boolean;
    questId: string;
    wallet: WalletDto;
  }> {
    return rawFetch(`/quests/${questId}/claim`, { method: 'POST' });
  },

  getAdminEconomyMetrics(): Promise<AdminEconomyDashboardDto> {
    return rawFetch<AdminEconomyDashboardDto>('/admin/economy-metrics');
  },

  // --- PHASE 4: DECOR SHOP, MULTI-AQUARIUM, BUY ORDERS, 1-1 TRADE, GUILDS, EVENTS ---
  getAquariumCatalog(): Promise<{
    decorCatalog: DecorCatalogItemConfig[];
    aquariumTemplates: AquariumTemplateConfig[];
    ownedThemeCodes: string[];
    ownedDecorCounts: Record<string, number>;
  }> {
    return rawFetch('/aquariums/catalog');
  },

  unlockAquarium(
    themeCode: string,
    customName?: string,
  ): Promise<{ aquarium: AquariumDetailDto; aquariums: AquariumDetailDto[]; wallet: WalletDto }> {
    return rawFetch('/aquariums', {
      method: 'POST',
      body: JSON.stringify({ themeCode, customName }),
    });
  },

  buyAndPlaceDecor(
    aquariumId: string,
    code: string,
    x?: number,
    y?: number,
  ): Promise<{ aquarium: AquariumDetailDto; wallet: WalletDto }> {
    return rawFetch(`/aquariums/${aquariumId}/decor/buy-place`, {
      method: 'POST',
      body: JSON.stringify({ code, x, y }),
    });
  },

  updateDecorLayout(
    aquariumId: string,
    decor: Array<{ code: string; x: number; y: number }>,
  ): Promise<AquariumDetailDto> {
    return rawFetch<AquariumDetailDto>(`/aquariums/${aquariumId}/decor`, {
      method: 'PATCH',
      body: JSON.stringify({ decor }),
    });
  },

  listBuyOrders(): Promise<MarketplaceBuyOrderDto[]> {
    return rawFetch<MarketplaceBuyOrderDto[]>('/marketplace/buy-orders');
  },

  createBuyOrder(payload: {
    speciesId: string;
    minRarity: Rarity;
    offerGold: number;
  }): Promise<{ orderId: string; speciesVnName: string; offerGold: number; wallet: WalletDto }> {
    return rawFetch('/marketplace/buy-orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  fulfillBuyOrder(
    orderId: string,
    fishId: string,
  ): Promise<{ filled: boolean; sellerNetGold: number; taxGold: number; wallet: WalletDto }> {
    return rawFetch(`/marketplace/buy-orders/${orderId}/fulfill`, {
      method: 'POST',
      body: JSON.stringify({ fishId }),
    });
  },

  cancelBuyOrder(orderId: string): Promise<{ cancelled: boolean; wallet: WalletDto }> {
    return rawFetch(`/marketplace/buy-orders/${orderId}`, { method: 'DELETE' });
  },

  listDirectTrades(): Promise<DirectTradeSessionDto[]> {
    return rawFetch<DirectTradeSessionDto[]>('/marketplace/direct-trades');
  },

  createDirectTrade(payload: {
    partnerUserId: string;
    fishId?: string;
    gold?: number;
  }): Promise<{ sessionId: string }> {
    return rawFetch('/marketplace/direct-trades', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateDirectTradeOffer(
    sessionId: string,
    payload: { fishId?: string | null; gold: number },
  ): Promise<{ updated: boolean }> {
    return rawFetch(`/marketplace/direct-trades/${sessionId}/offer`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  confirmDirectTrade(
    sessionId: string,
  ): Promise<{ completed: boolean; waitingForPartner?: boolean; wallet?: WalletDto }> {
    return rawFetch(`/marketplace/direct-trades/${sessionId}/confirm`, { method: 'POST' });
  },

  cancelDirectTrade(sessionId: string): Promise<{ cancelled: boolean }> {
    return rawFetch(`/marketplace/direct-trades/${sessionId}`, { method: 'DELETE' });
  },

  listGuilds(): Promise<GuildSummaryDto[]> {
    return rawFetch<GuildSummaryDto[]>('/guilds');
  },

  getMyGuild(): Promise<GuildDetailDto | null> {
    return rawFetch<GuildDetailDto | null>('/guilds/mine');
  },

  createGuild(name: string, tag: string): Promise<{ guild: GuildDetailDto; wallet: WalletDto }> {
    return rawFetch('/guilds', {
      method: 'POST',
      body: JSON.stringify({ name, tag }),
    });
  },

  joinGuild(guildId: string): Promise<GuildDetailDto> {
    return rawFetch<GuildDetailDto>(`/guilds/${guildId}/join`, { method: 'POST' });
  },

  leaveGuild(): Promise<{ left: boolean }> {
    return rawFetch('/guilds/leave', { method: 'POST' });
  },

  listEvents(): Promise<GameEventDto[]> {
    return rawFetch<GameEventDto[]>('/events');
  },

  claimEvent(code: string): Promise<{
    claimed: boolean;
    eventCode: string;
    rewards: { gold: number; jade: number; gachaTickets: number; ecologyPoints: number };
    wallet: WalletDto;
  }> {
    return rawFetch(`/events/${code}/claim`, { method: 'POST' });
  },

  // --- PHASE 5: FISH CODEX, RELICS & TRAINING LEVEL-UP ---
  getFishCodex(): Promise<FishCodexResponseDto> {
    return rawFetch<FishCodexResponseDto>('/fish/codex');
  },

  claimCodexMilestone(milestoneCode: string): Promise<{
    claimed: boolean;
    milestoneCode: string;
    rewards: { gold: number; jade: number; gachaTickets: number };
    wallet: WalletDto;
  }> {
    return rawFetch(`/fish/codex/claim/${milestoneCode}`, { method: 'POST' });
  },

  listRelics(): Promise<{
    catalog: RelicItemConfig[];
    ownedCounts: Record<string, number>;
    relicLevels: Record<string, number>;
  }> {
    return rawFetch('/relics');
  },

  upgradeRelic(relicCode: string): Promise<{
    relicCode: string;
    vnName: string;
    newLevel: number;
    wallet: WalletDto;
  }> {
    return rawFetch(`/relics/${relicCode}/upgrade`, { method: 'POST' });
  },

  awakenFish(fishId: string): Promise<{
    fish: FullFishDetailDto;
    newStars: number;
    shardsRemaining: number;
    wallet: WalletDto;
  }> {
    return rawFetch(`/fish/${fishId}/awaken`, { method: 'POST' });
  },

  toggleFavoriteFish(fishId: string): Promise<{ fishId: string; isFavorite: boolean }> {
    return rawFetch(`/fish/${fishId}/favorite`, { method: 'POST' });
  },

  getExpeditionStatus(): Promise<ExpeditionStatusDto> {
    return rawFetch<ExpeditionStatusDto>('/expedition/status');
  },

  claimExpeditionCatch(
    regionCode: string,
    catchQuality: 'PERFECT' | 'GOOD' | 'NORMAL',
  ): Promise<ExpeditionClaimResultDto> {
    return rawFetch<ExpeditionClaimResultDto>('/expedition/claim', {
      method: 'POST',
      body: JSON.stringify({ regionCode, catchQuality }),
    });
  },

  buyAndEquipRelic(
    fishId: string,
    relicCode: string | null,
  ): Promise<{ fish: FullFishDetailDto; wallet: WalletDto }> {
    return rawFetch(`/fish/${fishId}/relic/buy-equip`, {
      method: 'POST',
      body: JSON.stringify({ relicCode }),
    });
  },

  trainFish(fishId: string): Promise<{
    leveledUp: boolean;
    newLevel: number;
    xpGained: number;
    wallet: WalletDto;
    fish: FullFishDetailDto;
  }> {
    return rawFetch(`/fish/${fishId}/train`, { method: 'POST' });
  },

  releaseFish(fishId: string): Promise<ReleaseFishResponseDto> {
    return rawFetch<ReleaseFishResponseDto>(`/fish/${fishId}/release`, { method: 'POST' });
  },

  releaseFishBulk(fishIds: string[]): Promise<BulkReleaseFishResponseDto> {
    return rawFetch<BulkReleaseFishResponseDto>('/fish/release-bulk', {
      method: 'POST',
      body: JSON.stringify({ fishIds }),
    });
  },
};
