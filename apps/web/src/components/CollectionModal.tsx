import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BookOpen,
  CheckSquare,
  Filter,
  Fish,
  Shield,
  Square,
  Waves,
  X,
} from 'lucide-react';
import type { FishDto, FishRelationshipDto, Rarity, WalletDto } from '@thuytoc/shared-types';
import { LockState } from '@thuytoc/shared-types';
import { computeFishCombatPower, RELIC_MAP, SPECIES_LIST } from '@thuytoc/game-data';
import { api, ApiClientError } from '../services/api';
import { soundEngine } from '../services/audio';
import { CustomConfirmModal } from './CustomConfirmModal';
import { FishPortrait } from './FishPortrait';
import { QuickFishDrawer } from './QuickFishDrawer';
import { RarityBadge } from './RarityBadge';
import { StatusBadge } from './StatusBadge';

const BULK_MAX_BATCH = 500;

const RELEASE_PREVIEW: Record<Rarity, { gold: number; eco: number; shards: number }> = {
  N: { gold: 45, eco: 15, shards: 4 },
  R: { gold: 90, eco: 25, shards: 8 },
  SR: { gold: 180, eco: 40, shards: 15 },
  SSR: { gold: 420, eco: 70, shards: 30 },
  UR: { gold: 950, eco: 120, shards: 55 },
};

const RARITY_RANK: Record<Rarity, number> = {
  N: 1,
  R: 2,
  SR: 3,
  SSR: 4,
  UR: 5,
};

function computeCombatPower(fish: FishDto): number {
  return computeFishCombatPower(fish);
}

interface CollectionModalProps {
  open: boolean;
  aquariumId: string;
  aquariumFishCount: number;
  aquariumFish?: FishDto[];
  aquariumRelationships?: FishRelationshipDto[];
  interactingFishId?: string | null;
  refreshTick?: number;
  onClose: () => void;
  onPlaceFish: (fishId: string) => Promise<void>;
  onRemoveFish: (fishId: string) => Promise<void>;
  onPetFish?: (fishId: string) => void;
  onWalletUpdated?: (wallet: WalletDto) => void;
  onOpenFullDetail: (fishId: string) => void;
  onOpenPersonalityCodex?: () => void;
  onToast: (tone: 'ok' | 'warn' | 'error' | 'info', title: string, message?: string) => void;
}

