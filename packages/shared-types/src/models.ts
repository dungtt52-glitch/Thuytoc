import {
  FishGender,
  FoodCategory,
  LifeStage,
  LockState,
  PersonalityId,
  Rarity,
  RelationshipStatus,
  SwimLayer,
  UserRole,
} from './enums';

export interface CareConfig {
  tempMinC: number;
  tempMaxC: number;
  minWaterQuality: number;
  minTankLiters: number;
  bioload: number;
  swimLayer: SwimLayer;
  predatoryRisk: number; // 0..10 (e.g. Cá Lóc = 8, Cá Bảy Màu = 0)
  sizeClass: 'SMALL' | 'MEDIUM' | 'LARGE';
  metabolicRate: number; // hunger loss per hour
}

export interface CombatBaseStats {
  hp: number;
  atk: number;
  def: number;
  spd: number;
  crit: number;
  res: number;
  equippedRelicCode?: string | null;
  relicLevel?: number;
  awakeningStars?: number;
  isHuyenQuang?: boolean;
  isBossLeader?: boolean;
  bossTier?: 'MINI_BOSS' | 'CHAPTER_BOSS' | null;
  visualScale?: number;
  lifestealPct?: number;
  startShieldPct?: number;
  skillDmgBonusPct?: number;
}

export interface TeamSynergyDto {
  code: string;
  vnName: string;
  description: string;
  badgeColor: string;
  atkPct: number;
  defPct: number;
  hpPct: number;
  spdPct: number;
  critAdd: number;
  resAdd: number;
  startEnergy: number;
}

export interface SkillDefinition {
  code: string;
  vnName: string;
  description: string;
}

export interface SpeciesVariantConfig {
  code: string;
  vnName: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  finMorph: string;
  rarityWeight: number;
}

export interface SpeciesConfig {
  speciesId: string;
  vnName: string;
  scientificName: string;
  bioInspiration: string;
  combatRole: string;
  activeInM1: boolean;
  careConfig: CareConfig;
  baseStats: CombatBaseStats;
  activeSkill: SkillDefinition;
  passiveSkill: SkillDefinition;
  visualRigType: string;
  variants: SpeciesVariantConfig[];
  preferredFoodCategories: FoodCategory[];
}

export interface PersonalityBehaviorVector {
  feedingAffinity: number;
  hungerRateMult: number;
  careBondMult: number;
  waterStressSensitivity: number;
  swimSpeedMult: number;
  curiosityRadius: number;
  hidingTendency: number;
  aggressionWeight: number;
  schoolingFactor: number;
  skillGrowthMult: number;
  exhibitionMult: number;
  battleTargetPolicy: string;
  battleStatNotes: string;
}

export interface PersonalityConfig {
  personalityId: PersonalityId;
  vnName: string;
  enName: string;
  shortDesc: string;
  gameplaySummary: string;
  baseVitality: number; // -100..+100 innate anchor
  baseSocial: number;   // -100..+100 innate anchor
  maxDrift: number;     // default 45
  behavior: PersonalityBehaviorVector;
}

export interface HiddenTraitConfig {
  traitId: string;
  vnName: string;
  description: string;
  unlockHint: string;
  requiredInteractions: number;
}

export interface FoodItemConfig {
  foodId: string;
  vnName: string;
  category: FoodCategory;
  benefitText: string;
  tradeOffText: string;
  priceGold: number;
  buoyancy: number; // -0.1 (floats) to +0.5 (sinks fast)
  hungerRestore: number;
  healthRestore: number;
  moodDelta: number;
  bondDelta: number;
  vibrancyDelta: number;
  cleanlinessDelta: number;
  vitalityDrift: number;
  socialDrift: number;
  particleHex: string;
  isLivePrey?: boolean;
}

export interface GeneLocusDto {
  dominant: string;
  recessive: string;
  grade: 'C' | 'B' | 'A' | 'S' | 'SS';
  mutation: string | null;
}

export interface FishGeneticsDto {
  colorGene: GeneLocusDto;
  patternGene: GeneLocusDto;
  finGene: GeneLocusDto;
  sizeGene: GeneLocusDto;
  vitalGene: GeneLocusDto;
  combatGene: GeneLocusDto;
  skillGene: GeneLocusDto;
  personalityGene: GeneLocusDto;
  variantCode: string;
}

