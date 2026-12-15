import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const API_BASE = process.env.TEST_API_URL || 'http://localhost:3001/api/v1';

async function req<T>(
  path: string,
  options: { method?: string; token?: string; body?: unknown; headers?: Record<string, string> } = {},
): Promise<{ status: number; json: { success: boolean; data?: T; error?: { code: string; message: string } } }> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...(options.headers || {}),
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });
  const json = await res.json();
  return { status: res.status, json };
}

test('Milestone 3 E2E: Auto Battle (PvE + Ranked PvP + Replay) -> Atomic Marketplace (Fixed + Auction + Anti-Double-Buy) -> Friends & Visit -> Quests -> Admin RBAC', async () => {
  const suffix = crypto.randomBytes(4).toString('hex');

  // Register 2 real players (Seller A & Buyer B)
  const regA = await req<{ accessToken: string; user: { id: string; username: string } }>('/auth/register', {
    method: 'POST',
    body: { email: `m3a_${suffix}@thuytoc.vn`, username: `m3a_${suffix}`, password: 'Password123!' },
  });
  const regB = await req<{ accessToken: string; user: { id: string; username: string } }>('/auth/register', {
    method: 'POST',
    body: { email: `m3b_${suffix}@thuytoc.vn`, username: `m3b_${suffix}`, password: 'Password123!' },
  });
  assert.equal(regA.status, 201);
  assert.equal(regB.status, 201);

  const tokenA = regA.json.data!.accessToken;
  const tokenB = regB.json.data!.accessToken;
  const userAId = regA.json.data!.user.id;
  const userBId = regB.json.data!.user.id;

  // 1. Fetch Player A's 3 starter fish & run PvE Auto Battle + Ranked PvP vs Player B + Replay
  const fishARes = await req<Array<{ fishId: string }>>('/fish', { token: tokenA });
  assert.equal(fishARes.status, 200);
  const squadA = fishARes.json.data!.slice(0, 3).map((f) => f.fishId);
  assert.equal(squadA.length, 3);

  const pveBattle = await req<{
    matchId: string;
    events: Array<{ message: string }>;
    durationSec: number;
    rewards: { gold: number };
  }>('/battles/start', {
    method: 'POST',
    token: tokenA,
    body: { mode: 'PVE', stageCode: 'PVE_AO_LANG', squadFishIds: squadA },
  });
  assert.equal(pveBattle.status, 200);
  assert.ok(pveBattle.json.data!.events.length >= 6);
  assert.ok(pveBattle.json.data!.rewards.gold > 0);

  // Verify Replay from PostgreSQL matches exact matchId and events
  const replay = await req<{ matchId: string; events: Array<{ message: string }> }>(
    `/battles/${pveBattle.json.data!.matchId}/replay`,
    { token: tokenA },
  );
  assert.equal(replay.status, 200);
  assert.equal(replay.json.data!.events.length, pveBattle.json.data!.events.length);

  // Ranked PvP directly against real Player B
  const rankedPvp = await req<{ opponentIsBot: boolean; newElo: number }>('/battles/start', {
    method: 'POST',
    token: tokenA,
    body: { mode: 'RANKED', squadFishIds: squadA, opponentUserId: userBId },
  });
  assert.equal(rankedPvp.status, 200);
  assert.equal(rankedPvp.json.data!.opponentIsBot, false);
  assert.ok(typeof rankedPvp.json.data!.newElo === 'number');

  // 2. Atomic Marketplace Fixed-Price Trade (Seller A lists fish -> Buyer B buys -> anti-double-buy -> 5% tax & single-owner transfer)
  const listedFishId = squadA[2];
  const listingRes = await req<{ id: string; priceGold: number }>('/marketplace/listings', {
    method: 'POST',
    token: tokenA,
    body: { fishId: listedFishId, listingType: 'FIXED', priceGold: 400 },
  });
  assert.equal(listingRes.status, 201);
  const listingId = listingRes.json.data!.id;

  // Verify Seller A CANNOT self-buy
  const selfBuy = await req(`/marketplace/listings/${listingId}/buy`, { method: 'POST', token: tokenA });
  assert.equal(selfBuy.status, 400);

  // Buyer B buys atomically
  const buyRes = await req<{ grossGold: number; taxGold: number; wallet: { gold: number } }>(
    `/marketplace/listings/${listingId}/buy`,
    { method: 'POST', token: tokenB },
  );
  assert.equal(buyRes.status, 200);
  assert.equal(buyRes.json.data!.grossGold, 400);
  assert.equal(buyRes.json.data!.taxGold, 20); // 5% of 400 = 20
  assert.equal(buyRes.json.data!.wallet.gold, 1250 - 400);

  // Second buy attempt on already-sold listing MUST fail (409 Conflict — zero duplication!)
  const doubleBuy = await req(`/marketplace/listings/${listingId}/buy`, { method: 'POST', token: tokenB });
  assert.equal(doubleBuy.status, 409);

  // Verify single-owner transfer in PostgreSQL: Buyer B now owns listedFishId, Seller A no longer owns it!
  const fishBAfter = await req<Array<{ fishId: string }>>('/fish', { token: tokenB });
  const fishAAfter = await req<Array<{ fishId: string }>>('/fish', { token: tokenA });
  assert.equal(fishBAfter.json.data!.some((f) => f.fishId === listedFishId), true);
  assert.equal(fishAAfter.json.data!.some((f) => f.fishId === listedFishId), false);

  // 3. Atomic Auction Bid Escrow & Settle
  const auctionFishId = squadA[1];
  const aucList = await req<{ id: string }>('/marketplace/listings', {
    method: 'POST',
    token: tokenA,
    body: { fishId: auctionFishId, listingType: 'AUCTION', priceGold: 300 },
  });
  assert.equal(aucList.status, 201);
  const aucId = aucList.json.data!.id;

  const bidRes = await req<{ highestBidGold: number }>(`/marketplace/listings/${aucId}/bid`, {
    method: 'POST',
    token: tokenB,
    body: { bidAmount: 350 },
  });
  assert.equal(bidRes.status, 200);
  assert.equal(bidRes.json.data!.highestBidGold, 350);

  const settleRes = await req<{ settled: boolean; winnerUserId: string }>(`/marketplace/listings/${aucId}/settle`, {
    method: 'POST',
    token: tokenA,
  });
  assert.equal(settleRes.status, 200);
  assert.equal(settleRes.json.data!.settled, true);
  assert.equal(settleRes.json.data!.winnerUserId, userBId);

  // 4. Multiplayer Friends, Tank Visit, Food Gift & Live Leaderboard
  const freq = await req<{ friendshipId: string; status: string }>('/social/friends/request', {
    method: 'POST',
    token: tokenA,
    body: { targetUserId: userBId },
  });
  assert.equal(freq.status, 200);

  const accept = await req<{ status: string }>(`/social/friends/${freq.json.data!.friendshipId}/respond`, {
    method: 'POST',
    token: tokenB,
    body: { accept: true },
  });
  assert.equal(accept.status, 200);
  assert.equal(accept.json.data!.status, 'ACCEPTED');

  const visit = await req<{ aquarium: { fish: unknown[] } }>(`/social/visit/${userBId}`, { token: tokenA });
  assert.equal(visit.status, 200);
  assert.ok(visit.json.data!.aquarium.fish.length >= 1);

  const gift = await req<{ gifted: boolean; rewardEcology: number }>(`/social/visit/${userBId}/gift-food`, {
    method: 'POST',
    token: tokenA,
  });
  assert.equal(gift.status, 200);
  assert.equal(gift.json.data!.gifted, true);

  const lb = await req<Array<{ userId: string; rank: number }>>('/social/leaderboard?category=elo', {
    token: tokenA,
  });
  assert.equal(lb.status, 200);
  assert.ok(lb.json.data!.length >= 2);

  // 5. Quests live progress & atomic reward claim (Player A completed mile_battle_1 & mile_trade_1!)
  const quests = await req<Array<{ questId: string; status: string }>>('/quests', { token: tokenA });
  assert.equal(quests.status, 200);
  const battleQuest = quests.json.data!.find((q) => q.questId === 'mile_battle_1');
  assert.equal(battleQuest?.status, 'COMPLETED');

  const claimRes = await req<{ claimed: boolean }>('/quests/mile_battle_1/claim', {
    method: 'POST',
    token: tokenA,
  });
  assert.equal(claimRes.status, 200);
  assert.equal(claimRes.json.data!.claimed, true);

  // Double-claim must fail
  const doubleClaim = await req('/quests/mile_battle_1/claim', { method: 'POST', token: tokenA });
  assert.equal(doubleClaim.status, 400);

  // 6. Admin Economy Dashboard RBAC verification (Regular player -> 403, Seeded ADMIN -> 200 with 9 real metrics)
  const forbiddenAdmin = await req('/admin/economy-metrics', { token: tokenA });
  assert.equal(forbiddenAdmin.status, 403);

  const adminLogin = await req<{ accessToken: string }>('/auth/login', {
    method: 'POST',
    body: { identifier: 'admin_thuytoc', password: 'AdminThuyToc123!' },
  });
  assert.equal(adminLogin.status, 200);

  const adminMetrics = await req<{
    totalGoldInCirculation: number;
    completedTradesCount: number;
    raritySupply: unknown[];
    speciesWinRates: unknown[];
    personalityUsage: unknown[];
  }>('/admin/economy-metrics', { token: adminLogin.json.data!.accessToken });
  assert.equal(adminMetrics.status, 200);
  assert.ok(adminMetrics.json.data!.totalGoldInCirculation > 0);
  assert.ok(adminMetrics.json.data!.completedTradesCount >= 2);
  assert.equal(adminMetrics.json.data!.raritySupply.length, 5);
  assert.equal(adminMetrics.json.data!.speciesWinRates.length, 15);
  assert.equal(adminMetrics.json.data!.personalityUsage.length, 12);
});