export function CollectionModal({
  open,
  aquariumId,
  aquariumFishCount,
  aquariumFish = [],
  aquariumRelationships = [],
  interactingFishId = null,
  refreshTick = 0,
  onClose,
  onPlaceFish,
  onRemoveFish,
  onPetFish,
  onWalletUpdated,
  onOpenFullDetail,
  onOpenPersonalityCodex,
  onToast,
}: CollectionModalProps) {
  const [fishes, setFishes] = useState<FishDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [speciesFilter, setSpeciesFilter] = useState<string>('ALL');
  const [rarityFilter, setRarityFilter] = useState<string>('ALL');
  const [locationFilter, setLocationFilter] = useState<'ALL' | 'IN_TANK' | 'STORAGE'>('ALL');
  const [sortBy, setSortBy] = useState<'CP_DESC' | 'LEVEL_DESC' | 'RARITY_DESC' | 'DEFAULT'>('CP_DESC');
  const [busyFishId, setBusyFishId] = useState<string | null>(null);
  const [inspectedFishId, setInspectedFishId] = useState<string | null>(null);

  // Single release state
  const [releaseCandidate, setReleaseCandidate] = useState<FishDto | null>(null);
  const [releasing, setReleasing] = useState(false);

  // Bulk release & smart threshold filter state
  const [bulkMode, setBulkMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkMaxRarity, setBulkMaxRarity] = useState<'N' | 'R' | 'SR' | 'SSR'>('R');
  const [bulkLevelBelow, setBulkLevelBelow] = useState<'ANY' | '2' | '3' | '5'>('ANY');
  const [bulkAtkBelow, setBulkAtkBelow] = useState<'ANY' | '80' | '100' | '120' | '150'>('ANY');
  const [bulkPowerBelow, setBulkPowerBelow] = useState<'ANY' | '950' | '1200' | '1500' | '2000'>('ANY');
  const [protectHuyenQuang, setProtectHuyenQuang] = useState(true);
  const [protectRelic, setProtectRelic] = useState(true);
  const [protectBred, setProtectBred] = useState(false);
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [bulkReleasing, setBulkReleasing] = useState(false);

  const loadFish = async () => {
    setLoading(true);
    try {
      const data = await api.listMyFish();
      setFishes(data);
    } catch (err: unknown) {
      onToast('error', 'Không thể tải Kho cá', err instanceof ApiClientError ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) {
      setInspectedFishId(null);
      setBulkMode(false);
      setSelectedIds([]);
      setBulkConfirmOpen(false);
      return;
    }
    void loadFish();
  }, [open, refreshTick]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (bulkConfirmOpen) setBulkConfirmOpen(false);
        else if (releaseCandidate) setReleaseCandidate(null);
        else if (inspectedFishId) setInspectedFishId(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [bulkConfirmOpen, inspectedFishId, open, onClose, releaseCandidate]);

  const inspectedFish = useMemo(
    () => fishes.find((f) => f.fishId === inspectedFishId) ?? null,
    [fishes, inspectedFishId],
  );

  const ownedSpeciesCount = useMemo(
    () => new Set(fishes.map((f) => f.speciesId)).size,
    [fishes],
  );

  // Strictly distinguish in-any-aquarium vs truly in storage + sort by Combat Power!
  const filtered = useMemo(() => {
    const list = fishes.filter((f) => {
      if (speciesFilter !== 'ALL' && f.speciesId !== speciesFilter) return false;
      if (rarityFilter !== 'ALL' && f.rarity !== rarityFilter) return false;
      const inAnyTank = Boolean(f.inAquariumId);
      if (locationFilter === 'IN_TANK' && !inAnyTank) return false;
      if (locationFilter === 'STORAGE' && inAnyTank) return false;
      return true;
    });
    if (sortBy === 'CP_DESC') {
      return [...list].sort((a, b) => computeCombatPower(b) - computeCombatPower(a));
    }
    if (sortBy === 'LEVEL_DESC') {
      return [...list].sort((a, b) => b.level - a.level || computeCombatPower(b) - computeCombatPower(a));
    }
    if (sortBy === 'RARITY_DESC') {
      return [...list].sort(
        (a, b) => RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity] || computeCombatPower(b) - computeCombatPower(a),
      );
    }
    return list;
  }, [fishes, locationFilter, rarityFilter, sortBy, speciesFilter]);

  const isEligibleForRelease = (f: FishDto): boolean =>
    !f.inAquariumId && f.lockState === LockState.FREE && !f.isFavorite;

  // Evaluate smart threshold rule + exact per-fish skip reason so NOTHING is mysterious!
  const ruleEvaluation = useMemo(() => {
    const maxCap = Math.min(BULK_MAX_BATCH, Math.max(0, fishes.length - 1));
    const maxRank = RARITY_RANK[bulkMaxRarity];
    const lvlLimit = bulkLevelBelow === 'ANY' ? null : Number(bulkLevelBelow);
    const atkLimit = bulkAtkBelow === 'ANY' ? null : Number(bulkAtkBelow);
    const powerLimit = bulkPowerBelow === 'ANY' ? null : Number(bulkPowerBelow);

    const matchedIds: string[] = [];
    const skipReasonMap = new Map<string, string>();
    let skippedFavorite = 0;
    let skippedHuyenQuang = 0;
    let skippedRelic = 0;
    let skippedBred = 0;
    let skippedInTank = 0;
    let skippedLocked = 0;
    let skippedCap = 0;

    for (const f of fishes) {
      if (speciesFilter !== 'ALL' && f.speciesId !== speciesFilter) continue;
      if (rarityFilter !== 'ALL' && f.rarity !== rarityFilter) continue;
      if (RARITY_RANK[f.rarity] > maxRank) continue;
      if (lvlLimit !== null && f.level >= lvlLimit) continue;
      if (atkLimit !== null && f.combatStats.atk >= atkLimit) continue;
      if (powerLimit !== null && computeCombatPower(f) >= powerLimit) continue;

      if (f.inAquariumId) {
        skippedInTank += 1;
        skipReasonMap.set(f.fishId, 'Đang trong hồ');
        continue;
      }
      if (f.isFavorite) {
        skippedFavorite += 1;
        skipReasonMap.set(f.fishId, '⭐ Khóa Yêu thích');
        continue;
      }
      if (f.lockState !== LockState.FREE) {
        skippedLocked += 1;
        skipReasonMap.set(f.fishId, `Đang khóa (${f.lockState})`);
        continue;
      }
      if (protectHuyenQuang && f.isHuyenQuang) {
        skippedHuyenQuang += 1;
        skipReasonMap.set(f.fishId, '🛡 Giữ ✦ Huyền Quang');
        continue;
      }
      if (protectRelic && f.equippedRelicCode) {
        skippedRelic += 1;
        skipReasonMap.set(f.fishId, '🛡 Giữ Thủy Bảo');
        continue;
      }
      if (protectBred && f.generation > 0) {
        skippedBred += 1;
        skipReasonMap.set(f.fishId, `🛡 Giữ đời F${f.generation}`);
        continue;
      }
      if (matchedIds.length >= maxCap) {
        skippedCap += 1;
        skipReasonMap.set(
          f.fishId,
          fishes.length - 1 <= matchedIds.length ? '🛡 Giữ cá cuối' : `Tối đa ${BULK_MAX_BATCH}/đợt`,
        );
        continue;
      }
      matchedIds.push(f.fishId);
    }

    return {
      matchedIds,
      skipReasonMap,
      skippedFavorite,
      skippedHuyenQuang,
      skippedRelic,
      skippedBred,
      skippedInTank,
      skippedLocked,
      skippedCap,
    };
  }, [
    bulkAtkBelow,
    bulkLevelBelow,
    bulkMaxRarity,
    bulkPowerBelow,
    fishes,
    protectBred,
    protectHuyenQuang,
    protectRelic,
    rarityFilter,
    speciesFilter,
  ]);

  // AUTO-SYNC selection whenever bulkMode is active and the user changes ANY threshold or protection rule!
  useEffect(() => {
    if (!bulkMode) return;
    setSelectedIds(ruleEvaluation.matchedIds);
  }, [bulkMode, ruleEvaluation.matchedIds]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const selectedSummary = useMemo(() => {
    let gold = 0;
    let eco = 0;
    let shards = 0;
    let huyenQuangCount = 0;
    const byRarity: Partial<Record<Rarity, number>> = {};
    const validSelected: FishDto[] = [];

    for (const f of fishes) {
      if (!selectedSet.has(f.fishId) || !isEligibleForRelease(f)) continue;
      validSelected.push(f);
      const r = RELEASE_PREVIEW[f.rarity] ?? RELEASE_PREVIEW.N;
      gold += r.gold;
      eco += r.eco + (f.isHuyenQuang ? 15 : 0);
      shards += r.shards;
      if (f.isHuyenQuang) huyenQuangCount += 1;
      byRarity[f.rarity] = (byRarity[f.rarity] ?? 0) + 1;
    }

    const breakdownText = (['N', 'R', 'SR', 'SSR', 'UR'] as Rarity[])
      .filter((r) => (byRarity[r] ?? 0) > 0)
      .map((r) => `${byRarity[r]} ${r}`)
      .join(' · ');

    return {
      count: validSelected.length,
      ids: validSelected.map((f) => f.fishId),
      gold,
      eco,
      shards,
      huyenQuangCount,
      breakdownText,
    };
  }, [fishes, selectedSet]);

  if (!open) return null;

  const maxAllowedSelection = Math.min(BULK_MAX_BATCH, Math.max(0, fishes.length - 1));

  const toggleBulkMode = () => {
    const next = !bulkMode;
    setBulkMode(next);
    if (next) {
      setLocationFilter('STORAGE');
      setRarityFilter('ALL');
      setInspectedFishId(null);
    } else {
      setSelectedIds([]);
    }
  };

  const toggleSelectFish = (fish: FishDto) => {
    if (!isEligibleForRelease(fish)) {
      onToast(
        'info',
        'Không thể chọn cá này',
        fish.isFavorite
          ? 'Cá đang khóa ⭐ Yêu thích — mở Hồ sơ cá để gỡ khóa nếu muốn phóng sinh.'
          : fish.inAquariumId
            ? 'Cá đang bơi trong hồ — hãy bấm "Cất kho" trước nếu muốn phóng sinh.'
            : `Cá đang bị khóa (${fish.lockState}).`,
      );
      return;
    }
    setSelectedIds((prev) => {
      if (prev.includes(fish.fishId)) {
        return prev.filter((id) => id !== fish.fishId);
      }
      if (prev.length >= maxAllowedSelection) {
        onToast(
          'warn',
          'Đạt giới hạn chọn phóng sinh',
          fishes.length - 1 <= prev.length
            ? 'Phải giữ lại ít nhất 1 con cá trong tài khoản!'
            : `Mỗi đợt phóng sinh hàng loạt tối đa ${BULK_MAX_BATCH} cá thể.`,
        );
        return prev;
      }
      return [...prev, fish.fishId];
    });
  };

  const handleApplyRuleSelection = () => {
    setSelectedIds(ruleEvaluation.matchedIds);
    if (ruleEvaluation.matchedIds.length === 0) {
      onToast('info', 'Không có cá nào khớp ngưỡng lọc', 'Thử bỏ tích "Giữ lại..." hoặc nới rộng độ hiếm / chỉ số.');
    }
  };

  const handleToggleTank = async (fish: FishDto) => {
    setBusyFishId(fish.fishId);
    try {
      if (fish.inAquariumId === aquariumId) {
        await onRemoveFish(fish.fishId);
        setFishes((prev) =>
          prev.map((x) => (x.fishId === fish.fishId ? { ...x, inAquariumId: null } : x)),
        );
      } else {
        await onPlaceFish(fish.fishId);
        setSelectedIds((prev) => prev.filter((id) => id !== fish.fishId));
        setFishes((prev) =>
          prev.map((x) => (x.fishId === fish.fishId ? { ...x, inAquariumId: aquariumId } : x)),
        );
      }
    } finally {
      setBusyFishId(null);
    }
  };

  const handleConfirmRelease = async () => {
    if (!releaseCandidate || releasing) return;
    setReleasing(true);
    try {
      const res = await api.releaseFish(releaseCandidate.fishId);
      soundEngine.playBubbleShimmer();
      onWalletUpdated?.(res.wallet);
      setFishes((prev) => prev.filter((f) => f.fishId !== res.releasedFishId));
      setSelectedIds((prev) => prev.filter((id) => id !== res.releasedFishId));
      if (inspectedFishId === res.releasedFishId) {
        setInspectedFishId(null);
      }
      setReleaseCandidate(null);
      onToast(
        'ok',
        `🌊 Đã phóng sinh ${res.nickname} về sông quê!`,
        `Nhận +${res.rewards.gold} Vàng • +${res.rewards.ecologyPoints} Sinh Thái • +${res.rewards.shardsAmount} Mảnh ${res.speciesVnName}.`,
      );
    } catch (err: unknown) {
      onToast(
        'error',
        'Không thể phóng sinh cá',
        err instanceof ApiClientError ? err.message : 'Vui lòng thử lại.',
      );
    } finally {
      setReleasing(false);
    }
  };

  const handleConfirmBulkRelease = async () => {
    if (selectedSummary.count === 0 || bulkReleasing) return;
    setBulkReleasing(true);
    try {
      const res = await api.releaseFishBulk(selectedSummary.ids);
      soundEngine.playBubbleShimmer();
      onWalletUpdated?.(res.wallet);
      const releasedSet = new Set(res.releasedFishIds);
      setFishes((prev) => prev.filter((f) => !releasedSet.has(f.fishId)));
      setSelectedIds([]);
      setBulkConfirmOpen(false);
      onToast(
        'ok',
        `🌊 Đã phóng sinh ${res.releasedCount} cá thể về sông quê!`,
        `Nhận +${res.rewards.gold.toLocaleString('vi-VN')} Vàng • +${res.rewards.ecologyPoints.toLocaleString('vi-VN')} Sinh Thái • +${res.rewards.totalShards} Mảnh cá.`,
      );
    } catch (err: unknown) {
      onToast(
        'error',
        'Không thể phóng sinh hàng loạt',
        err instanceof ApiClientError ? err.message : 'Vui lòng thử lại.',
      );
    } finally {
      setBulkReleasing(false);
    }
  };

  const releaseReward = releaseCandidate
    ? RELEASE_PREVIEW[releaseCandidate.rarity] ?? RELEASE_PREVIEW.N
    : null;

  const skippedNotes: string[] = [];
  if (ruleEvaluation.skippedFavorite > 0) skippedNotes.push(`${ruleEvaluation.skippedFavorite} ⭐ Yêu thích`);
  if (ruleEvaluation.skippedHuyenQuang > 0) skippedNotes.push(`${ruleEvaluation.skippedHuyenQuang} ✦ Huyền Quang`);
  if (ruleEvaluation.skippedRelic > 0) skippedNotes.push(`${ruleEvaluation.skippedRelic} gắn Thủy Bảo`);
  if (ruleEvaluation.skippedBred > 0) skippedNotes.push(`${ruleEvaluation.skippedBred} lai tạo F1+`);
  if (ruleEvaluation.skippedInTank > 0) skippedNotes.push(`${ruleEvaluation.skippedInTank} đang trong hồ`);
  if (ruleEvaluation.skippedLocked > 0) skippedNotes.push(`${ruleEvaluation.skippedLocked} đang khóa`);
  if (ruleEvaluation.skippedCap > 0) skippedNotes.push(`${ruleEvaluation.skippedCap} vượt giới hạn đợt`);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Kho cá thuần Việt"
      data-testid="collection-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ceramic-modal" style={{ maxWidth: 1060 }}>
        <div className="ceramic-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <Fish size={22} color="#2b9b8a" />
              <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 23 }}>
                Kho Cá Thuần Việt ({fishes.length} cá thể)
              </h2>
              <StatusBadge
                tone="ok"
                surface="light"
                label={`Sưu tầm ${ownedSpeciesCount}/${SPECIES_LIST.length} loài`}
              />
              <StatusBadge
                tone={aquariumFishCount >= 8 ? 'warn' : 'info'}
                surface="light"
                label={`Trong hồ: ${aquariumFishCount}/8`}
              />
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-on-light-secondary)', marginTop: 4 }}>
              Quản lý đàn cá đang bơi trong Hồ Gốm Chu Đậu và cá lưu trữ trong kho dưỡng sinh.
            </div>
          </div>

          <button
            type="button"
            className="btn btn-ghost-light btn-icon btn-sm"
            onClick={onClose}
            aria-label="Đóng Kho cá"
          >
            <X size={18} />
          </button>
        </div>

        {/* Standard Filter Bar + Bulk Release Mode Toggle */}
        <div
          style={{
            padding: '12px 24px',
            background: 'var(--surface-ceramic-muted)',
            borderBottom: '1px solid var(--border-ceramic)',
            display: 'flex',
            gap: 10,
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <select
              className="input-light"
              style={{ width: 'auto', minHeight: 36, fontSize: 13 }}
              value={locationFilter}
              aria-label="Lọc vị trí cá"
              onChange={(e) => setLocationFilter(e.target.value as 'ALL' | 'IN_TANK' | 'STORAGE')}
            >
              <option value="ALL">Tất cả vị trí</option>
              <option value="IN_TANK">Đang trong hồ</option>
              <option value="STORAGE">Đang trong kho</option>
            </select>

            <select
              className="input-light"
              style={{ width: 'auto', minHeight: 36, fontSize: 13 }}
              value={speciesFilter}
              aria-label="Lọc loài cá"
              onChange={(e) => setSpeciesFilter(e.target.value)}
            >
              <option value="ALL">Tất cả {SPECIES_LIST.length} loài Việt</option>
              {SPECIES_LIST.map((sp) => (
                <option key={sp.speciesId} value={sp.speciesId}>
                  {sp.vnName}
                </option>
              ))}
            </select>

            <select
              className="input-light"
              style={{ width: 'auto', minHeight: 36, fontSize: 13 }}
              value={rarityFilter}
              aria-label="Lọc độ hiếm"
              onChange={(e) => setRarityFilter(e.target.value)}
            >
              <option value="ALL">Mọi độ hiếm</option>
              {(['N', 'R', 'SR', 'SSR', 'UR'] as Rarity[]).map((r) => (
                <option key={r} value={r}>
                  Độ hiếm {r}
                </option>
              ))}
            </select>

            <select
              className="input-light"
              style={{ width: 'auto', minHeight: 36, fontSize: 13 }}
              value={sortBy}
              aria-label="Sắp xếp cá"
              onChange={(e) => setSortBy(e.target.value as 'CP_DESC' | 'LEVEL_DESC' | 'RARITY_DESC' | 'DEFAULT')}
              data-testid="collection-sort-select"
            >
              <option value="CP_DESC">⚡ Chiến Lực cao → thấp</option>
              <option value="LEVEL_DESC">Cấp độ cao → thấp</option>
              <option value="RARITY_DESC">Độ hiếm cao → thấp</option>
              <option value="DEFAULT">Mặc định</option>
            </select>
          </div>

          <button
            type="button"
            className={`btn btn-sm ${bulkMode ? 'btn-danger' : 'btn-ghost-light'}`}
            style={{
              minHeight: 36,
              border: bulkMode ? undefined : '1px solid rgba(168, 66, 50, 0.35)',
              color: bulkMode ? '#fff' : '#9c3a2b',
            }}
            onClick={toggleBulkMode}
            data-testid="toggle-bulk-release-btn"
          >
            <Waves size={15} />
            <span>{bulkMode ? 'Thoát chế độ Phóng sinh nhiều cá' : 'Phóng sinh hàng loạt'}</span>
          </button>
        </div>

        {/* Smart Threshold Filter Panel for Bulk Release */}
        {bulkMode && (
          <div
            data-testid="bulk-release-panel"
            style={{
              padding: '12px 24px',
              background: 'linear-gradient(180deg, #fbf4ec 0%, #f5eadc 100%)',
              borderBottom: '1px solid #e1ccb5',
              display: 'flex',
              flexDirection: 'column',
              gap: 9,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Filter size={15} color="#9c3a2b" />
                <strong style={{ fontSize: 13.5, color: '#6b271c' }}>
                  Tự động chọn cá dưới ngưỡng (đổi bộ lọc là tích ngay, tối đa {BULK_MAX_BATCH} cá/đợt):
                </strong>
              </div>
              {skippedNotes.length > 0 && (
                <span
                  style={{ fontSize: 12, color: '#7c4c1b', fontWeight: 600 }}
                  data-testid="bulk-skipped-summary"
                >
                  Đang tự giữ lại: {skippedNotes.join(' · ')}
                </span>
              )}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12.5, color: '#4c3828' }}>
                <span>Độ hiếm:</span>
                <select
                  className="input-light"
                  style={{ width: 'auto', minHeight: 32, fontSize: 12.5, padding: '2px 8px' }}
                  value={bulkMaxRarity}
                  onChange={(e) => setBulkMaxRarity(e.target.value as 'N' | 'R' | 'SR' | 'SSR')}
                  data-testid="bulk-rule-rarity"
                >
                  <option value="N">Chỉ cá N (dưới R)</option>
                  <option value="R">Từ R trở xuống (N, R)</option>
                  <option value="SR">Từ SR trở xuống (N, R, SR)</option>
                  <option value="SSR">Từ SSR trở xuống</option>
                </select>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12.5, color: '#4c3828' }}>
                <span>Cấp độ:</span>
                <select
                  className="input-light"
                  style={{ width: 'auto', minHeight: 32, fontSize: 12.5, padding: '2px 8px' }}
                  value={bulkLevelBelow}
                  onChange={(e) => setBulkLevelBelow(e.target.value as 'ANY' | '2' | '3' | '5')}
                  data-testid="bulk-rule-level"
                >
                  <option value="ANY">Mọi cấp độ</option>
                  <option value="2">Dưới Lv.2 (chỉ Lv.1)</option>
                  <option value="3">Dưới Lv.3</option>
                  <option value="5">Dưới Lv.5</option>
                </select>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12.5, color: '#4c3828' }}>
                <span>ATK:</span>
                <select
                  className="input-light"
                  style={{ width: 'auto', minHeight: 32, fontSize: 12.5, padding: '2px 8px' }}
                  value={bulkAtkBelow}
                  onChange={(e) => setBulkAtkBelow(e.target.value as 'ANY' | '80' | '100' | '120' | '150')}
                  data-testid="bulk-rule-atk"
                >
                  <option value="ANY">Mọi ATK</option>
                  <option value="80">ATK dưới 80</option>
                  <option value="100">ATK dưới 100</option>
                  <option value="120">ATK dưới 120</option>
                  <option value="150">ATK dưới 150</option>
                </select>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12.5, color: '#4c3828' }}>
                <span>Chiến Lực:</span>
                <select
                  className="input-light"
                  style={{ width: 'auto', minHeight: 32, fontSize: 12.5, padding: '2px 8px' }}
                  value={bulkPowerBelow}
                  onChange={(e) => setBulkPowerBelow(e.target.value as 'ANY' | '950' | '1200' | '1500' | '2000')}
                  data-testid="bulk-rule-power"
                >
                  <option value="ANY">Mọi Chiến Lực</option>
                  <option value="950">Dưới 950</option>
                  <option value="1200">Dưới 1.200</option>
                  <option value="1500">Dưới 1.500</option>
                  <option value="2000">Dưới 2.000</option>
                </select>
              </label>
            </div>

            <div
              style={{
                display: 'flex',
                gap: 14,
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center', fontSize: 12.5, color: '#5b4331' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={protectHuyenQuang}
                    onChange={(e) => setProtectHuyenQuang(e.target.checked)}
                    data-testid="bulk-protect-shiny"
                  />
                  <span>Giữ lại cá ✦ Huyền Quang</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={protectRelic}
                    onChange={(e) => setProtectRelic(e.target.checked)}
                    data-testid="bulk-protect-relic"
                  />
                  <span>Giữ lại cá gắn Thủy Bảo</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={protectBred}
                    onChange={(e) => setProtectBred(e.target.checked)}
                    data-testid="bulk-protect-bred"
                  />
                  <span>Giữ lại cá lai tạo (F1+)</span>
                </label>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ minHeight: 32, fontSize: 12.5 }}
                  onClick={handleApplyRuleSelection}
                  data-testid="bulk-select-by-rule-btn"
                >
                  <CheckSquare size={14} />
                  <span>Áp lại bộ lọc ({ruleEvaluation.matchedIds.length} con)</span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost-light btn-sm"
                  style={{ minHeight: 32, fontSize: 12.5 }}
                  disabled={selectedIds.length === 0}
                  onClick={() => setSelectedIds([])}
                  data-testid="bulk-clear-selection-btn"
                >
                  Bỏ chọn ({selectedIds.length})
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Grid */}
        <div style={{ padding: '18px 24px', overflowY: 'auto', flex: 1 }}>
          {loading ? (
            <div style={{ padding: 24, color: 'var(--text-on-light-secondary)' }}>Đang tải Kho cá...</div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: 36, textAlign: 'center', color: 'var(--text-on-light-muted)' }}>
              Không có cá thể nào khớp bộ lọc hiện tại.
            </div>
          ) : (
            <div className="collection-grid">
              {filtered.map((fish) => {
                const inCurrentTank = fish.inAquariumId === aquariumId;
                const inOtherTank = Boolean(fish.inAquariumId) && !inCurrentTank;
                const inAnyTank = inCurrentTank || inOtherTank;
                const isBusy = busyFishId === fish.fishId;
                const isInspected = inspectedFishId === fish.fishId;
                const isSelected = selectedSet.has(fish.fishId);
                const eligible = isEligibleForRelease(fish);
                const relic = fish.equippedRelicCode ? RELIC_MAP[fish.equippedRelicCode] : null;
                const power = computeCombatPower(fish);
                const skipReason = bulkMode && !isSelected ? ruleEvaluation.skipReasonMap.get(fish.fishId) : undefined;

                return (
                  <article
                    key={fish.fishId}
                    className="ceramic-card"
                    onClick={() => {
                      if (bulkMode) {
                        toggleSelectFish(fish);
                      } else {
                        setInspectedFishId(fish.fishId);
                      }
                    }}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                      cursor: 'pointer',
                      opacity: bulkMode && !eligible ? 0.58 : 1,
                      borderWidth: isSelected || isInspected ? 2 : 1,
                      borderColor: isSelected
                        ? '#c84b3c'
                        : isInspected
                          ? '#d4664e'
                          : inAnyTank
                            ? '#2b9b8a'
                            : 'var(--border-ceramic)',
                      boxShadow: isSelected
                        ? '0 0 0 3px rgba(200, 75, 60, 0.22)'
                        : isInspected
                          ? '0 0 0 3px rgba(212, 102, 78, 0.2)'
                          : undefined,
                      background: isSelected ? '#fff7f5' : undefined,
                    }}
                    data-testid={`collection-card-${fish.fishId}`}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        {bulkMode && (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              color: isSelected ? '#c84b3c' : eligible ? '#7a6856' : '#b2a699',
                            }}
                            data-testid={`bulk-check-${fish.fishId}`}
                          >
                            {isSelected ? <CheckSquare size={16} /> : <Square size={16} />}
                          </span>
                        )}
                        <RarityBadge rarity={fish.rarity} />
                        <span style={{ fontSize: 11, fontWeight: 700, color: '#1b6f5c' }}>Lv.{fish.level}</span>
                        {(fish.awakeningStars ?? 0) > 0 && (
                          <span style={{ fontSize: 11, fontWeight: 800, color: '#b76a0b' }}>
                            ★{fish.awakeningStars}
                          </span>
                        )}
                        {fish.isFavorite && (
                          <span style={{ fontSize: 11 }} title="Đang khóa Yêu thích">
                            ⭐
                          </span>
                        )}
                        {fish.isHuyenQuang && (
                          <span
                            style={{ fontSize: 11, color: '#b7801f', fontWeight: 700 }}
                            title="✦ Huyền Quang: +12% Triển Lãm · 18% di truyền · +15 Sinh Thái khi phóng sinh"
                          >
                            ✦
                          </span>
                        )}
                      </div>
                      <span
                        style={{
                          fontSize: 11.5,
                          fontWeight: 700,
                          color: inAnyTank ? '#1b6f5c' : 'var(--text-on-light-muted)',
                        }}
                      >
                        {inCurrentTank ? '● Trong hồ' : inOtherTank ? '● Hồ khác' : '○ Kho cá'}
                      </span>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'center',
                        padding: '8px 0',
                        borderRadius: 10,
                        background: 'linear-gradient(180deg, #134a57 0%, #0a242e 100%)',
                      }}
                    >
                      <FishPortrait
                        speciesId={fish.speciesId}
                        variantCode={fish.genetics.variantCode}
                        alt={fish.nickname}
                        width={160}
                        height={102}
                      />
                    </div>

                    <div>
                      <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--text-on-light-primary)' }}>
                        {fish.nickname}{' '}
                        <span style={{ fontSize: 12, color: 'var(--text-on-light-muted)' }}>
                          {fish.gender === 'MALE' ? '♂' : '♀'}
                        </span>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-on-light-secondary)' }}>
                        {fish.speciesVnName} • F{fish.generation}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-on-light-muted)', marginTop: 2, display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                        <span
                          style={{
                            fontWeight: 800,
                            padding: '1px 6px',
                            borderRadius: 99,
                            background: '#fbf0cf',
                            border: '1px solid #d9ab43',
                            color: '#734800',
                            fontSize: 11,
                          }}
                        >
                          ⚡ CL {power.toLocaleString('vi-VN')}
                        </span>
                        <span>ATK <strong>{fish.combatStats.atk}</strong></span>
                        <span>• <strong>{fish.personality.primaryVnName}</strong></span>
                      </div>
                      {relic && (
                        <div style={{ fontSize: 11, color: '#8a5b0c', marginTop: 2, display: 'flex', alignItems: 'center', gap: 4 }}>
                          <Shield size={11} />
                          <span>{relic.vnName}</span>
                        </div>
                      )}
                      {skipReason && (
                        <div
                          style={{
                            marginTop: 4,
                            display: 'inline-block',
                            fontSize: 11,
                            fontWeight: 700,
                            padding: '2px 7px',
                            borderRadius: 99,
                            background: '#f7ead4',
                            border: '1px solid #d9b882',
                            color: '#7a4d0e',
                          }}
                        >
                          {skipReason}
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: 6, marginTop: 'auto', paddingTop: 4 }}>
                      {bulkMode ? (
                        <>
                          <button
                            type="button"
                            className={`btn btn-sm ${isSelected ? 'btn-danger' : 'btn-ghost-light'}`}
                            style={{ flex: 1, minHeight: 34, fontSize: 12 }}
                            disabled={!eligible}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleSelectFish(fish);
                            }}
                          >
                            {!eligible
                              ? inAnyTank
                                ? 'Đang trong hồ'
                                : 'Đang khóa'
                              : isSelected
                                ? '✓ Đã chọn thả'
                                : 'Chọn phóng sinh'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost-light btn-sm"
                            style={{ minHeight: 34, padding: '0 10px' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setInspectedFishId(fish.fishId);
                            }}
                            title="Xem nhanh cá"
                          >
                            <BookOpen size={14} />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className={`btn btn-sm ${inCurrentTank ? 'btn-ghost-light' : 'btn-primary'}`}
                            style={{ flex: 1, minHeight: 34, fontSize: 12 }}
                            disabled={isBusy || inOtherTank || (!inCurrentTank && aquariumFishCount >= 8)}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleToggleTank(fish);
                            }}
                            data-testid={`toggle-tank-btn-${fish.fishId}`}
                          >
                            {inCurrentTank ? <ArrowDownToLine size={13} /> : <ArrowUpFromLine size={13} />}
                            <span>
                              {isBusy
                                ? 'Đang chuyển...'
                                : inCurrentTank
                                  ? 'Cất kho'
                                  : inOtherTank
                                    ? 'Ở hồ khác'
                                    : 'Thả vào hồ'}
                            </span>
                          </button>

                          {!inAnyTank && fish.lockState === LockState.FREE && !fish.isFavorite && fishes.length > 1 && (
                            <button
                              type="button"
                              className="btn btn-ghost-light btn-sm"
                              style={{ minHeight: 34, padding: '0 9px', color: '#a84232' }}
                              disabled={isBusy}
                              onClick={(e) => {
                                e.stopPropagation();
                                setReleaseCandidate(fish);
                              }}
                              title="Phóng sinh cá về sông quê nhận Vàng, Điểm Sinh Thái & Mảnh cá"
                              data-testid={`release-from-col-${fish.fishId}`}
                            >
                              <Waves size={14} />
                            </button>
                          )}

                          <button
                            type="button"
                            className="btn btn-ghost-light btn-sm"
                            style={{ minHeight: 34, padding: '0 10px' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenFullDetail(fish.fishId);
                            }}
                            title="Xem Hồ sơ lớn, Huấn luyện & Thủy Bảo"
                            data-testid={`detail-from-col-${fish.fishId}`}
                          >
                            <BookOpen size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Sticky Bulk Release Action Footer */}
        {bulkMode && (
          <div
            data-testid="bulk-release-footer"
            style={{
              padding: '12px 24px',
              background: '#172b30',
              color: '#eef6f4',
              borderTop: '1px solid rgba(115, 206, 192, 0.25)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <div style={{ fontSize: 14, fontWeight: 700 }}>
                Đã chọn <span style={{ color: '#f8d37a' }}>{selectedSummary.count}</span> cá thể
                {selectedSummary.breakdownText ? ` (${selectedSummary.breakdownText})` : ''}
              </div>
              <div style={{ fontSize: 12.5, color: '#b7d4cf' }}>
                {selectedSummary.count > 0 ? (
                  <>
                    Dự kiến nhận:{' '}
                    <strong style={{ color: '#f8d37a' }}>
                      +{selectedSummary.gold.toLocaleString('vi-VN')} Vàng
                    </strong>{' '}
                    · <strong style={{ color: '#8ee7d4' }}>+{selectedSummary.eco} Sinh Thái</strong> ·{' '}
                    <strong style={{ color: '#ffd399' }}>+{selectedSummary.shards} Mảnh cá</strong>
                  </>
                ) : (
                  'Đổi bộ lọc phía trên hoặc bấm trực tiếp vào thẻ cá trong kho để chọn phóng sinh.'
                )}
              </div>
            </div>

            <button
              type="button"
              className="btn btn-danger btn-sm"
              style={{ minHeight: 40, padding: '0 18px', fontWeight: 700 }}
              disabled={selectedSummary.count === 0 || bulkReleasing}
              onClick={() => setBulkConfirmOpen(true)}
              data-testid="bulk-release-submit-btn"
            >
              <Waves size={16} />
              <span>
                {bulkReleasing ? 'Đang phóng sinh...' : `Phóng sinh ${selectedSummary.count} cá`}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Clicking any fish in Kho Cá opens the EXACT SAME QuickFishDrawer as clicking a fish in the Tank! */}
      {inspectedFish && (
        <QuickFishDrawer
          fish={inspectedFish}
          allFish={aquariumFish}
          relationships={aquariumRelationships}
          interacting={interactingFishId === inspectedFish.fishId}
          inTank={Boolean(inspectedFish.inAquariumId)}
          canPlaceInTank={aquariumFishCount < 8}
          busyTankToggle={busyFishId === inspectedFish.fishId}
          elevatedOverModal
          onClose={() => setInspectedFishId(null)}
          onPet={onPetFish}
          onToggleTank={(f) => void handleToggleTank(f)}
          onRequestRelease={
            fishes.length > 1 && inspectedFish.lockState === LockState.FREE
              ? (f) => setReleaseCandidate(f)
              : undefined
          }
          onOpenFullDetail={(fishId) => onOpenFullDetail(fishId)}
          onOpenPersonalityCodex={onOpenPersonalityCodex}
        />
      )}

      {/* Single Release Confirm Modal */}
      <CustomConfirmModal
        open={Boolean(releaseCandidate)}
        title={releaseCandidate ? `Phóng sinh ${releaseCandidate.nickname} về sông quê?` : ''}
        description={
          releaseCandidate && releaseReward
            ? `Thả ${releaseCandidate.nickname} (${releaseCandidate.speciesVnName} · ${releaseCandidate.rarity} · F${releaseCandidate.generation}) về dòng sông tự nhiên. Bạn sẽ nhận +${releaseReward.gold} Vàng, +${releaseReward.eco + (releaseCandidate.isHuyenQuang ? 15 : 0)} Điểm Sinh Thái và +${releaseReward.shards} Mảnh cá. Thủy Bảo đã rèn vẫn được giữ an toàn trong kho đồ!`
            : ''
        }
        confirmLabel="🌊 Phóng sinh ngay"
        cancelLabel="Giữ lại"
        danger
        busy={releasing}
        onConfirm={() => void handleConfirmRelease()}
        onCancel={() => setReleaseCandidate(null)}
      />

      {/* Bulk Release Confirm Modal */}
      <CustomConfirmModal
        open={bulkConfirmOpen}
        title={`Phóng sinh ${selectedSummary.count} cá thể về sông quê?`}
        description={`Bạn sắp phóng sinh ${selectedSummary.count} cá (${selectedSummary.breakdownText}) về dòng sông tự nhiên.${selectedSummary.huyenQuangCount > 0 ? ` Lưu ý: Có ${selectedSummary.huyenQuangCount} cá ✦ Huyền Quang trong danh sách chọn!` : ''} Tổng phần thưởng: +${selectedSummary.gold.toLocaleString('vi-VN')} Vàng, +${selectedSummary.eco.toLocaleString('vi-VN')} Điểm Sinh Thái và +${selectedSummary.shards} Mảnh cá. Thủy Bảo đã rèn vẫn giữ an toàn trong kho đồ!`}
        confirmLabel={`🌊 Phóng sinh ${selectedSummary.count} cá`}
        cancelLabel="Hủy bỏ"
        danger
        busy={bulkReleasing}
        onConfirm={() => void handleConfirmBulkRelease()}
        onCancel={() => setBulkConfirmOpen(false)}
      />
    </div>
  );
}
