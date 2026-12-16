import { BattleMode } from '@thuytoc/shared-types';

/**
 * Balanced, anti-inflation, non-P2W daily resource reward limits for all combat & competition modes.
 * Resets daily at 00:00 Vietnam Time (UTC+7).
 * Players can ALWAYS keep playing in Practice / ELO / First-Clear progression mode after reaching reward caps!
 */
export const BATTLE_DAILY_MODE_LIMITS: Record<BattleMode, number> = {
  [BattleMode.PVE]: 12,
  [BattleMode.BOSS]: 3,
  [BattleMode.PVP]: 5,
  [BattleMode.RANKED]: 8,
  [BattleMode.TOURNAMENT]: 2,
};

/** Max rewarded consolation losses across all battle modes per day (prevents intentional suicide-farming) */
export const BATTLE_DAILY_LOSS_REWARD_LIMIT = 3;

/** Global daily ceiling on REPEAT battle rewards (Campaign First-Clear Bonuses are exempt!) */
export const BATTLE_DAILY_RESOURCE_CAPS = {
  gold: 5000,
  jade: 450,
  gachaTickets: 4,
  ecologyPoints: 100,
} as const;

/** Daily rewarded entries for Vietnamese Fish Exhibition (entries beyond cap still score personal best!) */
export const EXHIBITION_DAILY_REWARD_LIMIT = 3;

/** Returns YYYY-MM-DD in Vietnam Time (UTC+7) so daily resets align cleanly with Vietnamese players */
export function getVietnamDateKey(now = new Date()): string {
  const vnMs = now.getTime() + 7 * 60 * 60 * 1000;
  return new Date(vnMs).toISOString().slice(0, 10);
}
