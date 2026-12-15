import test from 'node:test';
import assert from 'node:assert/strict';

const API_BASE = process.env.E2E_API_URL || 'http://127.0.0.1:3001/api/v1';

async function req<T>(
  path: string,
  options: { method?: string; token?: string; body?: unknown; headers?: Record<string, string> } = {},
): Promise<{ status: number; json: { success: boolean; data?: T; error?: { code: string; message: string } } }> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...(options.headers ?? {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const json = (await res.json()) as { success: boolean; data?: T; error?: { code: string; message: string } };
  return { status: res.status, json };
}

test('Phase 5 E2E: Fish Codex 15/45 + Milestone Claim -> 6 Relics Buy/Equip -> Fish Training Level-Up -> Battle XP & Relic Boost -> Live Egg Nest Incubation & Hatch', async () => {
  const suffix = `${Date.now().toString(36).slice(-5)}${Math.random().toString(36).slice(2, 5)}`;

  // 1. Register fresh player
  const reg = await req<{ accessToken: string; user: { id: string } }>('/auth/register', {
    method: 'POST',
    body: {
      email: `p5_${suffix}@thuytoc.vn`,
      username: `p5_${suffix}`,
      password: 'Password123!',
    },
  });
  assert.equal(reg.status, 201);
  const token = reg.json.data!.accessToken;

  // 2. Fish Codex: 15 species / 45 variants, 3 starters discovered, claim milestone idempotently
  const codexRes = await req<{
    discoveredSpeciesCount: number;
    totalSpeciesCount: number;
    totalVariantsCount: number;
    milestones: Array<{ code: string; unlocked: boolean; claimed: boolean }>;
  }>('/fish/codex', { token });
  assert.equal(codexRes.status, 200);
  const codex = codexRes.json.data!;
  assert.equal(codex.totalSpeciesCount, 15);
  assert.equal(codex.totalVariantsCount, 45);
  assert.equal(codex.discoveredSpeciesCount, 3);
  const m3 = codex.milestones.find((m) => m.code === 'codex_3_species');
  assert.ok(m3 && m3.unlocked && !m3.claimed);

  const claim1 = await req<{ claimed: boolean; wallet: { gold: number; jade: number; gachaTickets: number } }>(
    '/fish/codex/claim/codex_3_species',
    { method: 'POST', token },
  );
  assert.equal(claim1.status, 200);
  assert.equal(claim1.json.data!.claimed, true);

  // Double-claim blocked atomically
  const claim2 = await req('/fish/codex/claim/codex_3_species', { method: 'POST', token });
  assert.equal(claim2.status, 400);
  assert.equal(claim2.json.error?.code, 'MILESTONE_CLAIMED');

  // 3. Relics catalog (6 Vietnamese relics) & Buy + Equip on starter fish #1
  const relicListRes = await req<{ catalog: Array<{ code: string; priceGold: number }>; ownedCounts: Record<string, number> }>(
    '/relics',
    { token },
  );
  assert.equal(relicListRes.status, 200);
  assert.equal(relicListRes.json.data!.catalog.length, 6);

  const myFishRes = await req<
    Array<{
      fishId: string;
      speciesId: string;
      gender: string;
      level: number;
      xp: number;
      equippedRelicCode: string | null;
      combatStats: { hp: number; atk: number; def: number; spd: number };
    }>
  >('/fish', { token });
  assert.equal(myFishRes.status, 200);
  const starterFish = myFishRes.json.data![0];
  assert.equal(starterFish.level, 1);

  const relicCode = relicListRes.json.data!.catalog[0].code;
  const equipRes = await req<{
    fish: { fishId: string; equippedRelicCode: string | null };
    wallet: { gold: number };
  }>(`/fish/${starterFish.fishId}/relic/buy-equip`, {
    method: 'POST',
    token,
    body: { relicCode },
  });
  assert.equal(equipRes.status, 200);
  assert.equal(equipRes.json.data!.fish.equippedRelicCode, relicCode);

  const goldAfterBuy = equipRes.json.data!.wallet.gold;
  // Unequip then re-equip owned relic -> must cost 0 Gold
  const unequipRes = await req<{ fish: { equippedRelicCode: string | null }; wallet: { gold: number } }>(
    `/fish/${starterFish.fishId}/relic/buy-equip`,
    { method: 'POST', token, body: { relicCode: null } },
  );
  assert.equal(unequipRes.status, 200);
  assert.equal(unequipRes.json.data!.fish.equippedRelicCode, null);

  const reequipRes = await req<{ fish: { equippedRelicCode: string | null }; wallet: { gold: number } }>(
    `/fish/${starterFish.fishId}/relic/buy-equip`,
    { method: 'POST', token, body: { relicCode } },
  );
  assert.equal(reequipRes.status, 200);
  assert.equal(reequipRes.json.data!.fish.equippedRelicCode, relicCode);
  assert.equal(reequipRes.json.data!.wallet.gold, goldAfterBuy);

  // 4. Fish Training & Real Level-Up (1 -> 2, scaling HP/ATK/DEF/SPD)
  const train1 = await req<{ leveledUp: boolean; newLevel: number; xpGained: number; fish: { level: number; xp: number; combatStats: { hp: number; atk: number } } }>(
    `/fish/${starterFish.fishId}/train`,
    { method: 'POST', token },
  );
  assert.equal(train1.status, 200);
  assert.equal(train1.json.data!.xpGained, 75);

  const train2 = await req<{ leveledUp: boolean; newLevel: number; fish: { level: number; xp: number; combatStats: { hp: number; atk: number } } }>(
    `/fish/${starterFish.fishId}/train`,
    { method: 'POST', token },
  );
  assert.equal(train2.status, 200);
  assert.equal(train2.json.data!.leveledUp, true);
  assert.equal(train2.json.data!.newLevel, 2);
  assert.ok(train2.json.data!.fish.combatStats.hp > starterFish.combatStats.hp);
  assert.ok(train2.json.data!.fish.combatStats.atk > starterFish.combatStats.atk);

  const xpBeforeBattle = train2.json.data!.fish.xp;
  const levelBeforeBattle = train2.json.data!.fish.level;

  // 5. Auto Battle with Relic Equipped + Post-Battle XP gain
  const battleRes = await req<{
    matchId: string;
    teamA: Array<{ fishId: string; maxHp: number; atk: number }>;
  }>('/battles/start', {
    method: 'POST',
    token,
    body: {
      mode: 'PVE',
      stageCode: 'PVE_AO_LANG',
      squadFishIds: myFishRes.json.data!.slice(0, 3).map((f) => f.fishId),
    },
  });
  assert.equal(battleRes.status, 200);
  assert.ok(battleRes.json.data!.teamA.length >= 1);

  const fishAfterBattle = await req<{ level: number; xp: number }>(`/fish/${starterFish.fishId}`, { token });
  assert.equal(fishAfterBattle.status, 200);
  assert.ok(
    fishAfterBattle.json.data!.level > levelBeforeBattle ||
      fishAfterBattle.json.data!.xp > xpBeforeBattle,
    'Starter fish must gain real XP from Auto Battle',
  );

  // 6. Live Tank Egg Nest Incubation (incubateInTank: true) & Atomic Hatch -> FRY baby!
  // Pull Gacha on STD_VN_STOCK_V1 with starter+codex tickets & jade so we guarantee a compatible Male/Female same-species pair
  const ticketPull = await req('/gacha/pull', {
    method: 'POST',
    token,
    headers: { 'Idempotency-Key': `p5-gacha-tix-${suffix}` },
    body: { bannerCode: 'STD_VN_STOCK_V1', count: 10, currency: 'TICKET' },
  });
  assert.equal(ticketPull.status, 200);

  const jadePull = await req('/gacha/pull', {
    method: 'POST',
    token,
    headers: { 'Idempotency-Key': `p5-gacha-jade-${suffix}` },
    body: { bannerCode: 'STD_VN_STOCK_V1', count: 10, currency: 'JADE' },
  });
  assert.equal(jadePull.status, 200);

  const allFishRes = await req<Array<{ fishId: string; speciesId: string; gender: string }>>('/fish', { token });
  const allFish = allFishRes.json.data!;
  let fatherId: string | null = null;
  let motherId: string | null = null;
  for (const f of allFish) {
    if (f.gender !== 'MALE') continue;
    const mate = allFish.find((m) => m.speciesId === f.speciesId && m.gender === 'FEMALE');
    if (mate) {
      fatherId = f.fishId;
      motherId = mate.fishId;
      break;
    }
  }
  assert.ok(fatherId && motherId, 'Player should have at least one compatible same-species Male+Female pair');

  const breedStart = await req<{ record: { id: string; status: string; offspring: unknown[] } }>('/breeding/start', {
    method: 'POST',
    token,
    headers: { 'Idempotency-Key': `p5-egg-${suffix}` },
    body: { fatherId, motherId, incubateInTank: true },
  });
  assert.equal(breedStart.status, 200);
  assert.equal(breedStart.json.data!.record.status, 'INCUBATING');
  assert.equal(breedStart.json.data!.record.offspring.length, 0);
  const nestId = breedStart.json.data!.record.id;

  const nestsBefore = await req<Array<{ recordId: string; speciesId: string }>>('/breeding/nests', { token });
  assert.equal(nestsBefore.status, 200);
  assert.ok(nestsBefore.json.data!.some((n) => n.recordId === nestId));

  const hatchRes = await req<{ hatched: boolean; offspring: { fishId: string; lifeStage: string; generation: number } }>(
    `/breeding/${nestId}/hatch`,
    { method: 'POST', token },
  );
  assert.equal(hatchRes.status, 200);
  assert.equal(hatchRes.json.data!.hatched, true);
  assert.equal(hatchRes.json.data!.offspring.lifeStage, 'FRY');
  assert.equal(hatchRes.json.data!.offspring.generation, 1);

  // Double-hatch blocked atomically
  const hatch2 = await req(`/breeding/${nestId}/hatch`, { method: 'POST', token });
  assert.equal(hatch2.status, 400);
  assert.equal(hatch2.json.error?.code, 'ALREADY_HATCHED');
});
