import { useEffect, useMemo, useState } from 'react';
import {
  History,
  Play,
  Shield,
  Swords,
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
import { api, ApiClientError } from '../services/api';
import { FishPortrait } from './FishPortrait';
import { RarityBadge } from './RarityBadge';
import { StatusBadge } from './StatusBadge';

interface BattleModalProps {
  open: boolean;
  initialChallengeOpponentId?: string | null;
  onClose: () => void;
  onLaunchTankBattle: (match: BattleMatchResultDto) => void;
  onWalletUpdated: (wallet: WalletDto, newElo?: number) => void;
  onToast: (tone: 'ok' | 'warn' | 'error' | 'info', title: string, message?: string) => void;
}

type BattleTab = 'arena' | 'history';
type ArenaMode = 'PVE' | 'BOSS' | 'PVP' | 'RANKED' | 'TOURNAMENT';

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

export function BattleModal({
  open,
  initialChallengeOpponentId,
  onClose,
  onLaunchTankBattle,
  onWalletUpdated,
  onToast,
}: BattleModalProps) {
  const [tab, setTab] = useState<BattleTab>('arena');
  const [mode, setMode] = useState<ArenaMode>('PVE');
  const [myFish, setMyFish] = useState<FishDto[]>([]);
  const [squadIds, setSquadIds] = useState<string[]>([]);
  const [stages, setStages] = useState<StageSummary[]>([]);
  const [opponents, setOpponents] = useState<PvpOpponentSummary[]>([]);
  const [selectedStage, setSelectedStage] = useState<string>('PVE_AO_LANG');
  const [selectedOpponentId, setSelectedOpponentId] = useState<string>('');
  const [history, setHistory] = useState<BattleHistorySummaryDto[]>([]);

  const [starting, setStarting] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    if (initialChallengeOpponentId) {
      setMode('PVP');
      setSelectedOpponentId(initialChallengeOpponentId);
    }

    Promise.all([api.listMyFish(), api.getBattleArena(), api.getBattleHistory()])
      .then(([fishList, arena, hist]) => {
        if (cancelled) return;
        const freeFish = fishList.filter((f) => f.lockState === LockState.FREE);
        setMyFish(freeFish);
        setSquadIds((prev) =>
          prev.length > 0 && prev.every((id) => freeFish.some((f) => f.fishId === id))
            ? prev
            : freeFish.slice(0, 3).map((f) => f.fishId),
        );
        setStages(arena.stages);
        setOpponents(arena.pvpOpponents);
        if (!initialChallengeOpponentId && arena.pvpOpponents.length > 0) {
          setSelectedOpponentId((prev) => prev || arena.pvpOpponents[0].userId);
        }
        setHistory(hist);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          onToast('error', 'Không thể tải Đấu trường', err instanceof ApiClientError ? err.message : undefined);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [initialChallengeOpponentId, onToast, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !starting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open, starting]);

  const filteredStages = useMemo(() => {
    if (mode === 'BOSS') return stages.filter((s) => s.mode === 'BOSS');
    if (mode === 'TOURNAMENT') return stages.filter((s) => s.mode === 'TOURNAMENT');
    return stages.filter((s) => s.mode === 'PVE');
  }, [mode, stages]);

  if (!open) return null;

  const toggleSquadFish = (fishId: string) => {
    setSquadIds((prev) => {
      if (prev.includes(fishId)) return prev.filter((id) => id !== fishId);
      if (prev.length >= 3) return prev;
      return [...prev, fishId];
    });
  };

  const handleStartBattle = async () => {
    if (squadIds.length === 0 || starting) return;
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
        squadFishIds: squadIds,
        stageCode,
        opponentUserId,
      });
      if (res.wallet) onWalletUpdated(res.wallet, res.newElo);
      // Launch live 2.5D underwater 3v3 combat directly inside the Phaser 3 Aquarium tank!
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
      <div className="gacha-modal hud-glass-elevated" style={{ maxWidth: 1040 }}>
        <div className="drawer-header" style={{ padding: '14px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Swords size={20} color="#e0765f" />
            <div>
              <h2 className="drawer-title" style={{ fontSize: 21 }}>
                Đấu Trường Auto Battle (3v3 Trong Bể 2.5D)
              </h2>
              <p className="drawer-subtitle">
                Đàn cá xuất trận bơi & tung chiêu trực tiếp trong bể cá • Kết quả xác định phía server • Không chết vĩnh viễn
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

        <div className="seg-tabs" style={{ margin: '10px 20px 0', gridTemplateColumns: '1fr 1fr' }}>
          <button
            type="button"
            className={`seg-tab ${tab === 'arena' ? 'active' : ''}`}
            onClick={() => setTab('arena')}
          >
            Chọn Đội Hình Xuất Quân
          </button>
          <button
            type="button"
            className={`seg-tab ${tab === 'history' ? 'active' : ''}`}
            onClick={() => setTab('history')}
            data-testid="battle-tab-history"
          >
            Lịch sử & Xem Replay Trong Bể ({history.length})
          </button>
        </div>

        <div className="drawer-body" style={{ padding: '14px 20px 20px' }}>
          {tab === 'arena' ? (
            /* SQUAD SETUP + MODE PICKER */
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
                    const active = (filteredStages.some((x) => x.code === selectedStage) ? selectedStage : filteredStages[0]?.code) === st.code;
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

              {/* Squad Picker (Max 3 fish) */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <strong style={{ fontSize: 13.5, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Shield size={15} color="#73cec0" />
                    Chọn đội hình ra trận ({squadIds.length}/3 cá thể)
                  </strong>
                  <span style={{ fontSize: 12, color: 'var(--text-on-dark-muted)' }}>
                    Tính cách từng cá ảnh hưởng mục tiêu & chỉ số chiến đấu
                  </span>
                </div>

                <div className="reveal-grid">
                  {myFish.slice(0, 12).map((fish) => {
                    const pickedIdx = squadIds.indexOf(fish.fishId);
                    const picked = pickedIdx >= 0;
                    return (
                      <button
                        key={fish.fishId}
                        type="button"
                        onClick={() => toggleSquadFish(fish.fishId)}
                        className={`reveal-card ${picked ? 'reveal-card-rare' : ''}`}
                        style={{ textAlign: 'left', cursor: 'pointer' }}
                        data-testid={`squad-pick-${fish.fishId}`}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <RarityBadge rarity={fish.rarity} />
                          <span style={{ fontSize: 11, fontWeight: 700, color: picked ? '#f5cb78' : 'var(--text-on-dark-muted)' }}>
                            {picked ? `Vị trí #${pickedIdx + 1}` : 'Chọn'}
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
                          {fish.personality.primaryVnName} • ATK {fish.combatStats.atk} / HP {fish.combatStats.hp}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-coral"
                  disabled={squadIds.length === 0 || starting}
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
