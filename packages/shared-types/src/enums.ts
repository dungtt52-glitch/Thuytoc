export enum Rarity {
  N = 'N',
  R = 'R',
  SR = 'SR',
  SSR = 'SSR',
  UR = 'UR',
}

export enum FishGender {
  MALE = 'MALE',
  FEMALE = 'FEMALE',
}

export enum LifeStage {
  FRY = 'FRY',
  JUVENILE = 'JUVENILE',
  ADULT = 'ADULT',
  ELDER = 'ELDER',
}

export enum LockState {
  FREE = 'FREE',
  LISTED_MARKET = 'LISTED_MARKET',
  IN_AUCTION = 'IN_AUCTION',
  IN_TRADE = 'IN_TRADE',
  IN_BATTLE = 'IN_BATTLE',
  BREEDING = 'BREEDING',
  RELEASED = 'RELEASED',
}

export enum PersonalityId {
  AGGRESSIVE = 'AGGRESSIVE',
  SHY = 'SHY',
  ENERGETIC = 'ENERGETIC',
  CALM = 'CALM',
  CURIOUS = 'CURIOUS',
  FRIENDLY = 'FRIENDLY',
  TERRITORIAL = 'TERRITORIAL',
  GLUTTONOUS = 'GLUTTONOUS',
  RESILIENT = 'RESILIENT',
  PROUD = 'PROUD',
  ALERT = 'ALERT',
  INTELLIGENT = 'INTELLIGENT',
}

export enum RelationshipStatus {
  FRIENDLY = 'FRIENDLY',
  NEUTRAL = 'NEUTRAL',
  RIVAL = 'RIVAL',
  INCOMPATIBLE = 'INCOMPATIBLE',
}

export enum FoodCategory {
  BASIC = 'BASIC',
  HIGH_PROTEIN = 'HIGH_PROTEIN',
  PIGMENT = 'PIGMENT',
  RECOVERY = 'RECOVERY',
  SPECIAL = 'SPECIAL',
}

export enum SwimLayer {
  TOP = 'TOP',
  TOP_MID = 'TOP_MID',
  MID = 'MID',
  MID_BOTTOM = 'MID_BOTTOM',
  BOTTOM = 'BOTTOM',
}

export enum UserRole {
  PLAYER = 'PLAYER',
  MOD = 'MOD',
  ADMIN = 'ADMIN',
}

export enum BattleMode {
  PVE = 'PVE',
  PVP = 'PVP',
  RANKED = 'RANKED',
  TOURNAMENT = 'TOURNAMENT',
  BOSS = 'BOSS',
}

export type GraphicsQuality = 'LOW' | 'MEDIUM' | 'HIGH';