export interface FishPersonalityDto {
  primaryPersonalityId: PersonalityId;
  primaryVnName: string;
  secondaryPersonalityId: PersonalityId;
  secondaryVnName: string;
  hiddenTraitId: string | null;
  hiddenTraitVnName: string | null;
  hiddenTraitUnlocked: boolean;
  hiddenTraitProgress: number; // 0..100
  vitalityAxis: number;
  socialAxis: number;
  temperamentLabel: string;
  shortBehaviorDesc: string;
}

export interface FishDto {
  fishId: string;
  speciesId: string;
  speciesVnName: string;
  ownerId: string;
  breederId: string | null;
  nickname: string;
  rarity: Rarity;
  level: number;
  xp: number;
  ageHours: number;
  lifeStage: LifeStage;
  gender: FishGender;
  health: number;
  hunger: number;
  mood: number;
  condition: number;
  bond: number;
  colorVibrancy: number;
  lockState: LockState;
  generation: number;
  fatherId: string | null;
  motherId: string | null;
  bornAt: string;
  createdAt: string;
  lastSimulatedAt: string;
  combatStats: CombatBaseStats & {
    battleStamina: number;
    skillLevel: number;
    exhibitionScore: number;
  };
  personality: FishPersonalityDto;
  genetics: FishGeneticsDto;
  inAquariumId?: string | null;
  equippedRelicCode?: string | null;
  relicLevel?: number;
  awakeningStars?: number;
  isFavorite?: boolean;
  isHuyenQuang?: boolean;
}

export interface FishRelationshipDto {
  fishAId: string;
  fishBId: string;
  affinityScore: number;
  status: RelationshipStatus;
}

export type AquariumLedMode = 'OFF' | 'NATURAL' | 'LOTUS_PINK' | 'MOON_CYAN';

export interface AquariumEquipmentDto {
  airStoneLevel: number; // 0..3
  ledMode: AquariumLedMode;
  waterfallLevel: number; // 0..3
}

export interface AquariumEnvironmentDto {
  aquariumId: string;
  temperatureC: number;
  waterQuality: number;
  cleanliness: number;
  filterTier: number;
  filterDurability: number;
  ecologyScore: number;
  densityRatio: number;
  plants: Array<{ code: string; vnName: string; x: number; biofilterPower: number; hidingSpots: number }>;
  decor: Array<{ code: string; vnName: string; x: number; y: number }>;
  equipment?: AquariumEquipmentDto;
  lastSimulatedAt: string;
}

export interface FeedingScheduleDto {
  id: string;
  aquariumId: string;
  foodId: string;
  hourLocal: number;
  minuteLocal: number;
  quantity: number;
  isEnabled: boolean;
}

export interface AquariumDetailDto {
  id: string;
  ownerId: string;
  name: string;
  capacityLiters: number;
  themeCode: string;
  isPublic: boolean;
  environment: AquariumEnvironmentDto;
  fish: FishDto[];
  relationships: FishRelationshipDto[];
  feedingSchedules: FeedingScheduleDto[];
  offlineDeltaSummary?: OfflineCatchupSummary;
}

export interface OfflineCatchupSummary {
  simulatedMinutes: number;
  autoFeedCount: number;
  ecologyPointsEarned: number;
  events: string[];
}

export interface WalletDto {
  gold: number;
  jade: number;
  gachaTickets: number;
  prestigePoints: number;
  ecologyPoints: number;
}

export interface InventoryItemDto {
  id: string;
  itemType: string;
  itemCode: string;
  quantity: number;
}

export interface PlayerMeDto {
  id: string;
  email: string;
  username: string;
  role: UserRole;
  displayName: string;
  title: string;
  bio?: string;
  level: number;
  xp: number;
  pvpElo?: number;
  prestigeScore?: number;
  defenseSquadIds?: string[];
  wallet: WalletDto;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta: {
    serverTime: string;
    requestId: string;
  };
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
}

// ============================================================================
// MILESTONE 2 DTOs: GACHA, SHARDS, BREEDING & PEDIGREE
// ============================================================================

export interface GachaRatesConfig {
  N: number;
  R: number;
  SR: number;
  SSR: number;
  UR: number;
}

