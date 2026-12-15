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

test('Milestone 1 E2E: Register -> 3 Starter Species -> Feed -> Pet -> Clean -> Rename -> Buy Food Idempotency -> Persistence', async () => {
  const suffix = crypto.randomBytes(4).toString('hex');
  const email = `e2e_${suffix}@thuytoc.vn`;
  const username = `e2e_${suffix}`;
  const password = 'Password123!';

  // 1. Health check (verifies live PostgreSQL connection)
  const health = await req<{ status: string; database: string }>('/health');
  assert.equal(health.status, 200);
  assert.equal(health.json.data?.database, 'postgresql');

  // 2. Register real user -> creates 40L aquarium + 3 distinct starter fish
  const reg = await req<{ accessToken: string; user: { id: string; username: string } }>('/auth/register', {
    method: 'POST',
    body: { email, username, password },
  });
  assert.equal(reg.status, 201);
  const token = reg.json.data!.accessToken;
  assert.ok(token.length > 20);

  // 3. Fetch aquariums -> verify 3 distinct Vietnamese species (Lia Thia, Cá Vàng, Cá Trê)
  const aqList = await req<Array<{ id: string; capacityLiters: number; environment: { cleanliness: number }; fish: Array<{ fishId: string; speciesId: string; nickname: string; bond: number; hunger: number }> }>>('/aquariums', { token });
  assert.equal(aqList.status, 200);
  assert.equal(aqList.json.data!.length, 1);
  const aq = aqList.json.data![0];
  assert.equal(aq.capacityLiters, 40);
  assert.equal(aq.fish.length, 3);
  const speciesSet = new Set(aq.fish.map((f) => f.speciesId));
  assert.deepEqual(speciesSet, new Set(['vn_lia_thia', 'vn_ca_vang', 'vn_ca_tre']));

  const liaThia = aq.fish.find((f) => f.speciesId === 'vn_lia_thia')!;
  const initialBond = liaThia.bond;

  // 4. Feed aquarium with Pigment food -> verify DB updated & inventory decremented
  const feedRes = await req<{ aquarium: typeof aq; inventory: Array<{ itemCode: string; quantity: number }> }>(
    `/aquariums/${aq.id}/feed`,
    { method: 'POST', token, body: { foodId: 'food_pigment_spirulina', quantity: 1 } },
  );
  assert.equal(feedRes.status, 200);
  const pigmentInv = feedRes.json.data!.inventory.find((i) => i.itemCode === 'food_pigment_spirulina')!;
  assert.equal(pigmentInv.quantity, 6, 'Starter 7 minus 1 fed must equal 6');
  const fedLiaThia = feedRes.json.data!.aquarium.fish.find((f) => f.fishId === liaThia.fishId)!;
  assert.ok(fedLiaThia.bond > initialBond, 'Feeding must increase Bond');

  // 5. Pet / Interact with fish -> verify Bond + personality reaction
  const petRes = await req<{ bondGained: number; reactionMessage: string }>(`/aquariums/${aq.id}/interact`, {
    method: 'POST',
    token,
    body: { fishId: liaThia.fishId },
  });
  assert.equal(petRes.status, 200);
  assert.ok(petRes.json.data!.bondGained > 0);

  // 6. Clean aquarium -> verify ecology points ledger entry
  const cleanRes = await req<{ aquarium: typeof aq; ecologyPointsGained: number }>(`/aquariums/${aq.id}/clean`, {
    method: 'POST',
    token,
  });
  assert.equal(cleanRes.status, 200);
  assert.ok(cleanRes.json.data!.ecologyPointsGained >= 1);

  // 7. Rename fish & verify persistence across fresh GET
  const renameRes = await req<{ nickname: string }>(`/fish/${liaThia.fishId}/nickname`, {
    method: 'PATCH',
    token,
    body: { nickname: 'Ngọc Sông Hậu' },
  });
  assert.equal(renameRes.status, 200);
  assert.equal(renameRes.json.data!.nickname, 'Ngọc Sông Hậu');

  // 8. Shop Buy Food with Idempotency-Key -> sending twice charges Gold ONCE!
  const idemKey = `e2e-buy-${suffix}`;
  const buy1 = await req<{ wallet: { gold: number } }>('/shop/food/buy', {
    method: 'POST',
    token,
    headers: { 'Idempotency-Key': idemKey },
    body: { foodId: 'food_basic_pellet', quantity: 2 },
  });
  assert.equal(buy1.status, 200);
  assert.equal(buy1.json.data!.wallet.gold, 1250 - 30);

  const buy2 = await req<{ wallet: { gold: number } }>('/shop/food/buy', {
    method: 'POST',
    token,
    headers: { 'Idempotency-Key': idemKey },
    body: { foodId: 'food_basic_pellet', quantity: 2 },
  });
  assert.equal(buy2.status, 200);
  assert.equal(buy2.json.data!.wallet.gold, 1220, 'Idempotent retry must NOT double-charge Gold!');

  // 9. Re-login and verify full PostgreSQL persistence
  const loginRes = await req<{ accessToken: string }>('/auth/login', {
    method: 'POST',
    body: { identifier: username, password },
  });
  assert.equal(loginRes.status, 200);
  const reloadedAq = await req<typeof aq>(`/aquariums/${aq.id}`, { token: loginRes.json.data!.accessToken });
  assert.equal(reloadedAq.status, 200);
  const reloadedFish = reloadedAq.json.data!.fish.find((f) => f.fishId === liaThia.fishId)!;
  assert.equal(reloadedFish.nickname, 'Ngọc Sông Hậu');
});
