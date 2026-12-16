import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  GripVertical,
  History,
  LayoutGrid,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import type {
  BattleHistorySummaryDto,
  BattleMatchResultDto,
  FishDto,
  Rarity,
  WalletDto,
} from '@thuytoc/shared-types';
import { LockState } from '@thuytoc/shared-types';
import { getSpeciesById, RELIC_MAP } from '@thuytoc/game-data';
import { api, ApiClientError } from '../services/api';
import { FishPortrait } from './FishPortrait';
import { RarityBadge } from './RarityBadge';
import { StatusBadge } from './StatusBadge';

interface BattleModalProps {
  open: boolean;
  initialChallengeOpponentId?: string | null;
  onClose: () => void;
  onOpenCollection?: () => void;
  onLaunchTankBattle: (match: BattleMatchResultDto) => void;
  onWalletUpdated: (wallet: WalletDto, newElo?: number) => void;
  onToast: (tone: 'ok' | 'warn' | 'error' | 'info', title: string, message?: string) => void;
}

type BattleTab = 'arena' | 'formation' | 'history';
type ArenaMode = 'PVE' | 'BOSS' | 'PVP' | 'RANKED' | 'TOURNAMENT';
type FormationSlots = [string | null, string | null, string | null];

interface StageSummary {
  code: string;
  mode: string;
  vnTitle: string;
  subtitle: string;
  recommendedPower: number;
  rewardGold: number;
  rewardJade: number;
  rewardPrestige: number;
  rewardTickets: number;
}

interface PvpOpponentSummary {
  userId: string;
  username: string;
  displayName: string;
  title: string;
  pvpElo: number;
  isBot: boolean;
  squadPreview: Array<{
    speciesId: string;
    speciesVnName: string;
    nickname: string;
    rarity: Rarity;
    variantCode: string;
  }>;
}

const SLOT_META: Array<{ index: 0 | 1 | 2; title: string; subtitle: string; accent: string }> = [
  {
    index: 0,
    title: 'Vị trí #1 · Tiên Phong',
    subtitle: 'Chịu đòn tuyến đầu — hợp Tank / Bruiser DEF cao',
    accent: '#e0765f',
  },
  {
    index: 1,
    title: 'Vị trí #2 · Trung Quân',
    subtitle: 'Giữ nhịp hàng giữa — hợp Control / Support / Đấu sĩ',
    accent: '#4bc6b1',
  },
  {
    index: 2,
    title: 'Vị trí #3 · Hậu Vệ',
    subtitle: 'An toàn tuyến sau — hợp Striker / ATK & CRIT cao',
    accent: '#e5b857',
  },
];

const SQUAD_STORAGE_KEY = 'thuytoc_battle_formation_v2';

function computeFishPower(fish: FishDto): number {
  const s = fish.combatStats;
  return Math.round(s.hp * 0.25 + s.atk * 2 + s.def * 1.5 + s.spd * 1.2 + fish.level * 12);
}

function readSavedFormation(): FormationSlots | null {
  try {
    const raw = window.localStorage.getItem(SQUAD_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed) && parsed.length === 3) {
      return [
        typeof parsed[0] === 'string' ? parsed[0] : null,
        typeof parsed[1] === 'string' ? parsed[1] : null,
        typeof parsed[2] === 'string' ? parsed[2] : null,
      ];
    }
    return null;
  } catch {
    return null;
  }
}

function saveFormation(slots: FormationSlots): void {
  try {
    window.localStorage.setItem(SQUAD_STORAGE_KEY, JSON.stringify(slots));
  } catch {
    // ignore storage errors
  }
}

function buildSmartAutoFormation(tankFish: FishDto[]): FormationSlots {
  if (tankFish.length === 0) return [null, null, null];
  const top = [...tankFish].sort((a, b) => computeFishPower(b) - computeFishPower(a)).slice(0, 3);
  if (top.length === 1) return [top[0].fishId, null, null];
  if (top.length === 2) {
    const sortedDef = [...top].sort((a, b) => b.combatStats.def + b.combatStats.hp * 0.15 - (a.combatStats.def + a.combatStats.hp * 0.15));
    return [sortedDef[0].fishId, sortedDef[1].fishId, null];
  }
  // Put highest durability (DEF + HP) in Slot #1 Tiên Phong, highest ATK in Slot #3 Hậu Vệ, remaining in Slot #2 Trung Quân
  const vanguard = [...top].sort(
    (a, b) => b.combatStats.def * 1.8 + b.combatStats.hp * 0.25 - (a.combatStats.def * 1.8 + a.combatStats.hp * 0.25),
  )[0];
  const restAfterVanguard = top.filter((f) => f.fishId !== vanguard.fishId);
  const rearCarry = [...restAfterVanguard].sort((a, b) => b.combatStats.atk - a.combatStats.atk)[0];
  const midGuard = restAfterVanguard.find((f) => f.fishId !== rearCarry.fishId) ?? null;
  return [vanguard.fishId, midGuard ? midGuard.fishId : null, rearCarry.fishId];
}