export interface GachaPityConfig {
  srPity: number;
  softPityStart: number;
  hardPitySsr: number;
  hardPityUr: number;
}

export interface GachaBannerDto {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  bannerType: string;
  artAssetUrl: string;
  costTicketPerPull: number;
  costJadePerPull: number;
  costGoldPerPull: number | null;
  rates: GachaRatesConfig;
  pityConfig: GachaPityConfig;
  featuredSpeciesIds: string[];
  pityState: {
    pullsSinceSr: number;
    pullsSinceSsr: number;
    pullsSinceUrFeatured: number;
  };
}

export interface GachaPullItemDto {
  rarity: Rarity;
  wasPityTriggered: boolean;
  pityNote: string | null;
  fish: FishDto;
  shardsAwarded: {
    speciesId: string;
    speciesVnName: string;
    rarity: Rarity;
    amount: number;
  };
}

export interface GachaPullResponseDto {
  bannerCode: string;
  currencyUsed: 'TICKET' | 'JADE' | 'GOLD';
  totalCost: number;
  items: GachaPullItemDto[];
  pityState: {
    pullsSinceSr: number;
    pullsSinceSsr: number;
    pullsSinceUrFeatured: number;
  };
  wallet: WalletDto;
  shards: FishShardDto[];
}

export interface GachaHistoryItemDto {
  id: string;
  bannerTitle: string;
  rarity: Rarity;
  rewardType: string;
  pityAtPull: number;
  createdAt: string;
  fish: {
    fishId: string;
    speciesId: string;
    speciesVnName: string;
    nickname: string;
    variantCode: string;
  } | null;
}

export interface FishShardDto {
  speciesId: string;
  speciesVnName: string;
  rarity: Rarity;
  amount: number;
  requiredToExchange: number;
}

export type InbreedingRiskLevel = 'SAFE' | 'CAUTION' | 'HIGH_RISK';

export interface BreedingPreviewDto {
  compatible: boolean;
  reasons: string[];
  speciesId: string;
  speciesVnName: string;
  inbreedingCoeff: number;
  inbreedingRisk: InbreedingRiskLevel;
  inbreedingNote: string;
  costGold: number;
  costEcology: number;
  projectedGeneration: number;
  possibleVariants: Array<{ code: string; vnName: string; chancePct: number }>;
  possiblePersonalities: Array<{ id: PersonalityId; vnName: string; chancePct: number }>;
  rarityOdds: Array<{ rarity: Rarity; chancePct: number }>;
  hiddenTraitChancePct: number;
}

export interface BreedingRecordDto {
  id: string;
  fatherId: string;
  fatherName: string;
  motherId: string;
  motherName: string;
  speciesId: string;
  speciesVnName: string;
  inbreedingCoeff: number;
  status: string;
  createdAt: string;
  claimedAt: string | null;
  offspring: FishDto[];
}

export interface PedigreeNodeDto {
  fishId: string;
  nickname: string;
  speciesId: string;
  speciesVnName: string;
  rarity: Rarity;
  generation: number;
  variantCode: string;
  primaryPersonalityVn: string;
  father: PedigreeNodeDto | null;
  mother: PedigreeNodeDto | null;
}

// ============================================================================
// MILESTONE 3 DTOs: AUTO BATTLE, MULTIPLAYER, MARKETPLACE, QUESTS & ADMIN
// ============================================================================

export type BattleFormat = '1v1' | '3v3' | '5v5';
export type FormationLane = 'FRONT' | 'MID' | 'BACK';

export interface FormationSlotLayoutDto {
  index: number;
  lane: FormationLane;
  label: string;
  xPct: number; // 0.15..0.85 within team half
  yPct: number; // 0.18..0.82 vertically
}

export interface FormationBuffSpec {
  allHpPct?: number;
  allAtkPct?: number;
  allDefPct?: number;
  allSpdPct?: number;
  allCritAdd?: number;
  allResAdd?: number;
  frontDefPct?: number;
  frontHpPct?: number;
  frontStartEnergy?: number;
  midAtkPct?: number;
  midHpPct?: number;
  midStartEnergy?: number;
  backAtkPct?: number;
  backCritAdd?: number;
}

