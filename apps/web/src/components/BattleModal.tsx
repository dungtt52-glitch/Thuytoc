import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  GripVertical,
  History,
  Play,
  Shield,
  Swords,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import type {
  BattleDailyLimitsOverviewDto,
  BattleFormat,
  BattleHistorySummaryDto,
  BattleMatchResultDto,
  CampaignChapterSummaryDto,
  CampaignStageSummaryDto,
  FishDto,
  PlayerFormationsDto,
  Rarity,
  SavedFormationDto,
  WalletDto,
} from '@thuytoc/shared-types';
import { LockState } from '@thuytoc/shared-types';
import { evaluateTeamSynergies } from '@thuytoc/game-core';
import {
  computeFishCombatPower,
  getDefaultFormationCode,
  getFormationConfig,
  getFormatSlotCount,
} from '@thuytoc/game-data';
import { api, ApiClientError } from '../services/api';
import { soundEngine } from '../services/audio';
import { FishPortrait } from './FishPortrait';
import { StatusBadge } from './StatusBadge';
import {
  buildAutoSmartSlots,
  type FormationRoleTab,
  TacticalFormationBoard,
} from './TacticalFormationBoard';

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
  defensePower?: number;
  defenseFormationCode?: string;
  squadPreview: Array<{
    speciesId: string;
    speciesVnName: string;
    nickname: string;
    rarity: Rarity;
    variantCode: string;
  }>;
}

function makeDefaultFormations(tankFish: FishDto[]): PlayerFormationsDto {
  const buildFor = (format: BattleFormat, role: 'ATTACK' | 'DEFENSE'): SavedFormationDto => {
    const code =
      role === 'DEFENSE'
        ? format === '1v1'
          ? 'SOLO_THU'
          : 'KHIEN_TUONG'
        : getDefaultFormationCode(format);
    const cfg = getFormationConfig(format, code);
    return {
      format,
      formationCode: cfg.code,
      slots: buildAutoSmartSlots(tankFish, cfg),
    };
  };
  return {
    attack: {
      '1v1': buildFor('1v1', 'ATTACK'),
      '3v3': buildFor('3v3', 'ATTACK'),
      '5v5': buildFor('5v5', 'ATTACK'),
    },
    defense: {
      '1v1': buildFor('1v1', 'DEFENSE'),
      '3v3': buildFor('3v3', 'DEFENSE'),
      '5v5': buildFor('5v5', 'DEFENSE'),
    },
  };
}

