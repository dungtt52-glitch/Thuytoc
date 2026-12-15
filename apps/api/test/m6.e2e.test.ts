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

test('Phase 6 E2E: Interactive Siphon (Fish Waste) & Glass Algae Scraper Manual Clean API + Validation + Huyền Quang Mapping', async () => {
  const suffix = `${Date.now().toString(36).slice(-5)}${Math.random().toString(36).slice(2, 5)}`;

  // 1. Register fresh player & verify refreshToken fallback works cleanly (cross-site / Safari F5 reload)
  const reg = await req<{ accessToken: string; refreshToken?: string }>('/auth/register', {
    method: 'POST',
    body: {
      email: `p6_${suffix}@thuytoc.vn`,
      username: `p6_${suffix}`,
      password: 'Password123!',
    },
  });
  assert.equal(reg.status, 201);
  assert.ok(reg.json.data!.refreshToken, 'register should return refreshToken for cross-site fallback');

  const refreshed = await req<{ accessToken: string; refreshToken?: string }>('/auth/refresh', {
    method: 'POST',
    body: { refreshToken: reg.json.data!.refreshToken },
  });
  assert.equal(refreshed.status, 200);
  assert.ok(refreshed.json.data!.accessToken);
  assert.ok(refreshed.json.data!.refreshToken);
  const token = refreshed.json.data!.accessToken;

  const aqList = await req<Array<{ id: string }>>('/aquariums', { token });
  assert.equal(aqList.status, 200);
  const aqId = aqList.json.data![0].id;

  const meBefore = await req<{ wallet: { gold: number; ecologyPoints: number } }>('/players/me', { token });
  const goldBefore = meBefore.json.data!.wallet.gold;
  const ecoBefore = meBefore.json.data!.wallet.ecologyPoints;

  // 2. Siphon vacuum 3 fish waste pellets -> persists real Gold + Ecology Points + Cleanliness
  const siphonRes = await req<{
    tool: string;
    unitsCleaned: number;
    goldGained: number;
    ecologyPointsGained: number;
    wallet: { gold: number; ecologyPoints: number };
    aquarium: { environment: { cleanliness: number; waterQuality: number } };
  }>(`/aquariums/${aqId}/manual-clean`, {
    method: 'POST',
    token,
    body: { tool: 'SIPHON', unitsCleaned: 3 },
  });
  assert.equal(siphonRes.status, 200);
  assert.equal(siphonRes.json.data!.tool, 'SIPHON');
  assert.equal(siphonRes.json.data!.unitsCleaned, 3);
  assert.equal(siphonRes.json.data!.goldGained, 24);
  assert.equal(siphonRes.json.data!.ecologyPointsGained, 6);
  assert.equal(siphonRes.json.data!.wallet.gold, goldBefore + 24);
  assert.equal(siphonRes.json.data!.wallet.ecologyPoints, ecoBefore + 6);

  // 3. Algae Scraper wipes 2 glass algae patches -> persists real Gold + Ecology Points + Water Quality
  const scraperRes = await req<{
    tool: string;
    unitsCleaned: number;
    goldGained: number;
    ecologyPointsGained: number;
    wallet: { gold: number; ecologyPoints: number };
  }>(`/aquariums/${aqId}/manual-clean`, {
    method: 'POST',
    token,
    body: { tool: 'SCRAPER', unitsCleaned: 2 },
  });
  assert.equal(scraperRes.status, 200);
  assert.equal(scraperRes.json.data!.tool, 'SCRAPER');
  assert.equal(scraperRes.json.data!.goldGained, 16);
  assert.equal(scraperRes.json.data!.ecologyPointsGained, 4);
  assert.equal(scraperRes.json.data!.wallet.gold, goldBefore + 40);
  assert.equal(scraperRes.json.data!.wallet.ecologyPoints, ecoBefore + 10);

  // 4. Anti-cheat DTO validation: invalid tool & excessive unitsCleaned rejected with 400
  const badTool = await req(`/aquariums/${aqId}/manual-clean`, {
    method: 'POST',
    token,
    body: { tool: 'INVALID_TOOL', unitsCleaned: 1 },
  });
  assert.equal(badTool.status, 400);

  const badUnits = await req(`/aquariums/${aqId}/manual-clean`, {
    method: 'POST',
    token,
    body: { tool: 'SIPHON', unitsCleaned: 99 },
  });
  assert.equal(badUnits.status, 400);

  // 5. Verify Fish DTO exposes boolean isHuyenQuang field cleanly
  const fishList = await req<Array<{ fishId: string; isHuyenQuang: boolean }>>('/fish', { token });
  assert.equal(fishList.status, 200);
  assert.ok(fishList.json.data!.length >= 3);
  assert.equal(typeof fishList.json.data![0].isHuyenQuang, 'boolean');

  // 6. Release Fish (Phóng sinh về sông):
  // 6a. Must block releasing a fish currently placed in an Aquarium
  const targetFishId = fishList.json.data![0].fishId;
  const blockedInTank = await req(`/fish/${targetFishId}/release`, {
    method: 'POST',
    token,
  });
  assert.equal(blockedInTank.status, 400);
  assert.equal(blockedInTank.json.error?.code, 'FISH_IN_AQUARIUM');

  // 6b. Remove fish from tank into storage first
  const removeRes = await req(`/aquariums/${aqId}/fish/remove`, {
    method: 'POST',
    token,
    body: { fishId: targetFishId },
  });
  assert.equal(removeRes.status, 200);

  // 6c. Release from storage -> succeeds atomically, awards Gold + Ecology Points + Fish Shards
  const walletBeforeRelease = await req<{ wallet: { gold: number; ecologyPoints: number } }>('/players/me', { token });
  const releaseRes = await req<{
    releasedFishId: string;
    rewards: { gold: number; ecologyPoints: number; shardsAmount: number };
    wallet: { gold: number; ecologyPoints: number };
  }>(`/fish/${targetFishId}/release`, {
    method: 'POST',
    token,
  });
  assert.equal(releaseRes.status, 200);
  assert.equal(releaseRes.json.data!.releasedFishId, targetFishId);
  assert.ok(releaseRes.json.data!.rewards.gold >= 45);
  assert.ok(releaseRes.json.data!.rewards.ecologyPoints >= 15);
  assert.ok(releaseRes.json.data!.rewards.shardsAmount >= 4);
  assert.equal(
    releaseRes.json.data!.wallet.gold,
    walletBeforeRelease.json.data!.wallet.gold + releaseRes.json.data!.rewards.gold,
  );
  assert.equal(
    releaseRes.json.data!.wallet.ecologyPoints,
    walletBeforeRelease.json.data!.wallet.ecologyPoints + releaseRes.json.data!.rewards.ecologyPoints,
  );

  // 6d. Double-release on same fish must fail (soft-deleted -> 404 FISH_NOT_FOUND)
  const doubleRelease = await req(`/fish/${targetFishId}/release`, {
    method: 'POST',
    token,
  });
  assert.equal(doubleRelease.status, 404);
  assert.equal(doubleRelease.json.error?.code, 'FISH_NOT_FOUND');

  // 6e. Released fish no longer appears in player's living fish list
  const fishListAfter = await req<Array<{ fishId: string }>>('/fish', { token });
  assert.equal(fishListAfter.status, 200);
  assert.equal(fishListAfter.json.data!.length, fishList.json.data!.length - 1);
  assert.ok(!fishListAfter.json.data!.some((f) => f.fishId === targetFishId));
});