export interface FormationConfigDto {
  code: string;
  format: BattleFormat;
  vnName: string;
  shortTag: string;
  description: string;
  buffSummary: string;
  accentHex: string;
  buffs: FormationBuffSpec;
  slots: FormationSlotLayoutDto[];
}

export interface SavedFormationDto {
  format: BattleFormat;
  formationCode: string;
  slots: Array<string | null>;
}

export interface PlayerFormationsDto {
  attack: Record<BattleFormat, SavedFormationDto>;
  defense: Record<BattleFormat, SavedFormationDto>;
}

export interface BattleCombatantSnapshot {
  unitId: string;
  side: 'A' | 'B';
  slot: number; // 0..4
  lane?: FormationLane;
  slotX?: number;
  slotY?: number;
  combatPower?: number;
  fishId: string | null;
  speciesId: string;
  speciesVnName: string;
  nickname: string;
  variantCode: string;
  rarity: Rarity;
  primaryPersonalityId: PersonalityId;
  primaryPersonalityVn: string;
  combatRole: string;
  activeSkillName: string;
  maxHp: number;
  atk: number;
  def: number;
  spd: number;
  crit: number;
  res: number;
  equippedRelicCode?: string | null;
  relicLevel?: number;
  awakeningStars?: number;
  isHuyenQuang?: boolean;
  isBossLeader?: boolean;
  bossTier?: 'MINI_BOSS' | 'CHAPTER_BOSS' | null;
  visualScale?: number;
  lifestealPct?: number;
  startShieldPct?: number;
  skillDmgBonusPct?: number;
}

export interface TeamSynergyDto {
  code: string;
  vnName: string;
  description: string;
  badgeColor: string;
  atkPct: number;
  defPct: number;
  hpPct: number;
  spdPct: number;
  critAdd: number;
  resAdd: number;
  startEnergy: number;
}

export interface BattleEventDto {
  tick: number;
  timeSec: number;
  actorUnitId: string;
  targetUnitIds: string[];
  actionType: 'ATTACK' | 'SKILL' | 'HEAL' | 'SHIELD' | 'PASSIVE' | 'KO' | 'END';
  skillName?: string;
  amount: number;
  isCrit?: boolean;
  statusApplied?: string;
  hpAfter: Record<string, number>;
  energyAfter: Record<string, number>;
  message: string;
}

export interface BattleRewardDto {
  gold: number;
  jade: number;
  prestigePoints: number;
  ecologyPoints: number;
  gachaTickets: number;
  eloDelta: number;
}

export interface BattleModeQuotaDto {
  used: number;
  limit: number;
  remaining: number;
}

export interface BattleDailyLimitsOverviewDto {
  dateKey: string;
  resetLabel: string;
  modes: {
    PVE: BattleModeQuotaDto;
    BOSS: BattleModeQuotaDto;
    PVP: BattleModeQuotaDto;
    RANKED: BattleModeQuotaDto;
    TOURNAMENT: BattleModeQuotaDto;
  };
  lossRewards: BattleModeQuotaDto;
  pvpRewardedOpponentIds: string[];
  resourceCaps: {
    gold: { earned: number; cap: number };
    jade: { earned: number; cap: number };
    gachaTickets: { earned: number; cap: number };
    ecologyPoints: { earned: number; cap: number };
  };
}

export interface BattleMatchResultDto {
  matchId: string;
  mode: string;
  format?: BattleFormat;
  formationCodeA?: string;
  formationCodeB?: string;
  stageCode?: string;
  opponentName: string;
  opponentIsBot: boolean;
  winnerSide: 'A' | 'B';
  playerWon: boolean;
  durationSec: number;
  battleSeed: string;
  teamA: BattleCombatantSnapshot[];
  teamB: BattleCombatantSnapshot[];
  activeSynergiesA?: TeamSynergyDto[];
  activeSynergiesB?: TeamSynergyDto[];
  firstClearBonus?: { gold: number; jade: number; gachaTickets: number } | null;
  isPracticeMatch?: boolean;
  rewardLimitNote?: string | null;
  dailyLimits?: BattleDailyLimitsOverviewDto;
  events: BattleEventDto[];
  rewards: BattleRewardDto;
  wallet?: WalletDto;
  newElo?: number;
  createdAt: string;
}

