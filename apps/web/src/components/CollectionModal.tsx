import { useEffect, useMemo, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, BookOpen, Fish, Shield, Waves, X } from 'lucide-react';
import type { FishDto, FishRelationshipDto, Rarity, WalletDto } from '@thuytoc/shared-types';
import { LockState } from '@thuytoc/shared-types';
import { RELIC_MAP, SPECIES_LIST } from '@thuytoc/game-data';
import { api, ApiClientError } from '../services/api';
import { soundEngine } from '../services/audio';
import { CustomConfirmModal } from './CustomConfirmModal';
import { FishPortrait } from './FishPortrait';
import { QuickFishDrawer } from './QuickFishDrawer';
import { RarityBadge } from './RarityBadge';
import { StatusBadge } from './StatusBadge';

const RELEASE_PREVIEW: Record<Rarity, { gold: number; eco: number; shards: number }> = {
  N: { gold: 45, eco: 15, shards: 4 },
  R: { gold: 90, eco: 25, shards: 8 },
  SR: { gold: 180, eco: 40, shards: 15 },
  SSR: { gold: 420, eco: 70, shards: 30 },
  UR: { gold: 950, eco: 120, shards: 55 },
};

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
  const [busyFishId, setBusyFishId] = useState<string | null>(null);
  const [inspectedFishId, setInspectedFishId] = useState<string | null>(null);
  const [releaseCandidate, setReleaseCandidate] = useState<FishDto | null>(null);
  const [releasing, setReleasing] = useState(false);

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
      return;
    }
    void loadFish();
  }, [open, refreshTick]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (inspectedFishId) setInspectedFishId(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    const handleConfirmRelease = async () => {
    if (!releaseCandidate || releasing) return;
    setReleasing(true);
    try {
      const res = await api.releaseFish(releaseCandidate.fishId);
      soundEngine.playBubbleShimmer();
      onWalletUpdated?.(res.wallet);
      setFishes((prev) => prev.filter((f) => f.fishId !== res.releasedFishId));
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

  const releaseReward = releaseCandidate
    ? RELEASE_PREVIEW[releaseCandidate.rarity] ?? RELEASE_PREVIEW.N
    : null;

  return () => window.removeEventListener('keydown', onKey);
  }, [inspectedFishId, open, onClose]);

  const inspectedFish = useMemo(
    () => fishes.find((f) => f.fishId === inspectedFishId) ?? null,
    [fishes, inspectedFishId],
  );

  const ownedSpeciesCount = useMemo(
    () => new Set(fishes.map((f) => f.speciesId)).size,
    [fishes],
  );

  const filtered = useMemo(() => {
    return fishes.filter((f) => {
      if (speciesFilter !== 'ALL' && f.speciesId !== speciesFilter) return false;
      if (rarityFilter !== 'ALL' && f.rarity !== rarityFilter) return false;
      const inTank = f.inAquariumId === aquariumId;
      if (locationFilter === 'IN_TANK' && !inTank) return false;
      if (locationFilter === 'STORAGE' && inTank) return false;
      return true;
    });
  }, [aquariumId, fishes, locationFilter, rarityFilter, speciesFilter]);

  if (!open) return null;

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

  const releaseReward = releaseCandidate
    ? RELEASE_PREVIEW[releaseCandidate.rarity] ?? RELEASE_PREVIEW.N
    : null;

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
      <div className="ceramic-modal" style={{ maxWidth: 1020 }}>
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

        {/* Filter Bar */}
        <div
          style={{
            padding: '12px 24px',
            background: 'var(--surface-ceramic-muted)',
            borderBottom: '1px solid var(--border-ceramic)',
            display: 'flex',
            gap: 10,
            flexWrap: 'wrap',
            alignItems: 'center',
          }}
        >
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
        </div>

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
                const inTank = fish.inAquariumId === aquariumId;
                const isBusy = busyFishId === fish.fishId;
                const isInspected = inspectedFishId === fish.fishId;
                const relic = fish.equippedRelicCode ? RELIC_MAP[fish.equippedRelicCode] : null;
                const handleConfirmRelease = async () => {
    if (!releaseCandidate || releasing) return;
    setReleasing(true);
    try {
      const res = await api.releaseFish(releaseCandidate.fishId);
      soundEngine.playBubbleShimmer();
      onWalletUpdated?.(res.wallet);
      setFishes((prev) => prev.filter((f) => f.fishId !== res.releasedFishId));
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

  const releaseReward = releaseCandidate
    ? RELEASE_PREVIEW[releaseCandidate.rarity] ?? RELEASE_PREVIEW.N
    : null;

  return (
                  <article
                    key={fish.fishId}
                    className="ceramic-card"
                    onClick={() => setInspectedFishId(fish.fishId)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                      cursor: 'pointer',
                      borderWidth: isInspected ? 2 : 1,
                      borderColor: isInspected ? '#d4664e' : inTank ? '#2b9b8a' : 'var(--border-ceramic)',
                      boxShadow: isInspected ? '0 0 0 3px rgba(212, 102, 78, 0.2)' : undefined,
                    }}
                    data-testid={`collection-card-${fish.fishId}`}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <RarityBadge rarity={fish.rarity} />
                        <span style={{ fontSize: 11, fontWeight: 700, color: '#1b6f5c' }}>Lv.{fish.level}</span>
                        {fish.isHuyenQuang && (
                          <span style={{ fontSize: 11, color: '#b7801f', fontWeight: 700 }} title="Biến thể Huyền Quang">
                            ✦
                          </span>
                        )}
                      </div>
                      <span
                        style={{
                          fontSize: 11.5,
                          fontWeight: 700,
                          color: inTank ? '#1b6f5c' : 'var(--text-on-light-muted)',
                        }}
                      >
                        {inTank ? '● Trong hồ' : '○ Kho cá'}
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
                      <div style={{ fontSize: 11.5, color: 'var(--text-on-light-muted)', marginTop: 2 }}>
                        ATK <strong>{fish.combatStats.atk}</strong> • HP <strong>{fish.combatStats.hp}</strong> •{' '}
                        <strong>{fish.personality.primaryVnName}</strong>
                      </div>
                      {relic && (
                        <div style={{ fontSize: 11, color: '#8a5b0c', marginTop: 2, display: 'flex', alignItems: 'center', gap: 4 }}>
                          <Shield size={11} />
                          <span>{relic.vnName}</span>
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: 6, marginTop: 'auto', paddingTop: 4 }}>
                      <button
                        type="button"
                        className={`btn btn-sm ${inTank ? 'btn-ghost-light' : 'btn-primary'}`}
                        style={{ flex: 1, minHeight: 34, fontSize: 12 }}
                        disabled={isBusy || (!inTank && aquariumFishCount >= 8)}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleToggleTank(fish);
                        }}
                        data-testid={`toggle-tank-btn-${fish.fishId}`}
                      >
                        {inTank ? <ArrowDownToLine size={13} /> : <ArrowUpFromLine size={13} />}
                        <span>{isBusy ? 'Đang chuyển...' : inTank ? 'Cất kho' : 'Thả vào hồ'}</span>
                      </button>

                      {!inTank && fish.lockState === LockState.FREE && fishes.length > 1 && (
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
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Clicking any fish in Kho Cá opens the EXACT SAME QuickFishDrawer as clicking a fish in the Tank! */}
      {inspectedFish && (
        <QuickFishDrawer
          fish={inspectedFish}
          allFish={aquariumFish}
          relationships={aquariumRelationships}
          interacting={interactingFishId === inspectedFish.fishId}
          inTank={inspectedFish.inAquariumId === aquariumId}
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
    </div>
  );
}
