import test from 'node:test';
import assert from 'node:assert/strict';

const API_BASE = process.env.E2E_API_URL || 'http://127.0.0.1:3001/api/v1';

async function req<T>(
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {},
): Promise<{ status: number; json: { success: boolean; data?: T; error?: { code: string; message: string } } }> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const json = (await res.json()) as { success: boolean; data?: T; error?: { code: string; message: string } };
  return { status: res.status, json };
}

test('Phase 7 E2E: 50-Stage Campaign + Scaled Boss Leaders, Synergies, Relic Forge, Awakening, Favorite Lock, Living Tank 2.0 & Expedition', async () => {
  const suffix = `${Date.now().toString(36).slice(-5)}${Math.random().toString(36).slice(2, 5)}`;

  // 1. Register fresh player & grant enough Gold/Jade/Ecology via admin to exercise every upgrade flow
  const reg = await req<{ accessToken: string; user: { id: string } }>('/auth/register', {
    method: 'POST',
    body: {
      email: `p7_${suffix}@thuytoc.vn`,
      username: `p7_${suffix}`,
      password: 'Password123!',
    },
  });
  assert.equal(reg.status, 201);
  const token = reg.json.data!.accessToken;

  const adminLogin = await req<{ accessToken: string }>('/auth/login', {
    method: 'POST',
    body: { identifier: 'admin_thuytoc', password: 'AdminThuyToc123!' },
  });
  assert.equal(adminLogin.status, 200);
  const grant = await req('/admin/grant-currency', {
    method: 'POST',
    token: adminLogin.json.data!.accessToken,
    body: {
      identifier: `p7_${suffix}`,
      gold: 8000,
      jade: 3200,
      ecologyPoints: 500,
      gachaTickets: 15,
      reason: 'P7_E2E',
    },
  });
  assert.equal(grant.status, 200);

  const aqList = await req<Array<{ id: string; fish: Array<{ fishId: string; speciesId: string }> }>>('/aquariums', {
    token,
  });
  assert.equal(aqList.status, 200);
  const aqId = aqList.json.data![0].id;
  const starterFish = aqList.json.data![0].fish;
  assert.ok(starterFish.length >= 3);
  const squadIds = starterFish.slice(0, 3).map((f) => f.fishId);

  // 2. Verify 5-Chapter × 10-Stage = 50-Stage Campaign Metadata + Stage 5 Mini-Boss & Stage 10 Chapter Boss
  const arena = await req<{
    campaignChapters: Array<{
      chapter: number;
      stages: Array<{ code: string; stageNumber: number; bossTier: string | null; bossLeaderName: string | null }>;
    }>;
    clearedStageCodes: string[];
  }>('/battles/arena', { token });
  assert.equal(arena.status, 200);
  assert.equal(arena.json.data!.campaignChapters.length, 5);
  const allStages = arena.json.data!.campaignChapters.flatMap((c) => c.stages);
  assert.equal(allStages.length, 50);
  for (const ch of arena.json.data!.campaignChapters) {
    assert.equal(ch.stages.length, 10);
    assert.equal(ch.stages[4].bossTier, 'MINI_BOSS');
    assert.ok(ch.stages[4].bossLeaderName);
    assert.equal(ch.stages[9].bossTier, 'CHAPTER_BOSS');
    assert.ok(ch.stages[9].bossLeaderName);
  }

  // 3. Battle Stage C1-5 (Mini-Boss 1.38×) & Stage C1-10 (Chapter Boss 1.62×) — verify giant boss scaling & huge stats!
  const b5 = await req<{
    activeSynergiesA?: Array<{ code: string; vnName: string }>;
    teamB: Array<{ isBossLeader?: boolean; bossTier?: string | null; visualScale?: number; maxHp: number }>;
  }>('/battles/start', {
    method: 'POST',
    token,
    body: { mode: 'PVE', stageCode: 'C1-5', squadFishIds: squadIds },
  });
  assert.equal(b5.status, 200);
  assert.ok(Array.isArray(b5.json.data!.activeSynergiesA));
  const miniBoss = b5.json.data!.teamB.find((u) => u.isBossLeader);
  assert.ok(miniBoss, 'C1-5 must spawn a MINI_BOSS leader');
  assert.equal(miniBoss.bossTier, 'MINI_BOSS');
  assert.equal(miniBoss.visualScale, 1.38);

  const b10 = await req<{
    teamB: Array<{ isBossLeader?: boolean; bossTier?: string | null; visualScale?: number; maxHp: number }>;
  }>('/battles/start', {
    method: 'POST',
    token,
    body: { mode: 'PVE', stageCode: 'C1-10', squadFishIds: squadIds },
  });
  assert.equal(b10.status, 200);
  const chapterBoss = b10.json.data!.teamB.find((u) => u.isBossLeader);
  const minion = b10.json.data!.teamB.find((u) => !u.isBossLeader);
  assert.ok(chapterBoss && minion, 'C1-10 must spawn CHAPTER_BOSS plus minions');
  assert.equal(chapterBoss.bossTier, 'CHAPTER_BOSS');
  assert.equal(chapterBoss.visualScale, 1.62);
  assert.ok(
    chapterBoss.maxHp > minion.maxHp * 1.4,
    `Chapter Boss HP (${chapterBoss.maxHp}) must vastly exceed minion HP (${minion.maxHp})`,
  );

  // 4. Relic Forge (+0 -> +1): Buy & equip relic, upgrade to +1, verify persistence
  const mainFishId = squadIds[0];
  const equipRes = await req(`/fish/${mainFishId}/relic/buy-equip`, {
    method: 'POST',
    token,
    body: { relicCode: 'relic_sen_ngoc_an_hoa' },
  });
  assert.equal(equipRes.status, 200);

  const upgradeRes = await req<{ relicCode: string; newLevel: number }>('/relics/relic_sen_ngoc_an_hoa/upgrade', {
    method: 'POST',
    token,
  });
  assert.equal(upgradeRes.status, 200);
  assert.equal(upgradeRes.json.data!.newLevel, 1);

  const relicsAfter = await req<{ relicLevels: Record<string, number> }>('/relics', { token });
  assert.equal(relicsAfter.status, 200);
  assert.equal(relicsAfter.json.data!.relicLevels['relic_sen_ngoc_an_hoa'], 1);

  const fishAfterUpgrade = await req<{ relicLevel: number; combatStats: { atk: number; hp: number } }>(
    `/fish/${mainFishId}`,
    { token },
  );
  assert.equal(fishAfterUpgrade.status, 200);
  assert.equal(fishAfterUpgrade.json.data!.relicLevel, 1);

  // 5. Pull 10x Gacha -> get extra fish & shards -> verify Favorite Star Lock + Fish Awakening (★0 -> ★1)
  const pull10 = await req<{
    items: Array<{ fish: { fishId: string; speciesId: string } | null }>;
  }>('/gacha/pull', {
    method: 'POST',
    token,
    body: { bannerCode: 'STD_VN_STOCK_V1', count: 10, currency: 'TICKET' },
  });
  assert.equal(pull10.status, 200);
  const pulledFish = pull10.json.data!.items.map((i) => i.fish).filter(Boolean) as Array<{
    fishId: string;
    speciesId: string;
  }>;
  assert.ok(pulledFish.length >= 8);

  // 5a. Favorite Star Lock on a storage fish blocks single release, bulk release & marketplace listing!
  const favFish = pulledFish[0];
  const favOn = await req<{ isFavorite: boolean }>(`/fish/${favFish.fishId}/favorite`, {
    method: 'POST',
    token,
  });
  assert.equal(favOn.status, 200);
  assert.equal(favOn.json.data!.isFavorite, true);

  const blockedRelease = await req(`/fish/${favFish.fishId}/release`, { method: 'POST', token });
  assert.equal(blockedRelease.status, 400);
  assert.equal(blockedRelease.json.error?.code, 'FISH_FAVORITED');

  const blockedBulk = await req('/fish/release-bulk', {
    method: 'POST',
    token,
    body: { fishIds: [favFish.fishId] },
  });
  assert.equal(blockedBulk.status, 400);
  assert.equal(blockedBulk.json.error?.code, 'FISH_FAVORITED');

  const blockedMarket = await req('/marketplace/listings', {
    method: 'POST',
    token,
    body: { fishId: favFish.fishId, listingType: 'FIXED', priceGold: 500 },
  });
  assert.equal(blockedMarket.status, 400);
  assert.equal(blockedMarket.json.error?.code, 'FISH_FAVORITED');

  // 5b. Bulk-release remaining storage fish to accumulate same-species shards, then Awaken a fish to ★1!
  const releaseBatch = pulledFish.slice(1).map((f) => f.fishId);
  const relBulk = await req<{
    shardsGained: Array<{ speciesId: string; amount: number }>;
  }>('/fish/release-bulk', {
    method: 'POST',
    token,
    body: { fishIds: releaseBatch },
  });
  assert.equal(relBulk.status, 200);

  // Find a living fish whose species now has >= 8 shards (fallback: pull 5 more & release if needed)
  const bannersNow = await req<{ shards: Array<{ speciesId: string; amount: number }> }>('/gacha/banners', { token });
  const shardBySpecies = new Map<string, number>();
  for (const s of bannersNow.json.data!.shards) {
    shardBySpecies.set(s.speciesId, (shardBySpecies.get(s.speciesId) ?? 0) + s.amount);
  }
  const allLiving = await req<Array<{ fishId: string; speciesId: string; combatStats: { atk: number } }>>('/fish', {
    token,
  });
  let awakenCandidate = allLiving.json.data!.find((f) => (shardBySpecies.get(f.speciesId) ?? 0) >= 8);
  if (!awakenCandidate) {
    // Guarantee shards for favFish.speciesId by releasing 2+ more pulls or finding highest shard species
    const pull5 = await req<{ items: Array<{ fish: { fishId: string; speciesId: string } | null }> }>('/gacha/pull', {
      method: 'POST',
      token,
      body: { bannerCode: 'STD_VN_STOCK_V1', count: 10, currency: 'JADE' },
    });
    assert.equal(pull5.status, 200);
    const moreIds = pull5.json.data!.items.map((i) => i.fish?.fishId).filter(Boolean) as string[];
    await req('/fish/release-bulk', { method: 'POST', token, body: { fishIds: moreIds } });
    const b2 = await req<{ shards: Array<{ speciesId: string; amount: number }> }>('/gacha/banners', { token });
    shardBySpecies.clear();
    for (const s of b2.json.data!.shards) {
      shardBySpecies.set(s.speciesId, (shardBySpecies.get(s.speciesId) ?? 0) + s.amount);
    }
    awakenCandidate = allLiving.json.data!.find((f) => (shardBySpecies.get(f.speciesId) ?? 0) >= 8);
  }
  assert.ok(awakenCandidate, 'Should have at least 1 living fish with >= 8 species shards for Awakening test');

  const atkBeforeAwaken = awakenCandidate.combatStats.atk;
  const awakenRes = await req<{
    newStars: number;
    fish: { awakeningStars: number; combatStats: { atk: number } };
  }>(`/fish/${awakenCandidate.fishId}/awaken`, { method: 'POST', token });
  assert.equal(awakenRes.status, 200);
  assert.equal(awakenRes.json.data!.newStars, 1);
  assert.equal(awakenRes.json.data!.fish.awakeningStars, 1);
  assert.ok(awakenRes.json.data!.fish.combatStats.atk > atkBeforeAwaken);

  // 6. Living Tank 2.0: Buy & feed Live Shrimp, Pruning Shears clean, Upgrade AirStone / Waterfall / LED
  const buyShrimp = await req('/shop/food/buy', {
    method: 'POST',
    token,
    body: { foodId: 'food_live_shrimp', quantity: 3 },
  });
  assert.equal(buyShrimp.status, 200);

  const feedShrimp = await req(`/aquariums/${aqId}/feed`, {
    method: 'POST',
    token,
    body: { foodId: 'food_live_shrimp', quantity: 1 },
  });
  assert.equal(feedShrimp.status, 200);

  const shearsRes = await req<{ tool: string; goldGained: number }>(`/aquariums/${aqId}/manual-clean`, {
    method: 'POST',
    token,
    body: { tool: 'SHEARS', unitsCleaned: 2 },
  });
  assert.equal(shearsRes.status, 200);
  assert.equal(shearsRes.json.data!.tool, 'SHEARS');
  assert.ok(shearsRes.json.data!.goldGained > 0);

  const airUp = await req<{ aquarium: { environment: { equipment: { airStoneLevel: number } } } }>(
    `/aquariums/${aqId}/equipment`,
    { method: 'POST', token, body: { action: 'UPGRADE_AIRSTONE' } },
  );
  assert.equal(airUp.status, 200);
  assert.equal(airUp.json.data!.aquarium.environment.equipment.airStoneLevel, 1);

  const wfUp = await req<{ aquarium: { environment: { equipment: { waterfallLevel: number } } } }>(
    `/aquariums/${aqId}/equipment`,
    { method: 'POST', token, body: { action: 'UPGRADE_WATERFALL' } },
  );
  assert.equal(wfUp.status, 200);
  assert.equal(wfUp.json.data!.aquarium.environment.equipment.waterfallLevel, 1);

  const ledSet = await req<{ aquarium: { environment: { equipment: { ledMode: string } } } }>(
    `/aquariums/${aqId}/equipment`,
    { method: 'POST', token, body: { action: 'SET_LED', ledMode: 'LOTUS_PINK' } },
  );
  assert.equal(ledSet.status, 200);
  assert.equal(ledSet.json.data!.aquarium.environment.equipment.ledMode, 'LOTUS_PINK');

  // Verify internal persistence inventory keys NEVER leak into GET /inventory!
  const invCheck = await req<Array<{ itemType: string }>>('/inventory', { token });
  assert.equal(invCheck.status, 200);
  for (const row of invCheck.json.data!) {
    assert.ok(
      ['FOOD', 'DECOR', 'RELIC'].includes(row.itemType),
      `Unexpected internal itemType leaked in /inventory: ${row.itemType}`,
    );
  }

  // 7. Sông Quê Du Ký Expedition Mini-Game API (5/day quota, 4 Vietnamese regions)
  const expStatus = await req<{
    dailyLimit: number;
    remainingToday: number;
    regions: Array<{ code: string; unlocked: boolean }>;
  }>('/expedition/status', { token });
  assert.equal(expStatus.status, 200);
  assert.equal(expStatus.json.data!.dailyLimit, 5);
  assert.equal(expStatus.json.data!.remainingToday, 5);
  assert.equal(expStatus.json.data!.regions.length, 4);
  assert.equal(expStatus.json.data!.regions[0].unlocked, true);

  const claimRes = await req<{
    regionCode: string;
    catchQuality: string;
    rewardType: 'WILD_FISH' | 'TREASURE';
    fish: { fishId: string } | null;
    remainingToday: number;
  }>('/expedition/claim', {
    method: 'POST',
    token,
    body: { regionCode: 'EXP_SONG_HONG', catchQuality: 'PERFECT' },
  });
  assert.equal(claimRes.status, 200);
  assert.equal(claimRes.json.data!.remainingToday, 4);
  assert.ok(claimRes.json.data!.rewardType === 'WILD_FISH' || claimRes.json.data!.rewardType === 'TREASURE');
  if (claimRes.json.data!.rewardType === 'WILD_FISH') {
    assert.ok(claimRes.json.data!.fish?.fishId);
  }
});