export interface BattleHistorySummaryDto {
  matchId: string;
  mode: string;
  opponentName: string;
  playerWon: boolean;
  durationSec: number;
  rewards: BattleRewardDto;
  createdAt: string;
}

export interface MarketplaceListingDto {
  id: string;
  sellerId: string;
  sellerName: string;
  assetType: 'FISH' | 'FOOD';
  listingType: 'FIXED' | 'AUCTION';
  priceGold: number;
  highestBidGold: number | null;
  highestBidderId: string | null;
  highestBidderName: string | null;
  status: string;
  expiresAt: string;
  createdAt: string;
  fish: FishDto | null;
  itemCode: string | null;
  itemName: string | null;
  itemQuantity?: number;
}

export interface TradeTransactionDto {
  id: string;
  tradeType: string;
  buyerName: string;
  sellerName: string;
  fishNickname: string | null;
  speciesVnName: string | null;
  grossGold: number;
  taxGold: number;
  createdAt: string;
}

export interface PublicPlayerSummaryDto {
  userId: string;
  username: string;
  displayName: string;
  title: string;
  level: number;
  pvpElo: number;
  prestigeScore: number;
  fishCount: number;
  aquariumEcologyScore: number;
  friendStatus: 'NONE' | 'PENDING_SENT' | 'PENDING_RECEIVED' | 'ACCEPTED';
}

export interface FriendItemDto {
  friendshipId: string;
  userId: string;
  username: string;
  displayName: string;
  title: string;
  pvpElo: number;
  status: 'PENDING' | 'ACCEPTED';
  isIncoming: boolean;
  canGiftToday: boolean;
}

export interface LeaderboardEntryDto {
  rank: number;
  userId: string;
  username: string;
  displayName: string;
  title: string;
  score: number;
  secondaryLabel: string;
}

export interface QuestItemDto {
  questId: string;
  questType: string;
  title: string;
  description: string;
  targetAction: string;
  targetCount: number;
  progress: number;
  status: 'ACTIVE' | 'COMPLETED' | 'CLAIMED';
  rewards: {
    gold?: number;
    jade?: number;
    gachaTickets?: number;
    prestigePoints?: number;
    ecologyPoints?: number;
  };
}

export interface AdminEconomyDashboardDto {
  generatedAt: string;
  totalUsers: number;
  totalFishInstances: number;
  totalGoldInCirculation: number;
  totalJadeInCirculation: number;
  totalFaucetGold: number;
  totalSinkGold: number;
  totalFaucetJade: number;
  totalSinkJade: number;
  avgMarketFishPriceGold: number;
  activeListingsCount: number;
  completedTradesCount: number;
  listingConversionRatePct: number;
  raritySupply: Array<{ rarity: Rarity; count: number; pct: number }>;
  speciesWinRates: Array<{
    speciesId: string;
    speciesVnName: string;
    matches: number;
    wins: number;
    winRatePct: number;
  }>;
  personalityUsage: Array<{
    personalityId: PersonalityId;
    vnName: string;
    fishCount: number;
    sharePct: number;
  }>;
}

// ============================================================================
// PHASE 4 DTOs: DECOR SHOP, MULTI-AQUARIUM, EXHIBITION, BUY ORDERS, 1-1 TRADE,
// GUILDS, SEASONAL EVENTS & WEBSOCKET REALTIME NOTIFICATIONS
// ============================================================================

export type DecorCategory = 'WOOD' | 'CERAMIC' | 'ROCK' | 'PLANT' | 'LIGHTING' | 'FILTER';

export interface DecorCatalogItemConfig {
  code: string;
  vnName: string;
  category: DecorCategory;
  description: string;
  priceGold: number;
  ecologyBonus: number;
  hidingSpotsBonus: number;
  biofilterBonus: number;
  defaultX: number; // 0.08..0.92
  defaultY: number; // 0.2..0.9
}

export interface AquariumTemplateConfig {
  themeCode: string;
  vnName: string;
  description: string;
  capacityLiters: number;
  priceGold: number;
  minEcologyPoints: number;
  waterTopHex: string;
  waterBottomHex: string;
  sandHex: string;
}

