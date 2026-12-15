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

test('Milestone 2 E2E: 10 Species -> Gacha 10x Pity & Idempotency -> Collection Place/Remove -> Breeding & Inbreeding Guard -> Pedigree', async () => {
  const suffix = crypto.randomBytes(4).toString('hex');
  const reg = await req<{ accessToken: string }>('/auth/register', {
    method: 'POST',
    body: { email: `m2_${suffix}@thuytoc.vn`, username: `m2_${suffix}`, password: 'Password123!' },
  });
  assert.equal(reg.status, 201);
  const token = reg.json.data!.accessToken;

  // 1. Verify all 15 Vietnamese species are active (expanded in Phase 4)
  const spRes = await req<Array<{ speciesId: string; isActive: boolean }>>('/species');
  assert.equal(spRes.status, 200);
  assert.equal(spRes.json.data!.filter((s) => s.isActive).length, 15);

  // 2. Fetch Gacha banners -> expect 2 active banners
  const bannersRes = await req<{ banners: Array<{ code: string; rates: Record<string, number> }> }>(
    '/gacha/banners',
    { token },
  );
  assert.equal(bannersRes.status, 200);
  assert.ok(bannersRes.json.data!.banners.length >= 2);

  // 3. Perform 10x Gacha pull with Tickets + Idempotency-Key
  const idemKey = `e2e-gacha-${suffix}`;
  const pull1 = await req<{
    items: Array<{ rarity: string; fish: { fishId: string; speciesId: string; gender: string } }>;
    wallet: { gachaTickets: number; jade: number; gold: number };
    shards: Array<{ speciesId: string; amount: number }>;
  }>('/gacha/pull', {
    method: 'POST',
    token,
    headers: { 'Idempotency-Key': idemKey },
    body: { bannerCode: 'STD_VN_STOCK_V1', count: 10, currency: 'TICKET' },
  });
  assert.equal(pull1.status, 200);
  assert.equal(pull1.json.data!.items.length, 10);
  assert.equal(pull1.json.data!.wallet.gachaTickets, 2); // 12 - 10 = 2
  assert.ok(pull1.json.data!.shards.length > 0, 'Must award fish shards');
  const hasSrPlus = pull1.json.data!.items.some((i) => ['SR', 'SSR', 'UR'].includes(i.rarity));
  assert.equal(hasSrPlus, true, '10x pull must guarantee at least 1 SR+ via Pity');

  // Verify idempotency retry does not double-spend tickets
  const pullRetry = await req<{ wallet: { gachaTickets: number } }>('/gacha/pull', {
    method: 'POST',
    token,
    headers: { 'Idempotency-Key': idemKey },
    body: { bannerCode: 'STD_VN_STOCK_V1', count: 10, currency: 'TICKET' },
  });
  assert.equal(pullRetry.status, 200);
  assert.equal(pullRetry.json.data!.wallet.gachaTickets, 2);

  // 4. Verify Gacha History persisted in PostgreSQL
  const histRes = await req<Array<{ id: string }>>('/gacha/history', { token });
  assert.equal(histRes.status, 200);
  assert.equal(histRes.json.data!.length, 10);

  // 5. Place a summoned Gacha fish into the live Aquarium, then remove it safely
  const aqList = await req<Array<{ id: string; fish: Array<{ fishId: string }> }>>('/aquariums', { token });
  const aqId = aqList.json.data![0].id;
  const summonedFishId = pull1.json.data!.items[0].fish.fishId;

  const placed = await req<{ fish: Array<{ fishId: string }> }>(`/aquariums/${aqId}/fish/place`, {
    method: 'POST',
    token,
    body: { fishId: summonedFishId },
  });
  assert.equal(placed.status, 200);
  assert.equal(placed.json.data!.fish.length, 4);

  const removed = await req<{ fish: Array<{ fishId: string }> }>(`/aquariums/${aqId}/fish/remove`, {
    method: 'POST',
    token,
    body: { fishId: summonedFishId },
  });
  assert.equal(removed.status, 200);
  assert.equal(removed.json.data!.fish.length, 3);

  // 6. Do 1 more 10x Jade pull if needed to ensure at least 1 same-species MALE + FEMALE breeding pair
  await req('/gacha/pull', {
    method: 'POST',
    token,
    body: { bannerCode: 'STD_VN_STOCK_V1', count: 10, currency: 'JADE' },
  });

  const allFishRes = await req<Array<{ fishId: string; speciesId: string; gender: string }>>('/fish', { token });
  const allFish = allFishRes.json.data!;
  assert.ok(allFish.length >= 23);

  let fatherId = '';
  let motherId = '';
  for (const m of allFish.filter((f) => f.gender === 'MALE')) {
    const fm = allFish.find((f) => f.gender === 'FEMALE' && f.speciesId === m.speciesId);
    if (fm) {
      fatherId = m.fishId;
      motherId = fm.fishId;
      break;
    }
  }
  assert.ok(fatherId && motherId, 'Expected a compatible same-species MALE + FEMALE pair among 23+ fish');

  // 7. Breeding Preview -> Start Breeding -> Verify F1 offspring & Pedigree tree
  const preview = await req<{ compatible: boolean; inbreedingRisk: string; projectedGeneration: number }>(
    '/breeding/preview',
    { method: 'POST', token, body: { fatherId, motherId } },
  );
  assert.equal(preview.status, 200);
  assert.equal(preview.json.data!.compatible, true);
  assert.equal(preview.json.data!.inbreedingRisk, 'SAFE');
  assert.equal(preview.json.data!.projectedGeneration, 1);

  const bred = await req<{
    record: { offspring: Array<{ fishId: string; generation: number; gender: string }> };
  }>('/breeding/start', { method: 'POST', token, body: { fatherId, motherId } });
  assert.equal(bred.status, 200);
  const child = bred.json.data!.record.offspring[0];
  assert.equal(child.generation, 1);

  // 8. Verify Multi-Generation Pedigree Tree
  const pedigree = await req<{
    fishId: string;
    generation: number;
    father: { fishId: string } | null;
    mother: { fishId: string } | null;
  }>(`/fish/${child.fishId}/pedigree`, { token });
  assert.equal(pedigree.status, 200);
  assert.equal(pedigree.json.data!.father?.fishId, fatherId);
  assert.equal(pedigree.json.data!.mother?.fishId, motherId);

  // 9. Verify Inbreeding Guard blocks direct Parent-Child breeding!
  const incestFather = child.gender === 'MALE' ? child.fishId : fatherId;
  const incestMother = child.gender === 'FEMALE' ? child.fishId : motherId;
  const incestRes = await req('/breeding/start', {
    method: 'POST',
    token,
    body: { fatherId: incestFather, motherId: incestMother },
  });
  assert.equal(incestRes.status, 400);
  assert.equal(incestRes.json.error?.code, 'BREEDING_INCOMPATIBLE');
});