test('Phase 7.1 E2E: Balanced Daily Resource Limits across All 5 Battle Modes, Anti-Loss-Farm, PvP Same-Opponent Guard & Exhibition Cap', async () => {
  const suffix = `${Date.now().toString(36).slice(-5)}${Math.random().toString(36).slice(2, 5)}`;

  // Register main test player + weak PvP opponent
  const regMain = await req<{ accessToken: string; user: { id: string } }>('/auth/register', {
    method: 'POST',
    body: {
      email: `lim_${suffix}@thuytoc.vn`,
      username: `lim_${suffix}`,
      password: 'Password123!',
    },
  });
  assert.equal(regMain.status, 201);
  const token = regMain.json.data!.accessToken;

  const regOpp = await req<{ accessToken: string; user: { id: string } }>('/auth/register', {
    method: 'POST',
    body: {
      email: `opp_${suffix}@thuytoc.vn`,
      username: `opp_${suffix}`,
      password: 'Password123!',
    },
  });
  assert.equal(regOpp.status, 201);
  const oppId = regOpp.json.data!.user.id;
  const oppToken = regOpp.json.data!.accessToken;

  // Grant main player Gold to train & equip so main easily beats opponent / Stage 1-1
  const adminLogin = await req<{ accessToken: string }>('/auth/login', {
    method: 'POST',
    body: { identifier: 'admin_thuytoc', password: 'AdminThuyToc123!' },
  });
  await req('/admin/grant-currency', {
    method: 'POST',
    token: adminLogin.json.data!.accessToken,
    body: { identifier: `lim_${suffix}`, gold: 5000, reason: 'LIMIT_E2E' },
  });

  // Remove 2 of opponent's fish to storage? Actually opponent defense uses 1 fish if we battle once with 1 fish!
  const oppAq = await req<Array<{ id: string; fish: Array<{ fishId: string }> }>>('/aquariums', { token: oppToken });
  const oppSingleFish = oppAq.json.data![0].fish[0].fishId;
  // Explicitly save a 1-fish 3v3 defense squad for opponent via PUT /battles/formations
  const saveOppDef = await req('/battles/formations', {
    method: 'PUT',
    token: oppToken,
    body: {
      role: 'DEFENSE',
      format: '3v3',
      formationCode: 'KHIEN_TUONG',
      slots: [oppSingleFish, null, null],
    },
  });
  assert.equal(saveOppDef.status, 200);

  const mainAq = await req<Array<{ id: string; fish: Array<{ fishId: string }> }>>('/aquariums', { token });
  const squadIds = mainAq.json.data![0].fish.slice(0, 3).map((f) => f.fishId);
  assert.equal(squadIds.length, 3);

  // 1. Verify initial dailyLimits metadata on GET /battles/arena
  const arena0 = await req<{
    dailyLimits: {
      modes: Record<string, { used: number; limit: number; remaining: number }>;
      lossRewards: { used: number; limit: number; remaining: number };
      resourceCaps: { gold: { cap: number }; jade: { cap: number }; gachaTickets: { cap: number }; ecologyPoints: { cap: number } };
    };
  }>('/battles/arena', { token });
  assert.equal(arena0.status, 200);
  assert.equal(arena0.json.data!.dailyLimits.modes.PVE.limit, 12);
  assert.equal(arena0.json.data!.dailyLimits.modes.BOSS.limit, 3);
  assert.equal(arena0.json.data!.dailyLimits.modes.PVP.limit, 5);
  assert.equal(arena0.json.data!.dailyLimits.modes.RANKED.limit, 8);
  assert.equal(arena0.json.data!.dailyLimits.modes.TOURNAMENT.limit, 2);
  assert.equal(arena0.json.data!.dailyLimits.lossRewards.limit, 3);
  assert.equal(arena0.json.data!.dailyLimits.resourceCaps.gold.cap, 5000);
  assert.equal(arena0.json.data!.dailyLimits.resourceCaps.jade.cap, 450);
  assert.equal(arena0.json.data!.dailyLimits.resourceCaps.gachaTickets.cap, 4);

  // 2. Anti-Loss-Farm Guard: Send 1 weak fish against C5-10 (guaranteed loss) 4 times -> 4th loss MUST yield 0 resources!
  for (let i = 1; i <= 4; i++) {
    const loseMatch = await req<{
      playerWon: boolean;
      isPracticeMatch?: boolean;
      rewardLimitNote?: string | null;
      rewards: { gold: number; jade: number; prestigePoints: number; ecologyPoints: number };
      dailyLimits?: { lossRewards: { used: number; remaining: number } };
    }>('/battles/start', {
      method: 'POST',
      token,
      body: { mode: 'PVE', stageCode: 'C5-10', squadFishIds: [squadIds[0]] },
    });
    assert.equal(loseMatch.status, 200);
    assert.equal(loseMatch.json.data!.playerWon, false);
    if (i <= 3) {
      assert.ok(loseMatch.json.data!.rewards.gold > 0, `Loss #${i} should still get consolation Gold`);
      assert.equal(loseMatch.json.data!.dailyLimits?.lossRewards.used, i);
    } else {
      assert.equal(loseMatch.json.data!.isPracticeMatch, true);
      assert.equal(loseMatch.json.data!.rewards.gold, 0);
      assert.equal(loseMatch.json.data!.rewards.prestigePoints, 0);
      assert.equal(loseMatch.json.data!.rewards.ecologyPoints, 0);
      assert.ok(loseMatch.json.data!.rewardLimitNote, '4th loss must explain loss cap');
    }
  }

  // 3. PvP Same-Opponent Daily Guard: Beat 1-fish opponent twice -> 1st match rewards Gold/Jade, 2nd vs SAME opponent yields 0!
  const pvp1 = await req<{
    playerWon: boolean;
    isPracticeMatch?: boolean;
    rewards: { gold: number; jade: number };
    dailyLimits?: { modes: { PVP: { used: number } }; pvpRewardedOpponentIds: string[] };
  }>('/battles/start', {
    method: 'POST',
    token,
    body: { mode: 'PVP', opponentUserId: oppId, squadFishIds: squadIds },
  });
  assert.equal(pvp1.status, 200);
  assert.equal(pvp1.json.data!.playerWon, true);
  assert.ok(pvp1.json.data!.rewards.gold > 0);
  assert.equal(pvp1.json.data!.dailyLimits?.modes.PVP.used, 1);
  assert.ok(pvp1.json.data!.dailyLimits?.pvpRewardedOpponentIds.includes(oppId));

  const pvp2 = await req<{
    playerWon: boolean;
    isPracticeMatch?: boolean;
    rewardLimitNote?: string | null;
    rewards: { gold: number; jade: number; prestigePoints: number };
  }>('/battles/start', {
    method: 'POST',
    token,
    body: { mode: 'PVP', opponentUserId: oppId, squadFishIds: squadIds },
  });
  assert.equal(pvp2.status, 200);
  assert.equal(pvp2.json.data!.playerWon, true);
  assert.equal(pvp2.json.data!.isPracticeMatch, true);
  assert.equal(pvp2.json.data!.rewards.gold, 0);
  assert.equal(pvp2.json.data!.rewards.jade, 0);
  assert.ok(pvp2.json.data!.rewardLimitNote?.includes('tối đa 1 lần'));

  // 4. Exhibition Daily Cap (3/3 rewarded/day): 4th entry scores normally but yields 0 Gold/Prestige/Eco!
  for (let i = 1; i <= 4; i++) {
    const exh = await req<{
      rewards: { gold: number; prestigePoints: number; ecologyPoints: number };
      dailyRewardedCount?: number;
      dailyRewardLimit?: number;
      rewardCapped?: boolean;
    }>('/social/exhibition/enter', {
      method: 'POST',
      token,
      body: { fishId: squadIds[0] },
    });
    assert.equal(exh.status, 200);
    if (i <= 3) {
      assert.equal(exh.json.data!.rewardCapped, false);
      assert.equal(exh.json.data!.dailyRewardedCount, i);
      assert.ok(exh.json.data!.rewards.gold > 0);
    } else {
      assert.equal(exh.json.data!.rewardCapped, true);
      assert.equal(exh.json.data!.rewards.gold, 0);
      assert.equal(exh.json.data!.rewards.prestigePoints, 0);
      assert.equal(exh.json.data!.rewards.ecologyPoints, 0);
    }
  }
});