export interface ExhibitionScoreBreakdownDto {
  totalScore: number;
  grade: 'S+' | 'S' | 'A' | 'B' | 'C';
  rarityBeautyPts: number;
  vibrancyConditionPts: number;
  bondHarmonyPts: number;
  personalityBonusPts: number;
  personalityNote: string;
  geneticsLineagePts: number;
}

export interface ExhibitionResultDto {
  fishId: string;
  fishNickname: string;
  speciesId: string;
  speciesVnName: string;
  variantCode: string;
  rarity: Rarity;
  breakdown: ExhibitionScoreBreakdownDto;
  newPersonalBest: boolean;
  rewards: {
    gold: number;
    prestigePoints: number;
    ecologyPoints: number;
  };
  dailyRewardedCount?: number;
  dailyRewardLimit?: number;
  rewardCapped?: boolean;
  wallet: WalletDto;
}

export interface MarketplaceBuyOrderDto {
  id: string;
  buyerId: string;
  buyerName: string;
  speciesId: string;
  speciesVnName: string;
  minRarity: Rarity;
  offerGold: number;
  status: string;
  createdAt: string;
}

export interface DirectTradeOfferPayload {
  fishId?: string | null;
  gold: number;
  fishSummary?: {
    fishId: string;
    nickname: string;
    speciesId: string;
    speciesVnName: string;
    rarity: Rarity;
    variantCode: string;
  } | null;
}

export interface DirectTradeSessionDto {
  id: string;
  initiatorId: string;
  initiatorName: string;
  partnerId: string;
  partnerName: string;
  initiatorOffer: DirectTradeOfferPayload;
  partnerOffer: DirectTradeOfferPayload;
  initiatorConfirmed: boolean;
  partnerConfirmed: boolean;
  status: string;
  updatedAt: string;
}

export interface GuildSummaryDto {
  id: string;
  name: string;
  tag: string;
  level: number;
  leaderId: string;
  leaderName: string;
  memberCount: number;
  totalPrestige: number;
  isMyGuild: boolean;
}

export interface GuildDetailDto extends GuildSummaryDto {
  members: Array<{
    userId: string;
    username: string;
    displayName: string;
    title: string;
    pvpElo: number;
    prestigeScore: number;
    isLeader: boolean;
  }>;
}

export interface GameEventDto {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  themeColor: string;
  startsAt: string;
  endsAt: string;
  bonusSummary: string;
  rewards: {
    gold: number;
    jade: number;
    gachaTickets: number;
    ecologyPoints: number;
  };
  claimed: boolean;
}

export interface RealtimePushEvent {
  type:
    | 'CONNECTED'
    | 'MARKET_SOLD'
    | 'AUCTION_OUTBID'
    | 'FRIEND_REQUEST'
    | 'FRIEND_GIFT'
    | 'FRIEND_CLEANED_TANK'
    | 'TRADE_UPDATE'
    | 'GUILD_UPDATE';
  title: string;
  message: string;
  createdAt: string;
  payload?: Record<string, unknown>;
}

// ============================================================================
// PHASE 5 DTOs: RELICS, FISH CODEX, LIVE EGG HATCHING, TIME/WEATHER & XP
// ============================================================================

export type TankTimeOfDay = 'AUTO' | 'MORNING' | 'DAY' | 'SUNSET' | 'NIGHT';
export type TankWeatherMode = 'CLEAR' | 'RAIN';

export interface RelicItemConfig {
  code: string;
  vnName: string;
  rarity: Rarity;
  description: string;
  priceGold: number;
  hpPct: number;
  atkPct: number;
  defPct: number;
  spdPct: number;
  critAdd: number;
  resAdd: number;
  exhibitionBonusPct: number;
}

export interface FishCodexSpeciesDto {
  speciesId: string;
  vnName: string;
  scientificName: string;
  bioInspiration: string;
  combatRole: string;
  activeSkillName: string;
  passiveSkillName: string;
  discovered: boolean;
  ownedCount: number;
  variants: Array<{
    code: string;
    vnName: string;
    primaryHex: string;
    discovered: boolean;
  }>;
}

export interface FishCodexMilestoneDto {
  code: string;
  title: string;
  requiredSpecies: number;
  unlocked: boolean;
  claimed: boolean;
  rewards: {
    gold: number;
    jade: number;
    gachaTickets: number;
  };
}

