import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';

const API_BASE = process.env.E2E_API_URL || 'http://127.0.0.1:3001/api/v1';
const WS_BASE = API_BASE.replace(/^http/, 'ws').replace(/\/api\/v1$/, '/ws');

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

test('Phase 4 E2E: Decor Shop + Multi-Aquarium -> Exhibition -> Seasonal Events -> Buy Order + Direct 1-1 Trade -> Guild -> Live WebSocket Push', async () => {
  const suffix = `${Date.now().toString(36).slice(-5)}${Math.random().toString(36).slice(2, 5)}`;

  // 1. Register 2 fresh players (Alpha & Beta)
  const regA = await req<{ accessToken: string; user: { id: string } }>('/auth/register', {
    method: 'POST',
    body: {
      email: `p4a_${suffix}@thuytoc.vn`,
      username: `p4a_${suffix}`,
      password: 'Password123!',
    },
  });
  assert.equal(regA.status, 201);
  const tokenA = regA.json.data!.accessToken;
  const userIdA = regA.json.data!.user.id;

  const regB = await req<{ accessToken: string; user: { id: string } }>('/auth/register', {
    method: 'POST',
    body: {
      email: `p4b_${suffix}@thuytoc.vn`,
      username: `p4b_${suffix}`,
      password: 'Password123!',
    },
  });
  assert.equal(regB.status, 201);
  const tokenB = regB.json.data!.accessToken;
  const userIdB = regB.json.data!.user.id;

  // 2. Connect Alpha to real RFC-6455 WebSocket `/ws?token=...`
  const wsEvents: Array<{ type: string; title: string }> = [];
  const ws = new WebSocket(`${WS_BASE}?token=${encodeURIComponent(tokenA)}`);
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('WS connect timeout')), 5000);
      ws.on('message', (buf) => {
        const parsed = JSON.parse(String(buf)) as { type: string; title: string };
        wsEvents.push(parsed);
        if (parsed.type === 'CONNECTED') {
          clearTimeout(timer);
          resolve();
        }
      });
      ws.on('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });
    });
    assert.equal(wsEvents[0].type, 'CONNECTED');

  // 3. Seasonal Events: list & claim once (2nd claim blocked idempotently)
  const evList = await req<Array<{ code: string; claimed: boolean }>>('/events', { token: tokenA });
  assert.equal(evList.status, 200);
  assert.ok(evList.json.data!.length >= 2);
  const evtCode = evList.json.data![0].code;

  const claim1 = await req<{ claimed: boolean; wallet: { gold: number } }>(`/events/${evtCode}/claim`, {
    method: 'POST',
    token: tokenA,
  });
  assert.equal(claim1.status, 200);
  assert.equal(claim1.json.data!.claimed, true);

  const claim2 = await req(`/events/${evtCode}/claim`, { method: 'POST', token: tokenA });
  assert.equal(claim2.status, 400);
  assert.equal(claim2.json.error?.code, 'EVENT_ALREADY_CLAIMED');

  // 4. Decor Shop & Multi-Aquarium Unlock
  const aqList = await req<Array<{ id: string }>>('/aquariums', { token: tokenA });
  const aqId = aqList.json.data![0].id;

  const buyDecor = await req<{ aquarium: { environment: { decor: Array<{ code: string; x: number; y: number }> } } }>(
    `/aquariums/${aqId}/decor/buy-place`,
    {
      method: 'POST',
      token: tokenA,
      body: { code: 'decor_non_bo_ninh_binh', x: 0.42, y: 0.83 },
    },
  );
  assert.equal(buyDecor.status, 200);
  assert.ok(buyDecor.json.data!.aquarium.environment.decor.some((d) => d.code === 'decor_non_bo_ninh_binh'));

  const movedDecor = await req<{ environment: { decor: Array<{ code: string; x: number; y: number }> } }>(
    `/aquariums/${aqId}/decor`,
    {
      method: 'PATCH',
      token: tokenA,
      body: { decor: [{ code: 'decor_non_bo_ninh_binh', x: 0.55, y: 0.83 }] },
    },
  );
  assert.equal(movedDecor.status, 200);
  assert.equal(movedDecor.json.data!.environment.decor[0].x, 0.55);

  const unlockTank = await req<{ aquariums: Array<{ themeCode: string }> }>('/aquariums', {
    method: 'POST',
    token: tokenA,
    body: { themeCode: 'NON_BO_SON_THUY' },
  });
  assert.equal(unlockTank.status, 201);
  assert.equal(unlockTank.json.data!.aquariums.length, 2);

  // 5. Fish Beauty Exhibition Contest + Exhibition Leaderboard
  const fishA = await req<Array<{ fishId: string; speciesId: string }>>('/fish', { token: tokenA });
  const exh = await req<{ breakdown: { totalScore: number; grade: string } }>('/social/exhibition/enter', {
    method: 'POST',
    token: tokenA,
    body: { fishId: fishA.json.data![0].fishId },
  });
  assert.equal(exh.status, 200);
  assert.ok(exh.json.data!.breakdown.totalScore >= 200);

  const exhLb = await req<Array<{ userId: string; score: number }>>('/social/leaderboard?category=exhibition', {
    token: tokenA,
  });
  assert.equal(exhLb.status, 200);
  assert.ok(exhLb.json.data!.some((r) => r.userId === userIdA));

  // 6. Visit 2.5D Friend Tank & Live WebSocket Push on Gift Food!
  const visit = await req<{ aquariumDetail: { id: string; fish: unknown[] } }>(`/social/visit/${userIdA}`, {
    token: tokenB,
  });
  assert.equal(visit.status, 200);
  assert.ok(visit.json.data!.aquariumDetail.fish.length >= 3);

  const gift = await req('/social/visit/' + userIdA + '/gift-food', { method: 'POST', token: tokenB });
  assert.equal(gift.status, 200);
  await new Promise((r) => setTimeout(r, 250));
  assert.ok(wsEvents.some((e) => e.type === 'FRIEND_GIFT'), 'Alpha must receive live WS FRIEND_GIFT push!');

  // 7. Buy Order Escrow -> Fulfill by Beta (atomic ownership transfer + 5% tax)
  const fishB = await req<Array<{ fishId: string; speciesId: string }>>('/fish', { token: tokenB });
  const targetFishB = fishB.json.data![0];

  const bo = await req<{ orderId: string }>('/marketplace/buy-orders', {
    method: 'POST',
    token: tokenA,
    body: { speciesId: targetFishB.speciesId, minRarity: 'N', offerGold: 200 },
  });
  assert.equal(bo.status, 201);

  const fill = await req<{ filled: boolean; sellerNetGold: number; taxGold: number }>(
    `/marketplace/buy-orders/${bo.json.data!.orderId}/fulfill`,
    {
      method: 'POST',
      token: tokenB,
      body: { fishId: targetFishB.fishId },
    },
  );
  assert.equal(fill.status, 200);
  assert.equal(fill.json.data!.filled, true);
  assert.equal(fill.json.data!.taxGold, 10);
  assert.equal(fill.json.data!.sellerNetGold, 190);

  // 8. Direct 1-1 Player Trade (Both confirm -> atomic 2-way swap!)
  const tradeFishA = fishA.json.data![1].fishId;
  const tradeFishB = fishB.json.data![1].fishId;
  const dtCreate = await req<{ sessionId: string }>('/marketplace/direct-trades', {
    method: 'POST',
    token: tokenA,
    body: { partnerUserId: userIdB, fishId: tradeFishA, gold: 100 },
  });
  assert.equal(dtCreate.status, 201);
  const sessId = dtCreate.json.data!.sessionId;

  const dtOfferB = await req(`/marketplace/direct-trades/${sessId}/offer`, {
    method: 'PATCH',
    token: tokenB,
    body: { fishId: tradeFishB, gold: 0 },
  });
  assert.equal(dtOfferB.status, 200);

  const confA = await req<{ completed: boolean }>(`/marketplace/direct-trades/${sessId}/confirm`, {
    method: 'POST',
    token: tokenA,
  });
  assert.equal(confA.status, 200);
  assert.equal(confA.json.data!.completed, false);

  const confB = await req<{ completed: boolean }>(`/marketplace/direct-trades/${sessId}/confirm`, {
    method: 'POST',
    token: tokenB,
  });
  assert.equal(confB.status, 200);
  assert.equal(confB.json.data!.completed, true);

  // 9. Guild Create -> Join -> Verify Roster -> Leave
  const gTag = `P4${suffix.slice(-3).toUpperCase()}`;
  const gCreate = await req<{ guild: { id: string; tag: string } }>('/guilds', {
    method: 'POST',
    token: tokenA,
    body: { name: `Hội Cá Cảnh ${suffix}`, tag: gTag },
  });
  assert.equal(gCreate.status, 201);
  const guildId = gCreate.json.data!.guild.id;

  const gJoin = await req<{ memberCount: number }>(`/guilds/${guildId}/join`, {
    method: 'POST',
    token: tokenB,
  });
  assert.equal(gJoin.status, 200);
  assert.equal(gJoin.json.data!.memberCount, 2);

  await req('/guilds/leave', { method: 'POST', token: tokenB });
  await req('/guilds/leave', { method: 'POST', token: tokenA });
  } finally {
    ws.terminate();
  }
});