test('Phase 7.2 E2E: Defense Squad Persistence, 1v1/3v3/5v5 Formats, 5 Tactical Formations, Fish CP & All 4 Defender Balance Fixes', async () => {
  const suffix = `${Date.now().toString(36).slice(-5)}${Math.random().toString(36).slice(2, 5)}`;

  const regA = await req<{ accessToken: string; user: { id: string } }>('/auth/register', {
    method: 'POST',
    body: { email: `f72a_${suffix}@thuytoc.vn`, username: `f72a_${suffix}`, password: 'Password123!' },
  });
  const regB = await req<{ accessToken: string; user: { id: string } }>('/auth/register', {
    method: 'POST',
    body: { email: `f72b_${suffix}@thuytoc.vn`, username: `f72b_${suffix}`, password: 'Password123!' },
  });
  assert.equal(regA.status, 201);
  assert.equal(regB.status, 201);
  const tokenA = regA.json.data!.accessToken;
  const tokenB = regB.json.data!.accessToken;
  const userBId = regB.json.data!.user.id;

  const adminLogin = await req<{ accessToken: string }>('/auth/login', {
    method: 'POST',
    body: { identifier: 'admin_thuytoc', password: 'AdminThuyToc123!' },
  });
  for (const idf of [`f72a_${suffix}`, `f72b_${suffix}`]) {
    await req('/admin/grant-currency', {
      method: 'POST',
      token: adminLogin.json.data!.accessToken,
      body: { identifier: idf, gold: 6000, ecologyPoints: 400, gachaTickets: 5, reason: 'P72_E2E' },
    });
  }

  const aqA = await req<Array<{ id: string; fish: Array<{ fishId: string }> }>>('/aquariums', { token: tokenA });
  const aqB = await req<Array<{ id: string; fish: Array<{ fishId: string }> }>>('/aquariums', { token: tokenB });
  const fishA = aqA.json.data![0].fish.map((f) => f.fishId);
  const fishB = aqB.json.data![0].fish.map((f) => f.fishId);

  // 1. Defender B equips a Relic, upgrades it to +2, and saves an explicit reversed slot order [f2, f0, f1] under KHIEN_TUONG!
  await req(`/fish/${fishB[2]}/relic/buy-equip`, {
    method: 'POST',
    token: tokenB,
    body: { relicCode: 'relic_sen_ngoc_an_hoa' },
  });
  await req('/relics/relic_sen_ngoc_an_hoa/upgrade', { method: 'POST', token: tokenB });
  await req('/relics/relic_sen_ngoc_an_hoa/upgrade', { method: 'POST', token: tokenB });

  const defOrderB = [fishB[2], fishB[0], fishB[1]];
  const saveDefB = await req('/battles/formations', {
    method: 'PUT',
    token: tokenB,
    body: { role: 'DEFENSE', format: '3v3', formationCode: 'KHIEN_TUONG', slots: defOrderB },
  });
  assert.equal(saveDefB.status, 200);

  // Defender B plays an attack match with only 1 fish -> MUST NOT overwrite B's saved 3v3 DEFENSE formation!
  await req('/battles/start', {
    method: 'POST',
    token: tokenB,
    body: { mode: 'PVE', format: '1v1', formationCode: 'SOLO_CONG', stageCode: 'C1-1', squadFishIds: [fishB[0]] },
  });

  // 2. Challenger A attacks Defender B in 3v3 PvP -> verify Defender B keeps EXACT slot order, KHIEN_TUONG & Relic +2!
  const pvpFair = await req<{
    format: string;
    formationCodeA: string;
    formationCodeB: string;
    teamA: Array<{ fishId: string; combatPower?: number }>;
    teamB: Array<{ fishId: string; relicLevel?: number; combatPower?: number }>;
    activeSynergiesB?: Array<{ code: string }>;
  }>('/battles/start', {
    method: 'POST',
    token: tokenA,
    body: {
      mode: 'PVP',
      format: '3v3',
      formationCode: 'MUI_TEN',
      opponentUserId: userBId,
      squadFishIds: fishA.slice(0, 3),
    },
  });
  assert.equal(pvpFair.status, 200);
  assert.equal(pvpFair.json.data!.format, '3v3');
  assert.equal(pvpFair.json.data!.formationCodeA, 'MUI_TEN');
  assert.equal(pvpFair.json.data!.formationCodeB, 'KHIEN_TUONG');
  assert.deepEqual(
    pvpFair.json.data!.teamB.map((u) => u.fishId),
    defOrderB,
    'Defender MUST preserve exact saved #1/#2/#3 slot ordering!',
  );
  assert.equal(
    pvpFair.json.data!.teamB[0].relicLevel,
    2,
    'Defender MUST receive full +2 Relic Enhancement level (Bug #1 fixed)!',
  );
  assert.ok((pvpFair.json.data!.teamB[0].combatPower ?? 0) > 500);
  assert.ok(Array.isArray(pvpFair.json.data!.activeSynergiesB));

  // 3. Verify 1v1 Battle Format (Solo Duel)
  const duel1v1 = await req<{
    format: string;
    teamA: Array<{ fishId: string }>;
    teamB: Array<{ speciesId: string }>;
  }>('/battles/start', {
    method: 'POST',
    token: tokenA,
    body: {
      mode: 'PVE',
      format: '1v1',
      formationCode: 'SOLO_CONG',
      stageCode: 'C1-5',
      squadFishIds: [fishA[0]],
    },
  });
  assert.equal(duel1v1.status, 200);
  assert.equal(duel1v1.json.data!.format, '1v1');
  assert.equal(duel1v1.json.data!.teamA.length, 1);
  assert.equal(duel1v1.json.data!.teamB.length, 1);

  // 4. Verify 5v5 Battle Format: Pull 2 fish & place in tank (total 5 in tank) -> save 5v5 formation -> fight 5v5!
  for (let i = 0; i < 2; i++) {
    const p = await req<{ items: Array<{ fish: { fishId: string } | null }> }>('/gacha/pull', {
      method: 'POST',
      token: tokenA,
      body: { bannerCode: 'STD_VN_STOCK_V1', count: 1, currency: 'TICKET' },
    });
    assert.equal(p.status, 200);
    const fid = p.json.data!.items[0].fish!.fishId;
    const pl = await req(`/aquariums/${aqA.json.data![0].id}/fish/place`, {
      method: 'POST',
      token: tokenA,
      body: { fishId: fid },
    });
    assert.equal(pl.status, 200);
    fishA.push(fid);
  }
  assert.equal(fishA.length, 5);

  const save5v5 = await req('/battles/formations', {
    method: 'PUT',
    token: tokenA,
    body: { role: 'ATTACK', format: '5v5', formationCode: 'NGU_HANH', slots: fishA },
  });
  assert.equal(save5v5.status, 200);

  const match5v5 = await req<{
    format: string;
    formationCodeA: string;
    teamA: Array<{ fishId: string; slotX?: number; slotY?: number; combatPower?: number }>;
    teamB: Array<{ speciesId: string; slotX?: number; slotY?: number }>;
  }>('/battles/start', {
    method: 'POST',
    token: tokenA,
    body: {
      mode: 'PVE',
      format: '5v5',
      formationCode: 'NGU_HANH',
      stageCode: 'C1-10',
      squadFishIds: fishA,
    },
  });
  assert.equal(match5v5.status, 200);
  assert.equal(match5v5.json.data!.format, '5v5');
  assert.equal(match5v5.json.data!.formationCodeA, 'NGU_HANH');
  assert.equal(match5v5.json.data!.teamA.length, 5);
  assert.equal(match5v5.json.data!.teamB.length, 5);
  assert.ok(typeof match5v5.json.data!.teamA[0].slotX === 'number');
  assert.ok((match5v5.json.data!.teamA[0].combatPower ?? 0) > 500);
});