export interface FishCodexResponseDto {
  discoveredSpeciesCount: number;
  totalSpeciesCount: number;
  discoveredVariantsCount: number;
  totalVariantsCount: number;
  completionPct: number;
  species: FishCodexSpeciesDto[];
  milestones: FishCodexMilestoneDto[];
}

export interface ActiveEggNestDto {
  recordId: string;
  speciesId: string;
  speciesVnName: string;
  fatherName: string;
  motherName: string;
  completesAt: string;
  readyToHatch: boolean;
  secondsRemaining: number;
}

// ============================================================================
// PHASE 6 DTOs: INTERACTIVE MAINTENANCE TOOLS (SIPHON & ALGAE SCRAPER) & HUYỀN QUANG
// ============================================================================

export type AquariumMaintenanceTool = 'NONE' | 'SIPHON' | 'SCRAPER' | 'SHEARS';

export interface ManualCleanResponseDto {
  tool: 'SIPHON' | 'SCRAPER' | 'SHEARS';
  unitsCleaned: number;
  cleanlinessGained: number;
  waterQualityGained: number;
  ecologyPointsGained: number;
  goldGained: number;
  aquarium: AquariumDetailDto;
  wallet: WalletDto;
}

export interface ReleaseFishResponseDto {
  releasedFishId: string;
  nickname: string;
  speciesId: string;
  speciesVnName: string;
  rarity: Rarity;
  rewards: {
    gold: number;
    ecologyPoints: number;
    shardsAmount: number;
  };
  wallet: WalletDto;
}

export interface BulkReleaseFishResponseDto {
  releasedCount: number;
  releasedFishIds: string[];
  rewards: {
    gold: number;
    ecologyPoints: number;
    totalShards: number;
    huyenQuangCount: number;
  };
  shardsGained: Array<{
    speciesId: string;
    speciesVnName: string;
    rarity: Rarity;
    amount: number;
  }>;
  wallet: WalletDto;
}

export interface AdminGrantCurrencyResponseDto {
  targetUser: {
    id: string;
    username: string;
    email: string;
  };
  granted: {
    gold: number;
    jade: number;
    gachaTickets: number;
    ecologyPoints: number;
  };
  wallet: WalletDto;
}

// ============================================================================
// PHASE 7 DTOs: 50-STAGE CAMPAIGN, RELIC FORGE, AWAKENING & SÔNG QUÊ EXPEDITION
// ============================================================================

export interface CampaignStageSummaryDto {
  code: string;
  chapter: number; // 1..5
  stageNumber: number; // 1..10
  mode: string;
  vnTitle: string;
  subtitle: string;
  bossTier: 'MINI_BOSS' | 'CHAPTER_BOSS' | null;
  bossLeaderName: string | null;
  bossLeaderSpeciesId: string | null;
  recommendedPower: number;
  rewardGold: number;
  rewardJade: number;
  rewardPrestige: number;
  rewardTickets: number;
  firstClearBonus: { gold: number; jade: number; gachaTickets: number };
}

export interface CampaignChapterSummaryDto {
  chapter: number;
  vnTitle: string;
  regionTag: string;
  subtitle: string;
  accentHex: string;
  stages: CampaignStageSummaryDto[];
}

export interface ExpeditionRegionDto {
  code: string;
  vnName: string;
  subtitle: string;
  accentHex: string;
  unlockRequirementText: string;
  minClearedStages: number;
  speciesPool: string[];
  shinyChancePct: number;
  hiddenTraitChancePct: number;
  unlocked: boolean;
}

export interface ExpeditionStatusDto {
  dailyLimit: number;
  usedToday: number;
  remainingToday: number;
  clearedCampaignCount: number;
  regions: ExpeditionRegionDto[];
}

export interface ExpeditionClaimResultDto {
  regionCode: string;
  regionVnName: string;
  catchQuality: 'PERFECT' | 'GOOD' | 'NORMAL';
  rewardType: 'WILD_FISH' | 'TREASURE';
  fish: FishDto | null;
  bonusGold: number;
  bonusEcology: number;
  bonusFoodId: string | null;
  bonusFoodVnName: string | null;
  remainingToday: number;
  wallet: WalletDto;
}
