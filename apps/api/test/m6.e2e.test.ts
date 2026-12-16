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

  // 7. Bulk Release Fish (Phóng sinh hàng loạt):
  // Pull 1x Gacha so we have 3 fish total, remove 2 to storage, verify LAST_FISH_PROTECTED & atomic bulk release
  const pull1 = await req<{ items: Array<{ fish: { fishId: string } | null }> }>('/gacha/pull', {
    method: 'POST',
    token,
    body: { bannerCode: 'STD_VN_STOCK_V1', count: 1, currency: 'TICKET' },
  });
  assert.equal(pull1.status, 200);

  const listForBulk = await req<Array<{ fishId: string; inAquariumId: string | null }>>('/fish', { token });
  assert.equal(listForBulk.status, 200);
  // Move remaining in-tank fish to storage so we have >= 3 fish in storage to test last-fish guard & bulk release
  for (const f of listForBulk.json.data!) {
    if (f.inAquariumId) {
      const rem = await req(`/aquariums/${aqId}/fish/remove`, {
        method: 'POST',
        token,
        body: { fishId: f.fishId },
      });
      assert.equal(rem.status, 200);
    }
  }
  const allStorageIds = listForBulk.json.data!.map((f) => f.fishId);
  assert.ok(allStorageIds.length >= 3);

  // 7a. Trying to bulk-release EVERY living fish must fail with 400 LAST_FISH_PROTECTED
  const wipeAttempt = await req('/fish/release-bulk', {
    method: 'POST',
    token,
    body: { fishIds: allStorageIds },
  });
  assert.equal(wipeAttempt.status, 400);
  assert.equal(wipeAttempt.json.error?.code, 'LAST_FISH_PROTECTED');

  // 7b. Bulk release 2 storage fish -> succeeds atomically & awards combined Gold/Ecology/Shards
  const bulkIds = allStorageIds.slice(0, 2);
  const walletBeforeBulk = await req<{ wallet: { gold: number; ecologyPoints: number } }>('/players/me', { token });
  const bulkRes = await req<{
    releasedCount: number;
    releasedFishIds: string[];
    rewards: { gold: number; ecologyPoints: number; totalShards: number };
    wallet: { gold: number; ecologyPoints: number };
  }>('/fish/release-bulk', {
    method: 'POST',
    token,
    body: { fishIds: bulkIds },
  });
  assert.equal(bulkRes.status, 200);
  assert.equal(bulkRes.json.data!.releasedCount, 2);
  assert.equal(bulkRes.json.data!.releasedFishIds.length, 2);
  assert.ok(bulkRes.json.data!.rewards.gold >= 90);
  assert.ok(bulkRes.json.data!.rewards.totalShards >= 8);
  assert.equal(
    bulkRes.json.data!.wallet.gold,
    walletBeforeBulk.json.data!.wallet.gold + bulkRes.json.data!.rewards.gold,
  );

  // 8. Admin Grant Currency RBAC & Audit verification:
  // 8a. Regular player cannot grant currency -> 403 ADMIN_ROLE_REQUIRED
  const nonAdminGrant = await req('/admin/grant-currency', {
    method: 'POST',
    token,
    body: { identifier: `p6_${suffix}`, jade: 500 },
  });
  assert.equal(nonAdminGrant.status, 403);
  assert.equal(nonAdminGrant.json.error?.code, 'ADMIN_ROLE_REQUIRED');

  // 8b. Admin logs in and grants +500 Jade cleanly
  const adminLogin = await req<{ accessToken: string }>('/auth/login', {
    method: 'POST',
    body: { identifier: 'admin_thuytoc', password: 'AdminThuyToc123!' },
  });
  assert.equal(adminLogin.status, 200);
  const meBeforeGrant = await req<{ wallet: { jade: number } }>('/players/me', { token });
  const grantRes = await req<{ granted: { jade: number }; wallet: { jade: number } }>('/admin/grant-currency', {
    method: 'POST',
    token: adminLogin.json.data!.accessToken,
    body: { identifier: `p6_${suffix}`, jade: 500, reason: 'E2E_VERIFY' },
  });
  assert.equal(grantRes.status, 200);
  assert.equal(grantRes.json.data!.granted.jade, 500);
  assert.equal(grantRes.json.data!.wallet.jade, meBeforeGrant.json.data!.wallet.jade + 500);

  // 9. Tank-Only Battle Roster Enforcement:
  // Remaining fish from step 7 is in storage (not in aquarium) -> battle MUST reject with 400 FISH_NOT_IN_AQUARIUM
  const storageFishLeft = await req<Array<{ fishId: string; inAquariumId: string | null }>>('/fish', { token });
  assert.equal(storageFishLeft.status, 200);
  const storageOnlyId = storageFishLeft.json.data!.find((f) => !f.inAquariumId)?.fishId;
  assert.ok(storageOnlyId, 'Should have a storage fish to verify tank-only battle guard');
  const blockedBattle = await req('/battles/start', {
    method: 'POST',
    token,
    body: { mode: 'PVE', stageCode: 'PVE_AO_LANG', squadFishIds: [storageOnlyId] },
  });
  assert.equal(blockedBattle.status, 400);
  assert.equal(blockedBattle.json.error?.code, 'FISH_NOT_IN_AQUARIUM');

  // 10. Friend Visit Clean Tank API + Cooldown Guard:
  const regFriend = await req<{ accessToken: string; user: { id: string } }>('/auth/register', {
    method: 'POST',
    body: {
      email: `p6f_${suffix}@thuytoc.vn`,
      username: `p6f_${suffix}`,
      password: 'Password123!',
    },
  });
  assert.equal(regFriend.status, 201);
  const friendUserId = regFriend.json.data!.user.id;

  const cleanFriend1 = await req<{
    cleaned: boolean;
    rewardGold: number;
    rewardEcology: number;
    aquariumEnvironment: { cleanliness: number; waterQuality: number; ecologyScore: number };
  }>(`/social/visit/${friendUserId}/clean-tank`, {
    method: 'POST',
    token,
  });
  assert.equal(cleanFriend1.status, 200);
  assert.equal(cleanFriend1.json.data!.cleaned, true);
  assert.equal(cleanFriend1.json.data!.rewardGold, 35);
  assert.equal(cleanFriend1.json.data!.rewardEcology, 12);
  assert.ok(cleanFriend1.json.data!.aquariumEnvironment.cleanliness >= 90);

  // Immediate repeat clean on same friend rejected by 2h cooldown
  const cleanFriend2 = await req(`/social/visit/${friendUserId}/clean-tank`, {
    method: 'POST',
    token,
  });
  assert.equal(cleanFriend2.status, 400);
  assert.equal(cleanFriend2.json.error?.code, 'FRIEND_CLEAN_COOLDOWN');
});