export function BattleModal({
  open,
  initialChallengeOpponentId,
  onClose,
  onOpenCollection,
  onLaunchTankBattle,
  onWalletUpdated,
  onToast,
}: BattleModalProps) {
  const [tab, setTab] = useState<BattleTab>('arena');
  const [mode, setMode] = useState<ArenaMode>('PVE');
  const [tankFish, setTankFish] = useState<FishDto[]>([]);
  const [totalOwnedFishCount, setTotalOwnedFishCount] = useState(0);
  const [slots, setSlots] = useState<FormationSlots>([null, null, null]);
  const [stages, setStages] = useState<StageSummary[]>([]);
  const [opponents, setOpponents] = useState<PvpOpponentSummary[]>([]);
  const [selectedStage, setSelectedStage] = useState<string>('PVE_AO_LANG');
  const [selectedOpponentId, setSelectedOpponentId] = useState<string>('');
  const [history, setHistory] = useState<BattleHistorySummaryDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [starting, setStarting] = useState(false);

  // Drag-and-drop & click-to-assign slot state
  const [dragPayload, setDragPayload] = useState<
    { kind: 'slot'; fromSlot: 0 | 1 | 2 } | { kind: 'roster'; fishId: string } | null
  >(null);
  const [dragOverSlot, setDragOverSlot] = useState<0 | 1 | 2 | null>(null);
  const [targetedSlot, setTargetedSlot] = useState<0 | 1 | 2 | null>(null);

  const onToastRef = useRef(onToast);
  onToastRef.current = onToast;

  useEffect(() => {
    if (!open) {
      // Clean transient UI states whenever modal closes so reopening is ALWAYS fresh & interactive!
      setStarting(false);
      setDragPayload(null);
      setDragOverSlot(null);
      setTargetedSlot(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setStarting(false);
    setDragPayload(null);
    setDragOverSlot(null);
    setTargetedSlot(null);

    if (initialChallengeOpponentId) {
      setMode('PVP');
      setSelectedOpponentId(initialChallengeOpponentId);
      setTab('arena');
    }

    Promise.all([api.listMyFish(), api.getBattleArena(), api.getBattleHistory()])
      .then(([fishList, arena, hist]) => {
        if (cancelled) return;
        setTotalOwnedFishCount(fishList.length);
        // STRICT RULE: ONLY fish currently placed inside an Aquarium (inAquariumId != null) & FREE can battle!
        const eligibleTankFish = fishList.filter(
          (f) => Boolean(f.inAquariumId) && f.lockState === LockState.FREE,
        );
        setTankFish(eligibleTankFish);

        const eligibleSet = new Set(eligibleTankFish.map((f) => f.fishId));
        setSlots((prev) => {
          const seed = prev.some(Boolean) ? prev : (readSavedFormation() ?? prev);
          const cleaned: FormationSlots = [
            seed[0] && eligibleSet.has(seed[0]) ? seed[0] : null,
            seed[1] && eligibleSet.has(seed[1]) ? seed[1] : null,
            seed[2] && eligibleSet.has(seed[2]) ? seed[2] : null,
          ];
          // Remove any accidental duplicates
          const seen = new Set<string>();
          for (let i = 0; i < 3; i++) {
            const id = cleaned[i];
            if (id) {
              if (seen.has(id)) cleaned[i] = null;
              else seen.add(id);
            }
          }
          if (cleaned.some(Boolean)) {
            saveFormation(cleaned);
            return cleaned;
          }
          const auto = buildSmartAutoFormation(eligibleTankFish);
          saveFormation(auto);
          return auto;
        });

        setStages(arena.stages);
        setOpponents(arena.pvpOpponents);
        if (!initialChallengeOpponentId && arena.pvpOpponents.length > 0) {
          setSelectedOpponentId((prev) => prev || arena.pvpOpponents[0].userId);
        }
        setHistory(hist);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          onToastRef.current(
            'error',
            'Không thể tải Đấu trường',
            err instanceof ApiClientError ? err.message : undefined,
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [initialChallengeOpponentId, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !starting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open, starting]);

  const fishMap = useMemo(() => new Map(tankFish.map((f) => [f.fishId, f])), [tankFish]);

  const orderedSquadIds = useMemo(
    () => slots.filter((id): id is string => Boolean(id && fishMap.has(id))),
    [fishMap, slots],
  );

  const totalSquadPower = useMemo(
    () => orderedSquadIds.reduce((sum, id) => sum + (fishMap.has(id) ? computeFishPower(fishMap.get(id)!) : 0), 0),
    [fishMap, orderedSquadIds],
  );

  const filteredStages = useMemo(() => {
    if (mode === 'BOSS') return stages.filter((s) => s.mode === 'BOSS');
    if (mode === 'TOURNAMENT') return stages.filter((s) => s.mode === 'TOURNAMENT');
    return stages.filter((s) => s.mode === 'PVE');
  }, [mode, stages]);

  if (!open) return null;

  const updateSlots = (updater: (prev: FormationSlots) => FormationSlots) => {
    setSlots((prev) => {
      const next = updater(prev);
      saveFormation(next);
      return next;
    });
  };

  const assignFishToSlot = (fishId: string, targetIndex: 0 | 1 | 2) => {
    updateSlots((prev) => {
      const next: FormationSlots = [...prev] as FormationSlots;
      const existingIdx = next.indexOf(fishId);
      if (existingIdx === targetIndex) return prev;
      if (existingIdx >= 0) {
        // Swap positions cleanly!
        const displaced = next[targetIndex];
        next[targetIndex] = fishId;
        next[existingIdx] = displaced;
      } else {
        next[targetIndex] = fishId;
      }
      return next;
    });
    setTargetedSlot(null);
  };

  const swapSlots = (fromIndex: 0 | 1 | 2, toIndex: 0 | 1 | 2) => {
    if (fromIndex === toIndex) return;
    updateSlots((prev) => {
      const next: FormationSlots = [...prev] as FormationSlots;
      const tmp = next[fromIndex];
      next[fromIndex] = next[toIndex];
      next[toIndex] = tmp;
      return next;
    });
  };

  const removeSlot = (index: 0 | 1 | 2) => {
    updateSlots((prev) => {
      const next: FormationSlots = [...prev] as FormationSlots;
      next[index] = null;
      return next;
    });
  };

  const handleRosterClick = (fish: FishDto) => {
    const existingIdx = slots.indexOf(fish.fishId);
    if (targetedSlot !== null) {
      assignFishToSlot(fish.fishId, targetedSlot);
      return;
    }
    if (existingIdx >= 0) {
      removeSlot(existingIdx as 0 | 1 | 2);
      return;
    }
    const firstEmpty = slots.findIndex((s) => s === null);
    if (firstEmpty >= 0) {
      assignFishToSlot(fish.fishId, firstEmpty as 0 | 1 | 2);
      return;
    }
    onToast(
      'info',
      'Đội hình đã đủ 3/3 vị trí',
      'Hãy kéo thả cá này thẳng vào ô #1/#2/#3 muốn thay, hoặc bấm vào 1 ô đội hình rồi chọn cá mới!',
    );
  };

  const handleSlotDrop = (targetIndex: 0 | 1 | 2, e: React.DragEvent) => {
    e.preventDefault();
    setDragOverSlot(null);
    const rawSlot = e.dataTransfer.getData('application/x-thuytoc-slot');
    const rawFish = e.dataTransfer.getData('application/x-thuytoc-fish');
    if (rawSlot !== '' && (rawSlot === '0' || rawSlot === '1' || rawSlot === '2')) {
      swapSlots(Number(rawSlot) as 0 | 1 | 2, targetIndex);
    } else if (rawFish) {
      assignFishToSlot(rawFish, targetIndex);
    } else if (dragPayload?.kind === 'slot') {
      swapSlots(dragPayload.fromSlot, targetIndex);
    } else if (dragPayload?.kind === 'roster') {
      assignFishToSlot(dragPayload.fishId, targetIndex);
    }
    setDragPayload(null);
  };

  const handleStartBattle = async () => {
    if (orderedSquadIds.length === 0 || starting) return;
    setStarting(true);
    try {
      const stageCode =
        mode === 'PVE' || mode === 'BOSS' || mode === 'TOURNAMENT'
          ? (filteredStages.find((s) => s.code === selectedStage)?.code ?? filteredStages[0]?.code)
          : undefined;
      const opponentUserId =
        mode === 'PVP' || mode === 'RANKED' ? selectedOpponentId || undefined : undefined;

      const res = await api.startBattle({
        mode,
        squadFishIds: orderedSquadIds,
        stageCode,
        opponentUserId,
      });
      if (res.wallet) onWalletUpdated(res.wallet, res.newElo);
      onLaunchTankBattle(res);
    } catch (err: unknown) {
      onToast(
        'error',
        'Không thể bắt đầu trận đấu',
        err instanceof ApiClientError ? err.message : 'Vui lòng thử lại.',
      );
    } finally {
      setStarting(false);
    }
  };

  const handleOpenReplay = async (matchId: string) => {
    setStarting(true);
    try {
      const match = await api.getBattleReplay(matchId);
      onLaunchTankBattle(match);
    } catch (err: unknown) {
      onToast('error', 'Không thể tải Replay', err instanceof ApiClientError ? err.message : undefined);
    } finally {
      setStarting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Đấu trường Auto Battle Thủy Tộc"
      data-testid="battle-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget && !starting) onClose();
      }}
    >
      <div className="gacha-modal hud-glass-elevated" style={{ maxWidth: 1080 }}>
        {/* Header */}
        <div className="drawer-header" style={{ padding: '14px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Swords size={20} color="#e0765f" />
            <div>
              <h2 className="drawer-title" style={{ fontSize: 21 }}>
                Đấu Trường Auto Battle (3v3 Trong Bể 2.5D)
              </h2>
              <p className="drawer-subtitle">
                Chỉ cá đang bơi trong Hồ được xuất trận • Xếp thứ tự Tiên Phong → Trung Quân → Hậu Vệ • Không chết vĩnh viễn
              </p>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost-dark btn-icon btn-sm"
            onClick={onClose}
            aria-label="Đóng Đấu trường"
          >
            <X size={18} />
          </button>
        </div>

        {/* 3 Dedicated Tabs: Arena | Dedicated Drag-Drop Formation | History */}
        <div className="seg-tabs" style={{ margin: '10px 20px 0', gridTemplateColumns: '1fr 1fr 1fr' }}>
          <button
            type="button"
            className={`seg-tab ${tab === 'arena' ? 'active' : ''}`}
            onClick={() => setTab('arena')}
            data-testid="battle-tab-arena"
          >
            ⚔️ Chọn Ải & Xuất Quân
          </button>
          <button
            type="button"
            className={`seg-tab ${tab === 'formation' ? 'active' : ''}`}
            onClick={() => setTab('formation')}
            data-testid="battle-tab-formation"
          >
            🛡️ Xếp Đội Hình ({orderedSquadIds.length}/3)
          </button>
          <button
            type="button"
            className={`seg-tab ${tab === 'history' ? 'active' : ''}`}
            onClick={() => setTab('history')}
            data-testid="battle-tab-history"
          >
            📜 Lịch sử & Replay ({history.length})
          </button>
        </div>

        <div className="drawer-body" style={{ padding: '14px 20px 20px' }}>
          {loading ? (
            <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-on-dark-secondary)' }}>
              Đang đồng bộ đàn cá trong hồ và bảng đấu...
            </div>
          ) : tab === 'formation' ? (
            /* =====================================================================
             * DEDICATED DRAG-AND-DROP 3-SLOT FORMATION EDITOR (TANK FISH ONLY!)
             * ===================================================================== */
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }} data-testid="battle-formation-screen">
              {/* Top Action Bar */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  flexWrap: 'wrap',
                  padding: '10px 14px',
                  borderRadius: 'var(--r-md)',
                  background: 'rgba(7, 23, 30, 0.78)',
                  border: '1px solid var(--border-jade-subtle)',
                }}
              >
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#eef7f5' }}>
                    Đội Hình Chiến Thuật 3 Vị Trí · Tổng Lực Chiến:{' '}
                    <span style={{ color: '#f5cb6c' }}>{totalSquadPower.toLocaleString('vi-VN')}</span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-on-dark-secondary)', marginTop: 2 }}>
                    Kéo thả trực tiếp giữa 3 ô hoặc kéo cá từ hồ thả vào ô bất kỳ để đổi vị trí trước/sau (trên điện thoại dùng nút ← / →).
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={tankFish.length === 0}
                    onClick={() => {
                      updateSlots(() => buildSmartAutoFormation(tankFish));
                      setTargetedSlot(null);
                      onToast('ok', 'Đã tự động xếp đội hình tối ưu', 'Tiên Phong DEF cao nhất → Hậu Vệ ATK cao nhất.');
                    }}
                    data-testid="formation-auto-btn"
                  >
                    <Sparkles size={14} />
                    <span>Tự xếp tối ưu</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost-dark btn-sm"
                    disabled={orderedSquadIds.length === 0}
                    onClick={() => {
                      updateSlots(() => [null, null, null]);
                      setTargetedSlot(0);
                    }}
                    data-testid="formation-clear-btn"
                  >
                    <RotateCcw size={14} />
                    <span>Xóa đội hình</span>
                  </button>
                </div>
              </div>

              {/* 3 Drag-and-Drop Tactical Formation Slots */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                  gap: 12,
                }}
                data-testid="formation-slots-grid"
              >
                {SLOT_META.map((meta) => {
                  const fishId = slots[meta.index];
                  const fish = fishId ? fishMap.get(fishId) ?? null : null;
                  const isOver = dragOverSlot === meta.index;
                  const isTargeted = targetedSlot === meta.index;
                  const sp = fish ? getSpeciesById(fish.speciesId) : null;
                  const relic = fish?.equippedRelicCode ? RELIC_MAP[fish.equippedRelicCode] : null;

                  return (
                    <div
                      key={meta.index}
                      draggable={Boolean(fish)}
                      onDragStart={(e) => {
                        if (!fish) return;
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('application/x-thuytoc-slot', String(meta.index));
                        setDragPayload({ kind: 'slot', fromSlot: meta.index });
                      }}
                      onDragEnd={() => {
                        setDragPayload(null);
                        setDragOverSlot(null);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        if (dragOverSlot !== meta.index) setDragOverSlot(meta.index);
                      }}
                      onDragLeave={() => {
                        if (dragOverSlot === meta.index) setDragOverSlot(null);
                      }}
                      onDrop={(e) => handleSlotDrop(meta.index, e)}
                      onClick={() => setTargetedSlot((prev) => (prev === meta.index ? null : meta.index))}
                      data-testid={`formation-slot-${meta.index}`}
                      style={{
                        padding: 13,
                        borderRadius: 'var(--r-md)',
                        background: isOver
                          ? 'rgba(43, 155, 138, 0.25)'
                          : isTargeted
                            ? 'rgba(229, 184, 87, 0.14)'
                            : 'rgba(8, 25, 33, 0.88)',
                        border: `2px ${fish ? 'solid' : 'dashed'} ${
                          isOver ? '#73cec0' : isTargeted ? '#f5cb6c' : fish ? meta.accent : 'rgba(115, 206, 192, 0.3)'
                        }`,
                        boxShadow: isOver ? '0 0 22px rgba(115, 206, 192, 0.35)' : undefined,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                        minHeight: 222,
                        cursor: fish ? 'grab' : 'pointer',
                        transition: 'border-color 0.16s ease, background 0.16s ease, box-shadow 0.16s ease',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <span
                          style={{
                            fontSize: 12,
                            fontWeight: 800,
                            color: meta.accent,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          {fish && <GripVertical size={14} />}
                          <span>{meta.title}</span>
                        </span>
                        {fish && (
                          <button
                            type="button"
                            className="btn btn-ghost-dark btn-icon btn-sm"
                            style={{ width: 26, height: 26, minHeight: 26, color: '#f39887' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              removeSlot(meta.index);
                            }}
                            title="Gỡ khỏi vị trí này"
                            data-testid={`remove-slot-${meta.index}`}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>

                      <div style={{ fontSize: 11, color: 'var(--text-on-dark-muted)' }}>{meta.subtitle}</div>

                      {fish && sp ? (
                        <>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'center',
                              padding: '6px 0',
                              borderRadius: 10,
                              background: 'radial-gradient(ellipse at center, rgba(43, 155, 138, 0.28), rgba(6, 18, 24, 0.9))',
                            }}
                          >
                            <FishPortrait
                              speciesId={fish.speciesId}
                              variantCode={fish.genetics.variantCode}
                              alt={fish.nickname}
                              width={126}
                              height={78}
                            />
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                            <strong style={{ fontSize: 14, color: '#f4f8f7' }}>{fish.nickname}</strong>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                              <RarityBadge rarity={fish.rarity} />
                              <span style={{ fontSize: 11, color: '#9ee7d8', fontWeight: 700 }}>Lv.{fish.level}</span>
                            </div>
                          </div>

                          <div style={{ fontSize: 11.5, color: 'var(--text-on-dark-secondary)' }}>
                            {sp.combatRole} • {fish.personality.primaryVnName}
                            {relic ? ` • 🛡 ${relic.vnName}` : ''}
                          </div>

                          <div style={{ fontSize: 11.5, color: '#b7d4cf' }}>
                            HP <strong>{fish.combatStats.hp}</strong> · ATK <strong>{fish.combatStats.atk}</strong> · DEF{' '}
                            <strong>{fish.combatStats.def}</strong> · SPD <strong>{fish.combatStats.spd}</strong>
                          </div>

                          {/* Left / Right quick swap arrows (great for Mobile & quick tweaks!) */}
                          <div style={{ display: 'flex', gap: 6, marginTop: 'auto', paddingTop: 4 }}>
                            <button
                              type="button"
                              className="btn btn-ghost-dark btn-sm"
                              style={{ flex: 1, minHeight: 28, fontSize: 11.5 }}
                              disabled={meta.index === 0}
                              onClick={(e) => {
                                e.stopPropagation();
                                swapSlots(meta.index, (meta.index - 1) as 0 | 1 | 2);
                              }}
                              data-testid={`move-left-slot-${meta.index}`}
                            >
                              <ArrowLeft size={13} />
                              <span>Đẩy lên trước</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost-dark btn-sm"
                              style={{ flex: 1, minHeight: 28, fontSize: 11.5 }}
                              disabled={meta.index === 2}
                              onClick={(e) => {
                                e.stopPropagation();
                                swapSlots(meta.index, (meta.index + 1) as 0 | 1 | 2);
                              }}
                              data-testid={`move-right-slot-${meta.index}`}
                            >
                              <span>Lùi xuống sau</span>
                              <ArrowRight size={13} />
                            </button>
                          </div>
                        </>
                      ) : (
                        <div
                          style={{
                            flex: 1,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                            textAlign: 'center',
                            color: isTargeted ? '#f5cb6c' : 'var(--text-on-dark-muted)',
                            fontSize: 12.5,
                            padding: '18px 8px',
                          }}
                        >
                          <Shield size={24} opacity={0.6} />
                          <div>
                            {isTargeted
                              ? 'Đang chọn ô này — bấm vào 1 con cá trong hồ bên dưới!'
                              : 'Ô trống — Kéo cá từ hồ thả vào đây hoặc bấm vào ô này'}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Tank-Only Eligible Roster */}
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 8,
                    marginBottom: 8,
                  }}
                >
                  <strong style={{ fontSize: 13.5, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Shield size={15} color="#73cec0" />
                    Đàn cá đang nuôi trong Hồ ({tankFish.length} con sẵn sàng xuất trận)
                  </strong>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 12, color: 'var(--text-on-dark-muted)' }}>
                      {totalOwnedFishCount > tankFish.length
                        ? `(${totalOwnedFishCount - tankFish.length} cá trong Kho không thể tham chiến)`
                        : 'Kéo thả hoặc bấm để đưa cá vào đội hình'}
                    </span>
                    {onOpenCollection && (
                      <button
                        type="button"
                        className="btn btn-ghost-dark btn-sm"
                        style={{ minHeight: 28, fontSize: 11.5 }}
                        onClick={onOpenCollection}
                        data-testid="formation-open-collection-btn"
                      >
                        <LayoutGrid size={13} />
                        <span>Đổi cá trong Hồ (Kho cá)</span>
                      </button>
                    )}
                  </div>
                </div>

                {tankFish.length === 0 ? (
                  <div
                    style={{
                      padding: 24,
                      borderRadius: 'var(--r-md)',
                      background: 'rgba(7, 23, 30, 0.72)',
                      border: '1px dashed rgba(224, 118, 95, 0.5)',
                      textAlign: 'center',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <div style={{ fontSize: 14, color: '#f3b2a5', fontWeight: 700 }}>
                      Hiện chưa có con cá nào đang bơi trong Hồ!
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-on-dark-secondary)' }}>
                      Chỉ những con cá đang nuôi trong Hồ mới được phép ra trận. Hãy vào Kho Cá thả ít nhất 1 con cá vào hồ trước.
                    </div>
                    {onOpenCollection && (
                      <button type="button" className="btn btn-primary btn-sm" onClick={onOpenCollection}>
                        <LayoutGrid size={14} />
                        <span>Mở Kho Cá ngay</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="reveal-grid" data-testid="formation-tank-roster">
                    {tankFish.map((fish) => {
                      const pickedIdx = slots.indexOf(fish.fishId);
                      const picked = pickedIdx >= 0;
                      return (
                        <button
                          key={fish.fishId}
                          type="button"
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('application/x-thuytoc-fish', fish.fishId);
                            setDragPayload({ kind: 'roster', fishId: fish.fishId });
                          }}
                          onDragEnd={() => {
                            setDragPayload(null);
                            setDragOverSlot(null);
                          }}
                          onClick={() => handleRosterClick(fish)}
                          className={`reveal-card ${picked ? 'reveal-card-rare' : ''}`}
                          style={{
                            textAlign: 'left',
                            cursor: 'grab',
                            borderColor: picked ? SLOT_META[pickedIdx].accent : undefined,
                          }}
                          data-testid={`squad-pick-${fish.fishId}`}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                              <RarityBadge rarity={fish.rarity} />
                              <span style={{ fontSize: 11, color: '#9ee7d8', fontWeight: 700 }}>Lv.{fish.level}</span>
                            </div>
                            <span
                              style={{
                                fontSize: 11,
                                fontWeight: 800,
                                color: picked ? SLOT_META[pickedIdx].accent : 'var(--text-on-dark-muted)',
                              }}
                            >
                              {picked ? `#${pickedIdx + 1} ${pickedIdx === 0 ? 'Tiên Phong' : pickedIdx === 1 ? 'Trung Quân' : 'Hậu Vệ'}` : '+ Đưa vào'}
                            </span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'center' }}>
                            <FishPortrait
                              speciesId={fish.speciesId}
                              variantCode={fish.genetics.variantCode}
                              alt={fish.nickname}
                              width={106}
                              height={66}
                            />
                          </div>
                          <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--text-on-dark-primary)' }}>
                            {fish.nickname}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-on-dark-secondary)' }}>
                            {fish.personality.primaryVnName} • ATK {fish.combatStats.atk} / DEF {fish.combatStats.def}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Footer Jump to Fight */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setTab('arena')}
                  data-testid="formation-confirm-to-arena-btn"
                >
                  <span>Xác nhận đội hình → Chọn Ải đấu</span>
                </button>
                <button
                  type="button"
                  className="btn btn-coral"
                  disabled={orderedSquadIds.length === 0 || starting}
                  onClick={() => void handleStartBattle()}
                  data-testid="formation-start-battle-btn"
                >
                  <Play size={16} />
                  <span>{starting ? 'Đang khởi trận...' : `Xuất quân ngay (${mode})`}</span>
                </button>
              </div>
            </div>
          ) : tab === 'arena' ? (
            /* =====================================================================
             * ARENA MODE / OPPONENT PICKER + COMPACT LIVE FORMATION SUMMARY STRIP
             * ===================================================================== */
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Mode Selector */}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {(
                  [
                    { id: 'PVE', label: 'PvE Chinh Phạt' },
                    { id: 'BOSS', label: 'Săn Boss Sông Hậu' },
                    { id: 'PVP', label: 'PvP Giao Hữu' },
                    { id: 'RANKED', label: 'Đấu Xếp Hạng (ELO)' },
                    { id: 'TOURNAMENT', label: 'Giải Đấu Cúp' },
                  ] as Array<{ id: ArenaMode; label: string }>
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`btn btn-sm ${mode === m.id ? 'btn-primary' : 'btn-ghost-dark'}`}
                    onClick={() => setMode(m.id)}
                    data-testid={`battle-mode-${m.id}`}
                  >
                    {m.id === 'RANKED' || m.id === 'TOURNAMENT' ? <Trophy size={14} /> : <Swords size={14} />}
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>

              {/* Target Opponent / Stage Picker */}
              {mode === 'PVE' || mode === 'BOSS' || mode === 'TOURNAMENT' ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
                  {filteredStages.map((st) => {
                    const active =
                      (filteredStages.some((x) => x.code === selectedStage)
                        ? selectedStage
                        : filteredStages[0]?.code) === st.code;
                    return (
                      <button
                        key={st.code}
                        type="button"
                        onClick={() => setSelectedStage(st.code)}
                        className={`food-card ${active ? 'selected-food' : ''}`}
                        style={{ textAlign: 'left', cursor: 'pointer' }}
                        data-testid={`stage-card-${st.code}`}
                      >
                        <strong style={{ fontSize: 14, color: 'var(--text-on-dark-primary)' }}>{st.vnTitle}</strong>
                        <div style={{ fontSize: 12, color: 'var(--text-on-dark-secondary)', lineHeight: 1.4 }}>
                          {st.subtitle}
                        </div>
                        <div style={{ fontSize: 11.5, color: '#9ee8da' }}>
                          Thưởng: +{st.rewardGold} Vàng • +{st.rewardJade} Ngọc
                          {st.rewardTickets > 0 ? ` • +${st.rewardTickets} Vé Gacha` : ''}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
                  {opponents.length === 0 ? (
                    <div className="food-card">
                      <strong>[Hộ Vệ Đấu Trường] Đầm Sen</strong>
                      <span style={{ fontSize: 12, color: 'var(--text-on-dark-secondary)' }}>
                        Chưa có người chơi khác đăng ký; hệ thống ghép đối thủ Hộ Vệ Đấu Trường chuẩn.
                      </span>
                    </div>
                  ) : (
                    opponents.map((op) => (
                      <button
                        key={op.userId}
                        type="button"
                        onClick={() => setSelectedOpponentId(op.userId)}
                        className={`food-card ${selectedOpponentId === op.userId ? 'selected-food' : ''}`}
                        style={{ textAlign: 'left', cursor: 'pointer' }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <strong style={{ color: 'var(--text-on-dark-primary)' }}>{op.displayName}</strong>
                          <StatusBadge tone="info" label={`ELO ${op.pvpElo}`} />
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-on-dark-muted)' }}>
                          @{op.username} • {op.title}
                        </div>
                        <div style={{ fontSize: 11.5, color: '#9ee8da' }}>
                          Đội hình: {op.squadPreview.map((s) => s.speciesVnName).join(', ')}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}

              {/* Compact Current Formation Preview Card + Jump to Drag-Drop Formation Editor */}
              <div
                style={{
                  padding: 14,
                  borderRadius: 'var(--r-md)',
                  background: 'rgba(7, 23, 30, 0.82)',
                  border: '1px solid var(--border-jade-strong)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
                data-testid="arena-formation-preview"
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <strong style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6, color: '#eef7f5' }}>
                      <Shield size={15} color="#73cec0" />
                      Đội hình xuất quân từ Hồ ({orderedSquadIds.length}/3 cá) · Lực chiến{' '}
                      <span style={{ color: '#f5cb6c' }}>{totalSquadPower.toLocaleString('vi-VN')}</span>
                    </strong>
                    <div style={{ fontSize: 11.5, color: 'var(--text-on-dark-muted)', marginTop: 2 }}>
                      Thứ tự ra trận: #1 Tiên Phong → #2 Trung Quân → #3 Hậu Vệ (chỉ dùng cá đang nuôi trong Hồ)
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setTab('formation')}
                    data-testid="open-formation-editor-btn"
                  >
                    <GripVertical size={14} />
                    <span>Xếp & Đổi Đội Hình (Kéo thả)</span>
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
                  {SLOT_META.map((meta) => {
                    const id = slots[meta.index];
                    const f = id ? fishMap.get(id) ?? null : null;
                    return (
                      <div
                        key={meta.index}
                        onClick={() => {
                          setTargetedSlot(meta.index);
                          setTab('formation');
                        }}
                        style={{
                          padding: '9px 11px',
                          borderRadius: 10,
                          background: 'rgba(13, 34, 43, 0.88)',
                          border: `1px solid ${f ? meta.accent : 'rgba(115, 206, 192, 0.25)'}`,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          cursor: 'pointer',
                        }}
                      >
                        {f ? (
                          <>
                            <FishPortrait
                              speciesId={f.speciesId}
                              variantCode={f.genetics.variantCode}
                              alt={f.nickname}
                              width={68}
                              height={44}
                            />
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ fontSize: 10.5, fontWeight: 800, color: meta.accent }}>
                                {meta.title}
                              </div>
                              <div
                                style={{
                                  fontWeight: 700,
                                  fontSize: 13,
                                  color: '#f3f7f6',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                              >
                                {f.nickname} ({f.rarity}·Lv.{f.level})
                              </div>
                              <div style={{ fontSize: 11, color: 'var(--text-on-dark-muted)' }}>
                                ATK {f.combatStats.atk} · DEF {f.combatStats.def}
                              </div>
                            </div>
                          </>
                        ) : (
                          <div style={{ fontSize: 12, color: 'var(--text-on-dark-muted)', padding: '8px 4px' }}>
                            <strong style={{ color: meta.accent }}>{meta.title}:</strong> Trống (bấm để chọn cá trong hồ)
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-coral"
                  disabled={orderedSquadIds.length === 0 || starting}
                  onClick={() => void handleStartBattle()}
                  data-testid="start-battle-btn"
                >
                  <Play size={16} />
                  <span>{starting ? 'Đang khởi trận trong bể cá...' : `Xuất quân vào Bể (${mode})`}</span>
                </button>
              </div>
            </div>
          ) : (
            /* BATTLE HISTORY & REPLAY LIST */
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {history.length === 0 ? (
                <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-on-dark-muted)' }}>
                  <History size={22} style={{ marginBottom: 6 }} />
                  <div>Chưa có trận đấu nào. Hãy tham chiến Auto Battle ngay!</div>
                </div>
              ) : (
                history.map((h) => (
                  <div
                    key={h.matchId}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 14px',
                      borderRadius: 'var(--r-md)',
                      background: 'rgba(7, 23, 30, 0.78)',
                      border: '1px solid var(--border-jade-subtle)',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <StatusBadge tone={h.playerWon ? 'ok' : 'warn'} label={h.playerWon ? 'Thắng' : 'Thua'} />
                        <strong>
                          [{h.mode}] vs {h.opponentName}
                        </strong>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-on-dark-muted)', marginTop: 3 }}>
                        Thời lượng {h.durationSec}s • +{h.rewards.gold} Vàng •{' '}
                        {new Date(h.createdAt).toLocaleString('vi-VN')}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost-dark btn-sm"
                      onClick={() => void handleOpenReplay(h.matchId)}
                    >
                      <Play size={13} />
                      <span>Xem Replay</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