function hydrateFormations(
  serverForms: PlayerFormationsDto | undefined,
  tankFish: FishDto[],
): PlayerFormationsDto {
  const defaults = makeDefaultFormations(tankFish);
  if (!serverForms) return defaults;
  const validSet = new Set(tankFish.map((f) => f.fishId));
  const merge = (
    src: SavedFormationDto | undefined,
    fallback: SavedFormationDto,
    fmt: BattleFormat,
  ): SavedFormationDto => {
    if (!src) return fallback;
    const count = getFormatSlotCount(fmt);
    const cfg = getFormationConfig(fmt, src.formationCode || fallback.formationCode);
    const cleaned = Array.from({ length: count }, (_, i) => {
      const id = src.slots?.[i];
      return id && validSet.has(id) ? id : null;
    });
    return {
      format: fmt,
      formationCode: cfg.code,
      slots: cleaned.some(Boolean) ? cleaned : buildAutoSmartSlots(tankFish, cfg),
    };
  };
  return {
    attack: {
      '1v1': merge(serverForms.attack?.['1v1'], defaults.attack['1v1'], '1v1'),
      '3v3': merge(serverForms.attack?.['3v3'], defaults.attack['3v3'], '3v3'),
      '5v5': merge(serverForms.attack?.['5v5'], defaults.attack['5v5'], '5v5'),
    },
    defense: {
      '1v1': merge(serverForms.defense?.['1v1'], defaults.defense['1v1'], '1v1'),
      '3v3': merge(serverForms.defense?.['3v3'], defaults.defense['3v3'], '3v3'),
      '5v5': merge(serverForms.defense?.['5v5'], defaults.defense['5v5'], '5v5'),
    },
  };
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
  const [battleFormat, setBattleFormat] = useState<BattleFormat>('3v3');
  const [formationRole, setFormationRole] = useState<FormationRoleTab>('ATTACK');
  const [tankFish, setTankFish] = useState<FishDto[]>([]);
  const [totalOwnedFishCount, setTotalOwnedFishCount] = useState(0);
  const [formations, setFormations] = useState<PlayerFormationsDto>(() => makeDefaultFormations([]));
  const [stages, setStages] = useState<StageSummary[]>([]);
  const [campaignChapters, setCampaignChapters] = useState<CampaignChapterSummaryDto[]>([]);
  const [clearedStageCodes, setClearedStageCodes] = useState<string[]>([]);
  const [dailyLimits, setDailyLimits] = useState<BattleDailyLimitsOverviewDto | null>(null);
  const [activeChapter, setActiveChapter] = useState<number>(1);
  const [opponents, setOpponents] = useState<PvpOpponentSummary[]>([]);
  const [selectedStage, setSelectedStage] = useState<string>('C1-1');
  const [selectedOpponentId, setSelectedOpponentId] = useState<string>('');
  const [history, setHistory] = useState<BattleHistorySummaryDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [savingFormation, setSavingFormation] = useState(false);
  const [starting, setStarting] = useState(false);

  const onToastRef = useRef(onToast);
  onToastRef.current = onToast;

  useEffect(() => {
    if (!open) {
      setStarting(false);
      setSavingFormation(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setStarting(false);
    setSavingFormation(false);

    if (initialChallengeOpponentId) {
      setMode('PVP');
      setSelectedOpponentId(initialChallengeOpponentId);
      setTab('arena');
    }

    Promise.all([api.listMyFish(), api.getBattleArena(), api.getBattleHistory()])
      .then(([fishList, arena, hist]) => {
        if (cancelled) return;
        setTotalOwnedFishCount(fishList.length);
        // STRICT RULE: ONLY fish currently swimming in an Aquarium & FREE can battle!
        const eligibleTankFish = fishList.filter(
          (f) => Boolean(f.inAquariumId) && f.lockState === LockState.FREE,
        );
        setTankFish(eligibleTankFish);
        setFormations(hydrateFormations(arena.formations, eligibleTankFish));

        setStages(arena.stages);
        const chapters = arena.campaignChapters ?? [];
        const cleared = arena.clearedStageCodes ?? [];
        setCampaignChapters(chapters);
        setClearedStageCodes(cleared);
        setDailyLimits(arena.dailyLimits ?? null);

        if (chapters.length > 0) {
          const clearedSet = new Set(cleared);
          const allCampaignStages = chapters.flatMap((c) => c.stages);
          const nextStage =
            allCampaignStages.find((st) => !clearedSet.has(st.code)) ??
            allCampaignStages[allCampaignStages.length - 1];
          if (nextStage) {
            setSelectedStage((prev) =>
              allCampaignStages.some((st) => st.code === prev) ? prev : nextStage.code,
            );
            setActiveChapter((prev) =>
              chapters.some((c) => c.chapter === prev) ? prev : nextStage.chapter,
            );
          }
        }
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

  const activeAttackFormation = formations.attack[battleFormat];
  const activeAttackCfg = useMemo(
    () => getFormationConfig(battleFormat, activeAttackFormation.formationCode),
    [activeAttackFormation.formationCode, battleFormat],
  );

  const orderedSquadIds = useMemo(
    () => activeAttackFormation.slots.filter((id): id is string => Boolean(id && fishMap.has(id))),
    [activeAttackFormation.slots, fishMap],
  );

  const orderedSquadFish = useMemo(
    () => orderedSquadIds.map((id) => fishMap.get(id)!).filter(Boolean),
    [fishMap, orderedSquadIds],
  );

  const liveSynergies = useMemo(
    () =>
      evaluateTeamSynergies(
        orderedSquadFish.map((f) => ({
          speciesId: f.speciesId,
          primaryPersonalityId: f.personality.primaryPersonalityId,
        })),
      ),
    [orderedSquadFish],
  );

  const totalSquadPower = useMemo(() => {
    const sum = orderedSquadFish.reduce((acc, f) => acc + computeFishCombatPower(f), 0);
    return Math.round(sum * (1 + liveSynergies.length * 0.06));
  }, [liveSynergies.length, orderedSquadFish]);

  const clearedSet = useMemo(() => new Set(clearedStageCodes), [clearedStageCodes]);

  const currentChapterObj = useMemo(
    () => campaignChapters.find((c) => c.chapter === activeChapter) ?? campaignChapters[0] ?? null,
    [activeChapter, campaignChapters],
  );

  const selectedCampaignStage: CampaignStageSummaryDto | null = useMemo(() => {
    const all = campaignChapters.flatMap((c) => c.stages);
    return all.find((s) => s.code === selectedStage) ?? currentChapterObj?.stages[0] ?? null;
  }, [campaignChapters, currentChapterObj, selectedStage]);

  const filteredStages = useMemo(() => {
    if (mode === 'BOSS') return stages.filter((s) => s.mode === 'BOSS');
    if (mode === 'TOURNAMENT') return stages.filter((s) => s.mode === 'TOURNAMENT');
    return stages.filter((s) => s.mode === 'PVE');
  }, [mode, stages]);

  if (!open) return null;

  const handleUpdateLocalFormation = (
    role: FormationRoleTab,
    fmt: BattleFormat,
    next: SavedFormationDto,
  ) => {
    setFormations((prev) => ({
      ...prev,
      [role === 'DEFENSE' ? 'defense' : 'attack']: {
        ...(role === 'DEFENSE' ? prev.defense : prev.attack),
        [fmt]: next,
      },
    }));
  };

  const handleSaveFormationToServer = async (
    role: FormationRoleTab,
    fmt: BattleFormat,
    next: SavedFormationDto,
  ) => {
    setSavingFormation(true);
    try {
      const saved = await api.saveBattleFormation({
        role,
        format: fmt,
        formationCode: next.formationCode,
        slots: next.slots,
      });
      setFormations(hydrateFormations(saved, tankFish));
      soundEngine.playBubbleShimmer();
      onToast(
        'ok',
        role === 'DEFENSE'
          ? `🛡 Đã lưu Đội Hình Phòng Thủ (${fmt})!`
          : `⚔ Đã lưu Đội Hình Tấn Công (${fmt})!`,
        role === 'DEFENSE'
          ? 'Đội hình thủ giữ nguyên thứ tự vị trí, trận pháp & đầy đủ Thủy Bảo +10 khi đối thủ thách đấu.'
          : 'Sẵn sàng xuất quân với sơ đồ trận pháp mới.',
      );
    } catch (err: unknown) {
      onToast(
        'error',
        'Không thể lưu đội hình',
        err instanceof ApiClientError ? err.message : 'Vui lòng thử lại.',
      );
    } finally {
      setSavingFormation(false);
    }
  };

  const handleStartBattle = async () => {
    if (orderedSquadIds.length === 0 || starting) return;
    setStarting(true);
    try {
      const stageCode =
        mode === 'PVE'
          ? (selectedCampaignStage?.code ?? filteredStages[0]?.code)
          : mode === 'BOSS' || mode === 'TOURNAMENT'
            ? (filteredStages.find((s) => s.code === selectedStage)?.code ?? filteredStages[0]?.code)
            : undefined;
      const opponentUserId =
        mode === 'PVP' || mode === 'RANKED' ? selectedOpponentId || undefined : undefined;

      const res = await api.startBattle({
        mode,
        format: battleFormat,
        formationCode: activeAttackCfg.code,
        squadFishIds: orderedSquadIds,
        stageCode,
        opponentUserId,
      });
      if (res.wallet) onWalletUpdated(res.wallet, res.newElo);
      if (res.dailyLimits) setDailyLimits(res.dailyLimits);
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

  const slotCount = getFormatSlotCount(battleFormat);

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
      <div className="gacha-modal hud-glass-elevated" style={{ maxWidth: 1120 }}>
        {/* Header */}
        <div className="drawer-header" style={{ padding: '14px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Swords size={20} color="#e0765f" />
            <div>
              <h2 className="drawer-title" style={{ fontSize: 21 }}>
                Đấu Trường Auto Battle (1v1 · 3v3 · 5v5 Trong Bể 2.5D)
              </h2>
              <p className="drawer-subtitle">
                5 Sơ đồ Trận Pháp · Đội Hình Công & Thủ độc lập · Công bằng 100% cả Thủy Bảo +10 · Không chết vĩnh viễn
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

        {/* 3 Dedicated Tabs */}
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
            🛡️ Xếp Đội Hình Công/Thủ ({orderedSquadIds.length}/{slotCount})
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
              Đang đồng bộ đàn cá trong hồ, đội hình chiến thuật và bảng đấu...
            </div>
          ) : tab === 'formation' ? (
            <TacticalFormationBoard
              role={formationRole}
              format={battleFormat}
              formations={formations}
              tankFish={tankFish}
              totalOwnedFishCount={totalOwnedFishCount}
              saving={savingFormation}
              starting={starting}
              activeArenaMode={mode}
              onRoleChange={setFormationRole}
              onFormatChange={setBattleFormat}
              onUpdateActiveFormation={handleUpdateLocalFormation}
              onSaveFormation={handleSaveFormationToServer}
              onOpenCollection={onOpenCollection}
              onConfirmToArena={() => setTab('arena')}
              onStartBattle={() => void handleStartBattle()}
              onToast={onToast}
            />
          ) : tab === 'arena' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {/* Mode Selector + Quick Format Switcher */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                  {(
                    [
                      { id: 'PVE', label: 'PvE Chinh Phạt' },
                      { id: 'BOSS', label: 'Săn Boss Sông Hậu' },
                      { id: 'PVP', label: 'PvP Giao Hữu' },
                      { id: 'RANKED', label: 'Đấu Xếp Hạng' },
                      { id: 'TOURNAMENT', label: 'Giải Đấu Cúp' },
                    ] as Array<{ id: ArenaMode; label: string }>
                  ).map((m) => {
                    const q = dailyLimits?.modes[m.id];
                    const exhausted = q ? q.remaining <= 0 : false;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        className={`btn btn-sm ${mode === m.id ? 'btn-primary' : 'btn-ghost-dark'}`}
                        onClick={() => setMode(m.id)}
                        data-testid={`battle-mode-${m.id}`}
                      >
                        {m.id === 'RANKED' || m.id === 'TOURNAMENT' ? <Trophy size={14} /> : <Swords size={14} />}
                        <span>{m.label}</span>
                        {q && (
                          <span
                            style={{
                              fontSize: 10.5,
                              fontWeight: 800,
                              padding: '1px 6px',
                              borderRadius: 99,
                              background: exhausted ? 'rgba(217, 79, 87, 0.32)' : 'rgba(0, 0, 0, 0.28)',
                              color: exhausted ? '#ffb3b8' : '#b4f5e5',
                            }}
                            data-testid={`mode-quota-${m.id}`}
                          >
                            {q.remaining}/{q.limit}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* 1v1 / 3v3 / 5v5 Format Switch right in Arena */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  {(['1v1', '3v3', '5v5'] as BattleFormat[]).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      className={`btn btn-sm ${battleFormat === fmt ? 'btn-coral' : 'btn-ghost-dark'}`}
                      style={{ minHeight: 30, minWidth: 48, padding: '0 8px' }}
                      onClick={() => setBattleFormat(fmt)}
                      data-testid={`arena-format-${fmt}`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Daily Resource Ceiling Strip */}
              {dailyLimits && (
                <div
                  style={{
                    padding: '8px 12px',
                    borderRadius: 10,
                    background: 'rgba(7, 23, 30, 0.84)',
                    border: '1px solid rgba(115, 206, 192, 0.28)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                    flexWrap: 'wrap',
                    fontSize: 11.5,
                  }}
                  data-testid="battle-daily-limits-bar"
                >
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', color: '#cdeae4' }}>
                    <strong style={{ color: '#f5cb6c' }}>⚖ Hạn mức chiến đấu hôm nay:</strong>
                    <span>
                      Vàng:{' '}
                      <strong style={{ color: dailyLimits.resourceCaps.gold.earned >= dailyLimits.resourceCaps.gold.cap ? '#ff9fa6' : '#ffe399' }}>
                        {dailyLimits.resourceCaps.gold.earned.toLocaleString('vi-VN')}/{dailyLimits.resourceCaps.gold.cap.toLocaleString('vi-VN')}
                      </strong>
                    </span>
                    <span>
                      Ngọc:{' '}
                      <strong style={{ color: dailyLimits.resourceCaps.jade.earned >= dailyLimits.resourceCaps.jade.cap ? '#ff9fa6' : '#8ce2ff' }}>
                        {dailyLimits.resourceCaps.jade.earned}/{dailyLimits.resourceCaps.jade.cap}
                      </strong>
                    </span>
                    <span>
                      Vé: <strong>{dailyLimits.resourceCaps.gachaTickets.earned}/{dailyLimits.resourceCaps.gachaTickets.cap}</strong>
                    </span>
                    <span>
                      Sinh thái: <strong>{dailyLimits.resourceCaps.ecologyPoints.earned}/{dailyLimits.resourceCaps.ecologyPoints.cap}</strong>
                    </span>
                    <span style={{ color: 'var(--text-on-dark-muted)' }}>
                      • Thưởng thua an ủi: {dailyLimits.lossRewards.remaining}/{dailyLimits.lossRewards.limit}
                    </span>
                  </div>
                  <span style={{ fontSize: 11, color: '#8ce8d8' }}>
                    {dailyLimits.resetLabel} • Vượt ải lần đầu & Leo ELO không bị khóa
                  </span>
                </div>
              )}

              {/* Target Stage / Opponent Picker */}
              {mode === 'PVE' && campaignChapters.length > 0 && currentChapterObj ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }} data-testid="campaign-50-panel">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {campaignChapters.map((ch) => {
                        const chCleared = ch.stages.filter((s) => clearedSet.has(s.code)).length;
                        const active = ch.chapter === currentChapterObj.chapter;
                        return (
                          <button
                            key={ch.chapter}
                            type="button"
                            className={`btn btn-sm ${active ? 'btn-primary' : 'btn-ghost-dark'}`}
                            style={{ borderColor: active ? ch.accentHex : undefined, minHeight: 34 }}
                            onClick={() => {
                              setActiveChapter(ch.chapter);
                              const firstUncleared = ch.stages.find((s) => !clearedSet.has(s.code)) ?? ch.stages[0];
                              if (firstUncleared) setSelectedStage(firstUncleared.code);
                            }}
                            data-testid={`campaign-chapter-tab-${ch.chapter}`}
                          >
                            <span>Chương {ch.chapter} · {ch.regionTag}</span>
                            <span
                              style={{
                                fontSize: 10.5,
                                padding: '1px 6px',
                                borderRadius: 99,
                                background: 'rgba(0,0,0,0.28)',
                                color: chCleared === 10 ? '#9ef2c8' : '#e6d7ad',
                              }}
                            >
                              {chCleared}/10
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <StatusBadge tone="ok" label={`Tiến độ Chiến Dịch: ${clearedStageCodes.length}/50 ải`} />
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))',
                      gap: 8,
                    }}
                    data-testid="campaign-stage-grid"
                  >
                    {currentChapterObj.stages.map((st) => {
                      const isSelected = selectedCampaignStage?.code === st.code;
                      const isCleared = clearedSet.has(st.code);
                      const isChapterBoss = st.bossTier === 'CHAPTER_BOSS';
                      const isMiniBoss = st.bossTier === 'MINI_BOSS';
                      const isBoss = isChapterBoss || isMiniBoss;

                      return (
                        <button
                          key={st.code}
                          type="button"
                          onClick={() => setSelectedStage(st.code)}
                          data-testid={`stage-card-${st.code}`}
                          style={{
                            textAlign: 'left',
                            cursor: 'pointer',
                            padding: '9px 10px',
                            borderRadius: 10,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 4,
                            background: isSelected
                              ? isChapterBoss
                                ? 'linear-gradient(145deg, rgba(140, 34, 28, 0.72), rgba(45, 16, 18, 0.92))'
                                : isMiniBoss
                                  ? 'linear-gradient(145deg, rgba(135, 82, 20, 0.65), rgba(34, 24, 14, 0.92))'
                                  : 'rgba(34, 118, 105, 0.42)'
                              : isChapterBoss
                                ? 'linear-gradient(145deg, rgba(84, 20, 18, 0.68), rgba(14, 22, 28, 0.9))'
                                : isMiniBoss
                                  ? 'linear-gradient(145deg, rgba(78, 48, 16, 0.64), rgba(14, 22, 28, 0.9))'
                                  : 'rgba(8, 25, 33, 0.85)',
                            border: `1.5px solid ${
                              isSelected
                                ? isChapterBoss ? '#ffd56b' : isMiniBoss ? '#f5b857' : '#73cec0'
                                : isChapterBoss ? 'rgba(245, 142, 92, 0.72)' : isMiniBoss ? 'rgba(235, 180, 78, 0.6)' : 'rgba(115, 206, 192, 0.25)'
                            }`,
                            color: '#eef7f5',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                            <span style={{ fontSize: 11.5, fontWeight: 800, color: isChapterBoss ? '#ffd977' : isMiniBoss ? '#f5c777' : '#8ce8d8', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              {isBoss && <Crown size={12} />}
                              <span>Ải {st.chapter}-{st.stageNumber}</span>
                            </span>
                            {isCleared ? (
                              <span style={{ fontSize: 10.5, fontWeight: 700, color: '#8cf0c0', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                <CheckCircle2 size={11} /> Đã qua
                              </span>
                            ) : (
                              <span style={{ fontSize: 10, color: '#f5cb6c', fontWeight: 700 }}>
                                {isChapterBoss ? 'ĐẠI THỦ LĨNH' : isMiniBoss ? 'TIỂU THỦ LĨNH' : '🌟 Lần đầu'}
                              </span>
                            )}
                          </div>

                          {isBoss && st.bossLeaderSpeciesId ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                              <FishPortrait speciesId={st.bossLeaderSpeciesId} alt={st.bossLeaderName ?? st.vnTitle} width={54} height={34} />
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{ fontSize: 11.5, fontWeight: 800, color: '#fff1c9', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {st.bossLeaderName}
                                </div>
                                <div style={{ fontSize: 10, color: '#f5be8e' }}>
                                  Cỡ {isChapterBoss ? (st.chapter === 5 ? '1.68×' : '1.62×') : '1.38×'} · Chỉ số khủng
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div style={{ fontSize: 11, color: 'var(--text-on-dark-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {st.subtitle}
                            </div>
                          )}

                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 10.5, color: '#b9dcd6', marginTop: 'auto', paddingTop: 2 }}>
                            <span>LC: {st.recommendedPower}</span>
                            <span style={{ color: '#f5cb6c' }}>+{st.rewardGold}g · +{st.rewardJade}💎</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {selectedCampaignStage && (
                    <div
                      style={{
                        padding: '10px 14px',
                        borderRadius: 10,
                        background:
                          selectedCampaignStage.bossTier === 'CHAPTER_BOSS'
                            ? 'rgba(98, 22, 18, 0.52)'
                            : selectedCampaignStage.bossTier === 'MINI_BOSS'
                              ? 'rgba(96, 56, 16, 0.48)'
                              : 'rgba(8, 28, 36, 0.82)',
                        border: '1px solid rgba(245, 203, 108, 0.42)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 12,
                        flexWrap: 'wrap',
                      }}
                      data-testid="selected-campaign-stage-detail"
                    >
                      <div style={{ flex: 1, minWidth: 220 }}>
                        <div style={{ fontSize: 14, fontWeight: 800, color: '#fff3d2' }}>
                          {selectedCampaignStage.bossTier ? '👑 ' : '⚔️ '}
                          {selectedCampaignStage.vnTitle}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-on-dark-secondary)', marginTop: 2 }}>
                          {selectedCampaignStage.subtitle} • Chiến lực đề nghị:{' '}
                          <strong style={{ color: totalSquadPower >= selectedCampaignStage.recommendedPower ? '#8ef0c0' : '#f59c87' }}>
                            {selectedCampaignStage.recommendedPower.toLocaleString('vi-VN')}
                          </strong>{' '}
                          (Đội bạn: {totalSquadPower.toLocaleString('vi-VN')})
                        </div>
                      </div>
                      <div style={{ fontSize: 11.5, textAlign: 'right' }}>
                        <div style={{ color: '#9ee8da' }}>
                          Thưởng mỗi trận: <strong>+{selectedCampaignStage.rewardGold} Vàng</strong> •{' '}
                          <strong>+{selectedCampaignStage.rewardJade} Ngọc</strong>
                        </div>
                        {!clearedSet.has(selectedCampaignStage.code) ? (
                          <div style={{ color: '#ffd978', fontWeight: 700, marginTop: 2 }}>
                            🌟 Thưởng vượt lần đầu: +{selectedCampaignStage.firstClearBonus.gold} Vàng • +{selectedCampaignStage.firstClearBonus.jade} Ngọc
                            {selectedCampaignStage.firstClearBonus.gachaTickets > 0
                              ? ` • +${selectedCampaignStage.firstClearBonus.gachaTickets} Vé Gacha`
                              : ''}
                          </div>
                        ) : (
                          <div style={{ color: '#8ef0c0', marginTop: 2 }}>✓ Đã nhận thưởng lần đầu — có thể đánh lại cày tài nguyên</div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ) : mode === 'PVE' || mode === 'BOSS' || mode === 'TOURNAMENT' ? (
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
                        <div style={{ fontSize: 12, color: 'var(--text-on-dark-secondary)', lineHeight: 1.4 }}>{st.subtitle}</div>
                        <div style={{ fontSize: 11.5, color: '#9ee8da' }}>
                          Thưởng: +{st.rewardGold} Vàng • +{st.rewardJade} Ngọc
                          {st.rewardTickets > 0 ? ` • +${st.rewardTickets} Vé Gacha` : ''}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
                  {opponents.length === 0 ? (
                    <div className="food-card">
                      <strong>[Hộ Vệ Đấu Trường] Đầm Sen</strong>
                      <span style={{ fontSize: 12, color: 'var(--text-on-dark-secondary)' }}>
                        Chưa có người chơi khác đăng ký; hệ thống ghép đối thủ Hộ Vệ Đấu Trường chuẩn.
                      </span>
                    </div>
                  ) : (
                    opponents.map((op) => {
                      const alreadyRewardedPvp =
                        mode === 'PVP' &&
                        Boolean(dailyLimits?.pvpRewardedOpponentIds.includes(op.userId));
                      return (
                        <button
                          key={op.userId}
                          type="button"
                          onClick={() => setSelectedOpponentId(op.userId)}
                          className={`food-card ${selectedOpponentId === op.userId ? 'selected-food' : ''}`}
                          style={{ textAlign: 'left', cursor: 'pointer' }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                            <strong style={{ color: 'var(--text-on-dark-primary)' }}>{op.displayName}</strong>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                              {alreadyRewardedPvp && <StatusBadge tone="warn" label="✓ Đã thưởng" />}
                              <StatusBadge tone="info" label={`ELO ${op.pvpElo}`} />
                            </div>
                          </div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-on-dark-muted)', display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                            <span>@{op.username} • {op.title}</span>
                            {op.defensePower !== undefined && (
                              <span style={{ color: '#ffe08c', fontWeight: 700 }}>
                                ⚡ Thủ {op.defensePower.toLocaleString('vi-VN')}
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 11.5, color: '#9ee8da' }}>
                            Đội thủ: {op.squadPreview.map((s) => s.speciesVnName).join(', ')}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              )}

              {/* Compact Current Formation Summary Card */}
              <div
                style={{
                  padding: 13,
                  borderRadius: 'var(--r-md)',
                  background: 'rgba(7, 23, 30, 0.84)',
                  border: '1px solid var(--border-jade-strong)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 9,
                }}
                data-testid="arena-formation-preview"
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <strong style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6, color: '#eef7f5' }}>
                      <Zap size={15} color="#f5cb6c" />
                      Đội Công {battleFormat} ({orderedSquadIds.length}/{slotCount} cá · {activeAttackCfg.vnName}) · Tổng Chiến Lực{' '}
                      <span style={{ color: '#ffe08c' }}>{totalSquadPower.toLocaleString('vi-VN')}</span>
                    </strong>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 5 }} data-testid="arena-synergy-badges">
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: 99,
                          background: `${activeAttackCfg.accentHex}24`,
                          border: `1px solid ${activeAttackCfg.accentHex}`,
                          color: '#fff4d4',
                        }}
                      >
                        ❖ {activeAttackCfg.buffSummary}
                      </span>
                      {liveSynergies.map((syn) => (
                        <span
                          key={syn.code}
                          title={syn.description}
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: 99,
                            background: 'rgba(11, 37, 45, 0.9)',
                            border: `1px solid ${syn.badgeColor}`,
                            color: '#eef9f7',
                          }}
                        >
                          ✦ {syn.vnName}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        setFormationRole('ATTACK');
                        setTab('formation');
                      }}
                      data-testid="open-formation-editor-btn"
                    >
                      <GripVertical size={14} />
                      <span>Xếp Đội Công ({battleFormat})</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost-dark btn-sm"
                      style={{ borderColor: 'rgba(229, 184, 87, 0.55)', color: '#ffe08c' }}
                      onClick={() => {
                        setFormationRole('DEFENSE');
                        setTab('formation');
                      }}
                      data-testid="open-defense-editor-btn"
                    >
                      <Shield size={14} />
                      <span>Xếp Đội Thủ</span>
                    </button>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(${battleFormat === '5v5' ? 168 : 210}px, 1fr))`, gap: 8 }}>
                  {activeAttackCfg.slots.map((meta) => {
                    const id = activeAttackFormation.slots[meta.index];
                    const f = id ? fishMap.get(id) ?? null : null;
                    const cp = f ? computeFishCombatPower(f) : 0;
                    const accent =
                      meta.lane === 'FRONT' ? '#e0765f' : meta.lane === 'MID' ? '#4bc6b1' : '#e5b857';
                    return (
                      <div
                        key={meta.index}
                        onClick={() => {
                          setFormationRole('ATTACK');
                          setTab('formation');
                        }}
                        style={{
                          padding: '8px 10px',
                          borderRadius: 10,
                          background: 'rgba(13, 34, 43, 0.88)',
                          border: `1px solid ${f ? accent : 'rgba(115, 206, 192, 0.25)'}`,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          cursor: 'pointer',
                        }}
                      >
                        {f ? (
                          <>
                            <FishPortrait speciesId={f.speciesId} variantCode={f.genetics.variantCode} alt={f.nickname} width={58} height={38} />
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ fontSize: 10, fontWeight: 800, color: accent }}>{meta.label}</div>
                              <div style={{ fontWeight: 700, fontSize: 12.5, color: '#f3f7f6', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {f.nickname} (Lv.{f.level})
                              </div>
                              <div style={{ fontSize: 10.5, color: '#ffe08c', fontWeight: 700 }}>
                                ⚡{cp.toLocaleString('vi-VN')} · ATK {f.combatStats.atk}
                              </div>
                            </div>
                          </>
                        ) : (
                          <div style={{ fontSize: 11.5, color: 'var(--text-on-dark-muted)', padding: '6px 4px' }}>
                            <strong style={{ color: accent }}>{meta.label}:</strong> Trống (+ bấm xếp)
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
                  <span>
                    {starting
                      ? 'Đang khởi trận trong bể cá...'
                      : dailyLimits && dailyLimits.modes[mode].remaining <= 0
                        ? mode === 'RANKED'
                          ? `Xuất quân Leo Rank ELO (${battleFormat} · Hết thưởng ngày)`
                          : mode === 'PVE'
                            ? `Xuất quân Tập Luyện / Vượt Ải Mới (${battleFormat})`
                            : `Xuất quân Tập Luyện (${mode} · ${battleFormat} · 0 tài nguyên)`
                        : `Xuất quân vào Bể (${mode} · ${battleFormat}${dailyLimits ? ` · còn ${dailyLimits.modes[mode].remaining}/${dailyLimits.modes[mode].limit} lượt` : ''})`}
                  </span>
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
                        <strong>[{h.mode}] vs {h.opponentName}</strong>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-on-dark-muted)', marginTop: 3 }}>
                        Thời lượng {h.durationSec}s • +{h.rewards.gold} Vàng • {new Date(h.createdAt).toLocaleString('vi-VN')}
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
