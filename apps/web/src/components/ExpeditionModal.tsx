import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  Compass,
  Fish as FishIcon,
  Gift,
  Lock,
  Sparkles,
  Waves,
  X,
  Zap,
} from 'lucide-react';
import type {
  ExpeditionClaimResultDto,
  ExpeditionRegionDto,
  ExpeditionStatusDto,
  WalletDto,
} from '@thuytoc/shared-types';
import { getSpeciesById } from '@thuytoc/game-data';
import { api, ApiClientError } from '../services/api';
import { soundEngine } from '../services/audio';
import { FishPortrait } from './FishPortrait';
import { RarityBadge } from './RarityBadge';
import { StatusBadge } from './StatusBadge';

interface ExpeditionModalProps {
  open: boolean;
  onClose: () => void;
  onWalletUpdated: (wallet: WalletDto) => void;
  onPlaceFishIntoTank: (fishId: string) => Promise<void>;
  onInventoryRefresh: () => void;
  onToast: (tone: 'ok' | 'warn' | 'error' | 'info', title: string, message?: string) => void;
}

type CastPhase = 'IDLE' | 'CASTING' | 'CLAIMING' | 'REVEAL';

export function ExpeditionModal({
  open,
  onClose,
  onWalletUpdated,
  onPlaceFishIntoTank,
  onInventoryRefresh,
  onToast,
}: ExpeditionModalProps) {
  const [status, setStatus] = useState<ExpeditionStatusDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedCode, setSelectedCode] = useState<string>('EXP_SONG_HONG');
  const [phase, setPhase] = useState<CastPhase>('IDLE');
  const [needlePos, setNeedlePos] = useState<number>(50); // 0..100
  const [lastResult, setLastResult] = useState<ExpeditionClaimResultDto | null>(null);
  const [placingFish, setPlacingFish] = useState(false);

  const needleRef = useRef<number>(50);
  const dirRef = useRef<number>(1);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number>(0);

  const stopRaf = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!open) {
      stopRaf();
      setPhase('IDLE');
      setLastResult(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setPhase('IDLE');
    setLastResult(null);

    api
      .getExpeditionStatus()
      .then((res) => {
        if (cancelled) return;
        setStatus(res);
        const firstUnlocked = res.regions.find((r) => r.unlocked);
        if (firstUnlocked) {
          setSelectedCode((prev) =>
            res.regions.some((r) => r.code === prev && r.unlocked) ? prev : firstUnlocked.code,
          );
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          onToast(
            'error',
            'Không thể tải Sông Quê Du Ký',
            err instanceof ApiClientError ? err.message : undefined,
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      stopRaf();
    };
  }, [onToast, open, stopRaf]);

  const selectedRegion: ExpeditionRegionDto | null = useMemo(
    () => status?.regions.find((r) => r.code === selectedCode) ?? status?.regions[0] ?? null,
    [selectedCode, status],
  );

  // Smooth 60fps bouncing needle during CASTING
  useEffect(() => {
    if (phase !== 'CASTING') {
      stopRaf();
      return;
    }
    needleRef.current = 12;
    dirRef.current = 1;
    lastTsRef.current = performance.now();

    // Slightly faster oscillation in harder rivers for fun skill expression
    const speedPerSec =
      selectedRegion?.code === 'EXP_CUU_LONG'
        ? 148
        : selectedRegion?.code === 'EXP_U_MINH'
          ? 132
          : selectedRegion?.code === 'EXP_TAM_GIANG'
            ? 118
            : 105;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTsRef.current) / 1000);
      lastTsRef.current = now;
      let next = needleRef.current + dirRef.current * speedPerSec * dt;
      if (next >= 98) {
        next = 98;
        dirRef.current = -1;
      } else if (next <= 2) {
        next = 2;
        dirRef.current = 1;
      }
      needleRef.current = next;
      setNeedlePos(next);
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return stopRaf;
  }, [phase, selectedRegion?.code, stopRaf]);

  const handleStartCast = useCallback(() => {
    if (!status || !selectedRegion || !selectedRegion.unlocked || status.remainingToday <= 0) return;
    soundEngine.playWaterPlop();
    setLastResult(null);
    setPhase('CASTING');
  }, [selectedRegion, status]);

  const handleStrikeCatch = useCallback(async () => {
    if (phase !== 'CASTING' || !selectedRegion) return;
    stopRaf();
    const pos = needleRef.current;
    const dist = Math.abs(pos - 50);
    const catchQuality: 'PERFECT' | 'GOOD' | 'NORMAL' =
      dist <= 9 ? 'PERFECT' : dist <= 23 ? 'GOOD' : 'NORMAL';

    setPhase('CLAIMING');
    try {
      const res = await api.claimExpeditionCatch(selectedRegion.code, catchQuality);
      setLastResult(res);
      setStatus((prev) =>
        prev
          ? {
              ...prev,
              remainingToday: res.remainingToday,
              usedToday: prev.dailyLimit - res.remainingToday,
            }
          : prev,
      );
      onWalletUpdated(res.wallet);
      onInventoryRefresh();
      soundEngine.playGachaChime(
        catchQuality === 'PERFECT' || Boolean(res.fish && (res.fish.isHuyenQuang || res.fish.rarity === 'SSR' || res.fish.rarity === 'UR')),
      );
      setPhase('REVEAL');
    } catch (err: unknown) {
      setPhase('IDLE');
      onToast(
        'error',
        'Không thể kéo lưới',
        err instanceof ApiClientError ? err.message : 'Vui lòng thử lại.',
      );
    }
  }, [onInventoryRefresh, onToast, onWalletUpdated, phase, selectedRegion, stopRaf]);

  // Keyboard shortcuts: Space pulls the net when casting; Esc closes modal
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && phase !== 'CLAIMING') {
        onClose();
      } else if (e.key === ' ' && phase === 'CASTING') {
        e.preventDefault();
        void handleStrikeCatch();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleStrikeCatch, onClose, open, phase]);

  if (!open) return null;

  const handlePlaceCaughtFish = async (fishId: string) => {
    setPlacingFish(true);
    try {
      await onPlaceFishIntoTank(fishId);
    } finally {
      setPlacingFish(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Sông Quê Du Ký — Mini-Game Vớt Cá Bản Địa"
      data-testid="expedition-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget && phase !== 'CLAIMING') onClose();
      }}
    >
      <div className="gacha-modal hud-glass-elevated" style={{ maxWidth: 1020 }}>
        {/* Header */}
        <div className="drawer-header" style={{ padding: '14px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Compass size={22} color="#73cec0" />
            <div>
              <h2 className="drawer-title" style={{ fontSize: 21 }}>
                Sông Quê Du Ký — Vớt Cá Hoang Dã 4 Miền Việt Nam
              </h2>
              <p className="drawer-subtitle">
                Canh nhịp vàng để vớt cá bản địa hoang dã có tỷ lệ ✦ Huyền Quang & Tính Cách Ẩn cao vượt trội + Tép riu mồi sống!
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {status && (
              <StatusBadge
                tone={status.remainingToday > 0 ? 'ok' : 'warn'}
                label={`Còn ${status.remainingToday}/${status.dailyLimit} lượt hôm nay`}
              />
            )}
            <button
              type="button"
              className="btn btn-ghost-dark btn-icon btn-sm"
              onClick={onClose}
              aria-label="Đóng Sông Quê Du Ký"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="drawer-body" style={{ padding: '14px 20px 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {loading || !status ? (
            <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-on-dark-secondary)' }}>
              Đang khảo sát 4 vùng nước Việt Nam...
            </div>
          ) : (
            <>
              {/* 4 Vietnamese Regions Selector */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(215px, 1fr))',
                  gap: 10,
                }}
                data-testid="expedition-regions-grid"
              >
                {status.regions.map((reg) => {
                  const isSelected = selectedRegion?.code === reg.code;
                  return (
                    <button
                      key={reg.code}
                      type="button"
                      disabled={!reg.unlocked || phase === 'CASTING' || phase === 'CLAIMING'}
                      onClick={() => {
                        setSelectedCode(reg.code);
                        setLastResult(null);
                        setPhase('IDLE');
                      }}
                      data-testid={`expedition-region-${reg.code}`}
                      style={{
                        textAlign: 'left',
                        padding: 12,
                        borderRadius: 'var(--r-md)',
                        background: isSelected
                          ? 'linear-gradient(155deg, rgba(24, 72, 82, 0.92), rgba(8, 25, 33, 0.94))'
                          : 'rgba(7, 23, 30, 0.82)',
                        border: `1.5px solid ${
                          isSelected ? reg.accentHex : reg.unlocked ? 'rgba(115, 206, 192, 0.28)' : 'rgba(255,255,255,0.1)'
                        }`,
                        opacity: reg.unlocked ? 1 : 0.62,
                        cursor: reg.unlocked ? 'pointer' : 'not-allowed',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                        color: '#eef7f5',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <strong style={{ fontSize: 14, color: reg.accentHex }}>{reg.vnName}</strong>
                        {!reg.unlocked ? (
                          <Lock size={14} color="#e5a670" />
                        ) : isSelected ? (
                          <span style={{ fontSize: 10.5, fontWeight: 700, color: '#9ef2e4' }}>● Đang chọn</span>
                        ) : null}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-on-dark-secondary)', lineHeight: 1.4 }}>
                        {reg.subtitle}
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', fontSize: 10.5 }}>
                        <span
                          style={{
                            padding: '2px 7px',
                            borderRadius: 99,
                            background: 'rgba(245, 203, 108, 0.16)',
                            color: '#ffe08c',
                            fontWeight: 700,
                          }}
                        >
                          ✦ Huyền Quang {reg.shinyChancePct}%
                        </span>
                        <span
                          style={{
                            padding: '2px 7px',
                            borderRadius: 99,
                            background: 'rgba(115, 206, 192, 0.16)',
                            color: '#9ee7d8',
                            fontWeight: 700,
                          }}
                        >
                          Ẩn {reg.hiddenTraitChancePct}%
                        </span>
                      </div>
                      <div style={{ fontSize: 11, color: '#b7d4cf', marginTop: 'auto' }}>
                        {reg.unlocked
                          ? `Loài cư trú: ${reg.speciesPool.map((sid) => getSpeciesById(sid).vnName).join(', ')}`
                          : `🔒 ${reg.unlockRequirementText} (Hiện qua ${status.clearedCampaignCount} ải)`}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Interactive River Casting Stage */}
              {selectedRegion && (
                <div
                  style={{
                    padding: 18,
                    borderRadius: 'var(--r-lg)',
                    background:
                      'radial-gradient(ellipse at 50% 15%, rgba(28, 96, 112, 0.42), rgba(6, 20, 27, 0.94) 75%)',
                    border: `1.5px solid ${selectedRegion.accentHex}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 14,
                    alignItems: 'center',
                  }}
                  data-testid="expedition-cast-stage"
                >
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontFamily: 'var(--font-display)', fontSize: 19, fontWeight: 700, color: '#fff3d6' }}>
                      🌊 {selectedRegion.vnName}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-on-dark-secondary)', marginTop: 2 }}>
                      {phase === 'CASTING'
                        ? 'Bấm "KÉO LƯỚI NGAY" (hoặc phím Space) khi kim chạy vào VÙNG VÀNG ở giữa để nhận chất lượng HOÀN HẢO!'
                        : phase === 'CLAIMING'
                          ? 'Đang kéo lưới khỏi dòng sông...'
                          : 'Bấm Quăng lưới để bắt đầu canh nhịp vớt cá hoang dã hoặc rương mồi sống Tép Riu.'}
                    </div>
                  </div>

                  {/* Tension Timing Gauge Bar */}
                  <div
                    style={{
                      width: '100%',
                      maxWidth: 640,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                    }}
                  >
                    <div
                      style={{
                        position: 'relative',
                        height: 36,
                        borderRadius: 99,
                        overflow: 'hidden',
                        background: 'linear-gradient(90deg, #1b3f4a 0%, #1b3f4a 26%, #237c6d 26%, #237c6d 41%, #eab643 41%, #ffd96e 50%, #eab643 59%, #237c6d 59%, #237c6d 74%, #1b3f4a 74%, #1b3f4a 100%)',
                        border: '2px solid rgba(255, 255, 255, 0.25)',
                        boxShadow: 'inset 0 2px 10px rgba(0, 0, 0, 0.45)',
                      }}
                      data-testid="expedition-timing-bar"
                    >
                      {/* Center Sweet-Spot Marker */}
                      <div
                        style={{
                          position: 'absolute',
                          left: '50%',
                          top: 0,
                          bottom: 0,
                          width: 2,
                          background: 'rgba(255, 255, 255, 0.65)',
                          transform: 'translateX(-50%)',
                        }}
                      />
                      {/* Moving Needle */}
                      <div
                        style={{
                          position: 'absolute',
                          left: `${needlePos}%`,
                          top: -2,
                          bottom: -2,
                          width: 10,
                          borderRadius: 6,
                          background: '#ffffff',
                          border: '2px solid #0d2b35',
                          boxShadow: '0 0 14px rgba(255, 245, 200, 0.95)',
                          transform: 'translateX(-50%)',
                        }}
                        data-testid="expedition-needle"
                      />
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 11,
                        color: 'var(--text-on-dark-muted)',
                        padding: '0 6px',
                      }}
                    >
                      <span>Thường</span>
                      <span style={{ color: '#8ce8d8' }}>Khá (GOOD)</span>
                      <span style={{ color: '#ffd96e', fontWeight: 800 }}>✦ HOÀN HẢO (PERFECT) ✦</span>
                      <span style={{ color: '#8ce8d8' }}>Khá (GOOD)</span>
                      <span>Thường</span>
                    </div>
                  </div>

                  {/* Action Controls */}
                  {phase === 'IDLE' && (
                    <button
                      type="button"
                      className="btn btn-coral"
                      style={{ minWidth: 240, minHeight: 44, fontSize: 15 }}
                      disabled={!selectedRegion.unlocked || status.remainingToday <= 0}
                      onClick={handleStartCast}
                      data-testid="expedition-cast-btn"
                    >
                      <Anchor size={17} />
                      <span>
                        {status.remainingToday <= 0
                          ? 'Hết lượt Du Ký hôm nay (0/5)'
                          : `Quăng vợt xuống ${selectedRegion.vnName} (${status.remainingToday}/5)`}
                      </span>
                    </button>
                  )}

                  {phase === 'CASTING' && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{
                        minWidth: 260,
                        minHeight: 46,
                        fontSize: 16,
                        background: 'linear-gradient(135deg, #d59d2e, #b87314)',
                        borderColor: '#ffe082',
                        color: '#fff',
                      }}
                      onClick={() => void handleStrikeCatch()}
                      data-testid="expedition-strike-btn"
                    >
                      <Zap size={18} />
                      <span>KÉO LƯỚI NGAY! (Phím Space)</span>
                    </button>
                  )}

                  {phase === 'CLAIMING' && (
                    <div style={{ fontSize: 13.5, color: '#9ee7d8', fontWeight: 700 }}>
                      <Waves size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                      Đang kéo cá lên thuyền...
                    </div>
                  )}

                  {/* Catch Result Reveal Card */}
                  {phase === 'REVEAL' && lastResult && (
                    <div
                      style={{
                        width: '100%',
                        maxWidth: 640,
                        padding: 16,
                        borderRadius: 'var(--r-md)',
                        background: 'rgba(7, 22, 29, 0.92)',
                        border: `1.5px solid ${
                          lastResult.catchQuality === 'PERFECT'
                            ? '#ffd56b'
                            : lastResult.catchQuality === 'GOOD'
                              ? '#73cec0'
                              : 'rgba(115, 206, 192, 0.35)'
                        }`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 12,
                        alignItems: 'center',
                      }}
                      data-testid="expedition-result-card"
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                        <StatusBadge
                          tone={
                            lastResult.catchQuality === 'PERFECT'
                              ? 'ok'
                              : lastResult.catchQuality === 'GOOD'
                                ? 'info'
                                : 'warn'
                          }
                          label={
                            lastResult.catchQuality === 'PERFECT'
                              ? '✦ KÉO LƯỚI HOÀN HẢO (PERFECT)!'
                              : lastResult.catchQuality === 'GOOD'
                                ? '✓ KÉO LƯỚI KHÁ (GOOD)'
                                : 'KÉO LƯỚI THƯỜNG'
                          }
                        />
                        <span style={{ fontSize: 12, color: '#f5cb6c', fontWeight: 700 }}>
                          +{lastResult.bonusGold} Vàng • +{lastResult.bonusEcology} Sinh Thái
                        </span>
                      </div>

                      {lastResult.rewardType === 'WILD_FISH' && lastResult.fish ? (
                        <>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 16,
                              flexWrap: 'wrap',
                              justifyContent: 'center',
                            }}
                          >
                            <FishPortrait
                              speciesId={lastResult.fish.speciesId}
                              variantCode={lastResult.fish.genetics.variantCode}
                              alt={lastResult.fish.nickname}
                              width={190}
                              height={120}
                            />
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <strong style={{ fontSize: 17, color: '#fff3d6' }}>
                                  {lastResult.fish.nickname}
                                </strong>
                                <RarityBadge rarity={lastResult.fish.rarity} />
                                {lastResult.fish.isHuyenQuang && (
                                  <span
                                    style={{
                                      fontSize: 11.5,
                                      fontWeight: 800,
                                      padding: '2px 8px',
                                      borderRadius: 99,
                                      background: 'rgba(248, 217, 124, 0.22)',
                                      border: '1px solid #f5cb6c',
                                      color: '#ffe599',
                                    }}
                                  >
                                    ✦ HUYỀN QUANG
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: 13, color: '#9ee7d8' }}>
                                {lastResult.fish.speciesVnName} • Tính cách:{' '}
                                <strong>{lastResult.fish.personality.primaryVnName}</strong>
                              </div>
                              <div style={{ fontSize: 12, color: 'var(--text-on-dark-secondary)' }}>
                                HP {lastResult.fish.combatStats.hp} · ATK {lastResult.fish.combatStats.atk} · DEF{' '}
                                {lastResult.fish.combatStats.def} · SPD {lastResult.fish.combatStats.spd}
                              </div>
                              {lastResult.fish.personality.hiddenTraitId && (
                                <div style={{ fontSize: 11.5, color: '#f5cb6c' }}>
                                  <Sparkles size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                                  Mang gen Tính cách ẩn quý hiếm!
                                </div>
                              )}
                            </div>
                          </div>

                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={placingFish}
                              onClick={() => void handlePlaceCaughtFish(lastResult.fish!.fishId)}
                              data-testid="expedition-place-fish-btn"
                            >
                              <FishIcon size={14} />
                              <span>{placingFish ? 'Đang thả...' : 'Thả cá vào Hồ ngay'}</span>
                            </button>
                            {lastResult.remainingToday > 0 && (
                              <button
                                type="button"
                                className="btn btn-coral btn-sm"
                                onClick={handleStartCast}
                                data-testid="expedition-cast-again-btn"
                              >
                                <Anchor size={14} />
                                <span>Quăng lưới tiếp ({lastResult.remainingToday} lượt)</span>
                              </button>
                            )}
                          </div>
                        </>
                      ) : (
                        <>
                          <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center' }}>
                            <Gift size={32} color="#f5cb6c" />
                            <div style={{ fontSize: 16, fontWeight: 700, color: '#fff3d6' }}>
                              Vớt được Kho Báu Sông Quê & Mồi Sống!
                            </div>
                            <div style={{ fontSize: 13, color: '#9ee7d8' }}>
                              Nhận <strong>+{lastResult.bonusGold} Vàng</strong> •{' '}
                              <strong>+{lastResult.bonusEcology} Điểm Sinh Thái</strong>
                              {lastResult.bonusFoodVnName
                                ? ` • +3 gói 🦐 ${lastResult.bonusFoodVnName} (Bơi thật trong bể 2.5D!)`
                                : ''}
                            </div>
                          </div>
                          {lastResult.remainingToday > 0 && (
                            <button
                              type="button"
                              className="btn btn-coral btn-sm"
                              onClick={handleStartCast}
                              data-testid="expedition-cast-again-btn"
                            >
                              <Anchor size={14} />
                              <span>Quăng lưới tiếp ({lastResult.remainingToday} lượt)</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
